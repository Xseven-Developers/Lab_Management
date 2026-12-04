from decimal import Decimal
from io import BytesIO
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query, UploadFile, File
from fastapi.responses import StreamingResponse
from pydantic import BaseModel
from sqlalchemy import func
from sqlalchemy.orm import Session, joinedload
import openpyxl
from app.db.session import get_db
from app.db.models import (
    User, Test, TestCategory, Parameter, TestParameter,
    ReferenceRange, Interpretation
)
from app.core.security import get_current_user
from app.services.audit import write_audit

router = APIRouter(prefix="/msds", tags=["MSDS (Masters)"])


@router.get("/tests")
def list_tests(
    search: Optional[str] = Query(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    q = db.query(Test).options(joinedload(Test.category)).filter(Test.lab_id == user.lab_id, Test.deleted_at.is_(None))
    tests = q.order_by(Test.code.asc()).all()
    counts = dict(
        db.query(TestParameter.test_id, func.count(TestParameter.id))
        .group_by(TestParameter.test_id)
        .all()
    )
    out = []
    for t in tests:
        if search:
            sq = search.lower().strip()
            if sq not in t.code.lower() and sq not in t.name.lower() and not (t.category and sq in t.category.name.lower()):
                continue
        out.append({
            "id": t.id,
            "code": t.code,
            "name": t.name,
            "category_id": t.category_id,
            "category": t.category.name if t.category else "General",
            "sample_type": t.sample_type,
            "container": t.container,
            "method": t.method,
            "tat_hours": t.tat_hours,
            "base_rate": float(t.base_rate),
            "report_template": t.report_template or "Standard laboratory A4",
            "report_body_style": getattr(t, "report_body_style", None) or "Standard Table",
            "is_active": t.is_active,
            "param_count": counts.get(t.id, 0),
        })
    return out


@router.get("/tests/{test_id}/detail")
def get_test_detail(test_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    t = db.query(Test).filter(Test.id == test_id, Test.lab_id == user.lab_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Test not found")
    tps = db.query(TestParameter).filter(TestParameter.test_id == t.id).order_by(TestParameter.sort_order.asc()).all()
    params_out = []
    for tp in tps:
        p = tp.parameter
        ranges = db.query(ReferenceRange).filter(ReferenceRange.parameter_id == p.id).order_by(ReferenceRange.sex.asc(), ReferenceRange.age_from.asc()).all()
        params_out.append({
            "parameter_id": p.id,
            "code": p.code or f"P{tp.sort_order:02d}",
            "name": p.name,
            "group_header": p.group_header or "",
            "method": p.method or "",
            "unit": p.unit,
            "decimals": p.decimals,
            "result_type": p.result_type,
            "required_before_verify": p.required_before_verify,
            "dropdown_options": p.dropdown_options or "",
            "formula_expression": p.formula_expression or "",
            "default_note": p.default_note or "",
            "default_interpretation": p.default_interpretation or "",
            "sort_order": tp.sort_order,
            "ranges": [
                {
                    "id": rr.id,
                    "sex": rr.sex,
                    "age_from": rr.age_from,
                    "age_to": rr.age_to,
                    "normal_low": float(rr.normal_low) if rr.normal_low is not None else None,
                    "normal_high": float(rr.normal_high) if rr.normal_high is not None else None,
                    "critical_low": float(rr.critical_low) if rr.critical_low is not None else None,
                    "critical_high": float(rr.critical_high) if rr.critical_high is not None else None,
                    "range_text": rr.range_text,
                }
                for rr in ranges
            ],
        })
    interps = db.query(Interpretation).filter(Interpretation.test_id == t.id, Interpretation.lab_id == user.lab_id).order_by(Interpretation.sort_order.asc()).all()
    return {
        "id": t.id,
        "code": t.code,
        "name": t.name,
        "category": t.category.name if t.category else "General",
        "sample_type": t.sample_type,
        "container": t.container,
        "method": t.method,
        "tat_hours": t.tat_hours,
        "base_rate": float(t.base_rate),
        "report_template": t.report_template or "Standard laboratory A4",
        "report_body_style": getattr(t, "report_body_style", None) or "Standard Table",
        "is_active": t.is_active,
        "parameters": params_out,
        "interpretations": [
            {
                "id": it.id,
                "parameter_id": it.parameter_id,
                "title": it.title or "",
                "condition_type": it.condition_type,
                "text": it.text,
            }
            for it in interps
        ],
    }


class RefRangeRuleIn(BaseModel):
    sex: str = "All"
    age_from: int = 0
    age_to: int = 120
    normal_low: Optional[float] = None
    normal_high: Optional[float] = None
    critical_low: Optional[float] = None
    critical_high: Optional[float] = None
    range_text: Optional[str] = None


class TestInterpItemIn(BaseModel):
    parameter_id: Optional[int] = None
    parameter_name: Optional[str] = None
    title: str = ""
    condition_type: str = "manual"
    text: str


class TestParamItemIn(BaseModel):
    parameter_id: Optional[int] = None
    code: Optional[str] = None
    name: str
    group_header: str = ""
    method: str = ""
    unit: str = ""
    result_type: str = "numeric"
    decimals: int = 2
    required_before_verify: bool = True
    dropdown_options: str = ""
    formula_expression: str = ""
    default_note: str = ""
    default_interpretation: str = ""
    sex: str = "All"
    age_from: int = 0
    age_to: int = 120
    normal_low: Optional[float] = None
    normal_high: Optional[float] = None
    critical_low: Optional[float] = None
    critical_high: Optional[float] = None
    range_text: Optional[str] = None
    ranges: Optional[List[RefRangeRuleIn]] = None


class TestCreate(BaseModel):
    code: str
    name: str
    category_name: Optional[str] = None
    sample_type: str = "Serum"
    container: str = "SST (Yellow)"
    method: str = ""
    tat_hours: int = 6
    base_rate: float = 500.0
    report_template: str = "Standard laboratory A4"
    report_body_style: str = "Standard Table"
    is_active: bool = True
    parameters: Optional[List[TestParamItemIn]] = None
    interpretations: Optional[List[TestInterpItemIn]] = None


def _resolve_category(db: Session, lab_id: int, category_name: Optional[str]) -> Optional[int]:
    if category_name and category_name.strip():
        cname = category_name.strip()
        cat = db.query(TestCategory).filter(TestCategory.lab_id == lab_id, TestCategory.name.ilike(cname)).first()
        if not cat:
            cat = TestCategory(lab_id=lab_id, name=cname)
            db.add(cat)
            db.flush()
        return cat.id
    cat = db.query(TestCategory).filter(TestCategory.lab_id == lab_id).first()
    return cat.id if cat else None


def _validate_non_overlapping_ranges(param_name: str, rules: List[RefRangeRuleIn]):
    by_sex: dict = {}
    for r in rules:
        sx = (r.sex or "All").strip()
        if sx.lower() in ("any", "all"):
            sx = "All"
        if r.age_from > r.age_to:
            raise HTTPException(status_code=400, detail=f"Parameter '{param_name}': Age From ({r.age_from}) cannot exceed Age To ({r.age_to})")
        for a_from, a_to in by_sex.get(sx, []):
            if a_from <= r.age_to and r.age_from <= a_to:
                raise HTTPException(
                    status_code=400,
                    detail=f"Parameter '{param_name}': Overlapping age intervals ({a_from}-{a_to} and {r.age_from}-{r.age_to}) for sex '{sx}' are rejected.",
                )
        by_sex.setdefault(sx, []).append((r.age_from, r.age_to))


def _sync_test_parameters(db: Session, lab_id: int, test_id: int, items: List[TestParamItemIn]) -> dict:
    db.query(TestParameter).filter(TestParameter.test_id == test_id).delete()
    name_to_pid: dict = {}
    for idx, item in enumerate(items, start=1):
        if not item.name.strip():
            continue
        rules_to_save: List[RefRangeRuleIn] = item.ranges if item.ranges is not None and len(item.ranges) > 0 else [
            RefRangeRuleIn(
                sex=item.sex or "All",
                age_from=item.age_from,
                age_to=item.age_to,
                normal_low=item.normal_low,
                normal_high=item.normal_high,
                critical_low=item.critical_low,
                critical_high=item.critical_high,
                range_text=item.range_text,
            )
        ]
        _validate_non_overlapping_ranges(item.name.strip(), rules_to_save)

        p = None
        if item.parameter_id:
            p = db.query(Parameter).filter(Parameter.id == item.parameter_id, Parameter.lab_id == lab_id).first()
        if not p:
            p = Parameter(
                lab_id=lab_id,
                code=(item.code or f"P{idx:02d}").strip(),
                name=item.name.strip(),
                group_header=item.group_header.strip() or None,
                method=item.method.strip() or None,
                unit=item.unit.strip(),
                result_type=item.result_type or "numeric",
                decimals=item.decimals,
                required_before_verify=item.required_before_verify,
                dropdown_options=item.dropdown_options.strip() or None,
                formula_expression=item.formula_expression.strip() or None,
                default_note=item.default_note.strip() or None,
                default_interpretation=item.default_interpretation.strip() or None,
                is_active=True,
            )
            db.add(p)
            db.flush()
        else:
            if item.code is not None:
                p.code = item.code.strip()
            p.name = item.name.strip()
            p.group_header = item.group_header.strip() or None
            p.method = item.method.strip() or None
            p.unit = item.unit.strip()
            p.result_type = item.result_type or "numeric"
            p.decimals = item.decimals
            p.required_before_verify = item.required_before_verify
            p.dropdown_options = item.dropdown_options.strip() or None
            p.formula_expression = item.formula_expression.strip() or None
            p.default_note = item.default_note.strip() or None
            p.default_interpretation = item.default_interpretation.strip() or None
        name_to_pid[p.name.lower()] = p.id
        db.add(TestParameter(test_id=test_id, parameter_id=p.id, sort_order=idx))
        db.query(ReferenceRange).filter(ReferenceRange.parameter_id == p.id).delete()
        for rr_in in rules_to_save:
            sx = (rr_in.sex or "All").strip()
            if sx.lower() == "any":
                sx = "All"
            r_text = rr_in.range_text
            if not r_text and rr_in.normal_low is not None and rr_in.normal_high is not None:
                r_text = f"{rr_in.normal_low} – {rr_in.normal_high}"
            db.add(ReferenceRange(
                lab_id=lab_id,
                parameter_id=p.id,
                sex=sx,
                age_from=rr_in.age_from,
                age_to=rr_in.age_to,
                normal_low=Decimal(str(rr_in.normal_low)) if rr_in.normal_low is not None else None,
                normal_high=Decimal(str(rr_in.normal_high)) if rr_in.normal_high is not None else None,
                critical_low=Decimal(str(rr_in.critical_low)) if rr_in.critical_low is not None else None,
                critical_high=Decimal(str(rr_in.critical_high)) if rr_in.critical_high is not None else None,
                range_text=r_text,
            ))
    return name_to_pid


def _sync_test_interpretations(db: Session, lab_id: int, test_id: int, items: List[TestInterpItemIn], name_to_pid: dict):
    db.query(Interpretation).filter(Interpretation.test_id == test_id, Interpretation.lab_id == lab_id).delete()
    for idx, it in enumerate(items, start=1):
        if not it.text.strip():
            continue
        pid = it.parameter_id
        if not pid and it.parameter_name:
            pid = name_to_pid.get(it.parameter_name.strip().lower())
        db.add(Interpretation(
            lab_id=lab_id,
            test_id=test_id,
            parameter_id=pid,
            condition_type=it.condition_type or "manual",
            title=it.title.strip() or None,
            text=it.text.strip(),
            sort_order=idx,
        ))


@router.post("/tests")
def create_test(payload: TestCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if payload.base_rate < 0 or payload.tat_hours < 0:
        raise HTTPException(status_code=400, detail="Base rate and TAT cannot be negative")
    code_up = payload.code.strip().upper()
    if db.query(Test).filter(Test.lab_id == user.lab_id, Test.code == code_up, Test.deleted_at.is_(None)).first():
        raise HTTPException(status_code=400, detail=f"Test code '{code_up}' already exists")
    cat_id = _resolve_category(db, user.lab_id, payload.category_name)
    t = Test(
        lab_id=user.lab_id,
        code=code_up,
        name=payload.name.strip(),
        category_id=cat_id,
        sample_type=payload.sample_type,
        container=payload.container,
        method=payload.method,
        tat_hours=payload.tat_hours,
        base_rate=Decimal(str(payload.base_rate)),
        report_template=payload.report_template,
        report_body_style=payload.report_body_style,
        is_active=payload.is_active,
    )
    db.add(t)
    db.flush()
    name_to_pid: dict = {}
    if payload.parameters:
        name_to_pid = _sync_test_parameters(db, user.lab_id, t.id, payload.parameters)
    if payload.interpretations is not None:
        _sync_test_interpretations(db, user.lab_id, t.id, payload.interpretations, name_to_pid)
    write_audit(db, user, "CREATE_TEST", "test", t.code)
    db.commit()
    db.refresh(t)
    return {"id": t.id, "code": t.code}


class TestUpdateIn(BaseModel):
    name: Optional[str] = None
    category_name: Optional[str] = None
    sample_type: Optional[str] = None
    container: Optional[str] = None
    method: Optional[str] = None
    tat_hours: Optional[int] = None
    base_rate: Optional[float] = None
    report_template: Optional[str] = None
    report_body_style: Optional[str] = None
    is_active: Optional[bool] = None
    parameters: Optional[List[TestParamItemIn]] = None
    interpretations: Optional[List[TestInterpItemIn]] = None


@router.put("/tests/{test_id}")
def update_test(test_id: int, payload: TestUpdateIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    t = db.query(Test).filter(Test.id == test_id, Test.lab_id == user.lab_id, Test.deleted_at.is_(None)).first()
    if not t:
        raise HTTPException(status_code=404, detail="Test not found")
    if payload.base_rate is not None and payload.base_rate < 0:
        raise HTTPException(status_code=400, detail="Base rate cannot be negative")
    if payload.tat_hours is not None and payload.tat_hours < 0:
        raise HTTPException(status_code=400, detail="TAT cannot be negative")
    if payload.name is not None:
        t.name = payload.name.strip()
    if payload.category_name is not None:
        t.category_id = _resolve_category(db, user.lab_id, payload.category_name)
    if payload.sample_type is not None:
        t.sample_type = payload.sample_type
    if payload.container is not None:
        t.container = payload.container
    if payload.method is not None:
        t.method = payload.method
    if payload.tat_hours is not None:
        t.tat_hours = payload.tat_hours
    if payload.base_rate is not None:
        t.base_rate = Decimal(str(payload.base_rate))
    if payload.report_template is not None:
        t.report_template = payload.report_template
    if payload.report_body_style is not None:
        t.report_body_style = payload.report_body_style
    if payload.is_active is not None:
        t.is_active = payload.is_active
    name_to_pid: dict = {}
    if payload.parameters is not None:
        name_to_pid = _sync_test_parameters(db, user.lab_id, t.id, payload.parameters)
    if payload.interpretations is not None:
        _sync_test_interpretations(db, user.lab_id, t.id, payload.interpretations, name_to_pid)
    write_audit(db, user, "UPDATE_TEST", "test", t.code)
    db.commit()
    return {"updated": True, "id": t.id}


@router.post("/tests/{test_id}/duplicate")
def duplicate_test(test_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    src = db.query(Test).filter(Test.id == test_id, Test.lab_id == user.lab_id, Test.deleted_at.is_(None)).first()
    if not src:
        raise HTTPException(status_code=404, detail="Test not found")
    suffix = 1
    new_code = f"{src.code}_COPY"
    while db.query(Test).filter(Test.lab_id == user.lab_id, Test.code == new_code).first():
        suffix += 1
        new_code = f"{src.code}_COPY{suffix}"
    copy_t = Test(
        lab_id=user.lab_id,
        code=new_code,
        name=f"{src.name} (Copy)",
        category_id=src.category_id,
        sample_type=src.sample_type,
        container=src.container,
        method=src.method,
        tat_hours=src.tat_hours,
        base_rate=src.base_rate,
        is_active=src.is_active,
    )
    db.add(copy_t)
    db.flush()
    for tp in db.query(TestParameter).filter(TestParameter.test_id == src.id).all():
        db.add(TestParameter(test_id=copy_t.id, parameter_id=tp.parameter_id, sort_order=tp.sort_order))
    write_audit(db, user, "DUPLICATE_TEST", "test", new_code)
    db.commit()
    db.refresh(copy_t)
    return {"id": copy_t.id, "code": copy_t.code}


class BulkTestUpdateIn(BaseModel):
    test_ids: List[int]
    category_name: Optional[str] = None
    sample_type: Optional[str] = None
    container: Optional[str] = None
    tat_hours: Optional[int] = None
    is_active: Optional[bool] = None
    rate_mode: Optional[str] = None  # "percent" | "flat" | "set"
    rate_value: Optional[float] = None


@router.post("/tests/bulk-update")
def bulk_update_tests(payload: BulkTestUpdateIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not payload.test_ids:
        raise HTTPException(status_code=400, detail="Select at least one test")
    tests = db.query(Test).filter(Test.lab_id == user.lab_id, Test.id.in_(payload.test_ids), Test.deleted_at.is_(None)).all()
    cat_id = _resolve_category(db, user.lab_id, payload.category_name) if payload.category_name else None
    for t in tests:
        if cat_id is not None:
            t.category_id = cat_id
        if payload.sample_type:
            t.sample_type = payload.sample_type
        if payload.container:
            t.container = payload.container
        if payload.tat_hours is not None and payload.tat_hours >= 0:
            t.tat_hours = payload.tat_hours
        if payload.is_active is not None:
            t.is_active = payload.is_active
        if payload.rate_mode and payload.rate_value is not None:
            cur = float(t.base_rate or 0)
            if payload.rate_mode == "percent":
                t.base_rate = Decimal(str(max(0, round(cur * (1 + payload.rate_value / 100.0), 2))))
            elif payload.rate_mode == "flat":
                t.base_rate = Decimal(str(max(0, round(cur + payload.rate_value, 2))))
            elif payload.rate_mode == "set":
                t.base_rate = Decimal(str(max(0, round(payload.rate_value, 2))))
    write_audit(db, user, "BULK_UPDATE_TESTS", "test", f"{len(tests)} tests")
    db.commit()
    return {"updated_count": len(tests)}


@router.get("/tests/export")
def export_tests_excel(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    tests = db.query(Test).filter(Test.lab_id == user.lab_id, Test.deleted_at.is_(None)).all()
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Tests"
    ws.append(["test_code", "test_name", "category", "sample_type", "container", "tat_hours", "base_rate", "is_active"])
    for t in tests:
        ws.append([
            t.code, t.name, t.category.name if t.category else "General",
            t.sample_type, t.container, t.tat_hours, float(t.base_rate), t.is_active
        ])
    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=msds-tests.xlsx"},
    )


@router.get("/tests/import-template")
def download_tests_import_template(user: User = Depends(get_current_user)):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "TestsTemplate"
    ws.append(["test_code", "test_name", "category", "sample_type", "container", "tat_hours", "base_rate"])
    ws.append(["VITD", "Vitamin D (25-OH)", "Hormones", "Serum", "SST (Yellow)", 12, 2500])
    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=tests-import-template.xlsx"},
    )


@router.post("/tests/import")
async def import_tests_excel(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="Excel (.xlsx) files only — CSV is not supported")
    content = await file.read()
    wb = openpyxl.load_workbook(BytesIO(content), data_only=True)
    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))
    if len(rows) < 2:
        raise HTTPException(status_code=400, detail="Excel file has no data rows")

    cat_map = {c.name.lower(): c.id for c in db.query(TestCategory).filter(TestCategory.lab_id == user.lab_id).all()}
    imported = 0
    failed = []
    for idx, row in enumerate(rows[1:], start=2):
        code = str(row[0] or "").strip().upper() if len(row) > 0 else ""
        name = str(row[1] or "").strip() if len(row) > 1 else ""
        cat_name = str(row[2] or "General").strip() if len(row) > 2 else "General"
        stype = str(row[3] or "Serum").strip() if len(row) > 3 else "Serum"
        cont = str(row[4] or "SST (Yellow)").strip() if len(row) > 4 else "SST (Yellow)"
        tat_raw = row[5] if len(row) > 5 else 6
        rate_raw = row[6] if len(row) > 6 else 0

        if not code or not name:
            failed.append({"row": idx, "reason": "Missing test_code or test_name"})
            continue
        try:
            tat = int(tat_raw or 6)
            rate = Decimal(str(rate_raw or 0))
        except Exception:
            failed.append({"row": idx, "reason": "Invalid tat_hours or base_rate"})
            continue

        existing = db.query(Test).filter(Test.lab_id == user.lab_id, Test.code == code).first()
        if existing:
            existing.name = name
            existing.sample_type = stype
            existing.container = cont
            existing.tat_hours = tat
            existing.base_rate = rate
        else:
            db.add(Test(
                lab_id=user.lab_id,
                code=code,
                name=name,
                category_id=cat_map.get(cat_name.lower()),
                sample_type=stype,
                container=cont,
                tat_hours=tat,
                base_rate=rate,
            ))
        imported += 1

    write_audit(db, user, "IMPORT_TESTS_XLSX", "test", file.filename, new_value=f"imported={imported}, failed={len(failed)}")
    db.commit()
    return {"imported_count": imported, "failed_rows": failed}


@router.get("/parameters")
def list_parameters(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    params = db.query(Parameter).filter(Parameter.lab_id == user.lab_id).all()
    return [
        {
            "id": p.id,
            "name": p.name,
            "unit": p.unit,
            "decimals": p.decimals,
            "result_type": p.result_type,
            "is_active": p.is_active,
        }
        for p in params
    ]


class ParameterCreate(BaseModel):
    name: str
    unit: Optional[str] = ""
    decimals: int = 2
    result_type: str = "numeric"
    test_id: Optional[int] = None
    normal_low: Optional[float] = None
    normal_high: Optional[float] = None


@router.post("/parameters")
def create_parameter(payload: ParameterCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = Parameter(
        lab_id=user.lab_id,
        name=payload.name.strip(),
        unit=payload.unit or "",
        decimals=payload.decimals,
        result_type=payload.result_type,
    )
    db.add(p)
    db.flush()
    if payload.test_id:
        db.add(TestParameter(test_id=payload.test_id, parameter_id=p.id, sort_order=99))
    if payload.normal_low is not None or payload.normal_high is not None:
        db.add(ReferenceRange(
            lab_id=user.lab_id,
            parameter_id=p.id,
            sex="All",
            age_from=0,
            age_to=120,
            normal_low=Decimal(str(payload.normal_low)) if payload.normal_low is not None else None,
            normal_high=Decimal(str(payload.normal_high)) if payload.normal_high is not None else None,
            range_text=f"{payload.normal_low} – {payload.normal_high}" if payload.normal_low is not None and payload.normal_high is not None else None,
        ))
    write_audit(db, user, "CREATE_PARAMETER", "parameter", p.name)
    db.commit()
    db.refresh(p)
    return {"id": p.id, "name": p.name}


@router.get("/parameters/import-template")
def download_parameters_template(user: User = Depends(get_current_user)):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "ParametersTemplate"
    ws.append(["test_code", "parameter_name", "unit", "decimals", "result_type", "normal_low", "normal_high", "critical_low", "critical_high"])
    ws.append(["CBC", "MCHC", "g/dL", 1, "numeric", 32.0, 36.0, "", ""])
    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    return StreamingResponse(
        buf,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=parameters-import-template.xlsx"},
    )


@router.post("/parameters/import")
async def import_parameters_excel(
    file: UploadFile = File(...),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    if not file.filename or not file.filename.lower().endswith(".xlsx"):
        raise HTTPException(status_code=400, detail="Excel (.xlsx) files only — CSV is not supported")
    content = await file.read()
    wb = openpyxl.load_workbook(BytesIO(content), data_only=True)
    ws = wb.active
    rows = list(ws.iter_rows(values_only=True))
    if len(rows) < 2:
        raise HTTPException(status_code=400, detail="Excel file has no data rows")

    tests_by_code = {t.code.upper(): t for t in db.query(Test).filter(Test.lab_id == user.lab_id).all()}
    imported = 0
    failed = []
    for idx, row in enumerate(rows[1:], start=2):
        tcode = str(row[0] or "").strip().upper() if len(row) > 0 else ""
        pname = str(row[1] or "").strip() if len(row) > 1 else ""
        unit = str(row[2] or "").strip() if len(row) > 2 else ""
        decimals = int(row[3] or 2) if len(row) > 3 and row[3] is not None else 2
        rtype = str(row[4] or "numeric").strip() if len(row) > 4 else "numeric"
        nl = row[5] if len(row) > 5 and row[5] not in (None, "") else None
        nh = row[6] if len(row) > 6 and row[6] not in (None, "") else None
        cl = row[7] if len(row) > 7 and row[7] not in (None, "") else None
        ch = row[8] if len(row) > 8 and row[8] not in (None, "") else None

        t = tests_by_code.get(tcode)
        if not t or not pname:
            failed.append({"row": idx, "reason": f"Invalid test_code '{tcode}' or missing parameter_name"})
            continue

        p = Parameter(lab_id=user.lab_id, name=pname, unit=unit, decimals=decimals, result_type=rtype)
        db.add(p)
        db.flush()
        db.add(TestParameter(test_id=t.id, parameter_id=p.id, sort_order=99))
        db.add(ReferenceRange(
            lab_id=user.lab_id,
            parameter_id=p.id,
            sex="All",
            age_from=0,
            age_to=120,
            normal_low=Decimal(str(nl)) if nl is not None else None,
            normal_high=Decimal(str(nh)) if nh is not None else None,
            critical_low=Decimal(str(cl)) if cl is not None else None,
            critical_high=Decimal(str(ch)) if ch is not None else None,
            range_text=f"{nl} – {nh}" if nl is not None and nh is not None else None,
        ))
        imported += 1

    write_audit(db, user, "IMPORT_PARAMETERS_XLSX", "parameter", file.filename, new_value=f"imported={imported}, failed={len(failed)}")
    db.commit()
    return {"imported_count": imported, "failed_rows": failed}


@router.get("/normal-values")
def list_normal_values(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(ReferenceRange).options(joinedload(ReferenceRange.parameter)).filter(ReferenceRange.lab_id == user.lab_id).all()
    return [
        {
            "id": r.id,
            "parameter_id": r.parameter_id,
            "parameter_name": r.parameter.name,
            "unit": r.parameter.unit,
            "sex": r.sex,
            "age_from": r.age_from,
            "age_to": r.age_to,
            "normal_low": float(r.normal_low) if r.normal_low is not None else None,
            "normal_high": float(r.normal_high) if r.normal_high is not None else None,
            "critical_low": float(r.critical_low) if r.critical_low is not None else None,
            "critical_high": float(r.critical_high) if r.critical_high is not None else None,
            "range_text": r.range_text,
        }
        for r in rows
    ]


@router.get("/interpretations")
def list_interpretations(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(Interpretation).filter(Interpretation.lab_id == user.lab_id).all()
    return [
        {
            "id": i.id,
            "test_id": i.test_id,
            "parameter_id": i.parameter_id,
            "condition_type": i.condition_type,
            "title": i.title,
            "text": i.text,
        }
        for i in rows
    ]


class InterpretationCreateIn(BaseModel):
    test_id: Optional[int] = None
    parameter_id: Optional[int] = None
    condition_type: str = "High"
    title: str
    text: str


@router.post("/interpretations")
def create_interpretation(payload: InterpretationCreateIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    interp = Interpretation(
        lab_id=user.lab_id,
        test_id=payload.test_id,
        parameter_id=payload.parameter_id,
        condition_type=payload.condition_type,
        title=payload.title.strip(),
        text=payload.text.strip(),
    )
    db.add(interp)
    write_audit(db, user, "CREATE_INTERPRETATION", "interpretation", interp.title)
    db.commit()
    db.refresh(interp)
    return {"id": interp.id, "title": interp.title}


@router.delete("/interpretations/{interp_id}")
def delete_interpretation(interp_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    interp = db.query(Interpretation).filter(Interpretation.id == interp_id, Interpretation.lab_id == user.lab_id).first()
    if not interp:
        raise HTTPException(status_code=404, detail="Interpretation not found")
    db.delete(interp)
    db.commit()
    return {"deleted": True}


@router.delete("/tests/{test_id}")
def delete_test(test_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    t = db.query(Test).filter(Test.id == test_id, Test.lab_id == user.lab_id).first()
    if not t:
        raise HTTPException(status_code=404, detail="Test not found")
    t.is_active = False
    write_audit(db, user, "DELETE_TEST", "test", t.code)
    db.commit()
    return {"deleted": True}


@router.delete("/parameters/{param_id}")
def delete_parameter(param_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    p = db.query(TestParameter).filter(TestParameter.id == param_id).first()
    if not p:
        raise HTTPException(status_code=404, detail="Parameter not found")
    db.delete(p)
    db.commit()
    return {"deleted": True}
