from typing import Optional
from sqlalchemy.orm import Session
from app.db.models import AuditLog, User


def write_audit(
    db: Session,
    user: Optional[User],
    action: str,
    entity: str,
    entity_id: Optional[str] = None,
    patient_id: Optional[int] = None,
    old_value: Optional[str] = None,
    new_value: Optional[str] = None,
    ip: Optional[str] = None,
):
    log = AuditLog(
        lab_id=user.lab_id if user else None,
        user_id=user.id if user else None,
        role_name=user.role.name if (user and user.role) else None,
        action=action,
        entity=entity,
        entity_id=str(entity_id) if entity_id is not None else None,
        patient_id=patient_id,
        old_value=old_value,
        new_value=new_value,
        ip=ip or "127.0.0.1",
        device="Web",
    )
    db.add(log)
