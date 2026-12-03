import json
import pathlib
from decimal import Decimal, InvalidOperation
from typing import Dict, Optional, Tuple
from sqlalchemy.orm import Session
from app.db.models import (
    TestCategory, Test, Parameter, TestParameter, ReferenceRange, Interpretation
)

DATA_PATH = pathlib.Path(__file__).with_name("master_test_ranges.json")

_CATEGORY_SAMPLE_DEFAULTS = {
    "Hematology": ("Whole Blood (EDTA)", "EDTA (Purple)", Decimal("500.00")),
    "Blood Bank": ("Whole Blood (EDTA)", "EDTA (Purple)", Decimal("600.00")),
    "Molecular Biology": ("Whole Blood / Swab", "EDTA / Sterile Tube", Decimal("3500.00")),
    "Microbiology": ("Swab / Urine / Culture", "Sterile Container", Decimal("800.00")),
    "Histopathology": ("Tissue Biopsy", "10% Formalin Jar", Decimal("2500.00")),
    "Cytology": ("Smear / Fluid", "Slide / Sterile Container", Decimal("1800.00")),
    "Radiology": ("Imaging Study", "Digital Film / CD", Decimal("1500.00")),
    "Special Chemistry": ("Serum", "SST (Yellow)", Decimal("1200.00")),
    "Chemical Pathology": ("Serum", "SST (Yellow)", Decimal("600.00")),
}

_PATIENT_TYPE_BANDS: Dict[str, Tuple[str, int, int]] = {
    "Male": ("Male", 12, 120),
    "Female": ("Female", 12, 120),
    "Child": ("Child", 1, 12),
    "Child2": ("Child2", 6, 12),
    "Infant": ("Infant", 0, 1),
    "New born": ("New born", 0, 0),
    "Not specified": ("All", 0, 120),
}


def _to_dec(raw: str) -> Optional[Decimal]:
    s = (raw or "").strip()
    if not s:
        return None
    try:
        return Decimal(s)
    except (InvalidOperation, ValueError):
        return None


def _is_zero(val: Optional[Decimal]) -> bool:
    return val is not None and val == Decimal("0")


def sync_master_test_ranges(db: Session, lab_id: int) -> Dict[str, int]:
    """Idempotently import master tests, parameters, patient-type reference ranges, and interpretation options."""
    if not DATA_PATH.exists():
        return {"tests_added": 0, "params_added": 0, "ranges_added": 0, "interpretations_added": 0}

    payload = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    rows = payload.get("rows", [])
    interp_options = payload.get("interpretations", [])

    existing_cats = {c.name.lower(): c for c in db.query(TestCategory).filter(TestCategory.lab_id == lab_id).all()}
    existing_tests = {t.code: t for t in db.query(Test).filter(Test.lab_id == lab_id).all()}
    existing_codes = set(existing_tests.keys())

    # Group spreadsheet rows by unique test code while preserving parameter order
    tests_grouped: Dict[str, Dict] = {}
    for r in rows:
        code = (r.get("code") or "").strip()
        tname = (r.get("test_name") or "").strip()
        if not code or not tname:
            continue
        cat_name = (r.get("category") or "General").strip() or "General"
        pname = (r.get("param_name") or tname).strip() or tname
        display_tname = pname if (tname.startswith("(") and tname.lower() in pname.lower()) else tname

        entry = tests_grouped.setdefault(code, {
            "code": code,
            "name": display_tname,
            "category": cat_name,
            "params": {},
        })
        entry["params"].setdefault(pname, []).append(r)

    tests_added = 0
    params_added = 0
    ranges_added = 0

    for code, tdata in tests_grouped.items():
        if code in existing_codes:
            t_existing = existing_tests[code]
            if (t_existing.base_rate or Decimal("0")) <= Decimal("0"):
                _, _, default_rate = _CATEGORY_SAMPLE_DEFAULTS.get(
                    tdata["category"], ("Serum", "SST (Yellow)", Decimal("600.00"))
                )
                t_existing.base_rate = default_rate
            continue

        cat_name = tdata["category"]
        cat = existing_cats.get(cat_name.lower())
        if not cat:
            cat = TestCategory(lab_id=lab_id, name=cat_name, department=cat_name)
            db.add(cat)
            db.flush()
            existing_cats[cat_name.lower()] = cat

        sample_type, container, default_rate = _CATEGORY_SAMPLE_DEFAULTS.get(
            cat_name, ("Serum", "SST (Yellow)", Decimal("600.00"))
        )
        test_obj = Test(
            lab_id=lab_id,
            code=code[:40],
            name=tdata["name"][:200],
            category_id=cat.id,
            sample_type=sample_type,
            container=container,
            method="Standard Protocol",
            tat_hours=24 if cat_name in ("Microbiology", "Histopathology", "Molecular Biology") else 6,
            base_rate=default_rate,
        )
        db.add(test_obj)
        db.flush()
        existing_codes.add(code)
        tests_added += 1

        for sort_idx, (pname, rr_rows) in enumerate(tdata["params"].items(), start=1):
            first_unit = next(((x.get("unit") or "").strip() for x in rr_rows if (x.get("unit") or "").strip()), "")
            # Detect whether parameter has real numeric limits vs qualitative word range
            has_numeric = False
            first_words = ""
            for x in rr_rows:
                w = (x.get("words") or "").strip()
                if w and not first_words:
                    first_words = w
                nv_l = _to_dec(x.get("min_val", ""))
                nv_h = _to_dec(x.get("max_val", ""))
                if (nv_h is not None and nv_h > 0) or (nv_l is not None and nv_h is not None and not (_is_zero(nv_l) and _is_zero(nv_h))):
                    has_numeric = True

            if has_numeric:
                rtype = "numeric"
            elif first_words.lower() in ("negative", "positive", "non-reactive", "non reactive", "reactive", "nil"):
                rtype = "pos_neg"
            else:
                rtype = "text"

            param_obj = Parameter(
                lab_id=lab_id,
                code=next(((x.get("param_ext_id") or "").strip()[:40] for x in rr_rows if (x.get("param_ext_id") or "").strip()), None),
                name=pname[:150],
                unit=first_unit[:40] if first_unit else "—",
                result_type=rtype,
                decimals=2,
            )
            db.add(param_obj)
            db.flush()
            params_added += 1
            db.add(TestParameter(test_id=test_obj.id, parameter_id=param_obj.id, sort_order=sort_idx))

            for x in rr_rows:
                ptype = (x.get("patient_type") or "Not specified").strip()
                sex, age_from, age_to = _PATIENT_TYPE_BANDS.get(ptype, (ptype[:20] or "All", 0, 120))
                nl = _to_dec(x.get("min_val", ""))
                nh = _to_dec(x.get("max_val", ""))
                cl = _to_dec(x.get("critical_min", ""))
                ch = _to_dec(x.get("critical_max", ""))
                words = (x.get("words") or "").strip()

                is_zero_placeholder = (_is_zero(nl) and _is_zero(nh))
                if not has_numeric or is_zero_placeholder or nl is None or nh is None:
                    n_low = None
                    n_high = None
                    c_low = None
                    c_high = None
                    if words and words.lower() not in ("(see below)", "see below"):
                        rtext = words
                    else:
                        raw_h = (x.get("max_val") or "").strip()
                        rtext = raw_h if raw_h and raw_h not in ("0", "0.0000", ".") else (words or "See Report")
                else:
                    n_low = nl
                    n_high = nh
                    c_low = cl if (cl is not None and cl > 0) else None
                    c_high = ch if (ch is not None and ch > 0) else None
                    if words and words.lower() not in ("(see below)", "see below"):
                        rtext = words
                    else:
                        rtext = f"{nl.normalize():f} – {nh.normalize():f}"

                db.add(ReferenceRange(
                    lab_id=lab_id,
                    parameter_id=param_obj.id,
                    sex=sex,
                    age_from=age_from,
                    age_to=age_to,
                    normal_low=n_low,
                    normal_high=n_high,
                    critical_low=c_low,
                    critical_high=c_high,
                    range_text=(rtext[:150] if rtext else None),
                ))
                ranges_added += 1

    # Import interpretation option templates idempotently
    existing_interp_titles = {
        (i.title or "").strip().lower()
        for i in db.query(Interpretation).filter(Interpretation.lab_id == lab_id).all()
    }
    tests_by_name = {
        t.name.strip().lower(): t.id
        for t in db.query(Test).filter(Test.lab_id == lab_id).all()
    }
    interps_added = 0
    for idx, title in enumerate(interp_options, start=1):
        clean_t = title.strip()
        if not clean_t or clean_t.lower() in existing_interp_titles:
            continue
        matched_test_id = tests_by_name.get(clean_t.lower())
        db.add(Interpretation(
            lab_id=lab_id,
            test_id=matched_test_id,
            parameter_id=None,
            condition_type="Clinical Note",
            title=clean_t[:150],
            text=clean_t,
            sort_order=idx,
        ))
        existing_interp_titles.add(clean_t.lower())
        interps_added += 1

    db.commit()
    return {
        "tests_added": tests_added,
        "params_added": params_added,
        "ranges_added": ranges_added,
        "interpretations_added": interps_added,
    }
