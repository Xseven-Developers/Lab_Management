-- ============================================================================
-- Medical Laboratory Management Software — PostgreSQL Database Schema (v5.1)
-- Mapped to Final Scope v5.1 §20
-- ============================================================================

-- 1. Platform (Technical Admin)
CREATE TABLE IF NOT EXISTS platform_admins (
    id SERIAL PRIMARY KEY,
    username VARCHAR(64) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(120) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS laboratories (
    id SERIAL PRIMARY KEY,
    name VARCHAR(200) NOT NULL,
    code VARCHAR(40) UNIQUE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'active', -- active, suspended
    subscription_plan VARCHAR(50) NOT NULL DEFAULT 'enterprise',
    subscription_expiry DATE,
    phone VARCHAR(40),
    email VARCHAR(120),
    address TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS role_templates (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER REFERENCES laboratories(id),
    name VARCHAR(80) NOT NULL,
    description TEXT,
    is_system BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS role_permissions (
    id SERIAL PRIMARY KEY,
    role_template_id INTEGER NOT NULL REFERENCES role_templates(id) ON DELETE CASCADE,
    menu_key VARCHAR(60) NOT NULL,
    submenu_key VARCHAR(60) NOT NULL,
    action VARCHAR(60) NOT NULL DEFAULT 'view', -- view, create, edit, delete, export, approve, edit_payment, delete_payment
    allowed BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE(role_template_id, menu_key, submenu_key, action)
);

CREATE TABLE IF NOT EXISTS lab_settings (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    setting_key VARCHAR(100) NOT NULL,
    setting_value TEXT,
    is_locked BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(lab_id, setting_key)
);

CREATE TABLE IF NOT EXISTS subscriptions (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    plan_name VARCHAR(60) NOT NULL,
    max_users INTEGER NOT NULL DEFAULT 50,
    max_locations INTEGER NOT NULL DEFAULT 10,
    starts_at DATE NOT NULL,
    expires_at DATE NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS platform_audit_logs (
    id SERIAL PRIMARY KEY,
    platform_admin_id INTEGER REFERENCES platform_admins(id),
    lab_id INTEGER REFERENCES laboratories(id),
    action VARCHAR(100) NOT NULL,
    details TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 2. Users & Access
CREATE TABLE IF NOT EXISTS locations (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    code VARCHAR(40) NOT NULL,
    type VARCHAR(60) NOT NULL DEFAULT 'Lab-Owned Collection Center',
    payment_type VARCHAR(60) NOT NULL DEFAULT 'Cash at Center',
    address TEXT,
    phone VARCHAR(40),
    is_main BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(lab_id, code)
);

CREATE TABLE IF NOT EXISTS roles (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    template_id INTEGER REFERENCES role_templates(id),
    name VARCHAR(80) NOT NULL,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(lab_id, name)
);

CREATE TABLE IF NOT EXISTS users (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    username VARCHAR(80) NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    role_id INTEGER NOT NULL REFERENCES roles(id),
    location_id INTEGER REFERENCES locations(id), -- NULL = Main Lab / all centers for Super Admin
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    last_login_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(lab_id, username)
);

CREATE TABLE IF NOT EXISTS login_history (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER REFERENCES laboratories(id),
    user_id INTEGER REFERENCES users(id),
    username VARCHAR(80) NOT NULL,
    ip VARCHAR(64),
    device VARCHAR(200),
    success BOOLEAN NOT NULL DEFAULT TRUE,
    at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 3. Patients, Doctors & Panels
CREATE TABLE IF NOT EXISTS doctor_groups (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    default_commission_pct NUMERIC(5,2) NOT NULL DEFAULT 10.00
);

CREATE TABLE IF NOT EXISTS doctors (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    specialization VARCHAR(120),
    clinic VARCHAR(150),
    contact VARCHAR(60),
    email VARCHAR(120),
    group_id INTEGER REFERENCES doctor_groups(id),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS panels (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    code VARCHAR(40) NOT NULL,
    contact VARCHAR(100),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(lab_id, code)
);

CREATE TABLE IF NOT EXISTS patients (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    location_id INTEGER REFERENCES locations(id),
    mr_number VARCHAR(60) NOT NULL,
    name VARCHAR(150) NOT NULL,
    father_name VARCHAR(150),
    cnic VARCHAR(30),
    mobile VARCHAR(30),
    whatsapp VARCHAR(30),
    email VARCHAR(120),
    dob DATE,
    age_years INTEGER,
    gender VARCHAR(20) NOT NULL DEFAULT 'Male',
    blood_group VARCHAR(20),
    address TEXT,
    city VARCHAR(80),
    emergency_contact VARCHAR(80),
    referring_doctor_id INTEGER REFERENCES doctors(id),
    panel_id INTEGER REFERENCES panels(id),
    created_by INTEGER REFERENCES users(id),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP,
    UNIQUE(lab_id, mr_number)
);

-- 4. Tests, Parameters & Normal Values (MSDS)
CREATE TABLE IF NOT EXISTS test_categories (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    name VARCHAR(100) NOT NULL,
    department VARCHAR(100) NOT NULL
);

CREATE TABLE IF NOT EXISTS tests (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    code VARCHAR(40) NOT NULL,
    name VARCHAR(200) NOT NULL,
    category_id INTEGER REFERENCES test_categories(id),
    sample_type VARCHAR(80) NOT NULL DEFAULT 'Serum',
    container VARCHAR(80) NOT NULL DEFAULT 'SST (Yellow)',
    method VARCHAR(120),
    unit VARCHAR(40),
    tat_hours INTEGER NOT NULL DEFAULT 6,
    base_rate NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    allow_adhoc_parameter BOOLEAN NOT NULL DEFAULT TRUE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP,
    UNIQUE(lab_id, code)
);

CREATE TABLE IF NOT EXISTS parameter_groups (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL
);

CREATE TABLE IF NOT EXISTS parameters (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    unit VARCHAR(40),
    decimals INTEGER NOT NULL DEFAULT 2,
    result_type VARCHAR(40) NOT NULL DEFAULT 'numeric', -- numeric, text, pos_neg, reactive, dropdown, blood_group, titer, formula
    dropdown_options TEXT, -- JSON array if dropdown
    formula_expression TEXT,
    group_id INTEGER REFERENCES parameter_groups(id),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS test_parameters (
    id SERIAL PRIMARY KEY,
    test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
    parameter_id INTEGER NOT NULL REFERENCES parameters(id) ON DELETE CASCADE,
    sort_order INTEGER NOT NULL DEFAULT 1,
    UNIQUE(test_id, parameter_id)
);

CREATE TABLE IF NOT EXISTS reference_ranges (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    parameter_id INTEGER NOT NULL REFERENCES parameters(id) ON DELETE CASCADE,
    sex VARCHAR(20) NOT NULL DEFAULT 'All', -- All, Male, Female
    age_from INTEGER NOT NULL DEFAULT 0,
    age_to INTEGER NOT NULL DEFAULT 120,
    pregnancy BOOLEAN NOT NULL DEFAULT FALSE,
    normal_low NUMERIC(12,4),
    normal_high NUMERIC(12,4),
    range_text VARCHAR(150),
    critical_low NUMERIC(12,4),
    critical_high NUMERIC(12,4)
);

CREATE TABLE IF NOT EXISTS interpretations (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    test_id INTEGER REFERENCES tests(id) ON DELETE CASCADE,
    parameter_id INTEGER REFERENCES parameters(id) ON DELETE CASCADE,
    condition_type VARCHAR(30) NOT NULL DEFAULT 'Within', -- Above, Below, Within, Always
    title VARCHAR(150),
    text TEXT NOT NULL,
    sort_order INTEGER NOT NULL DEFAULT 1
);

-- 5. Rate Lists & Packages
CREATE TABLE IF NOT EXISTS rate_lists (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    location_id INTEGER REFERENCES locations(id),
    kind VARCHAR(30) NOT NULL DEFAULT 'center', -- center, doctor, panel, camp, promo
    discount_beared_by_lab_pct NUMERIC(5,2) NOT NULL DEFAULT 100.00,
    discount_beared_by_center_pct NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    payment_pct_to_main_lab NUMERIC(5,2) NOT NULL DEFAULT 100.00,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CHECK (discount_beared_by_lab_pct + discount_beared_by_center_pct = 100.00)
);

CREATE TABLE IF NOT EXISTS rates (
    id SERIAL PRIMARY KEY,
    rate_list_id INTEGER NOT NULL REFERENCES rate_lists(id) ON DELETE CASCADE,
    test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
    rate NUMERIC(12,2) NOT NULL,
    effective_from DATE,
    effective_to DATE,
    UNIQUE(rate_list_id, test_id)
);

CREATE TABLE IF NOT EXISTS doctor_category_rates (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    category_id INTEGER NOT NULL REFERENCES test_categories(id) ON DELETE CASCADE,
    percent NUMERIC(5,2) NOT NULL DEFAULT 100.00,
    UNIQUE(doctor_id, category_id)
);

CREATE TABLE IF NOT EXISTS doctor_test_rates (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    doctor_id INTEGER NOT NULL REFERENCES doctors(id) ON DELETE CASCADE,
    test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
    rate NUMERIC(12,2) NOT NULL,
    UNIQUE(doctor_id, test_id)
);

CREATE TABLE IF NOT EXISTS panel_rates (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    panel_id INTEGER NOT NULL REFERENCES panels(id) ON DELETE CASCADE,
    test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
    rate NUMERIC(12,2) NOT NULL,
    UNIQUE(panel_id, test_id)
);

CREATE TABLE IF NOT EXISTS packages (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    code VARCHAR(40) NOT NULL,
    price NUMERIC(12,2) NOT NULL,
    validity_days INTEGER DEFAULT 30,
    available_count INTEGER NOT NULL DEFAULT 100,
    given_count INTEGER NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(lab_id, code)
);

CREATE TABLE IF NOT EXISTS package_tests (
    id SERIAL PRIMARY KEY,
    package_id INTEGER NOT NULL REFERENCES packages(id) ON DELETE CASCADE,
    test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
    UNIQUE(package_id, test_id)
);

-- 6. Registrations, Invoices & Payments
CREATE TABLE IF NOT EXISTS registrations (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    location_id INTEGER NOT NULL REFERENCES locations(id),
    lab_number VARCHAR(60) NOT NULL,
    patient_id INTEGER NOT NULL REFERENCES patients(id),
    doctor_id INTEGER REFERENCES doctors(id),
    panel_id INTEGER REFERENCES panels(id),
    patient_type VARCHAR(30) NOT NULL DEFAULT 'Self', -- Self, Panel, Doctor Referral
    priority VARCHAR(20) NOT NULL DEFAULT 'Routine', -- Routine, Urgent
    collection_type VARCHAR(30) NOT NULL DEFAULT 'In Lab', -- In Lab, Home Collection, Camp
    camp_id INTEGER,
    status VARCHAR(30) NOT NULL DEFAULT 'Confirmed',
    registered_by INTEGER REFERENCES users(id),
    registered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(lab_id, lab_number)
);

CREATE TABLE IF NOT EXISTS registration_tests (
    id SERIAL PRIMARY KEY,
    registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
    test_id INTEGER NOT NULL REFERENCES tests(id),
    rate NUMERIC(12,2) NOT NULL,
    rate_source VARCHAR(30) NOT NULL DEFAULT 'Center', -- Panel, Doctor, Center, Camp
    sample_type VARCHAR(80),
    status VARCHAR(30) NOT NULL DEFAULT 'Pending', -- Pending, In Progress, Saved, Returned, Verified, Approved, Released
    entered_by INTEGER REFERENCES users(id),
    entered_at TIMESTAMP,
    verified_by INTEGER REFERENCES users(id),
    verified_at TIMESTAMP,
    approved_by INTEGER REFERENCES users(id),
    approved_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS invoices (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    location_id INTEGER NOT NULL REFERENCES locations(id),
    invoice_number VARCHAR(60) NOT NULL,
    registration_id INTEGER NOT NULL REFERENCES registrations(id),
    subtotal NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    discount_type VARCHAR(20) NOT NULL DEFAULT 'percent', -- percent, amount
    discount_value NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    discount_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    discount_beared_by_lab_pct NUMERIC(5,2) NOT NULL DEFAULT 100.00,
    discount_beared_by_center_pct NUMERIC(5,2) NOT NULL DEFAULT 0.00,
    discount_lab_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    discount_center_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    total NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    paid NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    balance NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    issued_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(lab_id, invoice_number)
);

CREATE TABLE IF NOT EXISTS payments (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    location_id INTEGER NOT NULL REFERENCES locations(id),
    invoice_id INTEGER NOT NULL REFERENCES invoices(id),
    amount NUMERIC(12,2) NOT NULL,
    method VARCHAR(30) NOT NULL DEFAULT 'Cash', -- Cash, Card, Wallet, Online, Credit
    received_by INTEGER REFERENCES users(id),
    collector_id INTEGER REFERENCES users(id),
    approval_status VARCHAR(20) NOT NULL DEFAULT 'Received', -- Received, Approved
    notes TEXT,
    paid_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    deleted_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS refunds (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    invoice_id INTEGER NOT NULL REFERENCES invoices(id),
    amount NUMERIC(12,2) NOT NULL,
    reason TEXT NOT NULL,
    approved_by INTEGER REFERENCES users(id),
    refunded_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS expenses (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    location_id INTEGER NOT NULL REFERENCES locations(id),
    category VARCHAR(80) NOT NULL,
    description TEXT,
    amount NUMERIC(12,2) NOT NULL,
    recorded_by INTEGER REFERENCES users(id),
    expense_date DATE NOT NULL DEFAULT CURRENT_DATE,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS doctor_profit_ledger (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    doctor_id INTEGER NOT NULL REFERENCES doctors(id),
    registration_id INTEGER REFERENCES registrations(id),
    profit_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    paid_amount NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(30) NOT NULL DEFAULT 'Unpaid',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS corporate_clients (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    contact_person VARCHAR(120),
    phone VARCHAR(40),
    email VARCHAR(120),
    credit_limit NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    balance NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- 7. Samples, Home Collection & Camps
CREATE TABLE IF NOT EXISTS samples (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    location_id INTEGER NOT NULL REFERENCES locations(id),
    registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
    registration_test_id INTEGER REFERENCES registration_tests(id),
    barcode VARCHAR(80) UNIQUE NOT NULL,
    sample_type VARCHAR(80) NOT NULL,
    container VARCHAR(80) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Pending', -- Pending, Collected, Received, Processing, Completed, Rejected
    collected_by INTEGER REFERENCES users(id),
    collected_at TIMESTAMP,
    received_at TIMESTAMP,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sample_events (
    id SERIAL PRIMARY KEY,
    sample_id INTEGER NOT NULL REFERENCES samples(id) ON DELETE CASCADE,
    status VARCHAR(30) NOT NULL,
    note TEXT,
    by_user INTEGER REFERENCES users(id),
    at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS sample_rejections (
    id SERIAL PRIMARY KEY,
    sample_id INTEGER NOT NULL REFERENCES samples(id) ON DELETE CASCADE,
    reason VARCHAR(100) NOT NULL,
    notes TEXT,
    rejected_by INTEGER REFERENCES users(id),
    rejected_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS home_collections (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    location_id INTEGER NOT NULL REFERENCES locations(id),
    patient_id INTEGER REFERENCES patients(id),
    patient_name VARCHAR(150) NOT NULL,
    mobile VARCHAR(40) NOT NULL,
    address TEXT NOT NULL,
    slot_at TIMESTAMP NOT NULL,
    collector_name VARCHAR(120),
    tests_summary TEXT,
    samples_collected_json TEXT,
    amount_collected NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(30) NOT NULL DEFAULT 'Requested', -- Requested, Assigned, Collected, Received at Lab, Completed, Cancelled
    remarks TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS camps (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    location_id INTEGER NOT NULL REFERENCES locations(id),
    name VARCHAR(150) NOT NULL,
    camp_date DATE NOT NULL,
    venue VARCHAR(200),
    staff_assigned TEXT,
    expenses NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(30) NOT NULL DEFAULT 'Active',
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS camp_rates (
    id SERIAL PRIMARY KEY,
    camp_id INTEGER NOT NULL REFERENCES camps(id) ON DELETE CASCADE,
    test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
    rate NUMERIC(12,2) NOT NULL,
    UNIQUE(camp_id, test_id)
);

-- 8. Results & Reports
CREATE TABLE IF NOT EXISTS results (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    registration_test_id INTEGER NOT NULL REFERENCES registration_tests(id) ON DELETE CASCADE,
    parameter_id INTEGER NOT NULL REFERENCES parameters(id),
    value_text VARCHAR(255),
    value_numeric NUMERIC(12,4),
    symbol VARCHAR(10),
    flag VARCHAR(10), -- H, L, CH, CL, or NULL
    unit VARCHAR(40),
    normal_range_text VARCHAR(150),
    interpretation TEXT,
    entered_by INTEGER REFERENCES users(id),
    entered_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
    UNIQUE(registration_test_id, parameter_id)
);

CREATE TABLE IF NOT EXISTS result_versions (
    id SERIAL PRIMARY KEY,
    result_id INTEGER NOT NULL REFERENCES results(id) ON DELETE CASCADE,
    old_value VARCHAR(255),
    new_value VARCHAR(255),
    reason TEXT,
    changed_by INTEGER REFERENCES users(id),
    changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS verifications (
    id SERIAL PRIMARY KEY,
    registration_test_id INTEGER NOT NULL REFERENCES registration_tests(id) ON DELETE CASCADE,
    action VARCHAR(30) NOT NULL, -- Verify, Reject, Return, Approve, Release
    comment TEXT,
    by_user INTEGER REFERENCES users(id),
    at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS critical_results (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    result_id INTEGER NOT NULL REFERENCES results(id) ON DELETE CASCADE,
    notified_to VARCHAR(120),
    notified_by INTEGER REFERENCES users(id),
    method VARCHAR(40), -- Call, WhatsApp, SMS
    notes TEXT,
    notified_at TIMESTAMP,
    acknowledged_at TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reports (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    registration_id INTEGER NOT NULL REFERENCES registrations(id) ON DELETE CASCADE,
    report_number VARCHAR(60) NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Draft', -- Draft, Verified, Approved, Released, Corrected, Cancelled
    version_no INTEGER NOT NULL DEFAULT 1,
    approved_by INTEGER REFERENCES users(id),
    approved_at TIMESTAMP,
    released_at TIMESTAMP,
    UNIQUE(lab_id, report_number)
);

CREATE TABLE IF NOT EXISTS report_versions (
    id SERIAL PRIMARY KEY,
    report_id INTEGER NOT NULL REFERENCES reports(id) ON DELETE CASCADE,
    version_no INTEGER NOT NULL,
    reason TEXT,
    changed_by INTEGER REFERENCES users(id),
    approved_by INTEGER REFERENCES users(id),
    at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 9. Stock
CREATE TABLE IF NOT EXISTS suppliers (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    contact VARCHAR(100),
    phone VARCHAR(40),
    email VARCHAR(120),
    balance NUMERIC(12,2) NOT NULL DEFAULT 0.00
);

CREATE TABLE IF NOT EXISTS stock_items (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    name VARCHAR(150) NOT NULL,
    category VARCHAR(60) NOT NULL DEFAULT 'Reagent',
    unit VARCHAR(40) NOT NULL DEFAULT 'Vial',
    min_level INTEGER NOT NULL DEFAULT 10,
    supplier_id INTEGER REFERENCES suppliers(id),
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS stock_batches (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    item_id INTEGER NOT NULL REFERENCES stock_items(id) ON DELETE CASCADE,
    location_id INTEGER NOT NULL REFERENCES locations(id),
    lot_no VARCHAR(80) NOT NULL,
    entry_date DATE NOT NULL DEFAULT CURRENT_DATE,
    issue_date DATE,
    expiry_date DATE NOT NULL,
    qty_received NUMERIC(12,2) NOT NULL,
    qty_available NUMERIC(12,2) NOT NULL,
    unit_cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    CHECK (qty_available >= 0)
);

CREATE TABLE IF NOT EXISTS stock_transactions (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    batch_id INTEGER NOT NULL REFERENCES stock_batches(id),
    tx_type VARCHAR(30) NOT NULL, -- in, issue, assign, transfer, return, reject, adjust
    qty NUMERIC(12,2) NOT NULL,
    from_location_id INTEGER REFERENCES locations(id),
    to_location_id INTEGER REFERENCES locations(id),
    reason TEXT,
    by_user INTEGER REFERENCES users(id),
    at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS test_stock_links (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    stock_item_id INTEGER NOT NULL REFERENCES stock_items(id) ON DELETE CASCADE,
    test_id INTEGER NOT NULL REFERENCES tests(id) ON DELETE CASCADE,
    qty_per_test NUMERIC(12,4) NOT NULL DEFAULT 1.0000,
    unit VARCHAR(40),
    cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    UNIQUE(stock_item_id, test_id)
);

-- 10. Quality Control, Equipment & Machines
CREATE TABLE IF NOT EXISTS machines (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    location_id INTEGER REFERENCES locations(id),
    name VARCHAR(150) NOT NULL,
    connection_type VARCHAR(40) NOT NULL DEFAULT 'TCP/IP', -- ASTM, HL7, Serial, TCP/IP
    endpoint VARCHAR(150),
    status VARCHAR(30) NOT NULL DEFAULT 'Online',
    last_heartbeat TIMESTAMP
);

CREATE TABLE IF NOT EXISTS equipment (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    location_id INTEGER REFERENCES locations(id),
    name VARCHAR(150) NOT NULL,
    model VARCHAR(100),
    serial_no VARCHAR(100),
    status VARCHAR(30) NOT NULL DEFAULT 'Operational',
    next_calibration_date DATE,
    next_maintenance_date DATE
);

CREATE TABLE IF NOT EXISTS qc_lots (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    parameter_id INTEGER NOT NULL REFERENCES parameters(id),
    level VARCHAR(20) NOT NULL DEFAULT 'Level 1', -- Level 1, Level 2, Level 3
    lot_no VARCHAR(80) NOT NULL,
    expiry_date DATE NOT NULL,
    target_mean NUMERIC(12,4) NOT NULL,
    sd NUMERIC(12,4) NOT NULL
);

CREATE TABLE IF NOT EXISTS qc_runs (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    lot_id INTEGER NOT NULL REFERENCES qc_lots(id),
    machine_id INTEGER REFERENCES machines(id),
    obtained_value NUMERIC(12,4) NOT NULL,
    cv_pct NUMERIC(8,2),
    status VARCHAR(20) NOT NULL, -- Pass, Fail, Warning
    westgard_rule VARCHAR(40),
    corrective_action TEXT,
    performed_by INTEGER REFERENCES users(id),
    run_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS machine_exceptions (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    machine_id INTEGER REFERENCES machines(id),
    exception_type VARCHAR(60) NOT NULL,
    raw_payload TEXT NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'Pending', -- Pending, Resolved, Ignored
    resolution TEXT,
    created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- 11. System, Templates, Audit & Outsourced
CREATE TABLE IF NOT EXISTS audit_logs (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER REFERENCES laboratories(id),
    user_id INTEGER REFERENCES users(id),
    role_name VARCHAR(80),
    action VARCHAR(100) NOT NULL,
    entity VARCHAR(80) NOT NULL,
    entity_id VARCHAR(60),
    patient_id INTEGER,
    old_value TEXT,
    new_value TEXT,
    ip VARCHAR(64),
    device VARCHAR(150),
    at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS numbering_settings (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    kind VARCHAR(20) NOT NULL, -- MR, LAB, INV, RPT
    prefix VARCHAR(20) NOT NULL,
    frequency VARCHAR(20) NOT NULL DEFAULT 'Daily', -- Daily, Yearly
    next_value INTEGER NOT NULL DEFAULT 1,
    UNIQUE(lab_id, kind)
);

CREATE TABLE IF NOT EXISTS print_templates (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    name VARCHAR(120) NOT NULL,
    format VARCHAR(20) NOT NULL DEFAULT 'A4', -- A4, Half, Thermal
    header_layout VARCHAR(20) NOT NULL DEFAULT '50-50', -- 100, 50-50, 30-70, 70-30
    config_json TEXT NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE
);

CREATE TABLE IF NOT EXISTS registration_field_settings (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    field_key VARCHAR(60) NOT NULL,
    label VARCHAR(100) NOT NULL,
    visibility VARCHAR(20) NOT NULL DEFAULT 'Shown', -- Shown, Hidden, Compulsory
    UNIQUE(lab_id, field_key)
);

CREATE TABLE IF NOT EXISTS workflow_rules (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    rule_key VARCHAR(80) NOT NULL,
    label VARCHAR(200) NOT NULL,
    enabled BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE(lab_id, rule_key)
);

CREATE TABLE IF NOT EXISTS outsourced_tests (
    id SERIAL PRIMARY KEY,
    lab_id INTEGER NOT NULL REFERENCES laboratories(id) ON DELETE CASCADE,
    registration_test_id INTEGER REFERENCES registration_tests(id),
    external_lab VARCHAR(150) NOT NULL,
    cost NUMERIC(12,2) NOT NULL DEFAULT 0.00,
    status VARCHAR(30) NOT NULL DEFAULT 'Pending', -- Pending, Sent, Received, Verified, Completed
    sent_at TIMESTAMP,
    received_at TIMESTAMP
);
