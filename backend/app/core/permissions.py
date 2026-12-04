import json
from typing import List, Dict
from fastapi import HTTPException, status
from sqlalchemy.orm import Session
from app.db.models import User, RolePermission

# Exact 10 Menus and Sub-Menus from Scope §3.3
MENU_CATALOG: List[Dict] = [
    {
        "menu": "dashboard",
        "label": "Dashboard",
        "submenus": [{"key": "overview", "label": "Overview"}],
    },
    {
        "menu": "patient",
        "label": "Patient",
        "submenus": [
            {"key": "list", "label": "Patient List"},
            {"key": "new", "label": "New Registration"},
            {"key": "doctors", "label": "Doctors"},
            {"key": "doctor-portal", "label": "Doctor Portal"},
        ],
    },
    {
        "menu": "samples",
        "label": "Samples",
        "submenus": [
            {"key": "tracking", "label": "Sample Tracking"},
            {"key": "home", "label": "Home Collection"},
            {"key": "camps", "label": "Camps"},
            {"key": "labels", "label": "Labels & Barcodes"},
        ],
    },
    {
        "menu": "results",
        "label": "Test Results",
        "submenus": [
            {"key": "entry", "label": "Result Entry"},
            {"key": "critical", "label": "Notification Center"},
            {"key": "patient-reports", "label": "Patient Reports"},
        ],
    },
    {
        "menu": "accounting",
        "label": "Accounting",
        "submenus": [
            {"key": "rates", "label": "Rate Lists"},
            {"key": "invoices", "label": "Invoices"},
            {"key": "payments", "label": "Payments"},
            {"key": "center-rates", "label": "CC Rates"},
            {"key": "cc-bills", "label": "CC Bills"},
            {"key": "doctor-rates", "label": "Doctor Rates"},
            {"key": "panel-rates", "label": "Panel Rates"},
            {"key": "packages", "label": "Packages"},
            {"key": "doctor-profit", "label": "Doctor Bills & Profit"},
            {"key": "corporate", "label": "CC Bills & Corporate"},
            {"key": "summary", "label": "Summary Reports"},
        ],
    },
    {
        "menu": "stock",
        "label": "Stock",
        "submenus": [
            {"key": "list", "label": "Stock List"},
            {"key": "add", "label": "Add Stock"},
            {"key": "issue", "label": "Issue Stock"},
            {"key": "expiry", "label": "Expiry Alerts"},
            {"key": "suppliers", "label": "Suppliers & Purchases"},
            {"key": "test-wise", "label": "Test-wise Stock"},
        ],
    },
    {
        "menu": "qc",
        "label": "Quality Control",
        "submenus": [
            {"key": "runs", "label": "QC Runs"},
            {"key": "summary", "label": "QC Summary"},
            {"key": "equipment", "label": "Equipment"},
            {"key": "machines", "label": "Machines"},
        ],
    },
    {
        "menu": "reports",
        "label": "Reports",
        "submenus": [
            {"key": "templates", "label": "Print & Templates"},
            {"key": "online", "label": "Online Reports"},
            {"key": "analytics", "label": "Analytics"},
        ],
    },
    {
        "menu": "msds",
        "label": "Test Settings",
        "submenus": [
            {"key": "tests", "label": "Tests"},
            {"key": "parameters", "label": "Parameters"},
            {"key": "normal-values", "label": "Normal Values"},
            {"key": "interpretations", "label": "Interpretations"},
        ],
    },
    {
        "menu": "admin",
        "label": "Admin",
        "submenus": [
            {"key": "centers", "label": "Collection Centers"},
            {"key": "users", "label": "Roles & Permissions"},
            {"key": "workflow", "label": "Workflow Rules"},
            {"key": "numbering", "label": "Numbering"},
            {"key": "print", "label": "Print Settings"},
            {"key": "reg-fields", "label": "Registration Fields"},
            {"key": "test-settings", "label": "Test Settings"},
            {"key": "workspace", "label": "Workspace Settings"},
            {"key": "audit", "label": "Audit Log"},
            {"key": "tadmin", "label": "Administrator"},
        ],
    },
]


def get_user_permissions(db: Session, user: User) -> Dict[str, List[str]]:
    role_code = user.role.code if user.role else ""
    if role_code == "tadmin":
        # Platform Administrator has a dedicated 8-section Master Admin workspace
        return {
            "admin": [
                "master-overview",
                "master-labs",
                "master-modules",
                "master-overrides",
                "master-msds",
                "master-quotas",
                "master-agents",
                "master-support",
                "tadmin",
            ]
        }

    from app.db.models import LabSetting
    disabled_row = (
        db.query(LabSetting)
        .filter(LabSetting.lab_id == user.lab_id, LabSetting.setting_key == "disabled_modules")
        .first()
    )
    disabled_set = set()
    if disabled_row and disabled_row.setting_value:
        try:
            disabled_set = set(json.loads(disabled_row.setting_value))
        except Exception:
            disabled_set = set(x.strip() for x in disabled_row.setting_value.split(",") if x.strip())

    result: Dict[str, List[str]] = {}
    super_cust_row = (
        db.query(LabSetting)
        .filter(LabSetting.lab_id == user.lab_id, LabSetting.setting_key == "super_role_customized")
        .first()
    ) if role_code == "super" else None
    if role_code == "super" and not (super_cust_row and super_cust_row.setting_value == "true"):
        for m in MENU_CATALOG:
            if m["menu"] not in disabled_set:
                result[m["menu"]] = [s["key"] for s in m["submenus"] if not (m["menu"] == "admin" and s["key"] == "tadmin")]
    else:
        rows = (
            db.query(RolePermission)
            .filter(RolePermission.role_id == user.role_id, RolePermission.allowed == True)
            .all()
        )
        for r in rows:
            if r.menu_key in disabled_set or r.menu_key == "_actions":
                continue
            if role_code == "super" and r.menu_key == "admin" and r.submenu_key == "tadmin":
                continue
            result.setdefault(r.menu_key, [])
            if r.submenu_key not in result[r.menu_key]:
                result[r.menu_key].append(r.submenu_key)

    # Apply per-user menu grants / revocations (allow & deny)
    if getattr(user, "custom_permissions_json", None):
        try:
            ov = json.loads(user.custom_permissions_json)
            for mkey, subs in (ov.get("allow") or {}).items():
                if mkey in disabled_set:
                    continue
                result.setdefault(mkey, [])
                for s in subs:
                    if s not in result[mkey]:
                        result[mkey].append(s)
            for mkey, subs in (ov.get("deny") or {}).items():
                if mkey in result:
                    result[mkey] = [s for s in result[mkey] if s not in subs]
                    if not result[mkey]:
                        del result[mkey]
        except Exception:
            pass
    return result


def get_user_actions(db: Session, user: User) -> Dict[str, bool]:
    from app.db.models import LabSetting

    role_code = user.role.code if user.role else ""
    if role_code == "tadmin":
        return {
            "add_payment": True,
            "edit_payment": True,
            "delete_payment": True,
            "edit_result": True,
            "verify_result": True,
            "approve_report": True,
            "return_result": True,
            "export_excel": True,
            "print_report": True,
            "change_cc": True,
        }
    if role_code == "super":
        super_acts = {
            "add_payment": True,
            "edit_payment": True,
            "delete_payment": True,
            "edit_result": True,
            "verify_result": True,
            "approve_report": True,
            "return_result": True,
            "export_excel": True,
            "print_report": True,
            "change_cc": True,
        }
        s_row = db.query(LabSetting).filter(LabSetting.lab_id == user.lab_id, LabSetting.setting_key == "super_actions_json").first()
        if s_row and s_row.setting_value:
            try:
                ov_acts = json.loads(s_row.setting_value)
                for k, v in ov_acts.items():
                    super_acts[k] = bool(v)
            except Exception:
                pass
        return super_acts
    rows = (
        db.query(RolePermission)
        .filter(
            RolePermission.role_id == user.role_id,
            RolePermission.menu_key == "_actions",
            RolePermission.allowed == True,
        )
        .all()
    )
    actions = {r.action: True for r in rows}

    # Check CC-wise "Allow CC Change" and CC-level payment/record controls
    cc_allow_change = False
    cc_ctrls: dict = {}
    if user.location_id is not None:
        cc_set = (
            db.query(LabSetting)
            .filter(
                LabSetting.lab_id == user.lab_id,
                LabSetting.setting_key == f"cc_allow_change_{user.location_id}",
            )
            .first()
        )
        cc_allow_change = bool(cc_set and cc_set.setting_value == "1")
        cc_ctrl_row = (
            db.query(LabSetting)
            .filter(
                LabSetting.lab_id == user.lab_id,
                LabSetting.setting_key == f"cc_controls_{user.location_id}",
            )
            .first()
        )
        if cc_ctrl_row and cc_ctrl_row.setting_value:
            try:
                cc_ctrls = json.loads(cc_ctrl_row.setting_value)
            except Exception:
                cc_ctrls = {}

    perms = get_user_permissions(db, user)
    has_patient_new = "new" in perms.get("patient", [])
    is_super = role_code == "super"

    add_pay = is_super or actions.get("add_payment", role_code in ("cashier", "accountant", "cc_admin", "cc_reception"))
    del_pay = is_super or actions.get("delete_payment", False)
    prt_rpt = is_super or actions.get("print_report", role_code not in ("report_viewer",))
    if cc_ctrls and not is_super:
        if cc_ctrls.get("can_receive_payments") is False:
            add_pay = False
        if cc_ctrls.get("can_refund") is False:
            del_pay = False
        if cc_ctrls.get("can_print_reports") is False:
            prt_rpt = False

    return {
        "add_payment": add_pay,
        "edit_payment": is_super or actions.get("edit_payment", False),
        "delete_payment": del_pay,
        "edit_result": is_super or actions.get("edit_result", role_code in ("tech", "patho", "cc_admin")),
        "verify_result": is_super or actions.get("verify_result", role_code in ("tech", "patho", "cc_admin")),
        "approve_report": is_super or actions.get("approve_report", role_code in ("patho", "report_approver", "cc_admin")),
        "return_result": is_super or actions.get("return_result", role_code in ("tech", "patho", "report_approver")),
        "export_excel": is_super or actions.get("export_excel", role_code not in ("report_viewer",)),
        "print_report": prt_rpt,
        "change_cc": bool(actions.get("change_cc", False) or (cc_allow_change and has_patient_new)),
        "can_give_discount": True if is_super else bool(cc_ctrls.get("can_give_discount", True)),
        "can_edit_patient": True if is_super else bool(cc_ctrls.get("can_edit_patient", True)),
        "max_discount_pct": 100 if is_super else int(cc_ctrls.get("max_discount_pct", 100) or 100),
    }


def require_action(db: Session, user: User, action_name: str):
    actions = get_user_actions(db, user)
    if not actions.get(action_name, False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Permission denied: missing '{action_name}' authority",
        )
