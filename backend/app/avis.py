"""Check sandbox location access only. No DB connection or response persistence."""

import os

import httpx

STAGE = "https://stage.abgapiservices.com"


def check(client, key, secret):
    auth = client.get(
        STAGE + "/oauth/token/v1", headers={"client_id": key, "client_secret": secret}
    )
    auth.raise_for_status()
    token = auth.json()["access_token"]
    if not isinstance(token, str) or not token:
        raise ValueError("Missing token")
    for city in ("Copenhagen", "Billund"):
        response = client.get(
            STAGE + "/cars/locations/v1/",
            params={"country_code": "DK", "brand": "Avis", "keyword": city},
            headers={"client_id": key, "Authorization": "Bearer " + token},
        )
        response.raise_for_status()
        data = response.json()
        if not isinstance(data, dict) or data.get("errors"):
            raise ValueError("Unexpected response")
        print(city, "sandbox HTTP", response.status_code, "(coverage unverified)")


def main():
    key = os.getenv("AVIS_SANDBOX_CLIENT_ID")
    secret = os.getenv("AVIS_SANDBOX_CLIENT_SECRET")
    if not key or not secret:
        raise SystemExit("Set AVIS_SANDBOX_CLIENT_ID and AVIS_SANDBOX_CLIENT_SECRET.")
    try:
        with httpx.Client(
            timeout=15, trust_env=False, follow_redirects=False
        ) as client:
            check(client, key, secret)
    except (httpx.HTTPError, ValueError, TypeError, KeyError):
        raise SystemExit(
            "Sandbox check failed. Verify the app subscription and API version."
        ) from None


if __name__ == "__main__":
    main()
