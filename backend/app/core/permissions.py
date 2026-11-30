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
            {"key": "critical", "label": "Critical Values"},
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
            {"key": "doctor-rates", "label": "Doctor Rates"},
            {"key": "panel-rates", "label": "Panel Rates"},
            {"key": "packages", "label": "Packages"},
            {"key": "doctor-profit", "label": "Doctor Profit"},
            {"key": "corporate", "label": "Corporate"},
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
        "label": "MSDS",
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
            {"key": "centers", "label": "Collection Centers & Logins"},
            {"key": "users", "label": "Users & Roles"},
            {"key": "workflow", "label": "Workflow Rules"},
            {"key": "numbering", "label": "Numbering"},
            {"key": "print", "label": "Print Settings"},
            {"key": "reg-fields", "label": "Registration Fields"},
            {"key": "workspace", "label": "Workspace Settings"},
            {"key": "audit", "label": "Audit Log"},
            {"key": "tadmin", "label": "Technical Admin"},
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

    if role_code == "super":
        perms = {
            m["menu"]: [s["key"] for s in m["submenus"]]
            for m in MENU_CATALOG
            if m["menu"] not in disabled_set
        }
        # Scope §4.1 & §14.4: Technical Admin sub-page is hidden from Lab Super Admin
        if "admin" in perms:
            perms["admin"] = [s for s in perms["admin"] if s != "tadmin"]
        return perms

    rows = (
        db.query(RolePermission)
        .filter(RolePermission.role_id == user.role_id, RolePermission.allowed == True)
        .all()
    )
    result: Dict[str, List[str]] = {}
    for r in rows:
        if r.menu_key in disabled_set:
            continue
        result.setdefault(r.menu_key, [])
        if r.submenu_key not in result[r.menu_key]:
            result[r.menu_key].append(r.submenu_key)
    return result


def get_user_actions(db: Session, user: User) -> Dict[str, bool]:
    role_code = user.role.code if user.role else ""
    if role_code in ("tadmin", "super"):
        return {
            "add_payment": True,
            "edit_payment": True,
            "delete_payment": True,
            "edit_result": True,
            "verify_result": True,
            "approve_report": True,
            "return_result": True,
            "export_excel": True,
        }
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
    return {
        "add_payment": actions.get("add_payment", role_code in ("cashier", "accountant")),
        "edit_payment": actions.get("edit_payment", False),
        "delete_payment": actions.get("delete_payment", False),
        "edit_result": actions.get("edit_result", role_code in ("tech", "patho")),
        "verify_result": actions.get("verify_result", role_code in ("tech", "patho")),
        "approve_report": actions.get("approve_report", role_code == "patho"),
        "return_result": actions.get("return_result", role_code in ("tech", "patho")),
        "export_excel": actions.get("export_excel", True),
    }


def require_action(db: Session, user: User, action_name: str):
    actions = get_user_actions(db, user)
    if not actions.get(action_name, False):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Permission denied: missing '{action_name}' authority",
        )
