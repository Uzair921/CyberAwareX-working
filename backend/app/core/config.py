from pydantic_settings import BaseSettings, SettingsConfigDict
import os
from dotenv import load_dotenv

# Load .env file
load_dotenv()

class Settings(BaseSettings):
    DATABASE_URL: str = os.getenv("DATABASE_URL", "postgresql://postgres:postgres@localhost/cyberawarex")
    SECRET_KEY: str = os.getenv("SECRET_KEY", "your-super-secret-key-change-this-in-production-2024-cyberawarex")
    ALGORITHM: str = os.getenv("ALGORITHM", "HS256")
    ACCESS_TOKEN_EXPIRE_MINUTES: int = int(os.getenv("ACCESS_TOKEN_EXPIRE_MINUTES", "60"))
    # ============================================
    # THREAT INTELLIGENCE API KEYS
    # ============================================
    openrouter_api_key: str = os.getenv("OPENROUTER_API_KEY", "")
    virustotal_api_key: str = os.getenv("VIRUSTOTAL_API_KEY", "")
    abuseipdb_api_key: str = os.getenv("ABUSEIPDB_API_KEY", "")
    ipinfo_api_key: str = os.getenv("IPINFO_API_KEY", "")
    greynoise_api_key: str = os.getenv("GREYNOISE_API_KEY", "")
    criminalip_api_key: str = os.getenv("CRIMINALIP_API_KEY", "")
    shodan_api_key: str = os.getenv("SHODAN_API_KEY", "")
    urlscan_api_key: str = os.getenv("URLSCAN_API_KEY", "")
    nvd_api_key: str = os.getenv("NVD_API_KEY", "")
    vulners_api_key: str = os.getenv("VULNERS_API_KEY", "")
    otx_api_key: str = os.getenv("OTX_API_KEY", "")
    abuse_ch_api_key: str = os.getenv("ABUSE_CH_API_KEY", "")

    
    
    model_config = SettingsConfigDict(
        env_file=".env",
        extra="ignore",
        case_sensitive=False
    )

class Config:
        env_file = ".env"

settings = Settings()
