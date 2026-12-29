from uuid import UUID

from psycopg.conninfo import conninfo_to_dict
from pydantic import Field, SecretStr, model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=".env", extra="ignore", env_ignore_empty=True, populate_by_name=True
    )
    database_url: str = ""
    web_origin: str = "http://localhost:8080"
    supabase_url: str = Field("", validation_alias="VITE_SUPABASE_URL")
    supabase_publishable_key: str = Field(
        "", validation_alias="VITE_SUPABASE_PUBLISHABLE_KEY"
    )
    local_user_id: UUID | None = None
    organization_id: UUID | None = None
    hq_encoded_token: SecretStr | None = None
    hq_region: str = ""
    avis_sandbox_client_id: str = ""
    avis_sandbox_client_secret: SecretStr | None = None
    country: str = "DK"
    currency: str = "DKK"
    rental_days: int = 3
    pickup_horizon: int = 30

    @model_validator(mode="after")
    def local_only(self):
        if self.local_user_id and not self.supabase_url:
            host = conninfo_to_dict(self.database_url).get("host")
            if host not in ("localhost", "127.0.0.1", "::1"):
                raise ValueError("Local identity requires a loopback database")
        return self


settings = Settings()
