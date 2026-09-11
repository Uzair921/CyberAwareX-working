import os
from pathlib import Path
from typing import Optional
from dotenv import load_dotenv

# backend/.env
BASE_DIR = Path(__file__).resolve().parents[2]
ENV_FILE = BASE_DIR / ".env"

load_dotenv(ENV_FILE)


class Settings:
    # Database
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL",
        "postgresql://cyberuser:cyberuser@localhost:5432/cyberawarex"
    )

    # API Keys
    OPENROUTER_API_KEY: Optional[str] = os.getenv("OPENROUTER_API_KEY")
    VIRUSTOTAL_API_KEY: Optional[str] = os.getenv("VIRUSTOTAL_API_KEY")
    ABUSEIPDB_API_KEY: Optional[str] = os.getenv("ABUSEIPDB_API_KEY")
    IPINFO_API_KEY: Optional[str] = os.getenv("IPINFO_API_KEY")
    GREYNOISE_API_KEY: Optional[str] = os.getenv("GREYNOISE_API_KEY")
    CRIMINALIP_API_KEY: Optional[str] = os.getenv("CRIMINALIP_API_KEY")
    SHODAN_API_KEY: Optional[str] = os.getenv("SHODAN_API_KEY")
    URLSCAN_API_KEY: Optional[str] = os.getenv("URLSCAN_API_KEY")
    NVD_API_KEY: Optional[str] = os.getenv("NVD_API_KEY")
    VULNERS_API_KEY: Optional[str] = os.getenv("VULNERS_API_KEY")
    OTX_API_KEY: Optional[str] = os.getenv("OTX_API_KEY")
    ABUSE_CH_API_KEY: Optional[str] = os.getenv("ABUSE_CH_API_KEY")
    HYBRID_ANALYSIS_API_KEY: Optional[str] = os.getenv("HYBRID_ANALYSIS_API_KEY")

    # Security
    SECRET_KEY: str = os.getenv(
        "SECRET_KEY",
        "your-secret-key-here"
    )

    ALGORITHM: str = os.getenv("ALGORITHM", "HS256")

    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(
        os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60")
    )

    # CORS
    ALLOWED_ORIGINS: list = os.getenv(
        "ALLOWED_ORIGINS",
        "http://localhost:3000,http://localhost:5173"
    ).split(",")


settings = Settings()
