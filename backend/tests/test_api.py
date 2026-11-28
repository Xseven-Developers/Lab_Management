from fastapi.testclient import TestClient
import pytest
from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


def _login(client: TestClient, username: str, password: str) -> str:
    res = client.post("/api/v1/auth/login", json={"username": username, "password": password})
    assert res.status_code == 200, res.text
    return res.json()["access_token"]


def test_health(client: TestClient):
    res = client.get("/health")
    assert res.status_code == 200
    assert res.json()["status"] == "ok"


def test_super_admin_login_and_permissions(client: TestClient):
    token = _login(client, "admin", "admin123")
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).json()
    assert me["role_code"] == "super"
    assert "tadmin" not in me["permissions"]["admin"]
    assert len(me["permissions"]) == 10


def test_technical_admin_sees_tadmin(client: TestClient):
    token = _login(client, "techadmin", "tech123")
    me = client.get("/api/v1/auth/me", headers={"Authorization": f"Bearer {token}"}).json()
    assert me["role_code"] == "tadmin"
    assert "tadmin" in me["permissions"]["admin"]


def test_center_isolation_gulberg(client: TestClient):
    token = _login(client, "gulberg", "gulberg123")
    patients = client.get("/api/v1/patients", headers={"Authorization": f"Bearer {token}"}).json()
    assert len(patients) > 0
    for p in patients:
        assert "Gulberg" in p["location_name"]


def test_cashier_cannot_delete_payment(client: TestClient):
    token = _login(client, "cashier", "cashier123")
    res = client.delete("/api/v1/payments/1", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403


def test_registration_and_result_flagging(client: TestClient):
    token = _login(client, "admin", "admin123")
    headers = {"Authorization": f"Bearer {token}"}
    tests = client.get("/api/v1/msds/tests", headers=headers).json()
    cbc = next(t for t in tests if t["code"] == "CBC")
    bg = next(t for t in tests if t["code"] == "BG")

    reg_res = client.post(
        "/api/v1/registrations",
        headers=headers,
        json={
            "name": "Test Integration Patient",
            "age_years": 35,
            "gender": "Male",
            "mobile": "0300-9998877",
            "priority": "Urgent",
            "test_ids": [cbc["id"], bg["id"]],
            "discount_type": "percent",
            "discount_value": 10,
            "paid_amount": 500,
            "payment_method": "Cash",
        },
    )
    assert reg_res.status_code == 200, reg_res.text
    reg_id = reg_res.json()["registration_id"]

    res_detail = client.get(f"/api/v1/results/{reg_id}", headers=headers).json()
    cbc_rt = next(t for t in res_detail["tests"] if t["test_code"] == "CBC")
    hb_param = next(p for p in cbc_rt["parameters"] if p["name"] == "Haemoglobin")

    save_res = client.put(
        f"/api/v1/results/{cbc_rt['registration_test_id']}",
        headers=headers,
        json={"parameters": [{"parameter_id": hb_param["parameter_id"], "value_text": "6.5"}]},
    )
    assert save_res.status_code == 200

    res_after = client.get(f"/api/v1/results/{reg_id}", headers=headers).json()
    cbc_after = next(t for t in res_after["tests"] if t["test_code"] == "CBC")
    hb_after = next(p for p in cbc_after["parameters"] if p["name"] == "Haemoglobin")
    assert hb_after["flag"] == "CL"

    # Blood Group Rh Negative must never be flagged
    bg_rt = next(t for t in res_after["tests"] if t["test_code"] == "BG")
    if bg_rt["parameters"]:
        bg_p = bg_rt["parameters"][0]
        client.put(
            f"/api/v1/results/{bg_rt['registration_test_id']}",
            headers=headers,
            json={"parameters": [{"parameter_id": bg_p["parameter_id"], "value_text": "O Negative"}]},
        )
        res_bg = client.get(f"/api/v1/results/{reg_id}", headers=headers).json()
        bg_after = next(t for t in res_bg["tests"] if t["test_code"] == "BG")
        assert bg_after["parameters"][0]["flag"] is None


def test_excel_import_and_logo_upload(client: TestClient):
    from io import BytesIO
    import openpyxl

    token = _login(client, "admin", "admin123")
    headers = {"Authorization": f"Bearer {token}"}

    # CSV must be rejected
    csv_res = client.post(
        "/api/v1/msds/tests/import",
        headers=headers,
        files={"file": ("bad.csv", b"test_code,test_name\nX,Y", "text/csv")},
    )
    assert csv_res.status_code == 400

    # Valid .xlsx import
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.append(["test_code", "test_name", "category", "sample_type", "container", "tat_hours", "base_rate"])
    ws.append(["VITD", "Vitamin D (25-OH)", "Hormones", "Serum", "SST (Yellow)", 12, 2500])
    buf = BytesIO()
    wb.save(buf)
    buf.seek(0)
    xlsx_res = client.post(
        "/api/v1/msds/tests/import",
        headers=headers,
        files={"file": ("tests.xlsx", buf.getvalue(), "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet")},
    )
    assert xlsx_res.status_code == 200
    assert xlsx_res.json()["imported_count"] == 1

    # Logo upload
    tpls = client.get("/api/v1/admin/print-templates", headers=headers).json()
    tpl_id = tpls[0]["id"]
    logo_res = client.post(
        f"/api/v1/admin/print-templates/{tpl_id}/images?slot=lab_logo",
        headers=headers,
        files={"file": ("logo.png", b"\x89PNG\r\n\x1a\nfake", "image/png")},
    )
    assert logo_res.status_code == 200
    assert logo_res.json()["url"].startswith("/uploads/logos/")


def test_suppliers_purchase_orders_and_packages(client: TestClient):
    token = _login(client, "admin", "admin123")
    headers = {"Authorization": f"Bearer {token}"}

    # 1. Create supplier
    sup_res = client.post(
        "/api/v1/stock/suppliers",
        headers=headers,
        json={"name": "MedTech Reagents", "contact": "Bilal", "phone": "0300-9998887"},
    )
    assert sup_res.status_code == 200
    sup_id = sup_res.json()["id"]

    # 2. Create Purchase Order
    po_res = client.post(
        "/api/v1/stock/purchase-orders",
        headers=headers,
        json={
            "supplier_id": sup_id,
            "items": [{"item_name": "CBC Lyse 5L", "category": "Reagent", "unit": "bottles", "qty": 4, "unit_cost": 1200}],
        },
    )
    assert po_res.status_code == 200
    po_id = po_res.json()["id"]
    assert po_res.json()["total_amount"] == 4800.0

    # 3. Receive PO -> updates stock and supplier balance
    rcv_res = client.post(f"/api/v1/stock/purchase-orders/{po_id}/receive", headers=headers)
    assert rcv_res.status_code == 200
    assert rcv_res.json()["status"] == "Received"

    sups = client.get("/api/v1/stock/suppliers", headers=headers).json()
    medtech = next(s for s in sups if s["id"] == sup_id)
    assert medtech["balance"] == 4800.0

    # 4. Pay supplier
    pay_res = client.post(f"/api/v1/stock/suppliers/{sup_id}/pay", headers=headers, json={"amount": 2000})
    assert pay_res.status_code == 200
    assert pay_res.json()["balance"] == 2800.0

    # 5. Packages discount update
    pkgs = client.get("/api/v1/packages", headers=headers).json()
    assert len(pkgs) >= 1
    pkg_id = pkgs[0]["id"]
    upd_pkg = client.put(f"/api/v1/packages/{pkg_id}", headers=headers, json={"discount_pct": 20})
    assert upd_pkg.status_code == 200

