"""Environment-based application settings."""
from pathlib import Path

from pydantic_settings import BaseSettings

_ENV_FILE = Path(__file__).resolve().parent / ".env"


class Settings(BaseSettings):
    MONGO_URL: str = "mongodb://localhost:27017"
    DB_NAME: str = "propnex_crm"
    CORS_ORIGINS: str = "http://localhost:3000,http://localhost:3005"
    RATELIMIT_ENABLED: bool = True
    SECURE_COOKIES: bool = True
    MAX_BODY_SIZE: int = 5_242_880
    EMERGENT_AUTH_URL: str = "https://auth.emergentagent.com"
    SECRET_KEY: str = "change-me-in-production"
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24 * 7
    EMERGENT_LLM_KEY: str = ""
    TWILIO_ACCOUNT_SID: str = ""
    TWILIO_AUTH_TOKEN: str = ""
    TWILIO_PHONE_NUMBER: str = ""
    TWILIO_WHATSAPP_NUMBER: str = ""
    SENDGRID_API_KEY: str = ""
    OPENAI_API_KEY: str = ""

    class Config:
        env_file = str(_ENV_FILE)
        env_file_encoding = "utf-8"


settings = Settings()
