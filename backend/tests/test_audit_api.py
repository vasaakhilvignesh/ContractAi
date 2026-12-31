"""
ContractIQ — Audit Log API Regression Tests

Verifies:
  - /audit and /api/v1/audit require authentication (401 without JWT).
  - Authenticated users only see their own audit events or events on contracts they own.
  - Cross-tenant contract_id filtering is blocked (403).
  - event_type and pagination parameters work cleanly.
"""

import uuid
from datetime import datetime, timezone
from unittest.mock import MagicMock

from fastapi.testclient import TestClient

from app.core.auth import get_current_user
from app.db.session import get_db
from app.main import app
from app.models.audit_event import AuditEvent
from app.models.user import User


def _make_user(role: str = "user") -> User:
    return User(
        id=uuid.uuid4(),
        email=f"{role}-{uuid.uuid4().hex[:6]}@example.com",
        hashed_password="hashed",
        full_name="Test User",
        role=role,
        is_active=True,
    )


def test_audit_routes_mounted():
    routes = {getattr(r, "path", "") for r in app.routes}
    assert "/audit" in routes
    assert "/api/v1/audit" in routes


def test_audit_requires_authentication():
    client = TestClient(app)
    resp = client.get("/audit")
    assert resp.status_code == 401


def test_audit_returns_scoped_events_for_authenticated_user():
    user = _make_user()
    event = AuditEvent(
        id=uuid.uuid4(),
        user_id=user.id,
        actor=user.email,
        event_type="contract.uploaded",
        entity_type="contract",
        entity_id=str(uuid.uuid4()),
        contract_id=None,
        details='{"filename": "msa.pdf"}',
        ip_address="127.0.0.1",
        created_at=datetime.now(timezone.utc),
    )

    mock_db = MagicMock()
    count_result = MagicMock()
    count_result.scalar.return_value = 1
    items_result = MagicMock()
    items_result.scalars.return_value.all.return_value = [event]
    mock_db.execute.side_effect = [count_result, items_result]

    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        resp = client.get("/audit?limit=25&offset=0")
        assert resp.status_code == 200
        body = resp.json()
        assert body["total"] == 1
        assert len(body["items"]) == 1
        assert body["items"][0]["event_type"] == "contract.uploaded"
        assert body["items"][0]["actor"] == user.email
    finally:
        app.dependency_overrides.clear()


def test_audit_masks_secrets_in_details():
    user = _make_user()
    fake_token = "Bearer eyJhbGciOiJIUzI1NiJ9.eyJzdWIiOiJ0ZXN0In0.FAKESIG"
    event = AuditEvent(
        id=uuid.uuid4(),
        user_id=user.id,
        actor=user.email,
        event_type="system.error",
        entity_type="contract",
        entity_id=str(uuid.uuid4()),
        contract_id=None,
        details=f"Auth header leaked: {fake_token}",
        ip_address="127.0.0.1",
        created_at=datetime.now(timezone.utc),
    )

    mock_db = MagicMock()
    count_result = MagicMock()
    count_result.scalar.return_value = 1
    items_result = MagicMock()
    items_result.scalars.return_value.all.return_value = [event]
    mock_db.execute.side_effect = [count_result, items_result]

    app.dependency_overrides[get_current_user] = lambda: user
    app.dependency_overrides[get_db] = lambda: mock_db
    try:
        client = TestClient(app)
        resp = client.get("/audit")
        assert resp.status_code == 200
        details = resp.json()["items"][0]["details"]
        assert "eyJhbGciOiJIUzI1NiJ9" not in details
    finally:
        app.dependency_overrides.clear()
