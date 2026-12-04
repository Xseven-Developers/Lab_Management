import re
from decimal import Decimal
from typing import Optional, Tuple, List
from sqlalchemy.orm import Session
from app.db.models import (
    Parameter, ReferenceRange, RateList, Rate, DoctorTestRate,
    DoctorCategoryRate, PanelRate, Test, QCRun
)


def parse_result_numeric(raw: str) -> Tuple[Optional[Decimal], Optional[str]]:
    """
    Scope §8.5: Symbols (<, >, <=, >=, ±) are valid; extract numeric part for limit checking.
    """
    if raw is None:
        return None, None
    s = str(raw).strip()
    if not s:
        return None, None
    m = re.match(r"^(<=|>=|<|>|±)?\s*(-?\d+(?:\.\d+)?)$", s)
    if not m:
        return None, None
    symbol = m.group(1)
    try:
        val = Decimal(m.group(2))
        return val, symbol
    except Exception:
        return None, symbol


def match_reference_range(
    ranges: List[ReferenceRange],
    sex: str = "All",
    age_years: Optional[int] = None,
) -> Optional[ReferenceRange]:
    """Select the best matching reference range across New born, Infant, Child, Male/Female, and All bands."""
    if not ranges:
        return None
    age = age_years if age_years is not None else 30
    sex_low = (sex or "All").strip().lower()

    if age_years is not None and age <= 0:
        for lbl in ("new born", "infant"):
            m = next((rr for rr in ranges if rr.sex.strip().lower() == lbl), None)
            if m:
                return m
    elif age_years is not None and age <= 1:
        m = next((rr for rr in ranges if rr.sex.strip().lower() == "infant"), None)
        if m:
            return m
    elif age_years is not None and 1 < age <= 12:
        for lbl in ("child", "child2"):
            m = next((rr for rr in ranges if rr.sex.strip().lower() == lbl), None)
            if m:
                return m

    for rr in ranges:
        if rr.sex.strip().lower() == sex_low and rr.age_from <= age <= rr.age_to:
            return rr
    for rr in ranges:
        if rr.sex.strip().lower() in ("all", "any") and rr.age_from <= age <= rr.age_to:
            return rr
    for rr in ranges:
        if rr.sex.strip().lower() == sex_low:
            return rr
    for rr in ranges:
        if rr.sex.strip().lower() in ("all", "any"):
            return rr
    return ranges[0]


def evaluate_flag(
    db: Session,
    parameter: Parameter,
    raw_value: str,
    sex: str = "All",
    age_years: Optional[int] = None,
) -> Tuple[Optional[str], Optional[Decimal], Optional[str], Optional[str]]:
    """
    Scope §8.4 & §8.5 Deterministic Rules Engine:
    - Blood Group: NEVER flagged as abnormal/low/high.
    - Symbol values (<1.00, >40, etc.): calculated against limits using numeric part.
    - Returns: (flag, numeric_val, symbol, normal_range_text)
    """
    if parameter.result_type == "blood_group":
        return None, None, None, "ABO / Rh"

    if parameter.result_type in ("pos_neg", "reactive", "text", "dropdown"):
        ranges = db.query(ReferenceRange).filter(ReferenceRange.parameter_id == parameter.id).all()
        matched_q = match_reference_range(ranges, sex, age_years)
        return None, None, None, (matched_q.range_text if matched_q else None)

    num_val, symbol = parse_result_numeric(raw_value)

    ranges = db.query(ReferenceRange).filter(ReferenceRange.parameter_id == parameter.id).all()
    matched = match_reference_range(ranges, sex, age_years)

    if not matched:
        return None, num_val, symbol, None

    range_text = matched.range_text
    if not range_text and matched.normal_low is not None and matched.normal_high is not None:
        range_text = f"{matched.normal_low} – {matched.normal_high}"

    if num_val is None:
        return None, None, symbol, range_text

    # Check Critical Limits first (CH / CL), then High / Low (H / L)
    if matched.critical_high is not None and num_val >= matched.critical_high:
        return "CH", num_val, symbol, range_text
    if matched.critical_low is not None and num_val <= matched.critical_low:
        return "CL", num_val, symbol, range_text
    if matched.normal_high is not None and num_val > matched.normal_high:
        return "H", num_val, symbol, range_text
    if matched.normal_low is not None and num_val < matched.normal_low:
        return "L", num_val, symbol, range_text

    return None, num_val, symbol, range_text


def resolve_test_rate(
    db: Session,
    lab_id: int,
    test: Test,
    location_id: int,
    doctor_id: Optional[int] = None,
    panel_id: Optional[int] = None,
) -> Tuple[Decimal, str]:
    """
    Scope §9.1 Rate Source Priority:
    1. Panel Rate (if panel selected)
    2. Doctor Rate (test-wise override first, then category %)
    3. Center Rate List for the registration's location
    4. Test base_rate fallback
    """
    if panel_id:
        pr = db.query(PanelRate).filter(PanelRate.panel_id == panel_id, PanelRate.test_id == test.id).first()
        if pr:
            return Decimal(pr.rate), "Panel"

    if doctor_id:
        dtr = db.query(DoctorTestRate).filter(
            DoctorTestRate.doctor_id == doctor_id, DoctorTestRate.test_id == test.id
        ).first()
        if dtr:
            return Decimal(dtr.rate), "Doctor"
        if test.category_id:
            dcr = db.query(DoctorCategoryRate).filter(
                DoctorCategoryRate.doctor_id == doctor_id,
                DoctorCategoryRate.category_id == test.category_id,
            ).first()
            if dcr:
                discounted = Decimal(test.base_rate) * (Decimal("100.00") - Decimal(dcr.percent)) / Decimal("100.00")
                return discounted.quantize(Decimal("0.01")), "Doctor"

    rl = db.query(RateList).filter(
        RateList.lab_id == lab_id, RateList.location_id == location_id, RateList.kind == "center"
    ).first()
    if rl:
        r = db.query(Rate).filter(Rate.rate_list_id == rl.id, Rate.test_id == test.id).first()
        if r:
            return Decimal(r.rate), "Center"

    return Decimal(test.base_rate), "Center"


def evaluate_westgard(
    obtained: Decimal,
    mean: Decimal,
    sd: Decimal,
    recent_runs: List[QCRun],
) -> Tuple[str, Optional[str]]:
    """
    Full Westgard Multi-Rule QC Evaluation:
    - 1-3s: |z| > 3 -> Fail (Random error)
    - 2-2s: two consecutive runs > +2SD or < -2SD -> Fail (Systematic shift)
    - R-4s: difference between two consecutive runs > 4SD -> Fail (Random error)
    - 4-1s: four consecutive runs exceed +1SD or -1SD on same side -> Fail (Systematic trend)
    - 10-x: ten consecutive runs fall on the same side of the mean -> Fail (Systematic bias)
    - 1-2s: |z| > 2 -> Warning
    """
    if sd == 0:
        return "Pass", None
    z = (obtained - mean) / sd
    if abs(z) > Decimal("3"):
        return "Fail", "1-3s (reject)"
    z_series = [z] + [(Decimal(r.obtained_value) - mean) / sd for r in recent_runs]
    if len(z_series) >= 2:
        prev_z = z_series[1]
        if (z > Decimal("2") and prev_z > Decimal("2")) or (z < Decimal("-2") and prev_z < Decimal("-2")):
            return "Fail", "2-2s (reject)"
        if abs(z - prev_z) > Decimal("4"):
            return "Fail", "R-4s (reject)"
    if len(z_series) >= 4:
        if all(x > Decimal("1") for x in z_series[:4]) or all(x < Decimal("-1") for x in z_series[:4]):
            return "Fail", "4-1s (reject)"
    if len(z_series) >= 10:
        if all(x > Decimal("0") for x in z_series[:10]) or all(x < Decimal("0") for x in z_series[:10]):
            return "Fail", "10-x (reject)"
    if abs(z) > Decimal("2"):
        return "Warning", "1-2s (warning)"
    return "Pass", None
