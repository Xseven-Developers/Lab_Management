from datetime import date, timedelta
from decimal import Decimal
from typing import Optional, List
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.orm import Session
from app.db.session import get_db
from app.db.models import (
    User, StockItem, StockBatch, StockTransaction, TestStockLink,
    Supplier, Location, PurchaseOrder, PurchaseOrderItem
)
from app.core.security import get_current_user, resolve_location_scope
from app.services.audit import write_audit

router = APIRouter(prefix="/stock", tags=["Stock"])


@router.get("/items")
def list_stock_items(
    search: Optional[str] = Query(None),
    location_id: Optional[int] = Query(None),
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    scope_loc = resolve_location_scope(user, location_id)
    q = db.query(StockBatch).filter(StockBatch.lab_id == user.lab_id)
    if scope_loc:
        q = q.filter(StockBatch.location_id == scope_loc)
    batches = q.order_by(StockBatch.expiry_date.asc()).all()
    out = []
    for b in batches:
        item = b.item
        if search:
            sq = search.lower().strip()
            if sq not in item.name.lower() and sq not in b.lot_no.lower() and sq not in item.category.lower():
                continue
        links = db.query(TestStockLink).filter(TestStockLink.stock_item_id == item.id).all()
        out.append({
            "batch_id": b.id,
            "item_id": item.id,
            "name": item.name,
            "category": item.category,
            "unit": item.unit,
            "lot_no": b.lot_no,
            "location_id": b.location_id,
            "location_name": b.location.name if b.location else "",
            "entry_date": b.entry_date.isoformat(),
            "issue_date": b.issue_date.isoformat() if b.issue_date else None,
            "expiry_date": b.expiry_date.isoformat(),
            "qty_received": float(b.qty_received),
            "qty_available": float(b.qty_available),
            "unit_cost": float(b.unit_cost),
            "item_unit_price": float(getattr(item, "unit_price", 0) or b.unit_cost or 0),
            "supplier_name": item.supplier.name if item.supplier else "",
            "linked_tests": [
                {"test_id": l.test_id, "code": l.test.code, "name": l.test.name, "qty_per_test": float(l.qty_per_test)}
                for l in links
            ],
        })
    return out


class AddStockRequest(BaseModel):
    name: str
    category: str = "Reagent"
    unit: str = "pcs"
    lot_no: str
    qty: float
    expiry_date: str
    unit_cost: float = 0.0
    location_id: Optional[int] = None


@router.post("/items")
def add_stock(payload: AddStockRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    loc_id = resolve_location_scope(user, payload.location_id)
    if not loc_id:
        main_loc = db.query(Location).filter(Location.lab_id == user.lab_id, Location.is_main == True).first()
        loc_id = main_loc.id if main_loc else 1

    item = db.query(StockItem).filter(StockItem.lab_id == user.lab_id, StockItem.name == payload.name.strip()).first()
    if not item:
        item = StockItem(
            lab_id=user.lab_id,
            name=payload.name.strip(),
            category=payload.category,
            unit=payload.unit,
            unit_price=Decimal(str(payload.unit_cost)),
        )
        db.add(item)
        db.flush()
    elif payload.unit_cost > 0:
        item.unit_price = Decimal(str(payload.unit_cost))

    qty = Decimal(str(payload.qty))
    batch = StockBatch(
        lab_id=user.lab_id,
        item_id=item.id,
        location_id=loc_id,
        lot_no=payload.lot_no.strip(),
        entry_date=date.today(),
        expiry_date=date.fromisoformat(payload.expiry_date),
        qty_received=qty,
        qty_available=qty,
        unit_cost=Decimal(str(payload.unit_cost)),
    )
    db.add(batch)
    db.flush()
    db.add(StockTransaction(
        lab_id=user.lab_id, batch_id=batch.id, tx_type="in", qty=qty, to_location_id=loc_id, by_user=user.id, reason="Stock added"
    ))
    write_audit(db, user, "ADD_STOCK", "stock_batch", batch.id, new_value=f"{item.name} x{qty}")
    db.commit()
    return {"batch_id": batch.id}


class IssueStockRequest(BaseModel):
    batch_id: int
    qty: float
    tx_type: str = "issue"  # issue | assign | return | reject
    to_location_id: Optional[int] = None
    reason: Optional[str] = None


@router.post("/issue")
def issue_or_move_stock(payload: IssueStockRequest, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    batch = db.query(StockBatch).filter(StockBatch.id == payload.batch_id, StockBatch.lab_id == user.lab_id).first()
    if not batch:
        raise HTTPException(status_code=404, detail="Stock batch not found")
    qty = Decimal(str(payload.qty))
    if qty <= 0:
        raise HTTPException(status_code=400, detail="Quantity must be positive")
    if qty > batch.qty_available:
        raise HTTPException(
            status_code=400,
            detail=f"Cannot {payload.tx_type} more than available stock ({batch.qty_available})",
        )

    batch.qty_available -= qty
    batch.issue_date = date.today()
    if payload.tx_type == "assign" and payload.to_location_id:
        dest = db.query(StockBatch).filter(
            StockBatch.lab_id == user.lab_id,
            StockBatch.item_id == batch.item_id,
            StockBatch.location_id == payload.to_location_id,
            StockBatch.lot_no == batch.lot_no,
        ).first()
        if dest:
            dest.qty_available += qty
            dest.qty_received += qty
        else:
            db.add(StockBatch(
                lab_id=user.lab_id,
                item_id=batch.item_id,
                location_id=payload.to_location_id,
                lot_no=batch.lot_no,
                entry_date=date.today(),
                expiry_date=batch.expiry_date,
                qty_received=qty,
                qty_available=qty,
                unit_cost=batch.unit_cost,
            ))

    db.add(StockTransaction(
        lab_id=user.lab_id,
        batch_id=batch.id,
        tx_type=payload.tx_type,
        qty=qty,
        from_location_id=batch.location_id,
        to_location_id=payload.to_location_id,
        reason=payload.reason or payload.tx_type.title(),
        by_user=user.id,
    ))
    write_audit(db, user, f"STOCK_{payload.tx_type.upper()}", "stock_batch", batch.id, new_value=str(qty))
    db.commit()
    return {"qty_available": float(batch.qty_available)}


@router.get("/movements")
def list_movements(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    rows = db.query(StockTransaction).filter(StockTransaction.lab_id == user.lab_id).order_by(StockTransaction.id.desc()).limit(100).all()
    return [
        {
            "id": t.id,
            "tx_type": t.tx_type,
            "item_name": t.batch.item.name,
            "lot_no": t.batch.lot_no,
            "qty": float(t.qty),
            "reason": t.reason,
            "at": t.at.isoformat(),
        }
        for t in rows
    ]


@router.get("/expiry-alerts")
def expiry_alerts(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    soon = date.today() + timedelta(days=90)
    batches = db.query(StockBatch).filter(
        StockBatch.lab_id == user.lab_id,
        (StockBatch.expiry_date <= soon) | (StockBatch.qty_available <= 10),
    ).all()
    return [
        {
            "batch_id": b.id,
            "name": b.item.name,
            "lot_no": b.lot_no,
            "location": b.location.name if b.location else "",
            "qty_available": float(b.qty_available),
            "expiry_date": b.expiry_date.isoformat(),
            "alert_type": "Expired" if b.expiry_date < date.today() else ("Low Stock" if b.qty_available <= 10 else "Near Expiry"),
        }
        for b in batches
    ]


@router.get("/suppliers")
def list_suppliers(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    return [
        {
            "id": s.id,
            "name": s.name,
            "contact": s.contact,
            "phone": s.phone,
            "email": s.email,
            "balance": float(s.balance),
        }
        for s in db.query(Supplier).filter(Supplier.lab_id == user.lab_id).order_by(Supplier.id.desc()).all()
    ]


class SupplierCreate(BaseModel):
    name: str
    contact: Optional[str] = None
    phone: Optional[str] = None
    email: Optional[str] = None


@router.post("/suppliers")
def create_supplier(payload: SupplierCreate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    if not payload.name.strip():
        raise HTTPException(status_code=400, detail="Supplier name is required")
    s = Supplier(
        lab_id=user.lab_id,
        name=payload.name.strip(),
        contact=payload.contact.strip() if payload.contact else None,
        phone=payload.phone.strip() if payload.phone else None,
        email=payload.email.strip() if payload.email else None,
        balance=Decimal("0.00"),
    )
    db.add(s)
    write_audit(db, user, "CREATE_SUPPLIER", "supplier", s.name)
    db.commit()
    db.refresh(s)
    return {"id": s.id, "name": s.name}


class SupplierPayIn(BaseModel):
    amount: float
    notes: Optional[str] = None


@router.post("/suppliers/{supplier_id}/pay")
def pay_supplier(supplier_id: int, payload: SupplierPayIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    s = db.query(Supplier).filter(Supplier.id == supplier_id, Supplier.lab_id == user.lab_id).first()
    if not s:
        raise HTTPException(status_code=404, detail="Supplier not found")
    amt = Decimal(str(payload.amount))
    if amt <= 0:
        raise HTTPException(status_code=400, detail="Payment amount must be positive")
    s.balance = max(Decimal("0.00"), s.balance - amt)
    write_audit(db, user, "PAY_SUPPLIER", "supplier", s.name, new_value=f"Paid Rs {amt}")
    db.commit()
    return {"id": s.id, "balance": float(s.balance)}


@router.get("/purchase-orders")
def list_purchase_orders(user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    pos = db.query(PurchaseOrder).filter(PurchaseOrder.lab_id == user.lab_id).order_by(PurchaseOrder.id.desc()).all()
    return [
        {
            "id": po.id,
            "po_number": po.po_number,
            "supplier_id": po.supplier_id,
            "supplier_name": po.supplier.name if po.supplier else "",
            "location_name": po.location.name if po.location else "",
            "status": po.status,
            "order_date": po.order_date.isoformat(),
            "expected_date": po.expected_date.isoformat() if po.expected_date else None,
            "invoice_number": getattr(po, "invoice_number", None),
            "shipment_charges": float(getattr(po, "shipment_charges", 0) or 0),
            "other_charges": float(getattr(po, "other_charges", 0) or 0),
            "total_amount": float(po.total_amount),
            "notes": po.notes,
            "items": [
                {
                    "id": it.id,
                    "item_name": it.item_name,
                    "category": it.category,
                    "unit": it.unit,
                    "qty": float(it.qty),
                    "received_qty": float(getattr(it, "received_qty", 0) or 0),
                    "unit_cost": float(it.unit_cost),
                    "lot_no": it.lot_no,
                    "expiry_date": it.expiry_date.isoformat() if it.expiry_date else None,
                }
                for it in po.items
            ],
        }
        for po in pos
    ]


class POItemIn(BaseModel):
    item_name: str
    category: str = "Reagent"
    unit: str = "kits"
    qty: float
    unit_cost: float = 0.0
    lot_no: Optional[str] = None
    expiry_date: Optional[str] = None


class POCreateIn(BaseModel):
    supplier_id: int
    expected_date: Optional[str] = None
    notes: Optional[str] = None
    items: List[POItemIn]


@router.post("/purchase-orders")
def create_purchase_order(payload: POCreateIn, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    sup = db.query(Supplier).filter(Supplier.id == payload.supplier_id, Supplier.lab_id == user.lab_id).first()
    if not sup:
        raise HTTPException(status_code=404, detail="Supplier not found")
    if not payload.items:
        raise HTTPException(status_code=400, detail="Purchase order must have at least one item")
    loc_id = resolve_location_scope(user, None)
    if not loc_id:
        main_loc = db.query(Location).filter(Location.lab_id == user.lab_id, Location.is_main == True).first()
        loc_id = main_loc.id if main_loc else 1

    count = db.query(PurchaseOrder).filter(PurchaseOrder.lab_id == user.lab_id).count()
    po_num = f"PO-{1001 + count}"
    total = sum(Decimal(str(it.qty)) * Decimal(str(it.unit_cost)) for it in payload.items)
    po = PurchaseOrder(
        lab_id=user.lab_id,
        po_number=po_num,
        supplier_id=sup.id,
        location_id=loc_id,
        status="Ordered",
        order_date=date.today(),
        expected_date=date.fromisoformat(payload.expected_date) if payload.expected_date else None,
        total_amount=total,
        notes=payload.notes,
        created_by=user.id,
    )
    db.add(po)
    db.flush()
    for it in payload.items:
        db.add(PurchaseOrderItem(
            po_id=po.id,
            item_name=it.item_name.strip(),
            category=it.category,
            unit=it.unit,
            qty=Decimal(str(it.qty)),
            unit_cost=Decimal(str(it.unit_cost)),
            lot_no=it.lot_no.strip() if it.lot_no else None,
            expiry_date=date.fromisoformat(it.expiry_date) if it.expiry_date else None,
        ))
    write_audit(db, user, "CREATE_PO", "purchase_order", po.po_number, new_value=f"{sup.name} Rs {total}")
    db.commit()
    db.refresh(po)
    return {"id": po.id, "po_number": po.po_number, "total_amount": float(po.total_amount)}


class POReceiveItemIn(BaseModel):
    item_id: int
    receive_qty: float
    batch_no: Optional[str] = None
    expiry_date: Optional[str] = None
    unit_cost: Optional[float] = None


class POReceiveIn(BaseModel):
    invoice_number: Optional[str] = None
    shipment_charges: float = 0.0
    other_charges: float = 0.0
    action_mode: str = "receive_stock_price"  # receive | receive_price | receive_stock_price
    items: Optional[List[POReceiveItemIn]] = None


@router.post("/purchase-orders/{po_id}/receive")
def receive_purchase_order(
    po_id: int,
    payload: Optional[POReceiveIn] = None,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id, PurchaseOrder.lab_id == user.lab_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    if po.status in ("Received", "Cancelled"):
        raise HTTPException(status_code=400, detail=f"Purchase order is already {po.status}")

    action_mode = payload.action_mode if payload else "receive_stock_price"
    update_stock = action_mode in ("receive", "receive_stock_price")
    update_price = action_mode in ("receive_price", "receive_stock_price")

    item_map = {it.item_id: it for it in (payload.items or [])} if payload and payload.items else None
    shipment_amt = Decimal("0.00")

    for it in po.items:
        already = Decimal(str(getattr(it, "received_qty", 0) or 0))
        remaining = max(Decimal("0.00"), Decimal(str(it.qty)) - already)
        if item_map is not None:
            pin = item_map.get(it.id)
            if not pin or pin.receive_qty <= 0:
                continue
            recv_qty = Decimal(str(pin.receive_qty))
            if recv_qty > remaining:
                raise HTTPException(status_code=400, detail=f"Receiving qty for {it.item_name} exceeds remaining ({remaining})")
            batch_no = (pin.batch_no or "").strip() or it.lot_no or f"{po.po_number}-LOT"
            exp_date = date.fromisoformat(pin.expiry_date) if pin.expiry_date else (it.expiry_date or (date.today() + timedelta(days=365)))
            unit_cost = Decimal(str(pin.unit_cost)) if pin.unit_cost is not None else Decimal(str(it.unit_cost))
        else:
            recv_qty = remaining
            if recv_qty <= 0:
                continue
            batch_no = it.lot_no or f"{po.po_number}-LOT"
            exp_date = it.expiry_date or (date.today() + timedelta(days=365))
            unit_cost = Decimal(str(it.unit_cost))

        it.received_qty = already + recv_qty
        it.lot_no = batch_no
        it.expiry_date = exp_date
        if update_price:
            it.unit_cost = unit_cost

        shipment_amt += recv_qty * unit_cost

        item = db.query(StockItem).filter(StockItem.lab_id == user.lab_id, StockItem.name == it.item_name).first()
        if not item:
            item = StockItem(
                lab_id=user.lab_id,
                name=it.item_name,
                category=it.category,
                unit=it.unit,
                unit_price=unit_cost if update_price else Decimal(str(it.unit_cost)),
                supplier_id=po.supplier_id,
            )
            db.add(item)
            db.flush()
        elif update_price:
            item.unit_price = unit_cost

        if update_stock:
            batch = StockBatch(
                lab_id=user.lab_id,
                item_id=item.id,
                location_id=po.location_id,
                lot_no=batch_no,
                entry_date=date.today(),
                expiry_date=exp_date,
                qty_received=recv_qty,
                qty_available=recv_qty,
                unit_cost=unit_cost,
            )
            db.add(batch)
            db.flush()
            db.add(StockTransaction(
                lab_id=user.lab_id,
                batch_id=batch.id,
                tx_type="in",
                qty=recv_qty,
                to_location_id=po.location_id,
                by_user=user.id,
                reason=f"Received via {po.po_number}" + (f" (Inv {payload.invoice_number})" if payload and payload.invoice_number else ""),
            ))

    ship_chg = Decimal(str(payload.shipment_charges if payload else 0.0))
    other_chg = Decimal(str(payload.other_charges if payload else 0.0))
    if payload and payload.invoice_number:
        po.invoice_number = payload.invoice_number.strip()
    po.shipment_charges = Decimal(str(getattr(po, "shipment_charges", 0) or 0)) + ship_chg
    po.other_charges = Decimal(str(getattr(po, "other_charges", 0) or 0)) + other_chg
    if update_price:
        po.total_amount = sum(Decimal(str(it.qty)) * Decimal(str(it.unit_cost)) for it in po.items)

    if po.supplier:
        po.supplier.balance = po.supplier.balance + shipment_amt + ship_chg + other_chg

    all_done = all(Decimal(str(getattr(it, "received_qty", 0) or 0)) >= Decimal(str(it.qty)) for it in po.items)
    po.status = "Received" if all_done else "Partial"
    write_audit(db, user, "RECEIVE_PO", "purchase_order", po.po_number, new_value=f"{po.status} ({action_mode})")
    db.commit()
    return {"status": po.status, "po_number": po.po_number, "total_amount": float(po.total_amount)}


@router.post("/purchase-orders/{po_id}/cancel")
def cancel_purchase_order(po_id: int, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    po = db.query(PurchaseOrder).filter(PurchaseOrder.id == po_id, PurchaseOrder.lab_id == user.lab_id).first()
    if not po:
        raise HTTPException(status_code=404, detail="Purchase order not found")
    if po.status == "Received":
        raise HTTPException(status_code=400, detail="Cannot cancel a received purchase order")
    po.status = "Cancelled"
    write_audit(db, user, "CANCEL_PO", "purchase_order", po.po_number)
    db.commit()
    return {"status": "Cancelled"}


class TestLinksUpdate(BaseModel):
    links: List[dict]  # [{test_id, qty_per_test}]


@router.put("/items/{item_id}/test-links")
def update_test_links(item_id: int, payload: TestLinksUpdate, user: User = Depends(get_current_user), db: Session = Depends(get_db)):
    item = db.query(StockItem).filter(StockItem.id == item_id, StockItem.lab_id == user.lab_id).first()
    if not item:
        raise HTTPException(status_code=404, detail="Stock item not found")
    db.query(TestStockLink).filter(TestStockLink.stock_item_id == item.id).delete()
    for l in payload.links:
        db.add(TestStockLink(
            lab_id=user.lab_id,
            stock_item_id=item.id,
            test_id=int(l["test_id"]),
            qty_per_test=Decimal(str(l.get("qty_per_test", 1))),
            unit=item.unit,
        ))
    db.commit()
    return {"linked": len(payload.links)}
