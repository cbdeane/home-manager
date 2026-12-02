#!/usr/bin/env python3
"""Exactly two approved synthetic requests, no tools executed and no raw output.
Keep the credential within the HTTP helper; never print response/error bodies.
"""
import importlib.util
import json
from pathlib import Path
import ssl
import time
import urllib.error
import urllib.request

spec = importlib.util.spec_from_file_location("gateway_check", Path(__file__).with_name("check-gpt-load.py"))
check = importlib.util.module_from_spec(spec)
spec.loader.exec_module(check)
MAX_RESPONSE = 1048576


def summarize(response, tool=False):
    if not isinstance(response, dict):
        return {"result": "unexpected_shape"}
    status = response.get("status")
    status = status if status in ("completed", "failed", "incomplete", "queued", "in_progress", "cancelled") else "unknown"
    output = response.get("output", [])
    texts, calls = [], []
    if isinstance(output, list):
        for item in output:
            if not isinstance(item, dict):
                continue
            if item.get("type") == "function_call" and item.get("name") == "connection_probe":
                try:
                    if json.loads(item.get("arguments", "")) == {"value": "OK"}:
                        calls.append(True)
                except Exception:
                    pass
            for part in item.get("content", []) if isinstance(item.get("content"), list) else []:
                if isinstance(part, dict) and part.get("type") == "output_text" and isinstance(part.get("text"), str):
                    texts.append(part["text"])
    usage = response.get("usage", {})
    tokens = usage.get("output_tokens") if isinstance(usage, dict) else None
    return {"result": "pass" if status == "completed" and (bool(calls) if tool else "".join(texts).strip() == "OK") else "not_verified", "responseStatus": status,
            "expectedFunctionCall": bool(calls), "expectedText": "".join(texts).strip() == "OK", "outputTokens": tokens if type(tokens) is int and 0 <= tokens <= 1000000 else None}


def request(opener, key, payload, tool):
    req = urllib.request.Request(check.ORIGIN + "/v1/responses", data=json.dumps(payload).encode(), headers={"Authorization": "Bearer " + key, "Content-Type": "application/json", "Accept": "text/event-stream" if tool else "application/json"}, method="POST")
    try:
        with opener.open(req, timeout=30) as response:
            status = response.status
            if not tool:
                raw = response.read(MAX_RESPONSE + 1)
                if len(raw) > MAX_RESPONSE:
                    return {"result": "response_too_large", "httpStatus": status}
                return {"httpStatus": status, **summarize(json.loads(raw))}
            total, count = 0, 0
            started = time.monotonic()
            final = None
            content_type = response.headers.get_content_type()
            if content_type != "text/event-stream":
                return {"result": "stream_not_verified", "httpStatus": status}
            while True:
                if time.monotonic() - started > 45:
                    return {"result": "stream_deadline", "httpStatus": status}
                line = response.readline(65537)
                total += len(line)
                if len(line) > 65536 or total > MAX_RESPONSE:
                    return {"result": "stream_too_large", "httpStatus": status}
                if not line:
                    break
                if not line.startswith(b"data:"):
                    continue
                data = line[5:].strip()
                if data == b"[DONE]":
                    break
                event = json.loads(data)
                count += 1
                if isinstance(event, dict) and event.get("type") in ("response.completed", "response.incomplete", "response.failed"):
                    final = event.get("response")
                    break
            return {"httpStatus": status, "streamEvents": count, **summarize(final, tool=True)}
    except urllib.error.HTTPError as error:
        code = error.code
        error.close()
        return {"result": "redirect_refused" if 300 <= code < 400 else "http_error", "httpStatus": code}
    except Exception:
        return {"result": "connection_or_protocol_not_verified"}


def main():
    try:
        key = check.credential()
        opener = urllib.request.build_opener(urllib.request.ProxyHandler({}), check.NoRedirect(), urllib.request.HTTPSHandler(context=ssl.create_default_context()))
        basic = {"model": check.TARGET, "input": "Reply exactly OK, with no other text.", "max_output_tokens": 256, "store": False}
        tool = {"model": check.TARGET, "input": "Call connection_probe with value OK. This is a synthetic protocol test.", "max_output_tokens": 256, "store": False, "stream": True,
                "tools": [{"type": "function", "name": "connection_probe", "description": "Synthetic test; it will not be executed.", "parameters": {"type": "object", "properties": {"value": {"type": "string", "enum": ["OK"]}}, "required": ["value"], "additionalProperties": False}, "strict": True}],
                "tool_choice": {"type": "function", "name": "connection_probe"}}
        results = [{"test": "basic", **request(opener, key, basic, False)}, {"test": "streamed_dummy_function", **request(opener, key, tool, True)}]
        del key
        print(json.dumps({"endpoint": check.ORIGIN + "/v1/responses", "model": check.TARGET, "requestLimit": 2, "maxOutputTokensPerRequest": 256, "results": results, "privateContextSent": False, "functionExecuted": False, "configurationChanged": False}))
    except Exception:
        print(json.dumps({"result": "local_precondition_failed", "configurationChanged": False}))
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
