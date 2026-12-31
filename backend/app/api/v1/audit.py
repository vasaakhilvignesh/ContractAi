"""
ContractIQ — Audit Log REST API Router

Provides authenticated, tenant-scoped read access to the append-only
audit_events table. Existing records are immutable and never modified
or deleted through this API.

Endpoints:
  - GET /audit
  - GET /api/v1/audit
"""

import uuid
from typing import Optional

from fastapi import APIRouter, Depends, Query, status
from sqlalchemy import func, or_, select
from sqlalchemy.orm import Session

from app.core.auth import get_current_user, verify_contract_access_by_id
from app.core.security import mask_secrets
from app.db.session import get_db
from app.models.audit_event import AuditEvent
from app.models.contract import Contract
from app.models.user import User
from app.schemas.audit import AuditEventListResponse, AuditEventResponse

router = APIRouter(prefix="/audit", tags=["Audit"])


@router.get(
    "",
    response_model=AuditEventListResponse,
    status_code=status.HTTP_200_OK,
    summary="List audit events accessible to the authenticated user",
    description=(
        "Returns immutable audit log records scoped strictly to the authenticated user: "
        "events initiated by the user or associated with contracts owned by the user."
    ),
)
def list_audit_events(
    event_type: Optional[str] = Query(
        default=None,
        max_length=100,
        description="Filter by exact or prefix event type (e.g. contract.uploaded).",
    ),
    contract_id: Optional[uuid.UUID] = Query(
        default=None,
        description="Filter events belonging to a specific contract UUID.",
    ),
    search: Optional[str] = Query(
        default=None,
        max_length=100,
        description="Case-insensitive filter across actor, event_type, entity_type, and entity_id.",
    ),
    limit: int = Query(default=50, ge=1, le=200),
    offset: int = Query(default=0, ge=0),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
) -> AuditEventListResponse:
    """List tenant-scoped audit events in reverse chronological order."""
    filters = []

    if contract_id is not None:
        # Enforce ownership check so users cannot enumerate another tenant's contract logs
        verify_contract_access_by_id(contract_id, current_user, db)
        filters.append(AuditEvent.contract_id == contract_id)
    elif current_user.role != "admin":
        owned_contract_ids = select(Contract.id).where(Contract.uploaded_by == current_user.id)
        filters.append(
            or_(
                AuditEvent.user_id == current_user.id,
                AuditEvent.contract_id.in_(owned_contract_ids),
            )
        )

    if event_type:
        cleaned_type = event_type.strip()
        if cleaned_type:
            filters.append(AuditEvent.event_type == cleaned_type)

    if search:
        pattern = f"%{search.strip()}%"
        if search.strip():
            filters.append(
                or_(
                    AuditEvent.actor.ilike(pattern),
                    AuditEvent.event_type.ilike(pattern),
                    AuditEvent.entity_type.ilike(pattern),
                    AuditEvent.entity_id.ilike(pattern),
                )
            )

    count_stmt = select(func.count(AuditEvent.id))
    items_stmt = select(AuditEvent).order_by(AuditEvent.created_at.desc())

    for condition in filters:
        count_stmt = count_stmt.where(condition)
        items_stmt = items_stmt.where(condition)

    total = db.execute(count_stmt).scalar() or 0
    rows = db.execute(items_stmt.offset(offset).limit(limit)).scalars().all()

    items = [
        AuditEventResponse(
            id=row.id,
            user_id=row.user_id,
            actor=row.actor,
            event_type=row.event_type,
            entity_type=row.entity_type,
            entity_id=row.entity_id,
            contract_id=row.contract_id,
            details=mask_secrets(row.details) if row.details else None,
            ip_address=row.ip_address,
            created_at=row.created_at,
        )
        for row in rows
    ]

    return AuditEventListResponse(
        items=items,
        total=total,
        limit=limit,
        offset=offset,
    )
