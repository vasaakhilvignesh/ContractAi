"""
ContractIQ — Audit Event Pydantic Schemas

Read-only schemas for querying the append-only audit_events table.
"""

import uuid
from datetime import datetime
from typing import Optional

from pydantic import BaseModel, ConfigDict, Field


class AuditEventResponse(BaseModel):
    """Single immutable audit event record."""

    model_config = ConfigDict(from_attributes=True)

    id: uuid.UUID
    user_id: Optional[uuid.UUID] = None
    actor: str
    event_type: str
    entity_type: Optional[str] = None
    entity_id: Optional[str] = None
    contract_id: Optional[uuid.UUID] = None
    details: Optional[str] = None
    ip_address: Optional[str] = None
    created_at: datetime


class AuditEventListResponse(BaseModel):
    """Paginated list of audit events scoped to the requesting user."""

    items: list[AuditEventResponse] = Field(default_factory=list)
    total: int = Field(ge=0)
    limit: int = Field(ge=1)
    offset: int = Field(ge=0)
