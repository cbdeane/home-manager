#!/usr/bin/env python3
"""Read-only bounded API discovery. Credential bytes never enter tool output.
No model-generation calls, redirects, config/fleet mutation or raw response output.
"""
import json
import os
from pathlib import Path
import re
import ssl
import stat
import urllib.error
import urllib.request

ORIGIN = "https://gpt-load.luhono.com"
TARGET = "gpt-6.1-sol"
MAX_BYTES = 262144


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def credential():
    directory = Path.home() / ".local/state/pi-cockpit/provider-keys"
    for parent in [directory.parent, directory]:
        info = parent.lstat()
        if parent.resolve() != parent or not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) != 0o700:
            raise RuntimeError("credential_directory_unsafe")
    fd = os.open(directory / "gpt-load.key", os.O_RDONLY | os.O_NOFOLLOW)
    try:
        info = os.fstat(fd)
        if not stat.S_ISREG(info.st_mode) or info.st_uid != os.getuid() or info.st_nlink != 1 or stat.S_IMODE(info.st_mode) != 0o600 or not 1 <= info.st_size <= 16384:
            raise RuntimeError("credential_file_unsafe")
        value = os.read(fd, 16385).decode("ascii")
        if not value or any(ord(c) < 33 or ord(c) > 126 for c in value):
            raise RuntimeError("credential_format_invalid")
        return value
    finally:
        os.close(fd)


def probe(opener, key, route):
    request = urllib.request.Request(ORIGIN + route, headers={"Authorization": "Bearer " + key, "Accept": "application/json", "User-Agent": "pi-cockpit-read-only-provider-check/1"}, method="GET")
    try:
        with opener.open(request, timeout=12) as response:
            status = response.status
            content_type = response.headers.get_content_type()
            raw = response.read(MAX_BYTES + 1)
    except urllib.error.HTTPError as error:
        # Do not read or print error bodies: gateways may echo request metadata.
        result = {"route": route, "httpStatus": error.code}
        result["result"] = "redirect_refused" if 300 <= error.code < 400 else "unauthorized" if error.code in (401, 403) else "not_found" if error.code == 404 else "http_error"
        error.close()
        return result
    except Exception:
        return {"route": route, "result": "connection_or_tls_failed"}
    result = {"route": route, "httpStatus": status}
    if len(raw) > MAX_BYTES:
        return {**result, "result": "response_too_large"}
    if content_type != "application/json":
        return {**result, "result": "not_json"}
    try:
        value = json.loads(raw)
    except Exception:
        return {**result, "result": "invalid_json"}
    if not isinstance(value, dict) or not isinstance(value.get("data"), list) or len(value["data"]) > 2000:
        return {**result, "result": "not_a_model_list"}
    ids = []
    for item in value["data"]:
        model = item.get("id") if isinstance(item, dict) else None
        if isinstance(model, str) and re.fullmatch(r"[A-Za-z0-9][A-Za-z0-9._:/+\-]{0,159}", model) and key not in model and not model.startswith("sk-"):
            ids.append(model)
    ids = sorted(set(ids))
    return {**result, "result": "model_list", "modelCount": len(ids), "currentFleetModelAvailable": TARGET in ids, "modelIds": ids[:40], "additionalModelCount": max(0, len(ids) - 40)}


def main():
    try:
        key = credential()
    except Exception:
        print(json.dumps({"credentialReady": False, "result": "missing_or_unsafe_credential"}))
        return 1
    opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), NoRedirect(), urllib.request.HTTPSHandler(context=ssl.create_default_context()))
    results = []
    for route in ["/v1/models", "/models", "/api/v1/models"]:
        result = probe(opener, key, route)
        results.append(result)
        if result["result"] == "model_list":
            break
    del key
    print(json.dumps({"origin": ORIGIN, "credentialReady": True, "operation": "GET model inventory only", "results": results, "configurationChanged": False, "modelGenerationCalled": False}))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
