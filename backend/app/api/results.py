from datetime import datetime, date
from io import BytesIO
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy.orm import Session
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.graphics.barcode import code128
from app.db.session import get_db
from app.db.models import (
    User, Registration, RegistrationTest, TestParameter, Parameter,
    Result, ResultVersion, Verification, CriticalResult, Report,
    WorkflowRule, QCRun, QCLot, Sample, Patient
)
from app.core.security import get_current_user, resolve_location_scope
from app.core.permissions import require_action
from app.services.rules_engine import evaluate_flag
from app.services.audit import write_audit

router = APIRouter(tags=["Test Results & Reports"])


@router.get("/worklist")
def get_worklist(
    status: str = Query("Pending"),  # Pending | All | Verified | Approved | Released
    search: Optional[str] = Query(None),
    doctor_id: Optional[int] = Query(None),
    date_from: Optional[str] = Query(None),
    date_to: Optional[str] = Query(None),
    location_id: Optional[int] = Query(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scope_loc = resolve_location_scope(user, location_id)
    q = db.query(Registration).filter(Registration.lab_id == user.lab_id)
    if scope_loc:
        q = q.filter(Registration.location_id == scope_loc)
    if doctor_id:
        q = q.filter(Registration.doctor_id == doctor_id)
    if date_from:
        try:
            df = datetime.combine(date.fromisoformat(date_from), datetime.min.time())
            q = q.filter(Registration.registered_at >= df)
        except ValueError:
            pass
    if date_to:
        try:
            dt = datetime.combine(date.fromisoformat(date_to), datetime.max.time())
            q = q.filter(Registration.registered_at <= dt)
        except ValueError:
            pass

    regs = q.order_by(Registration.id.desc()).limit(200).all()
    out = []
    for r in regs:
        pat = r.patient
        if search:
            sq = search.lower().strip()
            barcodes = [s.barcode.lower() for s in db.query(Sample).filter(Sample.registration_id == r.id).all()]
            match = (
                sq in r.lab_number.lower()
                or sq in pat.mr_number.lower()
                or sq in pat.name.lower()
                or (pat.cnic and sq in pat.cnic.lower())
                or (pat.mobile and sq in pat.mobile.lower())
                or any(sq in bc for bc in barcodes)
            )
            if not match:
                continue

        test_statuses = [rt.status for rt in r.tests]
        if status == "Pending":
            if all(st in ("Approved", "Released") for st in test_statuses) and test_statuses:
                continue
        elif status != "All":
            if status not in test_statuses:
                continue

        has_crit = False
        max_tat = 4
        for rt in r.tests:
            if rt.test and rt.test.tat_hours:
                max_tat = max(max_tat, rt.test.tat_hours)
            for res in rt.results:
                if res.flag in ("CH", "CL"):
                    has_crit = True

        # Urgent priority halves the SLA window
        sla_hours = max(1, max_tat // 2) if r.priority == "Urgent" else max_tat
        elapsed_hrs = round((datetime.utcnow() - r.registered_at).total_seconds() / 3600.0, 1)
        all_done = all(rt.status in ("Verified", "Approved", "Completed") for rt in r.tests) if r.tests else False
        if all_done:
            sla_status = "Completed"
        elif elapsed_hrs > sla_hours:
            sla_status = "Overdue"
        elif elapsed_hrs >= sla_hours * 0.75:
            sla_status = "Due Soon"
        else:
            sla_status = "On Time"

        out.append({
            "registration_id": r.id,
            "lab_number": r.lab_number,
            "mr_number": pat.mr_number,
            "patient_name": pat.name,
            "age_years": pat.age_years,
            "gender": pat.gender,
            "doctor_name": r.doctor.name if r.doctor else "Walk-in",
            "priority": r.priority,
            "location_name": r.location.name if r.location else "",
            "registered_at": r.registered_at.isoformat(),
            "tat_hours": sla_hours,
            "elapsed_hours": elapsed_hrs,
            "sla_status": sla_status,
            "has_critical": has_crit,
            "tests": [
                {
                    "registration_test_id": rt.id,
                    "test_id": rt.test_id,
                    "test_code": rt.test.code,
                    "test_name": rt.test.name,
                    "status": rt.status,
                }
                for rt in r.tests
            ],
        })
    return out


@router.get("/results/{registration_id}")
def get_registration_results(
    registration_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scope_loc = resolve_location_scope(user, None)
    reg = db.query(Registration).filter(Registration.id == registration_id, Registration.lab_id == user.lab_id).first()
    if not reg or (scope_loc and reg.location_id != scope_loc):
        raise HTTPException(status_code=404, detail="Registration not found")

    pat = reg.patient
    rpt = db.query(Report).filter(Report.registration_id == reg.id).first()
    tests_out = []
    for rt in reg.tests:
        tps = (
            db.query(TestParameter)
            .filter(TestParameter.test_id == rt.test_id)
            .order_by(TestParameter.sort_order.asc())
            .all()
        )
        existing_map = {res.parameter_id: res for res in rt.results}
        params_out = []
        for tp in tps:
            p = tp.parameter
            res = existing_map.get(p.id)
            _, _, _, norm_text = evaluate_flag(db, p, "", pat.gender, pat.age_years)
            from app.db.models import ReferenceRange
            all_rr = db.query(ReferenceRange).filter(ReferenceRange.parameter_id == p.id).all()
            age_v = pat.age_years if pat.age_years is not None else 30
            rr = next((x for x in all_rr if x.sex.lower() == (pat.gender or "").lower() and x.age_from <= age_v <= x.age_to), None)
            if not rr:
                rr = next((x for x in all_rr if x.sex in ("All", "Any") and x.age_from <= age_v <= x.age_to), all_rr[0] if all_rr else None)
            params_out.append({
                "parameter_id": p.id,
                "code": p.code or f"P{tp.sort_order:02d}",
                "name": p.name,
                "group_header": p.group_header or "",
                "method": p.method or "",
                "unit": p.unit or "",
                "result_type": p.result_type,
                "decimals": p.decimals,
                "required_before_verify": p.required_before_verify,
                "dropdown_options": p.dropdown_options or "",
                "formula_expression": p.formula_expression or "",
                "default_note": p.default_note or "",
                "default_interpretation": p.default_interpretation or "",
                "normal_range_text": (res.normal_range_text if res and res.normal_range_text else norm_text) or "—",
                "normal_low": float(rr.normal_low) if rr and rr.normal_low is not None else None,
                "normal_high": float(rr.normal_high) if rr and rr.normal_high is not None else None,
                "critical_low": float(rr.critical_low) if rr and rr.critical_low is not None else None,
                "critical_high": float(rr.critical_high) if rr and rr.critical_high is not None else None,
                "value_text": res.value_text if res else "",
                "symbol": res.symbol if res else "",
                "flag": res.flag if res else None,
                "interpretation": (res.interpretation if res and res.interpretation else p.default_interpretation) or "",
                "entered_at": res.entered_at.isoformat() if res else None,
                **(lambda prev_row: {
                    "prev_value": prev_row.value_text if prev_row else None,
                    "delta_pct": (
                        round(((float(res.value_text) - float(prev_row.value_text)) / abs(float(prev_row.value_text))) * 100.0, 1)
                        if (res and prev_row and prev_row.value_text and res.value_text and prev_row.value_text.replace(".", "", 1).replace("-", "", 1).isdigit() and res.value_text.replace(".", "", 1).replace("-", "", 1).isdigit() and float(prev_row.value_text) != 0)
                        else None
                    ),
                    "delta_flag": (
                        abs((float(res.value_text) - float(prev_row.value_text)) / float(prev_row.value_text)) >= 0.25
                        if (res and prev_row and prev_row.value_text and res.value_text and prev_row.value_text.replace(".", "", 1).replace("-", "", 1).isdigit() and res.value_text.replace(".", "", 1).replace("-", "", 1).isdigit() and float(prev_row.value_text) != 0)
                        else False
                    ),
                })(
                    db.query(Result)
                    .join(RegistrationTest, Result.registration_test_id == RegistrationTest.id)
                    .join(Registration, RegistrationTest.registration_id == Registration.id)
                    .filter(
                        Registration.patient_id == pat.id,
                        Registration.id != reg.id,
                        Result.parameter_id == p.id,
                        Result.value_text != "",
                    )
                    .order_by(Result.entered_at.desc())
                    .first()
                ),
            })
        # If test has no parameters (e.g. Blood Group), provide a single virtual/direct entry
        if not params_out and rt.test.code == "BG":
            # Ensure a Blood Group parameter exists or return empty
            pass

        ver_hist = (
            db.query(Verification)
            .filter(Verification.registration_test_id == rt.id)
            .order_by(Verification.at.desc())
            .all()
        )
        tests_out.append({
            "registration_test_id": rt.id,
            "test_id": rt.test_id,
            "test_code": rt.test.code,
            "test_name": rt.test.name,
            "status": rt.status,
            "entered_at": rt.entered_at.isoformat() if rt.entered_at else None,
            "verified_at": rt.verified_at.isoformat() if rt.verified_at else None,
            "approved_at": rt.approved_at.isoformat() if rt.approved_at else None,
            "parameters": params_out,
            "history": [
                {"action": v.action, "comment": v.comment, "at": v.at.isoformat()} for v in ver_hist
            ],
        })

    return {
        "registration_id": reg.id,
        "lab_number": reg.lab_number,
        "mr_number": pat.mr_number,
        "patient_name": pat.name,
        "age_years": pat.age_years,
        "gender": pat.gender,
        "blood_group": pat.blood_group,
        "doctor_name": reg.doctor.name if reg.doctor else "Walk-in",
        "priority": reg.priority,
        "registered_at": reg.registered_at.isoformat(),
        "report_id": rpt.id if rpt else None,
        "report_number": rpt.report_number if rpt else None,
        "report_status": rpt.status if rpt else "Draft",
        "tests": tests_out,
    }


class ParamValueIn(BaseModel):
    parameter_id: int
    value_text: str
    interpretation: Optional[str] = None


class SaveTestResultsRequest(BaseModel):
    parameters: List[ParamValueIn]
    edit_reason: Optional[str] = None


@router.put("/results/{registration_test_id}")
def save_test_results(
    registration_test_id: int,
    payload: SaveTestResultsRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_action(db, user, "edit_result")
    rt = db.query(RegistrationTest).filter(RegistrationTest.id == registration_test_id).first()
    if not rt or rt.registration.lab_id != user.lab_id:
        raise HTTPException(status_code=404, detail="Test registration not found")

    pat = rt.registration.patient
    now = datetime.utcnow()

    for pv in payload.parameters:
        param = db.query(Parameter).filter(Parameter.id == pv.parameter_id).first()
        if not param:
            continue
        flag, num_val, symbol, norm_text = evaluate_flag(db, param, pv.value_text, pat.gender, pat.age_years)
        existing = (
            db.query(Result)
            .filter(Result.registration_test_id == rt.id, Result.parameter_id == param.id)
            .first()
        )
        if existing:
            if existing.value_text != pv.value_text:
                db.add(ResultVersion(
                    result_id=existing.id,
                    old_value=existing.value_text,
                    new_value=pv.value_text,
                    reason=payload.edit_reason or "Edited in Result Entry",
                    changed_by=user.id,
                ))
            existing.value_text = pv.value_text
            existing.value_numeric = num_val
            existing.symbol = symbol
            existing.flag = flag
            existing.normal_range_text = norm_text
            existing.interpretation = pv.interpretation
            existing.entered_by = user.id
            existing.entered_at = now
            res_obj = existing
        else:
            res_obj = Result(
                lab_id=user.lab_id,
                registration_test_id=rt.id,
                parameter_id=param.id,
                value_text=pv.value_text,
                value_numeric=num_val,
                symbol=symbol,
                flag=flag,
                unit=param.unit,
                normal_range_text=norm_text,
                interpretation=pv.interpretation,
                entered_by=user.id,
                entered_at=now,
            )
            db.add(res_obj)
            db.flush()

        # Critical Result Queue
        if flag in ("CH", "CL"):
            crit = db.query(CriticalResult).filter(CriticalResult.result_id == res_obj.id).first()
            if not crit:
                db.add(CriticalResult(lab_id=user.lab_id, result_id=res_obj.id))

    rt.status = "Saved"
    rt.entered_by = user.id
    rt.entered_at = now
    # Automatically move linked sample(s) to Completed when result is entered
    from app.db.models import SampleEvent
    for smp in db.query(Sample).filter(Sample.registration_id == rt.registration_id).all():
        if smp.status != "Completed":
            smp.status = "Completed"
            db.add(SampleEvent(sample_id=smp.id, status="Completed", note=f"Result entered for {rt.test.code}", by_user=user.id))
    db.add(Verification(registration_test_id=rt.id, action="Saved", comment=payload.edit_reason, by_user=user.id))
    write_audit(db, user, "SAVE_RESULTS", "registration_test", rt.id, patient_id=pat.id, new_value=rt.test.code)
    db.commit()
    return {"status": "Saved", "entered_at": now.isoformat()}


class ActionReasonRequest(BaseModel):
    comment: Optional[str] = None


@router.post("/results/{registration_test_id}/return-for-correction")
def return_for_correction(
    registration_test_id: int,
    payload: ActionReasonRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_action(db, user, "return_result")
    rt = db.query(RegistrationTest).filter(RegistrationTest.id == registration_test_id).first()
    if not rt or rt.registration.lab_id != user.lab_id:
        raise HTTPException(status_code=404, detail="Test registration not found")
    rt.status = "Returned"
    db.add(Verification(
        registration_test_id=rt.id,
        action="Return",
        comment=payload.comment or "Returned for correction",
        by_user=user.id,
    ))
    write_audit(db, user, "RETURN_FOR_CORRECTION", "registration_test", rt.id, patient_id=rt.registration.patient_id, new_value=payload.comment)
    db.commit()
    return {"status": "Returned"}


@router.post("/results/{registration_test_id}/verify")
def verify_test_result(
    registration_test_id: int,
    payload: ActionReasonRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_action(db, user, "verify_result")
    rt = db.query(RegistrationTest).filter(RegistrationTest.id == registration_test_id).first()
    if not rt or rt.registration.lab_id != user.lab_id:
        raise HTTPException(status_code=404, detail="Test registration not found")
    rt.status = "Verified"
    rt.verified_by = user.id
    rt.verified_at = datetime.utcnow()
    db.add(Verification(registration_test_id=rt.id, action="Verify", comment=payload.comment, by_user=user.id))
    write_audit(db, user, "VERIFY_RESULT", "registration_test", rt.id, patient_id=rt.registration.patient_id)
    db.commit()
    return {"status": "Verified"}


@router.post("/results/{registration_test_id}/approve")
def approve_test_result(
    registration_test_id: int,
    payload: ActionReasonRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    require_action(db, user, "approve_report")
    rt = db.query(RegistrationTest).filter(RegistrationTest.id == registration_test_id).first()
    if not rt or rt.registration.lab_id != user.lab_id:
        raise HTTPException(status_code=404, detail="Test registration not found")

    # Workflow rule checks (Scope §8.7 & §11.1)
    rules = {
        wr.rule_key: wr.enabled
        for wr in db.query(WorkflowRule).filter(WorkflowRule.lab_id == user.lab_id).all()
    }
    if rules.get("block_release_uncommunicated_critical", True):
        for res in rt.results:
            if res.flag in ("CH", "CL"):
                crit = db.query(CriticalResult).filter(CriticalResult.result_id == res.id).first()
                if crit and not crit.notified_at:
                    raise HTTPException(
                        status_code=400,
                        detail=f"Blocked by workflow rule: Critical value for {res.parameter.name} must be communicated first.",
                    )

    if rules.get("block_release_failed_qc", False):
        param_ids = [tp.parameter_id for tp in db.query(TestParameter).filter(TestParameter.test_id == rt.test_id).all()]
        if param_ids:
            latest_fail = (
                db.query(QCRun)
                .join(QCLot)
                .filter(QCLot.parameter_id.in_(param_ids), QCRun.status == "Fail")
                .order_by(QCRun.run_at.desc())
                .first()
            )
            if latest_fail and not latest_fail.corrective_action:
                raise HTTPException(
                    status_code=400,
                    detail="Blocked by workflow rule: Unresolved QC failure exists for this test.",
                )

    now = datetime.utcnow()
    rt.status = "Approved"
    rt.approved_by = user.id
    rt.approved_at = now
    db.add(Verification(registration_test_id=rt.id, action="Approve", comment=payload.comment, by_user=user.id))

    # Approval time = time of the LAST approved test on the registration
    reg = rt.registration
    approved_times = [t.approved_at for t in reg.tests if t.approved_at]
    last_approved_at = max(approved_times) if approved_times else now
    rpt = db.query(Report).filter(Report.registration_id == reg.id).first()
    if rpt:
        rpt.approved_by = user.id
        rpt.approved_at = last_approved_at
        if all(t.status in ("Approved", "Released") for t in reg.tests):
            rpt.status = "Released"
            rpt.released_at = last_approved_at
            reg.status = "Completed"

    write_audit(db, user, "APPROVE_RESULT", "registration_test", rt.id, patient_id=reg.patient_id)
    db.commit()
    return {"status": "Approved"}


@router.get("/critical-results")
def list_critical_results(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    scope_loc = resolve_location_scope(user, None)
    rows = db.query(CriticalResult).filter(CriticalResult.lab_id == user.lab_id).order_by(CriticalResult.id.desc()).all()
    out = []
    for c in rows:
        res = c.result
        if not res:
            continue
        reg = res.registration_test.registration
        if scope_loc and reg.location_id != scope_loc:
            continue
        out.append({
            "id": c.id,
            "registration_id": reg.id,
            "lab_number": reg.lab_number,
            "mr_number": reg.patient.mr_number,
            "patient_name": reg.patient.name,
            "test_name": res.registration_test.test.name,
            "parameter_name": res.parameter.name,
            "value": res.value_text,
            "unit": res.unit,
            "flag": res.flag,
            "notified_to": c.notified_to,
            "method": c.method,
            "notes": c.notes,
            "notified_at": c.notified_at.isoformat() if c.notified_at else None,
        })
    return out


class CriticalCommRequest(BaseModel):
    notified_to: str
    method: str = "Call"
    notes: Optional[str] = None


@router.post("/critical-results/{critical_id}/communication")
def record_critical_comm(
    critical_id: int,
    payload: CriticalCommRequest,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    c = db.query(CriticalResult).filter(CriticalResult.id == critical_id, CriticalResult.lab_id == user.lab_id).first()
    if not c:
        raise HTTPException(status_code=404, detail="Critical result not found")
    c.notified_to = payload.notified_to
    c.method = payload.method
    c.notes = payload.notes
    c.notified_by = user.id
    c.notified_at = datetime.utcnow()
    c.acknowledged_at = datetime.utcnow()
    write_audit(db, user, "CRITICAL_COMMUNICATED", "critical_result", c.id, new_value=f"{payload.method} -> {payload.notified_to}")
    db.commit()
    return {"status": "Communicated"}


@router.get("/reports")
def list_reports(
    search: Optional[str] = Query(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scope_loc = resolve_location_scope(user, None)
    q = db.query(Report).filter(Report.lab_id == user.lab_id)
    reports = q.order_by(Report.id.desc()).limit(200).all()
    out = []
    for r in reports:
        reg = r.registration
        if scope_loc and reg.location_id != scope_loc:
            continue
        pat = reg.patient
        if search:
            sq = search.lower().strip()
            if sq not in r.report_number.lower() and sq not in reg.lab_number.lower() and sq not in pat.mr_number.lower() and sq not in pat.name.lower():
                continue
        out.append({
            "id": r.id,
            "report_number": r.report_number,
            "registration_id": reg.id,
            "lab_number": reg.lab_number,
            "mr_number": pat.mr_number,
            "patient_name": pat.name,
            "tests": ", ".join(rt.test.code for rt in reg.tests),
            "status": r.status,
            "version_no": r.version_no,
            "released_at": r.released_at.isoformat() if r.released_at else None,
        })
    return out


@router.get("/reports/{report_id}/pdf")
def download_report_pdf(
    report_id: int,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rpt = db.query(Report).filter(Report.id == report_id, Report.lab_id == user.lab_id).first()
    if not rpt:
        raise HTTPException(status_code=404, detail="Report not found")
    reg = rpt.registration
    pat = reg.patient

    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4

    c.setFont("Helvetica-Bold", 16)
    c.drawString(40, h - 50, "LABORATORY DIAGNOSTIC REPORT")
    # Code-128 Barcode (Barcode ONLY, no QR)
    bc = code128.Code128(reg.lab_number, barHeight=26, barWidth=1.1)
    bc.drawOn(c, w - 200, h - 68)
    c.setFont("Helvetica", 8)
    c.drawCentredString(w - 125, h - 78, f"{reg.lab_number} | {rpt.report_number}")
    c.setFont("Helvetica", 10)
    c.drawString(40, h - 70, f"Report No: {rpt.report_number} (v{rpt.version_no})   |   Status: {rpt.status}")
    c.drawString(40, h - 85, f"Patient: {pat.name}   |   MR No: {pat.mr_number}   |   Lab No: {reg.lab_number}")
    c.drawString(40, h - 100, f"Age/Gender: {pat.age_years or ''} / {pat.gender}   |   Doctor: {reg.doctor.name if reg.doctor else 'Walk-in'}")
    c.line(40, h - 110, w - 40, h - 110)

    y = h - 135
    entry_times = []
    for rt in reg.tests:
        if rt.entered_at:
            entry_times.append(f"{rt.test.code}: {rt.entered_at.strftime('%d %b %Y %I:%M %p')}")
        c.setFont("Helvetica-Bold", 11)
        c.drawString(40, y, f"{rt.test.name} ({rt.test.code})")
        y -= 18
        c.setFont("Helvetica-Bold", 9)
        c.drawString(45, y, "Parameter")
        c.drawString(220, y, "Result")
        c.drawString(300, y, "Unit")
        c.drawString(370, y, "Normal Range")
        c.drawString(490, y, "Flag")
        y -= 14
        c.setFont("Helvetica", 9)
        for res in rt.results:
            c.drawString(45, y, res.parameter.name[:32])
            c.drawString(220, y, str(res.value_text or "—"))
            c.drawString(300, y, str(res.unit or ""))
            c.drawString(370, y, str(res.normal_range_text or "—"))
            c.drawString(490, y, str(res.flag or ""))
            y -= 14
        y -= 10
        if y < 120:
            c.showPage()
            y = h - 60

    # Scope §8.9: Result-entry time printed at the end of the report
    c.line(40, 85, w - 40, 85)
    c.setFont("Helvetica", 8)
    c.drawString(40, 70, f"Result Entry Time: {', '.join(entry_times) if entry_times else 'Pending'}")
    c.drawString(40, 56, f"Approved: {rpt.approved_at.strftime('%d %b %Y %I:%M %p') if rpt.approved_at else 'Pending'}   |   Printed: {datetime.utcnow().strftime('%d %b %Y %I:%M %p')}")
    c.showPage()
    c.save()
    buf.seek(0)

    write_audit(db, user, "DOWNLOAD_REPORT_PDF", "report", rpt.id, patient_id=pat.id)
    db.commit()
    fname = f"{rpt.report_number}.pdf"
    return StreamingResponse(buf, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename={fname}"})


@router.get("/public/report-status")
def public_report_status(q: str = Query(..., min_length=2), db: Session = Depends(get_db)):
    from datetime import timedelta
    from app.db.models import Invoice, Sample
    query = q.strip()
    reg = db.query(Registration).filter(Registration.lab_number.ilike(query)).first()
    if not reg:
        rpt_match = db.query(Report).filter(Report.report_number.ilike(query)).first()
        if rpt_match:
            reg = rpt_match.registration
    if not reg:
        pat_match = db.query(Patient).filter(Patient.mr_number.ilike(query), Patient.deleted_at.is_(None)).first()
        if pat_match:
            reg = db.query(Registration).filter(Registration.patient_id == pat_match.id).order_by(Registration.registered_at.desc()).first()
    if not reg:
        raise HTTPException(status_code=404, detail="No patient report found for this Lab No / Report No / MR No")

    pat = reg.patient
    rpt = db.query(Report).filter(Report.registration_id == reg.id).first()
    inv = db.query(Invoice).filter(Invoice.registration_id == reg.id).first()
    smps = db.query(Sample).filter(Sample.registration_id == reg.id).all()

    max_tat = max([rt.test.tat_hours for rt in reg.tests if rt.test and rt.test.tat_hours] or [4])
    if reg.priority == "Urgent":
        max_tat = max(1, max_tat // 2)
    est_ready = reg.registered_at + timedelta(hours=max_tat)

    all_approved = all(rt.status in ("Approved", "Released") for rt in reg.tests) if reg.tests else False
    any_verified = any(rt.status == "Verified" for rt in reg.tests)
    any_saved = any(rt.status == "Saved" for rt in reg.tests)
    smp_status = smps[0].status if smps else "Pending"

    if (rpt and rpt.status in ("Approved", "Released")) or all_approved:
        overall_status = "Ready"
    elif any_verified:
        overall_status = "Awaiting Pathologist Approval"
    elif any_saved:
        overall_status = "Result Entry / Technical Verification"
    elif smp_status in ("Collected", "Received", "Processing"):
        overall_status = f"Sample {smp_status}"
    else:
        overall_status = "Sample Pending"

    balance = float(inv.balance) if inv else 0.0
    total_amt = float(inv.net_amount) if inv else 0.0
    paid_amt = float(inv.paid_amount) if inv else 0.0
    payment_pending = balance > 0
    can_download = (overall_status == "Ready") and (not payment_pending) and (rpt is not None)

    return {
        "patient_name": pat.name if pat else "",
        "mr_number": pat.mr_number if pat else "",
        "lab_number": reg.lab_number,
        "report_number": rpt.report_number if rpt else None,
        "report_id": rpt.id if rpt else None,
        "registered_at": reg.registered_at.isoformat(),
        "estimated_ready_at": est_ready.isoformat(),
        "tat_hours": max_tat,
        "overall_status": overall_status,
        "total_amount": total_amt,
        "paid_amount": paid_amt,
        "balance": balance,
        "payment_pending": payment_pending,
        "can_download": can_download,
        "tests": [
            {"test_code": rt.test.code if rt.test else "", "test_name": rt.test.name if rt.test else "", "status": rt.status}
            for rt in reg.tests
        ],
    }


@router.get("/public/reports/{report_id}/pdf")
def public_download_report_pdf(report_id: int, code: str = Query(...), db: Session = Depends(get_db)):
    from app.db.models import Invoice
    rpt = db.query(Report).filter(Report.id == report_id).first()
    if not rpt:
        raise HTTPException(status_code=404, detail="Report not found")
    reg = rpt.registration
    if not reg or reg.lab_number.lower() != code.strip().lower():
        raise HTTPException(status_code=403, detail="Invalid Lab Number verification code")
    inv = db.query(Invoice).filter(Invoice.registration_id == reg.id).first()
    if inv and float(inv.balance) > 0:
        raise HTTPException(status_code=402, detail=f"Payment pending (Balance: Rs {float(inv.balance):.2f}). Please clear dues to download.")
    if rpt.status not in ("Approved", "Released"):
        raise HTTPException(status_code=400, detail="Report is not finalized yet")

    pat = reg.patient
    buf = BytesIO()
    c = canvas.Canvas(buf, pagesize=A4)
    w, h = A4
    c.setFont("Helvetica-Bold", 16)
    c.drawString(40, h - 50, "LABORATORY DIAGNOSTIC REPORT")
    bc = code128.Code128(reg.lab_number, barHeight=26, barWidth=1.1)
    bc.drawOn(c, w - 200, h - 68)
    c.setFont("Helvetica", 8)
    c.drawCentredString(w - 125, h - 78, f"{reg.lab_number} | {rpt.report_number}")
    c.setFont("Helvetica", 10)
    c.drawString(40, h - 70, f"Report No: {rpt.report_number} (v{rpt.version_no})   |   Status: {rpt.status}")
    c.drawString(40, h - 85, f"Patient: {pat.name}   |   MR No: {pat.mr_number}   |   Lab No: {reg.lab_number}")
    c.drawString(40, h - 100, f"Age/Gender: {pat.age_years or ''} / {pat.gender}   |   Doctor: {reg.doctor.name if reg.doctor else 'Walk-in'}")
    c.line(40, h - 110, w - 40, h - 110)

    y = h - 135
    for rt in reg.tests:
        c.setFont("Helvetica-Bold", 11)
        c.drawString(40, y, f"{rt.test.name} ({rt.test.code})")
        y -= 18
        c.setFont("Helvetica-Bold", 9)
        c.drawString(45, y, "Parameter")
        c.drawString(220, y, "Result")
        c.drawString(300, y, "Unit")
        c.drawString(370, y, "Normal Range")
        c.drawString(490, y, "Flag")
        y -= 14
        c.setFont("Helvetica", 9)
        for res in rt.results:
            c.drawString(45, y, res.parameter.name[:32])
            c.drawString(220, y, str(res.value_text or "—"))
            c.drawString(300, y, str(res.unit or ""))
            c.drawString(370, y, str(res.normal_range_text or "—"))
            c.drawString(490, y, str(res.flag or ""))
            y -= 14
        y -= 10
        if y < 120:
            c.showPage()
            y = h - 60

    c.showPage()
    c.save()
    buf.seek(0)
    return StreamingResponse(buf, media_type="application/pdf", headers={"Content-Disposition": f"attachment; filename={rpt.report_number}.pdf"})
