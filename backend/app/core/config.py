from typing import Optional
from pydantic_settings import BaseSettings


class Settings(BaseSettings):
    # Individual DB credentials (used by docker-compose; DATABASE_URL is built from these if not set)
    DB_HOST: Optional[str] = None
    DB_USER: Optional[str] = None
    DB_PASSWORD: Optional[str] = None
    POSTGRES_DB: Optional[str] = None

    DATABASE_URL: Optional[str] = None

    SECRET_KEY: str
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 480
    FRONTEND_URL: str = "http://localhost:5173"
    APP_ENV: str = "development"
    ANTHROPIC_API_KEY: str = ""

    # SMTP (optional — if not set, welcome emails are silently skipped)
    SMTP_HOST: str = ""
    SMTP_PORT: int = 587
    SMTP_USER: str = ""
    SMTP_PASSWORD: str = ""
    SMTP_FROM: str = ""

    def model_post_init(self, __context):
        if not self.DATABASE_URL and all([self.DB_HOST, self.DB_USER, self.DB_PASSWORD, self.POSTGRES_DB]):
            object.__setattr__(
                self,
                "DATABASE_URL",
                f"postgresql://{self.DB_USER}:{self.DB_PASSWORD}@{self.DB_HOST}:5432/{self.POSTGRES_DB}",
            )
        if not self.SMTP_FROM and self.SMTP_USER:
            object.__setattr__(self, "SMTP_FROM", self.SMTP_USER)

    class Config:
        env_file = ".env"
        env_file_encoding = "utf-8"


settings = Settings()
