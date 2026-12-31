"""
ContractIQ Backend — Database Session Configuration

Creates the SQLAlchemy engine and session factory from DATABASE_URL.
Neon PostgreSQL requires SSL; the connection string must include
?sslmode=require (or equivalent).

Usage:
    from app.db.session import get_db

    # In a FastAPI route dependency:
    @app.get("/example")
    def example(db: Session = Depends(get_db)):
        ...
"""

import ipaddress
import json
import logging
import socket
import time
import urllib.parse
import urllib.request
from typing import Generator

from sqlalchemy import create_engine, event, text
from sqlalchemy.orm import sessionmaker, Session

from app.core.config import settings

logger = logging.getLogger(__name__)

_DOH_CACHE: dict[str, tuple[str, float]] = {}
_DOH_CACHE_TTL_SECONDS = 300.0
_DOH_ENDPOINTS = (
    "https://dns.google/resolve?name={host}&type=A",
    "https://cloudflare-dns.com/dns-query?name={host}&type=A",
)


def _is_ip_or_local(host: str) -> bool:
    """Return True if host is localhost or already an IP literal."""
    if host.lower() in {"localhost", "127.0.0.1", "::1"}:
        return True
    try:
        ipaddress.ip_address(host)
        return True
    except ValueError:
        return False


def _resolve_hostaddr_via_doh(host: str) -> str | None:
    """
    Resolve an IPv4 address via DNS-over-HTTPS when the local system DNS
    server fails or refuses queries for the database hostname.
    Uses Python stdlib only and caches results for 5 minutes.
    """
    now = time.monotonic()
    cached = _DOH_CACHE.get(host)
    if cached is not None and cached[1] > now:
        return cached[0]

    encoded_host = urllib.parse.quote(host, safe="")
    for template in _DOH_ENDPOINTS:
        url = template.format(host=encoded_host)
        req = urllib.request.Request(url, headers={"Accept": "application/dns-json, application/json"})
        try:
            with urllib.request.urlopen(req, timeout=5) as resp:
                payload = json.loads(resp.read().decode("utf-8"))
        except Exception:
            continue

        for answer in payload.get("Answer", []):
            if answer.get("type") == 1:
                candidate = str(answer.get("data", "")).strip()
                try:
                    ipaddress.IPv4Address(candidate)
                except ValueError:
                    continue
                _DOH_CACHE[host] = (candidate, now + _DOH_CACHE_TTL_SECONDS)
                logger.warning(
                    "System DNS could not resolve DB host '%s'; using DNS-over-HTTPS hostaddr fallback.",
                    host,
                )
                return candidate

    return None


def _attach_dns_fallback(eng) -> None:
    """
    If system DNS fails to resolve the database host (e.g. router DNS returning
    RCODE_REFUSED), inject libpq 'hostaddr' from DoH while keeping the original
    'host' intact for TLS SNI and SSL certificate/endpoint routing.
    """

    @event.listens_for(eng, "do_connect")
    def _inject_hostaddr_if_dns_fails(dialect, conn_rec, cargs, cparams):
        if "hostaddr" in cparams:
            return
        host = cparams.get("host")
        if not host or _is_ip_or_local(str(host)):
            return
        host_str = str(host)
        try:
            socket.getaddrinfo(host_str, None, socket.AF_INET)
            return  # System DNS works normally; leave connection untouched.
        except socket.gaierror:
            resolved_ip = _resolve_hostaddr_via_doh(host_str)
            if resolved_ip:
                cparams["hostaddr"] = resolved_ip


def _build_engine():
    """
    Build the SQLAlchemy engine only if DATABASE_URL is configured.
    Returns None if DATABASE_URL is not set (prevents startup crash during
    scaffolding or test runs that don't need a real DB).
    """
    if not settings.is_database_configured:
        return None

    eng = create_engine(
        settings.database_url,
        # Neon PostgreSQL serverless connections can be recycled frequently.
        pool_pre_ping=True,        # Verifies connection health before use
        pool_size=5,               # Small pool — suitable for serverless Neon
        max_overflow=10,
        pool_recycle=300,          # Recycle connections every 5 minutes
        echo=settings.app_debug,   # Log SQL in development; set False in production
        connect_args={
            # Neon enforces SSL; redundant if already in connection string
            # but safe to declare explicitly.
            "connect_timeout": 10,
        },
    )
    _attach_dns_fallback(eng)
    return eng


# Engine — None if DATABASE_URL is not configured.
engine = _build_engine()

# Session factory — bound to engine if available.
SessionLocal: sessionmaker | None = (
    sessionmaker(autocommit=False, autoflush=False, bind=engine)
    if engine is not None
    else None
)


def get_db() -> Generator[Session, None, None]:
    """
    FastAPI dependency that yields a database session.

    Raises RuntimeError if DATABASE_URL is not configured so that
    routes that require a database fail early with a clear error
    rather than a cryptic AttributeError.
    """
    if SessionLocal is None:
        raise RuntimeError(
            "DATABASE_URL is not configured. "
            "Set DATABASE_URL in backend/.env before starting the server."
        )
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()


def check_database_connection() -> dict:
    """
    Performs a lightweight health check against the database.

    Returns a dict with:
      - connected: bool
      - pg_version: str | None
      - pgvector_version: str | None
      - error: str | None (non-sensitive message only)

    Never exposes the DATABASE_URL or credentials in the return value.
    """
    if engine is None:
        return {
            "connected": False,
            "pg_version": None,
            "pgvector_version": None,
            "error": "DATABASE_URL is not configured.",
        }

    try:
        with engine.connect() as conn:
            pg_version_row = conn.execute(text("SELECT version()")).scalar()
            # pgvector availability — check if the extension is installed
            pgvector_row = conn.execute(
                text(
                    "SELECT extversion FROM pg_extension "
                    "WHERE extname = 'vector'"
                )
            ).scalar()

        return {
            "connected": True,
            "pg_version": str(pg_version_row) if pg_version_row else None,
            "pgvector_version": str(pgvector_row) if pgvector_row else None,
            "error": None,
        }
    except Exception as exc:
        # Return a safe, non-credential-exposing error message.
        return {
            "connected": False,
            "pg_version": None,
            "pgvector_version": None,
            "error": f"Database connection failed: {type(exc).__name__}",
        }
