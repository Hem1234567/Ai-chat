#!/usr/bin/env python3
"""Write config.js from .env or environment variables (used by the GitHub Pages workflow).

    python scripts/make-config.py [output]   # default: config.js
Supports API_1_* ... API_5_* (and legacy API_*).
"""
import json, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, ROOT)
import server  # noqa: E402

# let real environment variables (GitHub secrets) fill/override .env values
file_env = server.load_env(os.path.join(ROOT, ".env"))
merged = dict(file_env)
for k, v in os.environ.items():
    if k.startswith("API_") and v:
        merged[k] = v
server.load_env = lambda path=None: merged  # env_providers() reads through this

items = server.env_providers(include_key=True)
cfg = {"providers": items} if items else {}
if items:
    print("config.js: %d built-in model(s): %s" % (len(items), ", ".join(i["name"] for i in items)))
    if any(i.get("apiKey") for i in items):
        print("WARNING: API keys are embedded in config.js and will be PUBLIC on GitHub Pages.")
else:
    print("config.js: no APIs set; site will rely on Settings > Custom API")
out = sys.argv[1] if len(sys.argv) > 1 else os.path.join(ROOT, "config.js")
with open(out, "w", encoding="utf-8") as fh:
    fh.write("window.APP_CONFIG = " + json.dumps(cfg) + ";\n")
