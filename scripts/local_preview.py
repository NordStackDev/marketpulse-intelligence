"""Run an isolated loopback workspace with PostgreSQL 17, Vite and FastAPI."""

import os
import secrets
import shutil
import subprocess
import sys
import time
from pathlib import Path

import psycopg

ROOT = Path(__file__).resolve().parents[1]
WORK = Path.home() / ".marketpulse-preview"
DB = WORK / "data"
USER = "00000000-0000-4000-8000-000000000001"
ORG = "00000000-0000-4000-8000-000000000002"


def pg_command(name, *args, **kwargs):
    exe = shutil.which(name, path=os.getenv("PG_BIN") or os.getenv("PATH"))
    if not exe:
        raise SystemExit("Set PG_BIN to your PostgreSQL 17 bin directory.")
    subprocess.run([exe, *args], check=True, **kwargs)


def initialize(url):
    with psycopg.connect(url) as db:
        if (
            db.execute("select to_regclass('public.organizations')").fetchone()[0]
            is None
        ):
            for file in [
                ROOT / "scripts/local-auth.sql",
                *sorted((ROOT / "supabase/migrations").glob("*.sql")),
                ROOT / "supabase/seed.sql",
                ROOT / "scripts/local-workspace.sql",
            ]:
                db.execute(file.read_text(encoding="utf-8"))


def main():
    WORK.mkdir(mode=0o700, exist_ok=True)
    password = WORK / "password"
    if not DB.exists():
        password.write_text(secrets.token_hex(32), encoding="ascii")
        pg_command(
            "initdb",
            "-D",
            DB,
            "-U",
            "postgres",
            "-A",
            "scram-sha-256",
            "--pwfile=" + str(password),
            "-E",
            "UTF8",
            "--locale=C",
        )
    url = f"postgresql://postgres:{password.read_text(encoding='ascii')}@127.0.0.1:55472/postgres"
    pg_command(
        "pg_ctl",
        "-D",
        DB,
        "-l",
        WORK / "postgres.log",
        "-o",
        "-h 127.0.0.1 -p 55472",
        "start",
    )
    services = []
    try:
        initialize(url)
        env = dict(
            os.environ,
            VITE_SUPABASE_URL="",
            VITE_SUPABASE_PUBLISHABLE_KEY="",
            VITE_LOCAL_AUTH="true",
            VITE_API_URL="http://127.0.0.1:8182",
            WEB_ORIGIN="http://127.0.0.1:5182",
        )
        # Run uvicorn outside the repository so dotenv cannot load hosted credentials.
        services.append(
            subprocess.Popen(
                [
                    sys.executable,
                    "-m",
                    "uvicorn",
                    "backend.app.main:app",
                    "--app-dir",
                    str(ROOT),
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "8182",
                ],
                cwd=WORK,
                env=dict(
                    env,
                    DATABASE_URL=url,
                    LOCAL_USER_ID=USER,
                    ORGANIZATION_ID=ORG,
                    SUPABASE_URL="",
                    SUPABASE_PUBLISHABLE_KEY="",
                ),
            )
        )
        services.append(
            subprocess.Popen(
                [
                    "node",
                    "node_modules/vite/bin/vite.js",
                    "--host",
                    "127.0.0.1",
                    "--port",
                    "5182",
                    "--strictPort",
                ],
                cwd=ROOT,
                env=env,
            )
        )
        while all(child.poll() is None for child in services):
            time.sleep(1)
    except KeyboardInterrupt:
        pass
    finally:
        for child in services:
            if child.poll() is None:
                child.terminate()
            child.wait()
        pg_command("pg_ctl", "-D", DB, "stop")


if __name__ == "__main__":
    main()
