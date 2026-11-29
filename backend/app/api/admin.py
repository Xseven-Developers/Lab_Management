import json
import os
import uuid
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.session import get_db
from datetime import datetime, date
from app.db.models import (
    User, Role, RolePermission, Location, WorkflowRule, NumberingSetting,
    PrintTemplate, RegistrationFieldSetting, AuditLog, Laboratory, WhatsAppTemplate
)
from app.core.security import get_current_user, hash_password
from app.core.permissions import MENU_CATALOG
from app.services.audit import write_audit

router = APIRouter(prefix="/admin", tags=["Admin & Settings"])


def require_admin(user: User = Depends(get_current_user)) -> User:
    if not user.role or user.role.code not in ("super", "tadmin"):
        raise HTTPException(status_code=403, detail="Administrator privileges required")
    return user


@router.get("/locations")
def list_locations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    from app.db.models import Invoice
    locs = db.query(Location).filter(Location.lab_id == user.lab_id).all()
    out = []
    for l in locs:
        outstanding = sum(
            float(inv.balance)
            for inv in db.query(Invoice).filter(Invoice.lab_id == user.lab_id, Invoice.location_id == l.id).all()
        )
        out.append({
            "id": l.id,
            "name": l.name,
            "code": l.code,
            "type": l.type,
            "payment_type": l.payment_type,
            "is_main": l.is_main,
            "is_active": l.is_active,
            "security_amount": float(l.security_amount) if l.security_amount is not None else None,
            "outstanding": outstanding,
        })
    return out


class LocationSecurityUpdate(BaseModel):
    security_amount: Optional[float] = None
    is_active: Optional[bool] = None
    payment_type: Optional[str] = None


@router.patch("/locations/{location_id}")
def update_location_security(
    location_id: int,
    payload: LocationSecurityUpdate,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    from decimal import Decimal
    loc = db.query(Location).filter(Location.id == location_id, Location.lab_id == user.lab_id).first()
    if not loc:
        raise HTTPException(status_code=404, detail="Location not found")
    loc.security_amount = Decimal(str(payload.security_amount)) if payload.security_amount is not None else None
    if payload.is_active is not None:
        loc.is_active = payload.is_active
    if payload.payment_type is not None:
        loc.payment_type = payload.payment_type
    write_audit(db, user, "UPDATE_LOCATION_SECURITY", "location", loc.code, new_value=f"payment_type={loc.payment_type}, security={loc.security_amount}, active={loc.is_active}")
    db.commit()
    return {"id": loc.id, "security_amount": float(loc.security_amount) if loc.security_amount is not None else None, "is_active": loc.is_active}


class LocationCreate(BaseModel):
    name: str
    code: str
    type: str = "Lab-Owned Collection Center"
    payment_type: str = "Cash at Center"


@router.post("/locations")
def create_location(payload: LocationCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    loc = Location(
        lab_id=user.lab_id,
        name=payload.name.strip(),
        code=payload.code.strip().upper(),
        type=payload.type,
        payment_type=payload.payment_type,
    )
    db.add(loc)
    write_audit(db, user, "CREATE_LOCATION", "location", loc.code)
    db.commit()
    db.refresh(loc)
    return {"id": loc.id, "code": loc.code}


@router.get("/users")
def list_users(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    users = db.query(User).filter(User.lab_id == user.lab_id).all()
    return [
        {
            "id": u.id,
            "username": u.username,
            "full_name": u.full_name,
            "role_id": u.role_id,
            "role_name": u.role.name if u.role else "",
            "role_code": u.role.code if u.role else "",
            "location_id": u.location_id,
            "location_name": u.location.name if u.location else "All Centers",
            "is_active": u.is_active,
            "last_login_at": u.last_login_at.isoformat() if u.last_login_at else None,
        }
        for u in users
    ]


class UserCreate(BaseModel):
    username: str
    password: str
    full_name: str
    role_id: int
    location_id: Optional[int] = None


@router.post("/users")
def create_user(payload: UserCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    if db.query(User).filter(User.lab_id == user.lab_id, User.username == payload.username.strip()).first():
        raise HTTPException(status_code=400, detail="Username already exists")
    new_u = User(
        lab_id=user.lab_id,
        username=payload.username.strip(),
        password_hash=hash_password(payload.password),
        full_name=payload.full_name.strip(),
        role_id=payload.role_id,
        location_id=payload.location_id,
        is_active=True,
    )
    db.add(new_u)
    write_audit(db, user, "CREATE_USER", "user", new_u.username)
    db.commit()
    db.refresh(new_u)
    return {"id": new_u.id, "username": new_u.username}


@router.post("/users/{target_user_id}/toggle-active")
def toggle_user_active(target_user_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    u = db.query(User).filter(User.id == target_user_id, User.lab_id == user.lab_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    if u.id == user.id:
        raise HTTPException(status_code=400, detail="Cannot deactivate your own active session")
    u.is_active = not u.is_active
    write_audit(db, user, "TOGGLE_USER_ACTIVE", "user", u.username, new_value=str(u.is_active))
    db.commit()
    return {"id": u.id, "is_active": u.is_active}


class ResetPasswordIn(BaseModel):
    new_password: str


@router.post("/users/{target_user_id}/reset-password")
def reset_user_password(
    target_user_id: int,
    payload: ResetPasswordIn,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    u = db.query(User).filter(User.id == target_user_id, User.lab_id == user.lab_id).first()
    if not u:
        raise HTTPException(status_code=404, detail="User not found")
    u.password_hash = hash_password(payload.new_password)
    write_audit(db, user, "RESET_USER_PASSWORD", "user", u.username)
    db.commit()
    return {"reset": True}


@router.get("/roles")
def list_roles(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    roles = db.query(Role).filter(Role.lab_id == user.lab_id).all()
    out = []
    for r in roles:
        perms = db.query(RolePermission).filter(RolePermission.role_id == r.id, RolePermission.allowed == True).all()
        sub_map = {}
        actions = {}
        for p in perms:
            if p.menu_key == "_actions":
                actions[p.action] = True
            else:
                sub_map.setdefault(p.menu_key, []).append(p.submenu_key)
        out.append({
            "id": r.id,
            "name": r.name,
            "code": r.code,
            "permissions": sub_map,
            "actions": actions,
        })
    return {"roles": out, "catalog": MENU_CATALOG}


class RolePermissionsUpdate(BaseModel):
    permissions: dict  # {menu_key: [submenu_key, ...]}
    actions: dict = {}  # {action_name: bool}


@router.put("/roles/{role_id}/permissions")
def update_role_permissions(
    role_id: int,
    payload: RolePermissionsUpdate,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    role = db.query(Role).filter(Role.id == role_id, Role.lab_id == user.lab_id).first()
    if not role:
        raise HTTPException(status_code=404, detail="Role not found")
    db.query(RolePermission).filter(RolePermission.role_id == role.id).delete()
    for menu_key, subs in payload.permissions.items():
        for sub_key in subs:
            db.add(RolePermission(role_id=role.id, menu_key=menu_key, submenu_key=sub_key, action="view", allowed=True))
    for act_key, allowed in payload.actions.items():
        if allowed:
            db.add(RolePermission(role_id=role.id, menu_key="_actions", submenu_key="_actions", action=act_key, allowed=True))
    write_audit(db, user, "UPDATE_ROLE_PERMISSIONS", "role", role.name)
    db.commit()
    return {"updated": True}


@router.get("/workflow-rules")
def get_workflow_rules(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return [
        {"id": r.id, "rule_key": r.rule_key, "label": r.label, "enabled": r.enabled}
        for r in db.query(WorkflowRule).filter(WorkflowRule.lab_id == user.lab_id).all()
    ]


@router.put("/workflow-rules/{rule_id}")
def toggle_workflow_rule(rule_id: int, enabled: bool = Query(...), user: User = Depends(require_admin), db: Session = Depends(get_db)):
    r = db.query(WorkflowRule).filter(WorkflowRule.id == rule_id, WorkflowRule.lab_id == user.lab_id).first()
    if not r:
        raise HTTPException(status_code=404, detail="Rule not found")
    r.enabled = enabled
    write_audit(db, user, "TOGGLE_WORKFLOW_RULE", "workflow_rule", r.rule_key, new_value=str(enabled))
    db.commit()
    return {"id": r.id, "enabled": r.enabled}


class WorkflowRuleCreate(BaseModel):
    rule_key: str
    label: str
    enabled: bool = True


@router.post("/workflow-rules")
def create_workflow_rule(payload: WorkflowRuleCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role.code not in ("super", "tadmin"):
        raise HTTPException(status_code=403, detail="Super Admin only")
    key = payload.rule_key.strip().lower().replace(" ", "_")
    if db.query(WorkflowRule).filter(WorkflowRule.lab_id == user.lab_id, WorkflowRule.rule_key == key).first():
        raise HTTPException(status_code=400, detail="Rule key already exists")
    r = WorkflowRule(lab_id=user.lab_id, rule_key=key, label=payload.label.strip(), enabled=payload.enabled)
    db.add(r)
    write_audit(db, user, "CREATE_WORKFLOW_RULE", "workflow_rule", key, new_value=payload.label)
    db.commit()
    db.refresh(r)
    return {"id": r.id, "rule_key": r.rule_key, "label": r.label, "enabled": r.enabled}


DEFAULT_WA_TEMPLATES = [
    ("invoice", "Invoice / Registration Receipt", "Dear {patient_name}, your lab registration {lab_number} is confirmed. Total: Rs {total}, Paid: Rs {paid}, Balance: Rs {balance}."),
    ("sample_received", "Sample Received at Lab", "Dear {patient_name}, your sample for {lab_number} ({tests}) has been received at the laboratory."),
    ("report_complete", "Report Complete / Ready", "Dear {patient_name}, your report {report_number} for {lab_number} is ready. You may collect or view it online."),
    ("critical_alert", "Critical Result Alert", "URGENT: Critical value detected for {patient_name} ({lab_number}) in {parameter}: {value}. Please contact the lab immediately."),
]


@router.get("/whatsapp-templates")
def get_whatsapp_templates(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    existing = {t.event_key: t for t in db.query(WhatsAppTemplate).filter(WhatsAppTemplate.lab_id == user.lab_id).all()}
    if not existing:
        for ek, title, msg in DEFAULT_WA_TEMPLATES:
            t = WhatsAppTemplate(lab_id=user.lab_id, event_key=ek, title=title, message_text=msg, is_active=True)
            db.add(t)
            existing[ek] = t
        db.commit()
    return [
        {"event_key": t.event_key, "title": t.title, "message_text": t.message_text, "is_active": t.is_active}
        for t in existing.values()
    ]


class WATemplateUpdate(BaseModel):
    message_text: str
    is_active: bool = True


@router.put("/whatsapp-templates/{event_key}")
def update_whatsapp_template(event_key: str, payload: WATemplateUpdate, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    t = db.query(WhatsAppTemplate).filter(WhatsAppTemplate.lab_id == user.lab_id, WhatsAppTemplate.event_key == event_key).first()
    if not t:
        t = WhatsAppTemplate(lab_id=user.lab_id, event_key=event_key, title=event_key.replace("_", " ").title(), message_text=payload.message_text, is_active=payload.is_active)
        db.add(t)
    else:
        t.message_text = payload.message_text
        t.is_active = payload.is_active
    write_audit(db, user, "UPDATE_WHATSAPP_TEMPLATE", "whatsapp_template", event_key)
    db.commit()
    return {"updated": True}


@router.get("/numbering")
def get_numbering(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return [
        {"id": n.id, "kind": n.kind, "prefix": n.prefix, "frequency": n.frequency, "next_value": n.next_value}
        for n in db.query(NumberingSetting).filter(NumberingSetting.lab_id == user.lab_id).all()
    ]


class NumberingUpdate(BaseModel):
    prefix: str
    frequency: str = "Daily"
    next_value: int


@router.put("/numbering/{setting_id}")
def update_numbering(
    setting_id: int,
    payload: NumberingUpdate,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    n = db.query(NumberingSetting).filter(NumberingSetting.id == setting_id, NumberingSetting.lab_id == user.lab_id).first()
    if not n:
        raise HTTPException(status_code=404, detail="Numbering setting not found")
    n.prefix = payload.prefix.strip()
    n.frequency = payload.frequency
    n.next_value = payload.next_value
    write_audit(db, user, "UPDATE_NUMBERING", "numbering", n.kind, new_value=f"{n.prefix}{n.next_value} ({n.frequency})")
    db.commit()
    return {"id": n.id, "prefix": n.prefix, "frequency": n.frequency, "next_value": n.next_value}


@router.get("/registration-fields")
def get_reg_fields(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return [
        {"id": f.id, "field_key": f.field_key, "label": f.label, "visibility": f.visibility, "sort_order": f.sort_order}
        for f in db.query(RegistrationFieldSetting)
        .filter(RegistrationFieldSetting.lab_id == user.lab_id)
        .order_by(RegistrationFieldSetting.sort_order.asc(), RegistrationFieldSetting.id.asc())
        .all()
    ]


class ReorderFieldsIn(BaseModel):
    ordered_ids: List[int]


@router.put("/registration-fields/reorder")
def reorder_reg_fields(payload: ReorderFieldsIn, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    for idx, fid in enumerate(payload.ordered_ids, start=1):
        f = db.query(RegistrationFieldSetting).filter(RegistrationFieldSetting.id == fid, RegistrationFieldSetting.lab_id == user.lab_id).first()
        if f:
            f.sort_order = idx
    write_audit(db, user, "REORDER_REG_FIELDS", "registration_field_settings", "order")
    db.commit()
    return {"reordered": True}


@router.put("/registration-fields/{field_id}")
def update_reg_field(field_id: int, visibility: str = Query(...), user: User = Depends(require_admin), db: Session = Depends(get_db)):
    f = db.query(RegistrationFieldSetting).filter(RegistrationFieldSetting.id == field_id, RegistrationFieldSetting.lab_id == user.lab_id).first()
    if not f:
        raise HTTPException(status_code=404, detail="Field not found")
    f.visibility = visibility
    db.commit()
    return {"id": f.id, "visibility": f.visibility}


@router.get("/print-templates")
def list_print_templates(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return [
        {
            "id": t.id,
            "name": t.name,
            "location_id": t.location_id,
            "format": t.format,
            "header_layout": t.header_layout,
            "config_json": t.config_json,
            "is_default": t.is_default,
        }
        for t in db.query(PrintTemplate).filter(PrintTemplate.lab_id == user.lab_id).all()
    ]


class TemplateCreate(BaseModel):
    name: str
    location_id: Optional[int] = None
    format: str = "A4"
    header_layout: str = "50-50"
    config_json: str = "{}"


@router.post("/print-templates")
def create_print_template(payload: TemplateCreate, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    tpl = PrintTemplate(
        lab_id=user.lab_id,
        location_id=payload.location_id,
        name=payload.name.strip(),
        format=payload.format,
        header_layout=payload.header_layout,
        config_json=payload.config_json or "{}",
        is_default=False,
    )
    db.add(tpl)
    db.commit()
    db.refresh(tpl)
    return {"id": tpl.id, "name": tpl.name}


class TemplateUpdate(BaseModel):
    name: Optional[str] = None
    location_id: Optional[int] = None
    format: Optional[str] = None
    header_layout: Optional[str] = None
    config_json: Optional[str] = None


@router.put("/print-templates/{template_id}")
def update_print_template(
    template_id: int,
    payload: TemplateUpdate,
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    tpl = db.query(PrintTemplate).filter(PrintTemplate.id == template_id, PrintTemplate.lab_id == user.lab_id).first()
    if not tpl:
        raise HTTPException(status_code=404, detail="Template not found")
    if payload.name:
        tpl.name = payload.name.strip()
    if payload.location_id is not None:
        tpl.location_id = payload.location_id if payload.location_id > 0 else None
    if payload.format:
        tpl.format = payload.format
    if payload.header_layout:
        tpl.header_layout = payload.header_layout
    if payload.config_json:
        tpl.config_json = payload.config_json
    write_audit(db, user, "UPDATE_PRINT_TEMPLATE", "print_template", tpl.id)
    db.commit()
    return {"updated": True}


@router.delete("/print-templates/{template_id}")
def delete_print_template(template_id: int, user: User = Depends(require_admin), db: Session = Depends(get_db)):
    tpl = db.query(PrintTemplate).filter(PrintTemplate.id == template_id, PrintTemplate.lab_id == user.lab_id).first()
    if not tpl:
        raise HTTPException(status_code=404, detail="Template not found")
    db.delete(tpl)
    write_audit(db, user, "DELETE_PRINT_TEMPLATE", "print_template", template_id)
    db.commit()
    return {"deleted": True}


@router.post("/print-templates/{template_id}/images")
async def upload_template_logo(
    template_id: int,
    slot: str = Query("lab_logo"),
    file: UploadFile = File(...),
    user: User = Depends(require_admin),
    db: Session = Depends(get_db),
):
    tpl = db.query(PrintTemplate).filter(PrintTemplate.id == template_id, PrintTemplate.lab_id == user.lab_id).first()
    if not tpl:
        raise HTTPException(status_code=404, detail="Template not found")
    ext = os.path.splitext(file.filename or "logo.png")[1].lower()
    if ext not in (".png", ".jpg", ".jpeg", ".webp", ".svg"):
        raise HTTPException(status_code=400, detail="Unsupported image format (use PNG, JPG, WEBP, SVG)")
    os.makedirs("uploads/logos", exist_ok=True)
    fname = f"tpl_{tpl.id}_{slot}_{uuid.uuid4().hex[:8]}{ext}"
    fpath = os.path.join("uploads", "logos", fname)
    with open(fpath, "wb") as f:
        f.write(await file.read())
    url = f"/uploads/logos/{fname}"
    cfg = json.loads(tpl.config_json or "{}")
    logos = cfg.get("logos", {})
    logos[slot] = url
    cfg["logos"] = logos
    tpl.config_json = json.dumps(cfg)
    write_audit(db, user, "UPLOAD_TEMPLATE_LOGO", "print_template", tpl.id, new_value=f"{slot}={url}")
    db.commit()
    return {"url": url, "slot": slot, "config_json": tpl.config_json}


@router.get("/audit-logs")
def list_audit_logs(
    role_name: Optional[str] = Query(None),
    user_id: Optional[int] = Query(None),
    location_id: Optional[int] = Query(None),
    action: Optional[str] = Query(None),
    from_date: Optional[str] = Query(None),
    to_date: Optional[str] = Query(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(AuditLog).filter(AuditLog.lab_id == user.lab_id)
    if role_name:
        q = q.filter(AuditLog.role_name.ilike(f"%{role_name}%"))
    if user_id:
        q = q.filter(AuditLog.user_id == user_id)
    if location_id:
        q = q.filter(AuditLog.location_id == location_id)
    if action:
        q = q.filter(AuditLog.action.ilike(f"%{action}%"))
    if from_date:
        q = q.filter(AuditLog.at >= datetime.combine(date.fromisoformat(from_date), datetime.min.time()))
    if to_date:
        q = q.filter(AuditLog.at <= datetime.combine(date.fromisoformat(to_date), datetime.max.time()))
    rows = q.order_by(AuditLog.at.desc()).limit(250).all()
    locs = {l.id: l.name for l in db.query(Location).filter(Location.lab_id == user.lab_id).all()}
    return [
        {
            "id": a.id,
            "user_id": a.user_id,
            "username": a.user.username if a.user else "System",
            "role_name": a.role_name,
            "location_id": a.location_id,
            "location_name": locs.get(a.location_id, "Main / All"),
            "action": a.action,
            "entity": a.entity,
            "entity_id": a.entity_id,
            "old_value": a.old_value,
            "new_value": a.new_value,
            "at": a.at.isoformat(),
        }
        for a in rows
    ]


@router.get("/platform/laboratories")
def list_platform_labs(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if user.role.code != "tadmin":
        raise HTTPException(status_code=403, detail="Technical Admin access only")
    labs = db.query(Laboratory).all()
    return [
        {
            "id": l.id,
            "name": l.name,
            "code": l.code,
            "status": l.status,
            "subscription_plan": l.subscription_plan,
        }
        for l in labs
    ]
