import React, { useEffect, useState } from 'react';
import { apiFetch } from '../../api/client';
import { useAppStore } from '../../store/useAppStore';
import { exportToXlsx, formatDateTime, formatMoney, printSection } from '../../utils/lab';
import { SearchSelect } from '../../components/ui/SearchSelect';

export const StockModule: React.FC = () => {
  const { activeSub, navigate, showToast } = useAppStore();
  const [stockLocs, setStockLocs] = useState<any[]>([]);
  const [issueTargetLoc, setIssueTargetLoc] = useState('Main Lab');
  const [items, setItems] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [suppliers, setSuppliers] = useState<any[]>([]);
  const [purchaseOrders, setPurchaseOrders] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [tests, setTests] = useState<any[]>([]);
  const [search, setSearch] = useState('');

  // Add stock form
  const [name, setName] = useState('');
  const [cat, setCat] = useState('Reagent');
  const [unit, setUnit] = useState('kits');
  const [lot, setLot] = useState('');
  const [qty, setQty] = useState('10');
  const [unitCost, setUnitCost] = useState('0');
  const [exp, setExp] = useState('2027-06-30');

  // Suppliers & PO state
  const [supTab, setSupTab] = useState<'po' | 'suppliers'>('po');
  const [supModalOpen, setSupModalOpen] = useState(false);
  const [supName, setSupName] = useState('');
  const [supContact, setSupContact] = useState('');
  const [supPhone, setSupPhone] = useState('');
  const [supEmail, setSupEmail] = useState('');
  const [paySup, setPaySup] = useState<any>(null);
  const [payAmt, setPayAmt] = useState('');

  // New PO modal state
  const [poModalOpen, setPoModalOpen] = useState(false);
  const [viewPO, setViewPO] = useState<any>(null);
  const [receivePO, setReceivePO] = useState<{
    po: any;
    invoice_number: string;
    shipment_charges: string;
    other_charges: string;
    items: { item_id: number; item_name: string; ordered: number; already: number; receive_qty: string; batch_no: string; expiry_date: string; unit_cost: string }[];
  } | null>(null);
  const [prevPOPicker, setPrevPOPicker] = useState<{ po: any; selectedIds: number[] } | null>(null);
  const [linkSearch, setLinkSearch] = useState('');
  const [poSupId, setPoSupId] = useState('');
  const [poExpDate, setPoExpDate] = useState('');
  const [poNotes, setPoNotes] = useState('');
  const [poItems, setPoItems] = useState<any[]>([
    { item_name: '', category: 'Reagent', unit: 'kits', qty: 10, unit_cost: 500, lot_no: '', expiry_date: '2027-12-31' },
  ]);

  // Issue/Reject modal state
  const [txTarget, setTxTarget] = useState<{ item: any; type: 'issue' | 'reject' } | null>(null);
  const [txQty, setTxQty] = useState('1');
  const [txReason, setTxReason] = useState('');

  // Product-first test linking
  const [linkItem, setLinkItem] = useState<any>(null);
  const [linkTestIds, setLinkTestIds] = useState<number[]>([]);

  const loadItems = (q = search) =>
    apiFetch<any[]>(`/stock/items${q ? `?search=${encodeURIComponent(q)}` : ''}`).then(setItems);

  const loadSuppliersAndPOs = async () => {
    const [sups, pos, stItems, stAlerts] = await Promise.all([
      apiFetch<any[]>('/stock/suppliers'),
      apiFetch<any[]>('/stock/purchase-orders'),
      apiFetch<any[]>('/stock/items').catch(() => []),
      apiFetch<any[]>('/stock/expiry-alerts').catch(() => []),
    ]);
    setSuppliers(sups);
    setPurchaseOrders(pos);
    setItems(stItems || []);
    setAlerts(stAlerts || []);
    if (sups.length > 0 && !poSupId) setPoSupId(String(sups[0].id));
  };

  useEffect(() => {
    if (activeSub === 'list' || activeSub === 'issue' || activeSub === 'test-wise') {
      loadItems();
      apiFetch<any[]>('/msds/tests').then(setTests);
    }
    if (activeSub === 'expiry') apiFetch<any[]>('/stock/expiry-alerts').then(setAlerts);
    if (activeSub === 'suppliers') loadSuppliersAndPOs();
    if (activeSub === 'issue') apiFetch<any[]>('/stock/movements').then(setMovements);
  }, [activeSub]);

  if (activeSub === 'add') {
    return (
      <div>
        <h1>Add Stock</h1>
        <div className="sub">Record new batch with separate entry date, unit cost, and expiry date</div>
        <div className="panel" style={{ maxWidth: 680 }}>
          <div className="grid2">
            <div><label>Product Name *</label><input value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. CBC Diluent 20L" style={{ width: '100%' }} /></div>
            <div><label>Category</label><input value={cat} onChange={(e) => setCat(e.target.value)} style={{ width: '100%' }} /></div>
            <div><label>Lot / Batch No *</label><input value={lot} onChange={(e) => setLot(e.target.value)} placeholder="e.g. LOT-2026-A" style={{ width: '100%' }} /></div>
            <div><label>Quantity *</label><input type="number" min="1" value={qty} onChange={(e) => setQty(e.target.value)} style={{ width: '100%' }} /></div>
            <div><label>Unit</label><input value={unit} onChange={(e) => setUnit(e.target.value)} style={{ width: '100%' }} /></div>
            <div><label>Unit Price / Cost (Rs) *</label><input type="number" min="0" step="0.01" value={unitCost} onChange={(e) => setUnitCost(e.target.value)} style={{ width: '100%' }} /></div>
            <div><label>Expiry Date *</label><input type="date" value={exp} onChange={(e) => setExp(e.target.value)} style={{ width: '100%' }} /></div>
          </div>
          <div style={{ marginTop: 14 }}>
            <button
              type="button"
              className="primary"
              onClick={async () => {
                if (!name.trim() || !lot.trim() || Number(qty) <= 0) {
                  showToast('Product Name, Lot No, and positive Quantity are required');
                  return;
                }
                await apiFetch('/stock/items', {
                  method: 'POST',
                  body: JSON.stringify({
                    name: name.trim(),
                    category: cat,
                    unit,
                    lot_no: lot.trim(),
                    qty: Number(qty),
                    unit_cost: Number(unitCost) || 0,
                    expiry_date: exp,
                  }),
                });
                showToast('Stock batch added');
                setName('');
                setLot('');
              }}
            >
              Save Stock Entry
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (activeSub === 'expiry') {
    return (
      <div>
        <h1>Expiry &amp; Low-Stock Alerts</h1>
        <div className="sub">Near-expiry batches and low-quantity items</div>
        <div className="panel">
          <table>
            <thead><tr><th>Product</th><th>Lot</th><th>Center</th><th className="num-col">Available</th><th>Expiry Date</th><th>Alert</th></tr></thead>
            <tbody>
              {alerts.map((a) => (
                <tr key={a.batch_id}>
                  <td><strong>{a.name}</strong></td>
                  <td>{a.lot_no}</td>
                  <td>{a.location}</td>
                  <td className="num-col">{a.qty_available}</td>
                  <td>{a.expiry_date}</td>
                  <td><span className={`tag ${a.alert_type === 'Expired' ? 'crit' : 'amber'}`}>{a.alert_type}</span></td>
                </tr>
              ))}
              {alerts.length === 0 && (
                <tr><td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: 18 }}>No expiry or low-stock alerts.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (activeSub === 'suppliers') {
    const poTotalPreview = poItems.reduce((s, it) => s + (Number(it.qty) || 0) * (Number(it.unit_cost) || 0), 0);
    return (
      <div>
        <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h1 style={{ margin: 0 }}>Suppliers &amp; Purchase Orders</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Create Purchase Orders, receive stock batches automatically, and manage supplier balances</div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <div className="seg">
              <button type="button" className={supTab === 'po' ? 'active' : ''} onClick={() => setSupTab('po')}>
                Purchase Orders ({purchaseOrders.length})
              </button>
              <button type="button" className={supTab === 'suppliers' ? 'active' : ''} onClick={() => setSupTab('suppliers')}>
                Suppliers ({suppliers.length})
              </button>
            </div>
            <button type="button" onClick={() => setSupModalOpen(true)}>+ Add Supplier</button>
            <button
              type="button"
              className="primary"
              onClick={() => {
                if (suppliers.length === 0) {
                  showToast('Please add a supplier first');
                  setSupModalOpen(true);
                  return;
                }
                if (!poSupId && suppliers[0]) setPoSupId(String(suppliers[0].id));
                setPoModalOpen(true);
              }}
            >
              + New Purchase Order
            </button>
          </div>
        </div>

        {supTab === 'po' ? (
          <div className="panel">
            <table>
              <thead>
                <tr>
                  <th>PO Number</th>
                  <th>Supplier</th>
                  <th>Items</th>
                  <th>Order Date</th>
                  <th>Expected</th>
                  <th className="num-col">Total</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {purchaseOrders.map((po) => (
                  <tr key={po.id}>
                    <td><strong>{po.po_number}</strong></td>
                    <td>{po.supplier_name}</td>
                    <td>
                      {po.items.map((it: any) => `${it.item_name} (${it.qty} ${it.unit})`).join(', ')}
                    </td>
                    <td>{po.order_date}</td>
                    <td>{po.expected_date || '—'}</td>
                    <td className="num-col"><strong>{formatMoney(po.total_amount)}</strong></td>
                    <td>
                      <span className={`tag ${po.status === 'Received' ? 'green' : po.status === 'Cancelled' ? 'red' : 'amber'}`}>
                        {po.status}
                      </span>
                    </td>
                    <td>
                      <div className="row" style={{ gap: 6 }}>
                        {(po.status === 'Ordered' || po.status === 'Partial') && (
                          <>
                            <button
                              type="button"
                              className="small primary"
                              onClick={() => {
                                setReceivePO({
                                  po,
                                  invoice_number: po.invoice_number || '',
                                  shipment_charges: String(po.shipment_charges || 0),
                                  other_charges: String(po.other_charges || 0),
                                  items: (po.items || []).map((it: any) => {
                                    const rem = Math.max(0, Number(it.qty) - Number(it.received_qty || 0));
                                    return {
                                      item_id: it.id,
                                      item_name: it.item_name,
                                      ordered: Number(it.qty),
                                      already: Number(it.received_qty || 0),
                                      receive_qty: String(rem),
                                      batch_no: it.lot_no || `${po.po_number}-B1`,
                                      expiry_date: it.expiry_date || '2027-12-31',
                                      unit_cost: String(it.unit_cost || 0),
                                    };
                                  }),
                                });
                              }}
                            >
                              Receive Shipment
                            </button>
                            {po.status === 'Ordered' && (
                              <button
                                type="button"
                                className="small danger"
                                onClick={async () => {
                                  await apiFetch(`/stock/purchase-orders/${po.id}/cancel`, { method: 'POST' });
                                  showToast(`${po.po_number} cancelled`);
                                  loadSuppliersAndPOs();
                                }}
                              >
                                Cancel
                              </button>
                            )}
                          </>
                        )}
                        <button type="button" className="small" onClick={() => setViewPO(po)}>
                          View &amp; Print
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
                {purchaseOrders.length === 0 && (
                  <tr>
                    <td colSpan={8} style={{ textAlign: 'center', color: 'var(--muted)', padding: 20 }}>
                      No purchase orders yet. Click <strong>+ New Purchase Order</strong> to create one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="panel">
            <table>
              <thead>
                <tr>
                  <th>Supplier</th>
                  <th>Contact Person</th>
                  <th>Phone</th>
                  <th>Email</th>
                  <th className="num-col">Payable Balance</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {suppliers.map((s) => (
                  <tr key={s.id}>
                    <td><strong>{s.name}</strong></td>
                    <td>{s.contact || '—'}</td>
                    <td>{s.phone || '—'}</td>
                    <td>{s.email || '—'}</td>
                    <td className="num-col"><strong>{formatMoney(s.balance)}</strong></td>
                    <td>
                      <button
                        type="button"
                        className="small primary"
                        disabled={Number(s.balance) <= 0}
                        onClick={() => {
                          setPaySup(s);
                          setPayAmt(String(s.balance));
                        }}
                      >
                        Pay Balance
                      </button>
                    </td>
                  </tr>
                ))}
                {suppliers.length === 0 && (
                  <tr>
                    <td colSpan={6} style={{ textAlign: 'center', color: 'var(--muted)', padding: 20 }}>
                      No suppliers yet. Click <strong>+ Add Supplier</strong> to create one.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* Add Supplier Modal */}
        {supModalOpen && (
          <div className="modal-backdrop" onClick={() => setSupModalOpen(false)}>
            <div className="modal-card" style={{ maxWidth: 460 }} onClick={(e) => e.stopPropagation()}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>Add Supplier</h3>
                <button type="button" className="small" onClick={() => setSupModalOpen(false)}>×</button>
              </div>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
                <div><label>Supplier Name *</label><input value={supName} onChange={(e) => setSupName(e.target.value)} style={{ width: '100%' }} autoFocus /></div>
                <div><label>Contact Person</label><input value={supContact} onChange={(e) => setSupContact(e.target.value)} style={{ width: '100%' }} /></div>
                <div><label>Phone</label><input value={supPhone} onChange={(e) => setSupPhone(e.target.value)} style={{ width: '100%' }} /></div>
                <div><label>Email</label><input value={supEmail} onChange={(e) => setSupEmail(e.target.value)} style={{ width: '100%' }} /></div>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setSupModalOpen(false)}>Cancel</button>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    if (!supName.trim()) {
                      showToast('Supplier name is required');
                      return;
                    }
                    await apiFetch('/stock/suppliers', {
                      method: 'POST',
                      body: JSON.stringify({ name: supName, contact: supContact, phone: supPhone, email: supEmail }),
                    });
                    showToast(`Supplier '${supName}' added`);
                    setSupName(''); setSupContact(''); setSupPhone(''); setSupEmail('');
                    setSupModalOpen(false);
                    loadSuppliersAndPOs();
                  }}
                >
                  Save Supplier
                </button>
              </div>
            </div>
          </div>
        )}

        {/* Pay Supplier Modal */}
        {paySup && (
          <div className="modal-backdrop" onClick={() => setPaySup(null)}>
            <div className="modal-card" style={{ maxWidth: 400 }} onClick={(e) => e.stopPropagation()}>
              <h3 style={{ margin: '0 0 8px' }}>Pay Supplier — {paySup.name}</h3>
              <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 10 }}>Current Payable Balance: {formatMoney(paySup.balance)}</div>
              <div>
                <label>Payment Amount (Rs)</label>
                <input type="number" value={payAmt} onChange={(e) => setPayAmt(e.target.value)} style={{ width: '100%' }} autoFocus />
              </div>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setPaySup(null)}>Cancel</button>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    const amt = Number(payAmt) || 0;
                    if (amt <= 0) {
                      showToast('Enter a positive payment amount');
                      return;
                    }
                    await apiFetch(`/stock/suppliers/${paySup.id}/pay`, {
                      method: 'POST',
                      body: JSON.stringify({ amount: amt }),
                    });
                    showToast(`Paid Rs ${amt} to ${paySup.name}`);
                    setPaySup(null);
                    loadSuppliersAndPOs();
                  }}
                >
                  Record Payment
                </button>
              </div>
            </div>
          </div>
        )}

        {/* New Purchase Order Modal */}
        {poModalOpen && (
          <div className="modal-backdrop" onClick={() => setPoModalOpen(false)}>
            <div className="modal-card" style={{ maxWidth: 820 }} onClick={(e) => e.stopPropagation()}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>New Purchase Order</h3>
                <button type="button" className="small" onClick={() => setPoModalOpen(false)}>×</button>
              </div>
              <div className="grid3" style={{ gap: 10, marginBottom: 12 }}>
                <div>
                  <label>Supplier *</label>
                  <SearchSelect
                    value={poSupId}
                    onChange={(v) => setPoSupId(v)}
                    placeholder="Type supplier name..."
                    emptyLabel="Select Supplier"
                    options={suppliers.map((s) => ({ value: String(s.id), label: s.name }))}
                  />
                </div>
                <div>
                  <label>Expected Delivery Date</label>
                  <input type="date" value={poExpDate} onChange={(e) => setPoExpDate(e.target.value)} style={{ width: '100%' }} />
                </div>
                <div>
                  <label>Notes</label>
                  <input value={poNotes} onChange={(e) => setPoNotes(e.target.value)} placeholder="Optional PO notes" style={{ width: '100%' }} />
                </div>
              </div>

              {(() => {
                const supPOs = purchaseOrders.filter((po) => String(po.supplier_id) === poSupId);
                const lowStockItems = items.filter((it) => Number(it.qty_available) <= 10);
                const uniqueStore = Array.from(new Map(items.map((x) => [x.name, x])).values());
                return (
                  <div style={{ background: 'var(--surface2)', padding: 10, borderRadius: 8, marginBottom: 12, display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <div className="grid2" style={{ gap: 10 }}>
                      <div>
                        <label style={{ fontSize: 12, fontWeight: 600 }}>Copy from Supplier's Previous PO ({supPOs.length})</label>
                        <select
                          value=""
                          onChange={(e) => {
                            const found = supPOs.find((p) => String(p.id) === e.target.value);
                            if (found && Array.isArray(found.items) && found.items.length > 0) {
                              setPrevPOPicker({
                                po: found,
                                selectedIds: found.items.map((it: any) => it.id),
                              });
                            }
                          }}
                          style={{ width: '100%' }}
                        >
                          <option value="">-- Select previous PO to copy --</option>
                          {supPOs.map((po) => (
                            <option key={po.id} value={String(po.id)}>{po.po_number} ({po.order_date}) — {formatMoney(po.total_amount)}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label style={{ fontSize: 12, fontWeight: 600 }}>Add Pre-Recorded Store Product ({uniqueStore.length})</label>
                        <SearchSelect
                          value=""
                          onChange={(val) => {
                            const picked = uniqueStore.find((x: any) => x.name === val);
                            if (picked) {
                              setPoItems([...poItems, {
                                item_name: picked.name,
                                category: picked.category || 'Reagent',
                                unit: picked.unit || 'pcs',
                                qty: 10,
                                unit_cost: picked.unit_cost || 0,
                                lot_no: '',
                                expiry_date: '2027-12-31',
                              }]);
                              showToast(`Added ${picked.name} from Store`);
                            }
                          }}
                          placeholder="Search pre-recorded store item..."
                          emptyLabel="-- Select store product --"
                          options={uniqueStore.map((x: any) => ({ value: x.name, label: x.name, sub: `${x.category} · Avail: ${x.qty_available}` }))}
                        />
                      </div>
                    </div>
                    {lowStockItems.length > 0 && (
                      <div>
                        <div style={{ fontSize: 11.5, fontWeight: 600, color: '#b45309', marginBottom: 4 }}>
                          Low Stock Quick-Add ({lowStockItems.length} items ≤ 10 units):
                        </div>
                        <div className="row" style={{ gap: 6, flexWrap: 'wrap' }}>
                          {lowStockItems.slice(0, 8).map((ls: any) => (
                            <button
                              key={ls.batch_id}
                              type="button"
                              className="small"
                              onClick={() => {
                                setPoItems([...poItems, {
                                  item_name: ls.name,
                                  category: ls.category || 'Reagent',
                                  unit: ls.unit || 'pcs',
                                  qty: 20,
                                  unit_cost: ls.unit_cost || 0,
                                  lot_no: '',
                                  expiry_date: '2027-12-31',
                                }]);
                                showToast(`Added low-stock item: ${ls.name}`);
                              }}
                            >
                              + {ls.name} ({ls.qty_available} left)
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                );
              })()}

              <div className="between" style={{ marginBottom: 8 }}>
                <strong>Order Items</strong>
                <button
                  type="button"
                  className="small"
                  onClick={() =>
                    setPoItems([...poItems, { item_name: '', category: 'Reagent', unit: 'kits', qty: 10, unit_cost: 500, lot_no: '', expiry_date: '2027-12-31' }])
                  }
                >
                  + Add Item Row
                </button>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Product Name *</th>
                    <th>Category</th>
                    <th>Unit</th>
                    <th>Qty</th>
                    <th>Unit Cost</th>
                    <th>Lot No</th>
                    <th>Expiry</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {poItems.map((it, idx) => (
                    <tr key={idx}>
                      <td>
                        <input
                          value={it.item_name}
                          onChange={(e) => setPoItems(poItems.map((x, i) => (i === idx ? { ...x, item_name: e.target.value } : x)))}
                          placeholder="e.g. CBC Lyse"
                          style={{ width: '100%' }}
                        />
                      </td>
                      <td>
                        <input
                          value={it.category}
                          onChange={(e) => setPoItems(poItems.map((x, i) => (i === idx ? { ...x, category: e.target.value } : x)))}
                          style={{ width: 85 }}
                        />
                      </td>
                      <td>
                        <input
                          value={it.unit}
                          onChange={(e) => setPoItems(poItems.map((x, i) => (i === idx ? { ...x, unit: e.target.value } : x)))}
                          style={{ width: 65 }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={it.qty}
                          onChange={(e) => setPoItems(poItems.map((x, i) => (i === idx ? { ...x, qty: Number(e.target.value) } : x)))}
                          style={{ width: 65 }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          value={it.unit_cost}
                          onChange={(e) => setPoItems(poItems.map((x, i) => (i === idx ? { ...x, unit_cost: Number(e.target.value) } : x)))}
                          style={{ width: 80 }}
                        />
                      </td>
                      <td>
                        <input
                          value={it.lot_no}
                          onChange={(e) => setPoItems(poItems.map((x, i) => (i === idx ? { ...x, lot_no: e.target.value } : x)))}
                          placeholder="Auto"
                          style={{ width: 85 }}
                        />
                      </td>
                      <td>
                        <input
                          type="date"
                          value={it.expiry_date}
                          onChange={(e) => setPoItems(poItems.map((x, i) => (i === idx ? { ...x, expiry_date: e.target.value } : x)))}
                          style={{ width: 130 }}
                        />
                      </td>
                      <td>
                        {poItems.length > 1 && (
                          <button type="button" className="small danger" onClick={() => setPoItems(poItems.filter((_, i) => i !== idx))}>×</button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>

              <div className="between" style={{ marginTop: 14 }}>
                <div style={{ fontSize: 14 }}>Estimated Total: <strong>{formatMoney(poTotalPreview)}</strong></div>
                <div className="row" style={{ gap: 8 }}>
                  <button type="button" onClick={() => setPoModalOpen(false)}>Cancel</button>
                  <button
                    type="button"
                    className="primary"
                    onClick={async () => {
                      const validItems = poItems.filter((it) => it.item_name.trim() && Number(it.qty) > 0);
                      if (!poSupId || validItems.length === 0) {
                        showToast('Select a supplier and enter at least one valid product & quantity');
                        return;
                      }
                      const res = await apiFetch<any>('/stock/purchase-orders', {
                        method: 'POST',
                        body: JSON.stringify({
                          supplier_id: Number(poSupId),
                          expected_date: poExpDate || null,
                          notes: poNotes || null,
                          items: validItems,
                        }),
                      });
                      showToast(`Purchase Order ${res.po_number} created`);
                      setPoModalOpen(false);
                      setPoItems([{ item_name: '', category: 'Reagent', unit: 'kits', qty: 10, unit_cost: 500, lot_no: '', expiry_date: '2027-12-31' }]);
                      loadSuppliersAndPOs();
                    }}
                  >
                    Create Purchase Order
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* View & Print Purchase Order Modal */}
        {viewPO && (
          <div className="modal-backdrop" onClick={() => setViewPO(null)}>
            <div className="modal-card" style={{ maxWidth: 680 }} onClick={(e) => e.stopPropagation()}>
              <div className="between" style={{ marginBottom: 12 }}>
                <h3 style={{ margin: 0 }}>Purchase Order — {viewPO.po_number}</h3>
                <button type="button" className="small" onClick={() => setViewPO(null)}>×</button>
              </div>
              <div id="po-print-sheet" style={{ background: '#fff', color: '#111827', padding: 18, borderRadius: 8, border: '1px solid #cbd5e1' }}>
                <div className="between" style={{ borderBottom: '2px solid #1d4ed8', paddingBottom: 10, marginBottom: 12 }}>
                  <div>
                    <strong style={{ fontSize: 17, color: '#1d4ed8' }}>PURCHASE ORDER</strong>
                    <div style={{ fontSize: 12, color: '#475569' }}>Lab Software Diagnostics</div>
                  </div>
                  <div style={{ textAlign: 'right', fontSize: 12 }}>
                    <div><strong>{viewPO.po_number}</strong></div>
                    <div>Date: {viewPO.order_date}</div>
                  </div>
                </div>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, fontSize: 12.5, marginBottom: 12 }}>
                  <div><strong>Supplier:</strong> {viewPO.supplier_name}</div>
                  <div><strong>Status:</strong> {viewPO.status}</div>
                  <div><strong>Expected Delivery:</strong> {viewPO.expected_date || '—'}</div>
                  <div><strong>Notes:</strong> {viewPO.notes || '—'}</div>
                </div>
                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                  <thead>
                    <tr style={{ background: '#f1f5f9', textAlign: 'left' }}>
                      <th style={{ padding: 6 }}>Product</th>
                      <th style={{ padding: 6 }}>Category</th>
                      <th style={{ padding: 6 }}>Qty</th>
                      <th style={{ padding: 6 }}>Unit Cost</th>
                      <th style={{ padding: 6 }}>Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {viewPO.items.map((it: any) => (
                      <tr key={it.id} style={{ borderBottom: '1px solid #e2e8f0' }}>
                        <td style={{ padding: 6 }}>{it.item_name}</td>
                        <td style={{ padding: 6 }}>{it.category}</td>
                        <td style={{ padding: 6 }}>{it.qty} {it.unit}</td>
                        <td style={{ padding: 6 }}>{formatMoney(it.unit_cost)}</td>
                        <td style={{ padding: 6 }}><strong>{formatMoney(it.qty * it.unit_cost)}</strong></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
                <div style={{ textAlign: 'right', marginTop: 12, fontSize: 14 }}>
                  Total Amount: <strong>{formatMoney(viewPO.total_amount)}</strong>
                </div>
              </div>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
                <button type="button" onClick={() => setViewPO(null)}>Close</button>
                <button type="button" className="primary" onClick={() => printSection('po-print-sheet')}>
                  Print Purchase Order
                </button>
              </div>
            </div>
          </div>
        )}

        {receivePO && (
          <div className="modal-backdrop">
            <div className="modal-card" style={{ maxWidth: 920, width: '96%' }}>
              <div className="between" style={{ marginBottom: 10 }}>
                <h2 style={{ margin: 0 }}>Receive Shipment — {receivePO.po.po_number} ({receivePO.po.supplier_name})</h2>
                <button type="button" className="small" onClick={() => setReceivePO(null)}>Close</button>
              </div>
              <div className="grid3" style={{ gap: 10, marginBottom: 12 }}>
                <label>
                  Supplier Invoice #
                  <input
                    value={receivePO.invoice_number}
                    onChange={(e) => setReceivePO({ ...receivePO, invoice_number: e.target.value })}
                    placeholder="e.g. INV-8821"
                  />
                </label>
                <label>
                  Shipment Charges (Rs)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={receivePO.shipment_charges}
                    onChange={(e) => setReceivePO({ ...receivePO, shipment_charges: e.target.value })}
                  />
                </label>
                <label>
                  Other Charges (Rs)
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={receivePO.other_charges}
                    onChange={(e) => setReceivePO({ ...receivePO, other_charges: e.target.value })}
                  />
                </label>
              </div>
              <table>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="num-col">Ordered</th>
                    <th className="num-col">Already Recv</th>
                    <th style={{ width: 95 }}>Receiving Qty</th>
                    <th style={{ width: 120 }}>Batch #</th>
                    <th style={{ width: 135 }}>Expiry Date</th>
                    <th style={{ width: 105 }}>Unit Price (Rs)</th>
                  </tr>
                </thead>
                <tbody>
                  {receivePO.items.map((row, idx) => (
                    <tr key={row.item_id}>
                      <td><strong>{row.item_name}</strong></td>
                      <td className="num-col">{row.ordered}</td>
                      <td className="num-col">{row.already}</td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max={Math.max(0, row.ordered - row.already)}
                          step="0.01"
                          value={row.receive_qty}
                          onChange={(e) => {
                            const copy = [...receivePO.items];
                            copy[idx] = { ...row, receive_qty: e.target.value };
                            setReceivePO({ ...receivePO, items: copy });
                          }}
                          style={{ width: '100%' }}
                        />
                      </td>
                      <td>
                        <input
                          value={row.batch_no}
                          onChange={(e) => {
                            const copy = [...receivePO.items];
                            copy[idx] = { ...row, batch_no: e.target.value };
                            setReceivePO({ ...receivePO, items: copy });
                          }}
                          style={{ width: '100%' }}
                        />
                      </td>
                      <td>
                        <input
                          type="date"
                          value={row.expiry_date}
                          onChange={(e) => {
                            const copy = [...receivePO.items];
                            copy[idx] = { ...row, expiry_date: e.target.value };
                            setReceivePO({ ...receivePO, items: copy });
                          }}
                          style={{ width: '100%' }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          value={row.unit_cost}
                          onChange={(e) => {
                            const copy = [...receivePO.items];
                            copy[idx] = { ...row, unit_cost: e.target.value };
                            setReceivePO({ ...receivePO, items: copy });
                          }}
                          style={{ width: '100%' }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14, flexWrap: 'wrap' }}>
                <button type="button" onClick={() => setReceivePO(null)}>Cancel</button>
                {(['receive', 'receive_price', 'receive_stock_price'] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    className={mode === 'receive_stock_price' ? 'primary' : ''}
                    onClick={async () => {
                      try {
                        const res = await apiFetch<any>(`/stock/purchase-orders/${receivePO.po.id}/receive`, {
                          method: 'POST',
                          body: JSON.stringify({
                            invoice_number: receivePO.invoice_number || null,
                            shipment_charges: Number(receivePO.shipment_charges) || 0,
                            other_charges: Number(receivePO.other_charges) || 0,
                            action_mode: mode,
                            items: receivePO.items.map((r) => ({
                              item_id: r.item_id,
                              receive_qty: Number(r.receive_qty) || 0,
                              batch_no: r.batch_no,
                              expiry_date: r.expiry_date || null,
                              unit_cost: Number(r.unit_cost) || 0,
                            })),
                          }),
                        });
                        showToast(`${receivePO.po.po_number}: ${res.status} (${mode.replace(/_/g, ' & ')})`);
                        setReceivePO(null);
                        loadSuppliersAndPOs();
                      } catch (err: any) {
                        showToast(err.message || 'Failed to receive shipment');
                      }
                    }}
                  >
                    {mode === 'receive'
                      ? 'Receive Shipment'
                      : mode === 'receive_price'
                        ? 'Receive Shipment & Update Price'
                        : 'Receive Shipment, Update Stock & Price'}
                  </button>
                ))}
              </div>
            </div>
          </div>
        )}

        {prevPOPicker && (
          <div className="modal-backdrop" style={{ zIndex: 90 }}>
            <div className="modal-card" style={{ maxWidth: 620 }}>
              <div className="between" style={{ marginBottom: 10 }}>
                <h2 style={{ margin: 0 }}>Select Items from {prevPOPicker.po.po_number}</h2>
                <button type="button" className="small" onClick={() => setPrevPOPicker(null)}>Close</button>
              </div>
              <div className="sub" style={{ marginBottom: 8 }}>Check the items and details you want to add to your Purchase Order</div>
              <table>
                <thead>
                  <tr>
                    <th style={{ width: 36 }}></th>
                    <th>Item</th>
                    <th>Category</th>
                    <th>Unit</th>
                    <th className="num-col">Qty</th>
                    <th className="num-col">Unit Price</th>
                  </tr>
                </thead>
                <tbody>
                  {(prevPOPicker.po.items || []).map((it: any) => {
                    const checked = prevPOPicker.selectedIds.includes(it.id);
                    return (
                      <tr key={it.id}>
                        <td>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={(e) => {
                              const nextIds = e.target.checked
                                ? [...prevPOPicker.selectedIds, it.id]
                                : prevPOPicker.selectedIds.filter((x) => x !== it.id);
                              setPrevPOPicker({ ...prevPOPicker, selectedIds: nextIds });
                            }}
                          />
                        </td>
                        <td><strong>{it.item_name}</strong></td>
                        <td>{it.category}</td>
                        <td>{it.unit}</td>
                        <td className="num-col">{it.qty}</td>
                        <td className="num-col">{formatMoney(it.unit_cost)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 12 }}>
                <button type="button" onClick={() => setPrevPOPicker(null)}>Cancel</button>
                <button
                  type="button"
                  className="primary"
                  onClick={() => {
                    const picked = (prevPOPicker.po.items || []).filter((it: any) =>
                      prevPOPicker.selectedIds.includes(it.id)
                    );
                    if (picked.length === 0) {
                      showToast('Select at least one item');
                      return;
                    }
                    const existingNonEmpty = poItems.filter((x) => x.item_name && x.item_name.trim());
                    setPoItems([
                      ...existingNonEmpty,
                      ...picked.map((it: any) => ({
                        item_name: it.item_name,
                        category: it.category || 'Reagent',
                        unit: it.unit || 'kits',
                        qty: it.qty || 10,
                        unit_cost: it.unit_cost || 0,
                        lot_no: '',
                        expiry_date: '2027-12-31',
                      })),
                    ]);
                    showToast(`Added ${picked.length} item(s) from ${prevPOPicker.po.po_number}`);
                    setPrevPOPicker(null);
                  }}
                >
                  Add Selected Items ({prevPOPicker.selectedIds.length})
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (activeSub === 'test-wise') {
    const filteredLinkItems = items.filter((it) =>
      !linkSearch.trim() ||
      it.name.toLowerCase().includes(linkSearch.toLowerCase()) ||
      it.category.toLowerCase().includes(linkSearch.toLowerCase())
    );
    return (
      <div>
        <div className="between" style={{ marginBottom: 12, flexWrap: 'wrap', gap: 8 }}>
          <div>
            <h1 style={{ margin: 0 }}>Test-wise &amp; Group Stock Link</h1>
            <div className="sub" style={{ marginBottom: 0 }}>Search and select a product, link tests individually or by category group, and configure auto-deduction</div>
          </div>
          <div className="row" style={{ gap: 8 }}>
            <label style={{ fontSize: 12, color: 'var(--muted)' }}>Auto-Deduct Stock:</label>
            <select
              defaultValue={localStorage.getItem('stock_deduct_on') || 'report_performance'}
              onChange={(e) => {
                localStorage.setItem('stock_deduct_on', e.target.value);
                showToast(`Stock deduction set to: ${e.target.value === 'sample_collection' ? 'On Sample Collection' : 'On Report Performance'}`);
              }}
            >
              <option value="sample_collection">On Sample Collection</option>
              <option value="report_performance">On Report Performance</option>
            </select>
          </div>
        </div>
        <div className="grid2">
          <div className="panel">
            <h3>1. Select Stock Product</h3>
            <input
              value={linkSearch}
              onChange={(e) => setLinkSearch(e.target.value)}
              placeholder="Search products..."
              style={{ width: '100%', marginBottom: 10 }}
            />
            {filteredLinkItems.map((it) => (
              <div
                key={it.batch_id}
                onClick={() => {
                  setLinkItem(it);
                  setLinkTestIds((it.linked_tests || []).map((lt: any) => lt.test_id));
                }}
                style={{
                  padding: '8px 10px',
                  borderBottom: '1px solid var(--border)',
                  cursor: 'pointer',
                  background: linkItem?.item_id === it.item_id ? 'var(--accent-bg)' : undefined,
                }}
              >
                <strong>{it.name}</strong> ({it.category}) · <span className="tag blue">{(it.linked_tests || []).length} test(s)</span>
              </div>
            ))}
          </div>
          <div className="panel">
            <div className="between" style={{ marginBottom: 10 }}>
              <h3 style={{ margin: 0 }}>2. Link Tests {linkItem ? `to ${linkItem.name}` : ''}</h3>
              {linkItem && (
                <div className="row" style={{ gap: 6 }}>
                  <select
                    defaultValue=""
                    onChange={(e) => {
                      const catName = e.target.value;
                      if (!catName) return;
                      const catTestIds = tests.filter((t) => (t.category || 'General') === catName).map((t) => t.id);
                      setLinkTestIds(Array.from(new Set([...linkTestIds, ...catTestIds])));
                      showToast(`Added all ${catName} tests`);
                      e.target.value = '';
                    }}
                  >
                    <option value="">+ Bulk Link Group / Category...</option>
                    {Array.from(new Set(tests.map((t) => t.category || 'General'))).map((c) => (
                      <option key={c} value={c}>{c}</option>
                    ))}
                  </select>
                  {linkTestIds.length > 0 && (
                    <button
                      type="button"
                      className="small danger"
                      onClick={() => setLinkTestIds([])}
                    >
                      Remove All ({linkTestIds.length})
                    </button>
                  )}
                </div>
              )}
            </div>
            {linkItem ? (
              <>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 12 }}>
                  {tests.map((t) => {
                    const checked = linkTestIds.includes(t.id);
                    return (
                      <div key={t.id} className="between" style={{ padding: '6px 8px', border: '1px solid var(--border)', borderRadius: 6 }}>
                        <span><strong>{t.code}</strong> — {t.name}</span>
                        <button
                          type="button"
                          className={`small ${checked ? 'danger' : 'primary'}`}
                          onClick={() =>
                            setLinkTestIds(checked ? linkTestIds.filter((x) => x !== t.id) : [...linkTestIds, t.id])
                          }
                        >
                          {checked ? 'Remove' : 'Add'}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <button
                  type="button"
                  className="primary"
                  onClick={async () => {
                    await apiFetch(`/stock/items/${linkItem.item_id}/test-links`, {
                      method: 'PUT',
                      body: JSON.stringify({ links: linkTestIds.map((id) => ({ test_id: id, qty_per_test: 1 })) }),
                    });
                    showToast('Test-wise stock links applied');
                    loadItems();
                  }}
                >
                  Apply
                </button>
              </>
            ) : (
              <div style={{ color: 'var(--muted)' }}>Select a product on the left.</div>
            )}
          </div>
        </div>
      </div>
    );
  }

  // Stock List & Issue
  return (
    <div>
      <div className="between" style={{ marginBottom: 12 }}>
        <div>
          <h1 style={{ margin: 0 }}>{activeSub === 'issue' ? 'Issue Stock & Movements' : 'Stock List'}</h1>
          <div className="sub" style={{ marginBottom: 0 }}>Batch-wise stock with center scope and over-issue protection</div>
        </div>
        <div className="row" style={{ gap: 8 }}>
          <button type="button" className="primary" onClick={() => navigate('stock', 'add')}>
            + Add Stock
          </button>
          <button type="button" onClick={() => exportToXlsx(items, 'stock-list.xlsx', 'Stock')}>
            Export Excel (.xlsx)
          </button>
        </div>
      </div>
      <div className="panel">
        <div className="row" style={{ marginBottom: 12 }}>
          <input
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              loadItems(e.target.value);
            }}
            placeholder="Product search (name, lot, category)..."
            style={{ flex: 1 }}
          />
        </div>
        <table>
          <thead>
            <tr>
              <th>Product</th>
              <th>Lot No</th>
              <th>CC</th>
              <th>Entry Date</th>
              <th>Expiry Date</th>
              <th className="num-col">Available</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {items.map((it) => (
              <tr key={it.batch_id}>
                <td><strong>{it.name}</strong> <span style={{ color: 'var(--muted)' }}>({it.category})</span></td>
                <td>{it.lot_no}</td>
                <td>{it.location_name}</td>
                <td>{it.entry_date}</td>
                <td>{it.expiry_date}</td>
                <td className="num-col"><strong>{it.qty_available} {it.unit}</strong></td>
                <td>
                  <div className="row" style={{ gap: 6 }}>
                    <button
                      type="button"
                      className="small primary"
                      onClick={() => {
                        setTxTarget({ item: it, type: 'issue' });
                        setTxQty('1');
                        setTxReason('');
                        if (stockLocs.length === 0) apiFetch<any[]>('/admin/locations').then(setStockLocs).catch(() => {});
                      }}
                    >
                      Issue
                    </button>
                    <button
                      type="button"
                      className="small danger"
                      onClick={() => {
                        setTxTarget({ item: it, type: 'reject' });
                        setTxQty('1');
                        setTxReason('Damaged / Failed QC');
                      }}
                    >
                      Reject
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {items.length === 0 && (
              <tr><td colSpan={7} style={{ textAlign: 'center', color: 'var(--muted)', padding: 18 }}>No stock items found.</td></tr>
            )}
          </tbody>
        </table>
      </div>

      {activeSub === 'issue' && movements.length > 0 && (
        <div className="panel">
          <h2>Recent Stock Movements</h2>
          <table>
            <thead><tr><th>Time</th><th>Type</th><th>Product</th><th>Lot</th><th className="num-col">Qty</th><th>Reason</th></tr></thead>
            <tbody>
              {movements.map((m) => (
                <tr key={m.id}>
                  <td>{formatDateTime(m.at)}</td>
                  <td><span className="tag blue">{m.tx_type}</span></td>
                  <td>{m.item_name}</td>
                  <td>{m.lot_no}</td>
                  <td className="num-col">{m.qty}</td>
                  <td>{m.reason}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Issue / Reject Stock Modal */}
      {txTarget && (
        <div className="modal-backdrop" onClick={() => setTxTarget(null)}>
          <div className="modal-card" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <h3 style={{ margin: '0 0 6px' }}>
              {txTarget.type === 'issue' ? 'Issue Stock' : 'Reject Stock'} — {txTarget.item.name}
            </h3>
            <div style={{ fontSize: 12, color: 'var(--muted)', marginBottom: 12 }}>
              Lot: {txTarget.item.lot_no} · Available: {txTarget.item.qty_available} {txTarget.item.unit}
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
              <div>
                <label>Quantity *</label>
                <input type="number" min="1" max={txTarget.item.qty_available} value={txQty} onChange={(e) => setTxQty(e.target.value)} style={{ width: '100%' }} autoFocus />
              </div>
              {txTarget.type === 'issue' && (
                <div>
                  <label>Issue To (Collection Center / Main Lab)</label>
                  <select value={issueTargetLoc} onChange={(e) => setIssueTargetLoc(e.target.value)} style={{ width: '100%' }}>
                    <option value="Main Lab">Main Lab (Internal Use)</option>
                    {stockLocs.map((l) => (
                      <option key={l.id} value={l.name}>{l.name}</option>
                    ))}
                  </select>
                </div>
              )}
              <div>
                <label>Reason</label>
                <input value={txReason} onChange={(e) => setTxReason(e.target.value)} placeholder="Optional note" style={{ width: '100%' }} />
              </div>
            </div>
            <div className="row" style={{ justifyContent: 'flex-end', gap: 8, marginTop: 14 }}>
              <button type="button" onClick={() => setTxTarget(null)}>Cancel</button>
              <button
                type="button"
                className={txTarget.type === 'reject' ? 'danger' : 'primary'}
                onClick={async () => {
                  try {
                    await apiFetch('/stock/issue', {
                      method: 'POST',
                      body: JSON.stringify({
                        batch_id: txTarget.item.batch_id,
                        qty: Number(txQty),
                        tx_type: txTarget.type,
                        reason: txTarget.type === 'issue' ? `[To: ${issueTargetLoc}] ${txReason || ''}`.trim() : (txReason || undefined),
                      }),
                    });
                    showToast(txTarget.type === 'issue' ? 'Stock issued' : 'Stock rejected');
                    setTxTarget(null);
                    loadItems();
                    if (activeSub === 'issue') apiFetch<any[]>('/stock/movements').then(setMovements);
                  } catch (e: any) {
                    showToast(e.message);
                  }
                }}
              >
                Confirm {txTarget.type === 'issue' ? 'Issue' : 'Reject'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
