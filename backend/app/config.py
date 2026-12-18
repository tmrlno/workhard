"""Settings from environment variables (12-factor style)."""
import logging
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]  # repository root

DATA_FILE = Path(os.getenv("WH_DATA_FILE", ROOT / "data" / "exercises.json"))
FRONTEND_DIR = Path(os.getenv("WH_FRONTEND_DIR", ROOT / "frontend"))
DB_PATH = Path(os.getenv("WH_DB_PATH", ROOT / "backend" / "workhard.db"))
SECRET_KEY = os.getenv("WH_SECRET_KEY", "dev-secret-change-me")
TOKEN_TTL_HOURS = int(os.getenv("WH_TOKEN_TTL_HOURS", "720"))  # 30 days
CORS_ORIGINS = [o.strip() for o in os.getenv("WH_CORS_ORIGINS", "*").split(",") if o.strip()]
VERSION = "1.0.0"

if SECRET_KEY == "dev-secret-change-me":
    logging.getLogger("workhard").warning("WH_SECRET_KEY is not set — using an insecure development key")
