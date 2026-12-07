#!/usr/bin/env python3
"""Static server for the Claude recreation plus a local LLM proxy.

Why a proxy: the chat page has to call an OpenAI-compatible endpoint from the
browser. Many of those endpoints (llama.cpp, vLLM, school/proxy gateways) do
not send CORS headers, and an API key should not have to be exposed to a
cross-origin preflight. Serving the site from this script means the page can
POST to /api/chat on the same origin and this process talks to the provider.

    python server.py [port] [host]

Everything under this directory is served statically, so /new/ works.
"""

import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

APP_DIR = os.path.dirname(os.path.abspath(__file__))


def load_env(path=None):
    """Tiny .env reader (KEY=value, # comments). Real environment variables win."""
    path = path or os.path.join(APP_DIR, ".env")
    values = {}
    try:
        with open(path, encoding="utf-8") as fh:
            for line in fh:
                line = line.strip()
                if not line or line.startswith("#") or "=" not in line:
                    continue
                key, _, val = line.partition("=")
                val = val.strip()
                if len(val) >= 2 and val[0] == val[-1] and val[0] in "\"'":
                    val = val[1:-1]
                values[key.strip()] = val
    except OSError:
        pass
    for key in list(values):
        values[key] = os.environ.get(key, values[key])
    return values


MAX_BODY = 40 * 1024 * 1024  # generous: images arrive as data URLs
MAX_ENV_APIS = 5


def env_providers(include_key=True):
    """Up to five APIs from .env: API_1_NAME / API_1_BASE_URL / API_1_KEY / API_1_MODEL / API_1_FORMAT ... API_5_*.
    The old single-API names (API_BASE_URL, API_KEY, ...) still work and count as API 1."""
    e = load_env()
    out = []
    for n in range(1, MAX_ENV_APIS + 1):
        def get(field, default=""):
            v = e.get("API_%d_%s" % (n, field), "")
            if not v and n == 1:
                v = e.get("API_" + field, "")
            return (v or default).strip()
        base, model = get("BASE_URL"), get("MODEL")
        if not (base and model):
            continue
        item = {
            "id": "builtin%d" % n,
            "name": get("NAME", "Model %d" % n),
            "baseUrl": base,
            "model": model,
            "format": get("FORMAT", "chat") or "chat",
        }
        if include_key:
            item["apiKey"] = get("KEY")
        out.append(item)
    return out


def resolve_creds(body):
    """No baseUrl in the request means 'use a built-in model' -> fill from .env using body['envId'].
    A request that names its own baseUrl never receives an .env key."""
    if (body.get("baseUrl") or "").strip():
        return body
    items = env_providers()
    pick = next((i for i in items if i["id"] == body.get("envId")), items[0] if items else None)
    merged = dict(body)
    if pick:
        merged["baseUrl"] = pick["baseUrl"]
        merged["apiKey"] = pick["apiKey"]
        merged["model"] = body.get("model") or pick["model"]
        merged["format"] = body.get("format") or pick["format"]
    return merged


def _json_error(handler, status, message):
    body = json.dumps({"error": message}).encode("utf-8")
    handler.send_response(status)
    handler.send_header("Content-Type", "application/json; charset=utf-8")
    handler.send_header("Content-Length", str(len(body)))
    handler.send_header("Cache-Control", "no-store")
    handler.end_headers()
    handler.wfile.write(body)


def _read_json(handler):
    length = int(handler.headers.get("Content-Length") or 0)
    if length <= 0:
        return {}
    if length > MAX_BODY:
        raise ValueError("Request body too large")
    return json.loads(handler.rfile.read(length).decode("utf-8"))


def _upstream_url(base, fmt, suffix=""):
    base = (base or "").strip().rstrip("/")
    if not re.match(r"^https?://", base, re.I):
        raise ValueError("Base URL must start with http:// or https://")
    if fmt == "responses":
        path = "/responses"
    else:
        path = "/chat/completions"
    if base.endswith("/v1"):
        return base + path + suffix
    return base + "/v1" + path + suffix


def _models_url(base):
    base = (base or "").strip().rstrip("/")
    if not re.match(r"^https?://", base, re.I):
        raise ValueError("Base URL must start with http:// or https://")
    return (base if base.endswith("/v1") else base + "/v1") + "/models"


def _request(url, api_key, payload=None, timeout=300):
    data = None
    if payload is not None:
        data = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(url, data=data, method="POST" if data else "GET")
    req.add_header("Content-Type", "application/json")
    req.add_header("Accept", "text/event-stream, application/json")
    if api_key:
        req.add_header("Authorization", "Bearer " + api_key)
    return urllib.request.urlopen(req, timeout=timeout)


def _reasoning_from_message(node):
    """Reasoning models stream their thoughts in delta.reasoning_content / delta.reasoning."""
    if not isinstance(node, dict):
        return ""
    choices = node.get("choices")
    if isinstance(choices, list) and choices:
        delta = (choices[0] or {}).get("delta")
        if isinstance(delta, dict):
            for key in ("reasoning_content", "reasoning"):
                val = delta.get(key)
                if isinstance(val, str) and val:
                    return val
    return ""


def _content_from_message(node):
    """Pull text out of the many shapes an OpenAI-compatible API can return."""
    if not isinstance(node, dict):
        return ""
    choices = node.get("choices")
    if isinstance(choices, list) and choices:
        first = choices[0] or {}
        for key in ("delta", "message"):
            part = first.get(key)
            if isinstance(part, dict):
                text = part.get("content")
                if isinstance(text, str) and text:
                    return text
                if isinstance(text, list):
                    return "".join(
                        c.get("text", "") for c in text if isinstance(c, dict)
                    )
        if isinstance(first.get("text"), str):
            return first["text"]
    if isinstance(node.get("output_text"), str):
        return node["output_text"]
    if isinstance(node.get("delta"), str):
        return node["delta"]
    output = node.get("output")
    if isinstance(output, list):
        chunks = []
        for item in output:
            for part in item.get("content", []) if isinstance(item, dict) else []:
                if isinstance(part, dict) and isinstance(part.get("text"), str):
                    chunks.append(part["text"])
        return "".join(chunks)
    return ""


class Handler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=APP_DIR, **kwargs)

    # ---- helpers -----------------------------------------------------

    def _sse_start(self):
        self.send_response(200)
        self.send_header("Content-Type", "text/event-stream; charset=utf-8")
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Accel-Buffering", "no")
        self.end_headers()

    def _sse(self, obj):
        self.wfile.write(("data: " + json.dumps(obj) + "\n\n").encode("utf-8"))
        self.wfile.flush()

    # ---- routes ------------------------------------------------------

    def do_GET(self):
        if self.path.split("?")[0] == "/config.js":
            items = env_providers(include_key=False)
            for item in items:
                item["serverSide"] = True
            cfg = {"providers": items} if items else {}
            body = ("window.APP_CONFIG = " + json.dumps(cfg) + ";\n").encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/javascript; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(body)
            return
        if self.path.split("?")[0] == "/api/health":
            body = json.dumps({"ok": True, "proxy": True}).encode()
            self.send_response(200)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return super().do_GET()

    def do_POST(self):
        route = self.path.split("?")[0]
        try:
            if route == "/api/chat":
                return self.handle_chat()
            if route == "/api/models":
                return self.handle_models()
            if route == "/api/test":
                return self.handle_test()
        except ValueError as exc:
            return _json_error(self, 400, str(exc))
        except urllib.error.HTTPError as exc:
            detail = ""
            try:
                detail = exc.read().decode("utf-8", "replace")[:600]
            except Exception:
                pass
            return _json_error(self, 502, "Provider returned %s. %s" % (exc.code, detail))
        except Exception as exc:  # noqa: BLE001 - surface anything to the UI
            return _json_error(self, 502, "%s: %s" % (type(exc).__name__, exc))
        return _json_error(self, 404, "Unknown endpoint")

    def handle_chat(self):
        body = resolve_creds(_read_json(self))
        base = body.get("baseUrl", "")
        api_key = body.get("apiKey", "")
        model = body.get("model", "")
        messages = body.get("messages") or []
        fmt = body.get("format", "chat")
        temperature = body.get("temperature")

        if not base:
            raise ValueError("No API configured. Fill in API_1_BASE_URL, API_1_KEY and API_1_MODEL in .env, or add one in Settings.")
        if not model:
            raise ValueError("Add a model name first")
        if not messages:
            raise ValueError("No messages to send")

        payload = {"model": model, "messages": messages, "stream": True}
        if isinstance(temperature, (int, float)):
            payload["temperature"] = temperature
        if fmt == "responses":
            payload = {
                "model": model,
                "input": messages,
                "stream": True,
            }

        url = _upstream_url(base, fmt)
        self._sse_start()
        try:
            with _request(url, api_key, payload) as resp:
                ctype = (resp.headers.get("Content-Type") or "").lower()
                if "event-stream" not in ctype:
                    raw = resp.read().decode("utf-8", "replace")
                    try:
                        text = _content_from_message(json.loads(raw))
                    except json.JSONDecodeError:
                        text = raw
                    if text:
                        self._sse({"delta": text})
                    self._sse({"done": True})
                    return
                started = False
                for raw_line in resp:
                    line = raw_line.decode("utf-8", "replace").strip()
                    if not line.startswith("data:"):
                        continue
                    data = line[5:].strip()
                    if data == "[DONE]":
                        break
                    try:
                        node = json.loads(data)
                    except json.JSONDecodeError:
                        continue
                    if isinstance(node, dict) and node.get("error"):
                        err = node["error"]
                        msg = err.get("message") if isinstance(err, dict) else str(err)
                        self._sse({"error": msg or "Provider error"})
                        return
                    thought = _reasoning_from_message(node)
                    if thought:
                        started = True
                        self._sse({"think": thought})
                    text = _content_from_message(node)
                    if text:
                        started = True
                        self._sse({"delta": text})
                self._sse({"done": True, "empty": not started})
        except urllib.error.HTTPError as exc:
            detail = ""
            try:
                detail = exc.read().decode("utf-8", "replace")[:600]
            except Exception:
                pass
            self._sse({"error": "Provider returned %s. %s" % (exc.code, detail)})
        except Exception as exc:  # noqa: BLE001
            self._sse({"error": "%s: %s" % (type(exc).__name__, exc)})

    def handle_models(self):
        body = resolve_creds(_read_json(self))
        base = body.get("baseUrl", "")
        api_key = body.get("apiKey", "")
        if not base:
            raise ValueError("No API configured. Fill in API_1_BASE_URL, API_1_KEY and API_1_MODEL in .env, or add one in Settings.")
        with _request(_models_url(base), api_key, None, timeout=45) as resp:
            raw = resp.read().decode("utf-8", "replace")
        try:
            node = json.loads(raw)
        except json.JSONDecodeError:
            raise ValueError("Provider did not return JSON for its model list")
        items = node.get("data") or node.get("models") or []
        ids = []
        for item in items:
            if isinstance(item, str):
                ids.append(item)
            elif isinstance(item, dict):
                value = item.get("id") or item.get("name") or item.get("model")
                if value:
                    ids.append(str(value))
        out = json.dumps({"models": ids}).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(out)))
        self.send_header("Cache-Control", "no-store")
        self.end_headers()
        self.wfile.write(out)

    def handle_test(self):
        body = resolve_creds(_read_json(self))
        base = body.get("baseUrl", "")
        api_key = body.get("apiKey", "")
        model = body.get("model", "")
        fmt = body.get("format", "chat")
        if not base or not model:
            raise ValueError("Base URL and model are both required")
        started = time.time()
        payload = {
            "model": model,
            "messages": [{"role": "user", "content": "Reply with the single word: ready"}],
            "stream": False,
            "max_tokens": 16,
        }
        if fmt == "responses":
            payload = {"model": model, "input": "Reply with: ready", "max_output_tokens": 16}
        with _request(_upstream_url(base, fmt), api_key, payload, timeout=60) as resp:
            raw = resp.read().decode("utf-8", "replace")
        text = ""
        try:
            text = _content_from_message(json.loads(raw)).strip()
        except json.JSONDecodeError:
            pass
        out = json.dumps(
            {
                "ok": True,
                "ms": int((time.time() - started) * 1000),
                "sample": text[:160],
            }
        ).encode()
        self.send_response(200)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(out)))
        self.end_headers()
        self.wfile.write(out)

    def end_headers(self):
        if self.command == "GET" and not self.path.startswith("/api/"):
            self.send_header("Cache-Control", "no-cache")
        super().end_headers()

    # keep the log readable
    def log_message(self, fmt, *args):
        sys.stderr.write("%s - %s\n" % (self.address_string(), fmt % args))


def main():
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 4173
    host = sys.argv[2] if len(sys.argv) > 2 else "127.0.0.1"
    server = ThreadingHTTPServer((host, port), Handler)
    server.daemon_threads = True
    print("Serving %s on http://%s:%d" % (APP_DIR, host, port), flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass


if __name__ == "__main__":
    main()
