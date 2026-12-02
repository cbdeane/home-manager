#!/usr/bin/env python3
"""User-run hidden credential input. Never invoke through a model tool to enter a key.
No key argv/environment, output, config, network request or fleet change.
"""
import getpass
import os
from pathlib import Path
import stat
import sys
import warnings


def private_directory(path):
    if path.resolve() != path:
        raise RuntimeError("Refusing a symlinked credential directory")
    path.mkdir(mode=0o700, parents=True, exist_ok=True)
    info = path.lstat()
    if not stat.S_ISDIR(info.st_mode) or info.st_uid != os.getuid() or stat.S_IMODE(info.st_mode) != 0o700:
        raise RuntimeError("Credential directory must be owned by you with mode 0700")


def store_key(directory, read_key):
    private_directory(directory)
    destination = directory / "gpt-load.key"
    if os.path.lexists(destination):
        raise RuntimeError("Credential already exists; refusing to overwrite it")
    # Treat getpass's echo fallback as an error, never as permission to echo.
    with warnings.catch_warnings():
        warnings.simplefilter("error", getpass.GetPassWarning)
        value = read_key()
    if not isinstance(value, str) or not value or len(value) > 16384 or any(ord(c) < 33 or ord(c) > 126 for c in value):
        raise RuntimeError("Expected a non-empty printable API key with no whitespace")
    payload = value.encode("ascii")
    fd = os.open(destination, os.O_WRONLY | os.O_CREAT | os.O_EXCL | os.O_NOFOLLOW, 0o600)
    try:
        with os.fdopen(fd, "wb") as output:
            os.fchmod(output.fileno(), 0o600)
            output.write(payload)
            output.flush()
            os.fsync(output.fileno())
        parent = os.open(directory, os.O_RDONLY | os.O_DIRECTORY)
        try:
            os.fsync(parent)
        finally:
            os.close(parent)
    except BaseException:
        destination.unlink(missing_ok=True)
        raise
    finally:
        del value, payload
    return destination


def main():
    if len(sys.argv) != 1:
        raise RuntimeError("No arguments accepted; enter the key only at the hidden prompt")
    base = Path.home() / ".local/state/pi-cockpit"
    private_directory(base)
    store_key(base / "provider-keys", lambda: getpass.getpass("GPT-Load API key (hidden): "))
    print("Key saved privately. No network request or provider/fleet change was made.")


if __name__ == "__main__":
    try:
        main()
    except (KeyboardInterrupt, EOFError, Exception):
        print("Key not saved. Input was cancelled, unsafe, or the destination already exists. No key was displayed.", file=sys.stderr)
        sys.exit(1)
