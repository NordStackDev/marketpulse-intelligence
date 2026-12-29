"""Loopback API for new integrations while the deployed API lags behind."""

import sys
from threading import Thread

import uvicorn

from backend.app.config import settings
from backend.app.main import app


def main():
    if not settings.supabase_url or settings.local_user_id:
        raise SystemExit("Local integrations require Supabase authentication.")
    server = uvicorn.Server(uvicorn.Config(app, host="127.0.0.1", port=8185))

    def wait_for_vite():
        sys.stdin.buffer.read()
        server.should_exit = True

    Thread(target=wait_for_vite, daemon=True).start()
    server.run()


if __name__ == "__main__":
    main()
