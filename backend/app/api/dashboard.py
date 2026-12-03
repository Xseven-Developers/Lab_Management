from datetime import datetime, date, timedelta
from typing import Optional
from fastapi import APIRouter, Depends, Query
from sqlalchemy.orm import Session
from sqlalchemy import func
from app.db.session import get_db
from app.db.models import (
    User, Patient, Registration, RegistrationTest, Sample, Invoice,
    Payment, CriticalResult, Result, StockBatch, Location, QCRun
)
from app.core.security import get_current_user, resolve_location_scope

router = APIRouter(prefix="/dashboard", tags=["Dashboard"])


@router.get("/overview")
def dashboard_overview(
    location_id: Optional[int] = Query(None),
    period: str = Query("week"),  # today | week | month | custom | all
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scope_loc = resolve_location_scope(user, location_id)
    today_start = datetime.combine(date.today(), datetime.min.time())
    period_end = datetime.combine(date.today(), datetime.max.time())
    if date_from or date_to:
        period_start = datetime.strptime(date_from, "%Y-%m-%d") if date_from else datetime(2000, 1, 1)
        period_end = datetime.combine(datetime.strptime(date_to, "%Y-%m-%d").date(), datetime.max.time()) if date_to else period_end
        trend_days = max(1, min(31, (period_end.date() - period_start.date()).days + 1))
    elif period == "today":
        period_start = today_start
        trend_days = 7
    elif period == "month":
        period_start = datetime.combine(date.today() - timedelta(days=29), datetime.min.time())
        trend_days = 12
    elif period in ("all", "custom"):
        period_start = datetime(2000, 1, 1)
        trend_days = 14
    else:
        period_start = datetime.combine(date.today() - timedelta(days=6), datetime.min.time())
        trend_days = 7

    p_q = db.query(Patient).filter(Patient.lab_id == user.lab_id, Patient.deleted_at.is_(None))
    r_q = db.query(Registration).filter(Registration.lab_id == user.lab_id)
    s_q = db.query(Sample).filter(Sample.lab_id == user.lab_id)
    i_q = db.query(Invoice).filter(Invoice.lab_id == user.lab_id)
    pay_q = db.query(Payment).filter(Payment.lab_id == user.lab_id, Payment.deleted_at.is_(None))
    sb_q = db.query(StockBatch).filter(StockBatch.lab_id == user.lab_id)

    if scope_loc:
        p_q = p_q.filter(Patient.location_id == scope_loc)
        r_q = r_q.filter(Registration.location_id == scope_loc)
        s_q = s_q.filter(Sample.location_id == scope_loc)
        i_q = i_q.filter(Invoice.location_id == scope_loc)
        pay_q = pay_q.filter(Payment.location_id == scope_loc)
        sb_q = sb_q.filter(StockBatch.location_id == scope_loc)

    total_patients = p_q.filter(Patient.created_at >= period_start, Patient.created_at <= period_end).count() if hasattr(Patient, "created_at") else p_q.count()
    todays_regs = r_q.filter(Registration.registered_at >= period_start, Registration.registered_at <= period_end).count()
    pending_samples = s_q.filter(Sample.status.in_(["Pending", "Collected"])).count()

    rt_q = db.query(RegistrationTest).join(Registration).filter(Registration.lab_id == user.lab_id)
    if scope_loc:
        rt_q = rt_q.filter(Registration.location_id == scope_loc)
    pending_results = rt_q.filter(RegistrationTest.status.in_(["Pending", "In Progress", "Returned"])).count()
    pending_approvals = rt_q.filter(RegistrationTest.status.in_(["Saved", "Verified"])).all()

    crit_q = (
        db.query(CriticalResult)
        .join(Result)
        .join(RegistrationTest)
        .join(Registration)
        .filter(CriticalResult.lab_id == user.lab_id)
    )
    if scope_loc:
        crit_q = crit_q.filter(Registration.location_id == scope_loc)
    crit_list = crit_q.order_by(CriticalResult.id.desc()).limit(5).all()

    period_pays = pay_q.filter(Payment.paid_at >= period_start, Payment.paid_at <= period_end).all()
    revenue_total = float(sum(float(p.amount) for p in period_pays))
    outstanding_total = float(sum(float(inv.balance) for inv in i_q.filter(Invoice.issued_at >= period_start, Invoice.issued_at <= period_end).all()))
    stock_alerts = sb_q.filter(
        (StockBatch.qty_available <= 10) | (StockBatch.expiry_date <= date.today() + timedelta(days=45))
    ).count()

    # Trend series
    trend = []
    if period == "today":
        for h_idx in range(6):
            h_start = datetime.combine(date.today(), datetime.min.time()) + timedelta(hours=h_idx * 4)
            h_end = h_start + timedelta(hours=4)
            slot_rev = sum(
                float(p.amount) for p in pay_q.filter(Payment.paid_at >= h_start, Payment.paid_at < h_end).all()
            )
            slot_cnt = r_q.filter(Registration.registered_at >= h_start, Registration.registered_at < h_end).count()
            trend.append({"label": h_start.strftime("%I %p").lstrip("0"), "revenue": slot_rev, "registrations": slot_cnt})
    else:
        anchor_day = period_end.date() if (date_from or date_to) else date.today()
        for i in range(trend_days - 1, -1, -1):
            d = anchor_day - timedelta(days=i)
            d_start = datetime.combine(d, datetime.min.time())
            d_end = datetime.combine(d, datetime.max.time())
            day_rev = sum(
                float(p.amount) for p in pay_q.filter(Payment.paid_at >= d_start, Payment.paid_at <= d_end).all()
            )
            day_cnt = r_q.filter(Registration.registered_at >= d_start, Registration.registered_at <= d_end).count()
            trend.append({"label": d.strftime("%d %b"), "revenue": day_rev, "registrations": day_cnt})

    # Center payment bars (Received / Approved / Remaining) scoped to period
    locs = db.query(Location).filter(Location.lab_id == user.lab_id, Location.is_active == True)
    if scope_loc:
        locs = locs.filter(Location.id == scope_loc)
    center_payments = []
    for loc in locs.all():
        loc_invs = db.query(Invoice).filter(
            Invoice.lab_id == user.lab_id, Invoice.location_id == loc.id, Invoice.issued_at >= period_start, Invoice.issued_at <= period_end
        ).all()
        loc_pays = db.query(Payment).filter(
            Payment.lab_id == user.lab_id,
            Payment.location_id == loc.id,
            Payment.deleted_at.is_(None),
            Payment.paid_at >= period_start,
            Payment.paid_at <= period_end,
        ).all()
        received = sum(float(p.amount) for p in loc_pays if p.approval_status == "Received")
        approved = sum(float(p.amount) for p in loc_pays if p.approval_status == "Approved")
        remaining = sum(float(inv.balance) for inv in loc_invs)
        center_payments.append({
            "location_id": loc.id,
            "center": loc.name,
            "code": loc.code,
            "received": received,
            "approved": approved,
            "remaining": remaining,
            "count": len(loc_pays),
        })

    # Recent registrations
    recent_regs = r_q.order_by(Registration.registered_at.desc()).limit(6).all()

    return {
        "kpis": {
            "total_patients": total_patients,
            "todays_registrations": todays_regs,
            "pending_samples": pending_samples,
            "pending_results": pending_results,
            "critical_results": len(crit_list),
            "revenue_today": revenue_total,
            "outstanding_payments": outstanding_total,
            "stock_alerts": stock_alerts,
        },
        "trend": trend,
        "center_payments": center_payments,
        "critical_alerts": [
            {
                "id": c.id,
                "patient_name": c.result.registration_test.registration.patient.name if c.result else "",
                "lab_number": c.result.registration_test.registration.lab_number if c.result else "",
                "test_name": c.result.registration_test.test.name if c.result else "",
                "parameter": c.result.parameter.name if c.result else "",
                "value": c.result.value_text if c.result else "",
                "flag": c.result.flag if c.result else "",
                "notified": bool(c.notified_at),
            }
            for c in crit_list
        ],
        "pending_approvals": [
            {
                "registration_id": rt.registration_id,
                "registration_test_id": rt.id,
                "lab_number": rt.registration.lab_number,
                "patient_name": rt.registration.patient.name,
                "test_name": rt.test.name,
                "status": rt.status,
                "priority": rt.registration.priority,
            }
            for rt in pending_approvals[:6]
        ],
        "recent_registrations": [
            {
                "id": r.id,
                "lab_number": r.lab_number,
                "mr_number": r.patient.mr_number,
                "patient_name": r.patient.name,
                "center": r.location.name if r.location else "",
                "priority": r.priority,
                "status": r.status,
                "registered_at": r.registered_at.isoformat(),
            }
            for r in recent_regs
        ],
    }
