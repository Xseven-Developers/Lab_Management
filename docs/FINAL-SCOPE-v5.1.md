# MEDICAL LABORATORY MANAGEMENT SOFTWARE

## Final Master Project Scope & Functional Requirements — Developer Specification

**Document Version:** 5.1 — Revised Final Scope
**Date:** 27 November 2026
**Project Category:** Laboratory Information Management System (LIMS)
**Target Users:** Laboratory Owners, Laboratory Managers, Receptionists, Cashiers, Phlebotomists/Collectors, Technicians, Pathologists, Accountants, Stock Managers, Collection Center Staff, Referring Doctors, Patients, Lab Super Administrators and the Platform Technical Administrator.

**This document replaces and combines all earlier documents:**

1. Final Master Project Scope v2.0 (27 November 2026)
2. Frontend Road Map
3. Backend Road Map
4. Lab Management Feature List — Correction (24 November 2026)
5. All owner-approved amendments v3.0 – v4.1 (27 November 2026)

### Document Version History

Every updated version of this scope is recorded here and displayed in the document.

| Version | Date | What changed |
|---|---|---|
| 2.0 | 27 Nov 2026 | Owner's Final Master Project Scope (base document) |
| 3.0 | 27 Nov 2026 | Consolidated v2.0 + Frontend Road Map + Backend Road Map + Feature Correction; 10 menus, Navbar + Sidebar views, simple words, no AI |
| 3.1 | 27 Nov 2026 | Technical Admin tier, no Center Admin, doctor category-wise rates, stock product-first test linking, Excel only, search rules, DB tables/file structure/sync appendices |
| 3.2 | 27 Nov 2026 | No Collector App (lab-managed home collection with samples + amount), camp entries/records/rate list/one-click Excel export |
| 3.3 | 27 Nov 2026 | Menu/button visibility rule, per-test Save/Edit/Return, report template header layers with PHC/association logos, center types by payment type, full accounting reports |
| 3.4 | 27 Nov 2026 | Exclusive collection-center logins created by Super Admin with full data isolation |
| 3.5 | 27 Nov 2026 | Sub-menus for every menu (each = clean page), no Location in top bar, all settings in Admin, Username+Password login portal, filters + summary/audit reports |
| 3.6 | 27 Nov 2026 | Version history display, detailed QC (levels, Levey-Jennings, Westgard rules, failure actions), Download buttons (reports, drafts, QC, stock, Excel) |
| 3.7 | 27 Nov 2026 | Full-screen registration (no steps); Patient menu opens Patient List with single-view registration popup; Dashboard quick-action popups; keyboard-arrow test selection |
| 3.8 | 27 Nov 2026 | Doctor's patients; flags High/Low/Critical High/Critical Low (no manual critical checkbox); bulk parameters + separate interpretations; specimen label redesign; Rates search/Excel bulk/duplicate/% apply; discount % + bearer split; doctor category % live + Save; Packages counts; registration field control; Doctor Profit bill + listing; Stock assign to centers, returns/rejected, product search; live test search; QC chart image download + date filter; Patient Reports under Test Results; template builder with logo upload boxes and 8–10 ready templates; Analytics role/patient/device filters; result symbols calculated against limits; detailed Edit Test (age/sex bands); Users & Roles checkbox matrix; Audit date/role/patient filters; Technical Admin separate login, locked settings hidden from Lab Super Admin |
| 3.9 | 27 Nov 2026 | Correction: "Discount beared by Lab % / Discount beared by Collection Center %" maintained in the Rate List per center, not on the registration page |
| 4.0 | 27 Nov 2026 | Expert UI/UX overhaul (0% AI look, design system, decluttered screens, grouped Doctor + Priority section); collection-center payment graphs (Received/Approved/Remaining, hover, day/month, filters) |
| 4.1 | 27 Nov 2026 | Test Results big top search + date presets with Apply; worklist Pending/All buttons; Rates sub-menus (Center/Doctor/Panel); doctor test-wise rates; Panel rates identified in registration; menu bar in main color with white text; line graphs in theme color |
| 5.0 | 27 Nov 2026 | Fresh complete rewrite for developers — all decisions v2.0–v4.1 consolidated into one clean, detailed specification (frontend, backend, database, file structure, APIs, sync, acceptance checklist) |
| 5.1 | 27 Nov 2026 | Dashboard card numbers improved; main blue made more prominent; review details in click-dropdown; payment edit/delete permission controls per role; Test Results search enlarged; barcode scan fetches record + barcode opens online report (barcode only, no QR); no stray green buttons on dashboard; date preset buttons polished; Rates landing = four sections (Center / Doctor / Panel Rate Lists + Rate Settings) |

**Design references (owner-provided):**

- Reference 1 — Top Navbar view (Spike Admin screenshot): menus Dashboard, Patient, Samples, Test Results, Accounting, Stock, Quality Control, Reports, MSDS, Admin.
- Reference 2 — Sidebar view (Meditech screenshot): grouped left sidebar, top search bar, KPI cards with green/red trend, Critical Alerts and Pending Approvals panels.

This v5.0 document is the single source of truth for development. Where any earlier document, road map or test prototype differs from this document, this document decides.

---

## Contents

1. Introduction & Project Vision
2. Technology Stack & Architecture
3. Design System, Navigation & Menus
4. Users, Roles & Permissions
5. Dashboard
6. Patient
7. Samples
8. Test Results
9. Accounting
10. Stock
11. Quality Control, Equipment & Machines
12. Reports
13. MSDS (Masters)
14. Admin
15. Complete Workflow
16. Rules Engine — No AI
17. Search, Filters, Excel & Downloads
18. Security, Audit & Data Safety
19. Backend Specification & APIs
20. Database Schema
21. File & Folder Structure
22. Offline / Online Synchronization
23. Deployment & Environments
24. Delivery Plan
25. Out of Scope & Assumptions
26. Final Acceptance Checklist
27. Sign-Off

Appendix A — Simple Words: Old Term → Final Term
Appendix B — Reference Screens
Appendix C — Excel Import Template Columns
Appendix D — Status Values Reference

---

## 1. Introduction & Project Vision

### 1.1 Purpose

Develop a complete, modern, professional and highly functional Medical Laboratory Management & Reporting Software covering the full working life of a medical laboratory: patient registration, test registration, test and parameter setup, reference ranges, result entry and correction, critical-value handling, report generation and printing, inventory and stock, laboratory and collection-center management, rate lists and invoicing, accounting, quality control, machine integration, and system administration.

### 1.2 Core Philosophy

**Minimum clicks. Minimum manual effort. Maximum functionality. Maximum accuracy.**

The software must make laboratory work simpler. Staff must never perform unnecessary steps. Every screen is designed for the fastest correct completion of its task, with keyboard support wherever staff work in volume (registration, result entry).

### 1.3 Users

Laboratory owners and managers; receptionists and cashiers; phlebotomists/collectors (lab staff, working inside the main system); technicians and senior technicians; pathologists; accountants; stock managers; collection-center staff (location-wise logins); referring doctors (portal); patients (mobile app / online reports); the Lab Super Admin (laboratory owner account); and the Technical Admin (platform owner, above all laboratories).

### 1.4 How to Read This Document

- Sections 3–14 specify the product screen by screen: every menu, sub-menu, field, button, filter and workflow.
- Sections 19–23 specify the technical build: APIs, database, file structure, sync and deployment.
- Section 26 is the acceptance contract: the software is complete only when every item passes.
- Words in **bold** are exact UI labels or mandatory rules. The Simple Words rule (Section 3.5 and Appendix A) governs every label in the product.

---

## 2. Technology Stack & Architecture

### 2.1 Deliverables

| Platform | Technology | Use |
|---|---|---|
| Web Application | React, TypeScript, Vite, Tailwind CSS, shadcn/ui | Main software for reception, technicians, pathologists, accounting, stock and admin |
| Windows Desktop Application | Electron + React | Fast reception counters, thermal receipt printing, barcode label printing, local machine connection, offline work with auto-sync |
| Patient Mobile App | React Native | OTP login, test/package booking, home sample booking, online payment, report history and PDF download |
| Doctor Portal | React Web (mobile responsive) | Referring doctors see their patients, test status, critical results and reports |
| Machine Gateway | Python Windows Service | Connects laboratory analyzers to the main system (Section 11.3) |
| Backend & Database | Python FastAPI, PostgreSQL, Redis, Celery workers, WebSocket | APIs, rules engine, real-time updates, background jobs, file storage |

**There is no Collector App.** Home collection is fully maintained by the laboratory inside the main software (Section 7.3). The collector is informed by the lab about every assignment; he does not use a separate mobile application.

### 2.2 Frontend Stack

React.js, TypeScript, Vite, React Router, Tailwind CSS, shadcn/ui, Radix UI, TanStack Query, Zustand, React Hook Form, Zod, TanStack Table, Recharts, Axios/Fetch, WebSocket client, date-fns, QR/Barcode libraries. Testing: Vitest, React Testing Library, Playwright.

Desktop adds: Electron IPC, barcode scanner support, thermal printer support, offline status & sync screens.

Mobile adds: React Navigation, camera/QR scanner, push notifications, location/maps, offline storage & sync.

### 2.3 Backend Stack

Python 3.x, FastAPI, Pydantic, SQLAlchemy, Alembic, Uvicorn, REST API, WebSocket, OpenAPI/Swagger, PostgreSQL, Redis (cache, queues, rate limiting), Celery/RQ/ARQ background workers, JWT access + refresh tokens, password hashing (bcrypt/argon2), role & permission based access, audit logging, encryption, CORS, security headers.

### 2.4 Architecture Principles

- Multi-tenant: one platform hosts many laboratories; every record carries `lab_id`; every query is lab-scoped (Section 18).
- One laboratory = one account containing locations (main lab + collection centers). Centers are locations, never separate tenants (Section 14.1).
- Frontend hiding is never security: the backend re-checks authentication, role permission and center scope on every API call.
- Deterministic rules engine only — no AI/ML anywhere (Section 16).
- All exports/imports are Excel (.xlsx) only (Section 17).

### 2.5 Tools Used in Every Part

| Part | Tools |
|---|---|
| Web Frontend | React, TypeScript, Vite, Tailwind CSS, shadcn/ui, Radix UI, TanStack Query/Table, Zustand, React Hook Form, Zod, Recharts, WebSocket |
| Desktop App | Electron, React, local SQLite (offline), thermal/barcode printer drivers, scanner support |
| Patient Mobile App | React Native, TypeScript, React Navigation, SQLite offline storage, camera/QR, push notifications |
| Backend | Python, FastAPI, Pydantic, SQLAlchemy, Alembic, Uvicorn, JWT, WebSocket |
| Database & Cache | PostgreSQL (main data), Redis (cache, queues, rate limit), S3/MinIO-compatible storage (report PDFs, files) |
| Background Work | Celery workers (PDF, WhatsApp/SMS/Email, alerts, sync, machine results) |
| Machine Gateway | Python Windows Service, ASTM/HL7/Serial/TCP parsers, local buffering |
| Printing & Excel | PDF engine (A4/Half/Thermal), barcode/QR libraries, Excel (.xlsx) import/export engine |
| Testing & Deploy | Vitest, React Testing Library, Playwright, Docker, CI/CD, environment config |

---

## 3. Design System, Navigation & Menus

### 3.1 Design Standard

The software must look professionally designed by humans — **not even 1% AI-looking**. It must look like established professional laboratory software.

- Professional **grey-based** colour theme with **one restrained accent colour** (main colour). Reference 1 is followed for layout and menus, not for its blue colour.
- One consistent design system everywhere: spacing scale, typography scale, neutral grey palette, consistent buttons/inputs/cards/tables, clear primary vs secondary actions, visible focus/hover states.
- Screens are **decluttered** — no unnecessary details. Related controls are **grouped into labelled sections** (for example Doctor + Priority Routine/Urgent as one clean segmented section in registration).
- Every workflow is optimized for fewest clicks: primary action always obvious, sticky save/action bars on long forms, helpful empty states, success confirmations, confirm dialogs only for destructive actions.
- Responsive layout for desktop, laptop, tablet and mobile. Functional controls only; no decorative elements.
- **Line graphs** (dashboard trend, Levey-Jennings) draw their lines and points in the main theme colour, with muted gridlines.

**Strictly avoid:** generic AI-looking dashboards; excessive cards; unnecessary pill-shaped tags; decorative status labels; AI-themed icons and branding; decorative gradients and glass effects; excessive animations; unnecessary confirmation screens; complicated navigation.

### 3.1.1 UI/UX Principles & Design Tokens (for developers)

The design follows standard UI/UX principles so the software is **usable at maximum, with minimal effort, in the best view**:

- **Principles:** consistency (same control = same look and place everywhere); visual hierarchy (one primary action per screen, always obvious); proximity (related controls grouped in labelled sections); recognition over recall (menus and labels visible, nothing important hidden in deep levels); minimal effort (fewest clicks, keyboard paths for frequent work, defaults pre-filled); feedback (every action confirms result); error prevention (validation before save, confirm only destructive actions); accessibility (visible focus, readable contrast, touch targets ≥ 36px).
- **Menus easy to reach:** every main menu is one click from anywhere; sub-menus open on hover/click without page reload where a popup suffices; no function needs more than 2 clicks from its menu.
- **No unnecessary details:** helper texts, sub-labels under buttons/menus and decorative details that do not help the task are removed. Labels stay short and in simple words (Section 3.5). Screens show only what the current task needs.
- **Spacing scale:** 4 / 8 / 12 / 16 / 24 / 32 px. Page padding 16–24px; card padding 16px; gap between cards 16px; form field gap 12px; section gap 24px. Nothing touches screen edges on mobile (12px minimum).
- **Typography:** Inter (or system sans). Page title 20px/600, section title 15px/600, body 13–14px/400, labels 12px/500, small text 12px. Numbers in cards/tables use tabular figures.
- **Colour tokens:** main colour (prominent blue, e.g. #1D4ED8) for menu bar, primary buttons, active states, line graphs; neutrals — background #F7F8FA, surface #FFFFFF, border #E3E6EA, text #1F2430, secondary text #6B7280; status — success green, warning amber, critical/danger red (used only for meaning: Received segment, trends, flags). White text on main colour.
- **Controls:** buttons/inputs 36px height, radius 6–8px; cards radius 8px, 1px border, subtle shadow only; tables: sticky header, 40px rows, numbers right-aligned; segmented controls for 2–4 choice groups (Routine/Urgent, payment method, date presets); sticky action bars on long forms; popups for quick actions instead of page loads.

### 3.2 Two Views — Navbar View and Sidebar View

The software offers **both views**; the user can switch between them. Both views show the **same 10 menus** (Section 3.3). Only the position changes.

**View 1 — Top Navbar View (Reference 1, Spike Admin):**

- Header row: logo and software name at top-left; global search; theme (light/dark) icon, notifications bell, user photo + name + role at top-right.
- **Menu bar (second part of the navbar): main theme colour background with white text.** The 10 menus sit in this bar, each with a dropdown arrow for sub-menus. The active menu is clearly highlighted (darker shade and/or underline). Dropdown panels use a white surface with dark text.
- Below the bar: welcome strip, summary cards, charts and work tables.

**View 2 — Left Sidebar View (Reference 2, Meditech):**

- Logo at top of the left sidebar.
- The same 10 menus in the left sidebar, grouped with small group headings (for example Main, Laboratory Work, Finance & Insights — groups only organize the same 10 menus; they do not add new menus). Each menu expands to its sub-menus; the active item uses the main colour.
- Top bar on the right side: global search box ("Search patients, tests, reports..."), theme icon, notifications bell, user photo + name dropdown.
- Main area: KPI cards, trend charts, Critical Alerts panel, Pending Approvals panel.

**Fixed position rule (both views):** Dashboard always stays in its fixed first position. Navigation never shifts position between modules. Scrolling inside the content area must not move the navbar/sidebar. One consistent header + navigation structure on every screen. Mobile: hamburger drawer with the same expandable menus/sub-menus.

### 3.3 The 10 Menus and Sub-Menu Map

There are exactly **10 main menus** — no more, no less. Every function lives under one of these menus. Every menu has sub-menus; **each sub-menu opens its own clean page** — functions are never cluttered together on one long page. In Navbar view each menu opens a dropdown of its sub-menus (hover and click); in Sidebar view each menu expands (accordion). Clicking a main menu opens its landing page named in the map. Role visibility (Section 4.3) applies at sub-menu level.

| # | Menu | Landing page on menu click | Sub-menus (each = separate page) |
|---|---|---|---|
| 1 | **Dashboard** | Overview | Overview |
| 2 | **Patient** | Patient List | New Registration · Patient List · Doctors |
| 3 | **Samples** | Sample Tracking | Sample Tracking · Home Collection · Camps · Labels & Barcodes |
| 4 | **Test Results** | Result Entry (Workbench) | Result Entry · Verification · Critical Values · Pending Reports · Patient Reports |
| 5 | **Accounting** | Invoices | Invoices · Payments · Center Rates · Doctor Rates · Panel Rates · Packages · Doctor Profit · Corporate · Summary Reports |
| 6 | **Stock** | Stock List | Stock List · Add Stock · Issue Stock · Expiry Alerts · Suppliers & Purchases · Test-wise Stock |
| 7 | **Quality Control** | QC Runs | QC Runs · QC Summary · Equipment · Machines |
| 8 | **Reports** | Print & Templates | Print & Templates · Online Reports · Analytics |
| 9 | **MSDS** | Tests | Tests · Parameters · Normal Values · Interpretations |
| 10 | **Admin** | Centers & Logins | Centers & Logins · Users & Roles · Workflow Rules · Numbering · Print Settings · Registration Fields · Workspace Settings · Audit Log · Technical Admin |

Menu names stay short and simple exactly as above. Do not rename them with long technical names.

**Top bar rule:** there is **no Location selector in the top bar**. The top bar stays clean (logo, search, bell, user). Center filtering lives inside pages and Admin (Super Admin filters by center there; a center login is locked to its own center, Section 14.3). **All settings live in Admin** sub-menus; no settings are scattered in other menus' top bars.

**Login portal:** the software opens on a login portal with **Username and Password**. Super Admin creates and assigns logins (including collection center logins, Section 14.3); each user logs in with their own username/password and sees only their assigned menus, sub-menus and center data.

### 3.4 Dashboard Cards & Trends

Dashboard KPI cards follow the owner's shared reference design (Spike stat cards):
- Card numbers use large, clear, well-spaced numerals; the main blue is strong and prominent (menu bar, cards, primary actions). No stray green buttons on the dashboard — actions follow the main colour scheme (green only for Received segment / upward trend meaning). Date-filter preset buttons are clean segmented controls. **Main theme colour background in colour shades** (stylish shade variants of the main colour per card) with **white text** and a **small circular icon at the left** of each card — title, big number, then a **trend line with upward/downward arrow and related text** (for example "▲ +15% vs last week", "▼ -3% vs last week") in white/light. Colour is never the only signal; the arrow and % text always show.

Example cards: Total Patients Today, Today's Registrations, Pending Samples, Pending Results, Critical Results, Revenue Today, Outstanding Payments, Stock Alerts. Below the cards: trend chart (Revenue Trend / Test Volume, Month/Week selector, line in main theme colour), **Critical Alerts** panel, **Pending Approvals** panel with Review / Approve actions, and the Collection Center Payments graph (Section 9.7). Cards stay limited and useful; no excessive decorative cards.

### 3.5 Simple Words Rule

This is laboratory software. All screen words must be simple laboratory words that staff already use daily.

- The word **"Order" must not be used anywhere** in the software. Use **Registration** instead (New Registration, Registration List, Registration Status).
- Long names must be shortened. The result screen is called **Test Results** in the menu and **Result Entry** on the screen — not "Result Entry Worksheet" or "Test Result Workbook".
- The word **"Billing" must not be used** as a menu or generic label. Use **Accounting** for the menu and **Invoice** for the printed bill.
- There is **no separate "Processing Result Entry"** step or screen. It is removed completely. All results are entered on the one Result Entry screen under Test Results.
- The full old-term → final-term list is in Appendix A. Developers must use only the final terms in UI text, buttons, reports and messages.

### 3.6 Common Screens & Controls

- **Global search** at top (both views): patients, doctors, tests, samples, reports, invoices, barcodes. Keyboard shortcut Ctrl+K.
- **Quick actions** on Dashboard open **popups**, not new pages (Section 5).
- **Date filter with presets** on every list/report screen: **Today, Yesterday, Previous 7 Days, This Month, Previous Month, This Year**, plus custom From–To range, with **Apply Filter** and Reset (Section 17).
- Tables with search, filter, sort, pagination; summary totals on top of list/report pages.
- Light theme, dark theme and system theme with saved choice.
- Clear loading, empty, error and permission-denied screens. No blank dead ends.
- **Download button** on every output (Section 17.3).
- Breadcrumb (Menu / Sub-menu) with the active sub-menu highlighted.

---

## 4. Users, Roles & Permissions

Login, logout, forgot/reset password, OTP verification where configured, session expiry, change password, profile management. Each user sees only the menus, sub-menus and buttons their role allows.

### 4.1 Two Admin Levels

**Level 0 — Technical Admin (Main Admin / Platform Super Admin).** The software owner's level, above all laboratories, with its **own separate login**. Only Technical Admin can:

- Create, suspend and manage laboratories (tenants) and their subscription/license.
- Create role templates and set role-wise settings limits for each laboratory (which settings each role may see or change).
- View records across laboratories: each lab's invoices, users, registrations, usage and activity (read-only oversight + support access with audit log).
- Control locked global settings that a Lab Super Admin can never change: role definitions, maximum users/locations per lab, master test catalogue lock, audit retention period, backup/restore, API keys, machine gateway configuration, print template structure, data export permission, numbering format structure.
- System settings, server/database maintenance, version updates.

**Level 1 — Lab Super Admin (Laboratory Owner).** Controls only his own laboratory, inside the limits set by Technical Admin: lab users and their role assignment (from Technical Admin's role templates), lab rates, lab tests/parameters (if unlocked), print details, lab settings. Lab Super Admin **cannot** change locked settings (locked-setting controls are not shown to this role at all), cannot see other laboratories, and cannot create new role types.

**There is no "Center Admin" / "Center Manager" role.** Collection centers are locations of the laboratory (Section 14.1), not separate units with their own admin. Location staff use normal roles (Receptionist, Collector, Technician) with location-wise permission.

### 4.2 Roles Inside a Laboratory

Lab Super Admin (Laboratory Owner); Laboratory Manager; Receptionist; Cashier; Phlebotomist / Collector (lab staff role in the main system — no separate app); Technician; Senior Technician; Pathologist; Accountant; Stock Manager; Doctor (portal login); Patient (app / online report login).

**Role-wise settings:** for every role, Technical Admin (template) and Lab Super Admin (assignment within template) can set: visible menus and sub-menus, allowed actions, discount limit, correction rights, approval rights, export rights, location access. Permissions are settable per role for: patient registration, test registration, result entry, result correction, report approval, report release, critical-value handling, stock entry, stock issue, rate editing, lab settings, export.

### 4.3 Menu & Button Visibility Rule

Admin chooses which menus and which authorities each role/user gets. The rule is strict:

- **Only assigned menus, sub-menus, buttons and settings are shown.** If an authority is not assigned, its menu, button or setting **does not appear at all** — fully hidden, not greyed out.
- Examples: a Pathologist who cannot change test settings will not see the Test Settings button. A Receptionist who cannot edit test settings or take payments will not see those buttons. A user without Accounting authority will not see the Accounting menu.
- This applies equally in Navbar and Sidebar views, and to every settings screen: the settings buttons shown are exactly the authorities given — nothing extra.
- Technical Admin sets the maximum authorities per role template; Lab Super Admin assigns within that limit. Backend permission checks still apply on every API call even though hidden items are invisible.

### 4.4 Users & Roles Assignment Screen

Admin → Users & Roles lists every role; selecting a role opens a **checkbox matrix** listing **every menu and sub-menu** (including MSDS and each Rates sub-page) in a clear grouped design. Checked items are given to the role; unchecked items are hidden from that role. Save applies immediately. A **Preview as role** switcher lets admins see the software exactly as that role sees it.

### 4.5 Authentication

Username + password login portal (Section 3.3); passwords hashed (bcrypt/argon2); JWT access + refresh tokens; session expiry; MFA available for high-privilege accounts; login history recorded; Super Admin can deactivate any login or reset its password; every login is tied to exactly one laboratory and, for center staff, exactly one center (Section 14.3).

---

## 5. Dashboard

Dashboard → Overview is the landing screen after login. It summarizes the day and gives one-click access to frequent work. All figures respect the logged-in user's role and center scope (a center login sees only its own center).

### 5.1 Contents

- **Welcome strip:** user name, role, center/lab name, date.
- **KPI cards** (Section 3.4): Total Patients Today, Today's Registrations, Pending Samples, Pending Results, Critical Results, Revenue Today, Outstanding Payments, Stock Alerts — each with green/red trend vs last period.
- **Trend chart:** Revenue Trend / Test Volume line chart (line in main theme colour) with Week/Month selector.
- **Collection Center Payments graph** (Section 9.7): stacked bars per center — Received / Approved / Remaining — with filters and hover detail.
- **Critical Alerts panel:** latest critical results with patient, test, value and time; click opens the critical record.
- **Pending Approvals panel:** items waiting for verification/approval with Review / Approve actions (by authority).
- **Recent activity:** latest registrations, results and payments.
- **Quick actions:** New Registration, Search Patient, Search Report, Open Worklist.

### 5.2 Quick Actions Open Popups

Dashboard quick-action buttons open **popups** instead of loading a new page, so staff never lose their place:

- **New Registration popup:** the complete registration form in **one view** — patient details → tests → payment section → Save (Section 6.2). On Save the popup closes and the user lands on the Patient List with the new patient highlighted.
- **Search Patient popup:** Find Patient by MR No / Lab No / Name / CNIC / Mobile; selecting a patient opens their record or starts a registration for them.
- Search Report and Open Worklist navigate to Test Results (Section 8).

---

## 6. Patient

### 6.1 Patient List (menu landing page)

Clicking the **Patient** menu opens the **Patient List**. The list shows patients with MR No, Lab No, name, age/sex, mobile, doctor, panel (if any), last visit and status. Features: big search bar at top (MR No, Lab No, Name, CNIC, Mobile), date filter with presets, advanced filters, sort, pagination, Excel export (by permission), print patient card. A **+ New Registration** button on this page opens the registration popup (Section 6.2). Selecting a patient opens the patient profile: demographics, test history, report history, payment history, sample history and a timeline. Duplicate-patient warning (same name/mobile/CNIC) appears at registration; admins have a patient merge tool. Edit/update by permission.

**Patient profile fields:** MR Number, Patient ID, Name, Father/Husband Name, CNIC, Mobile, WhatsApp, Email, Date of Birth, Gender, Blood Group, Address, City, Emergency Contact, Referring Doctor, Panel (if any).

### 6.2 New Registration — Full-Screen Page and Popup

Registration exists in two forms with identical fields, rules and saving:

1. **Full-screen page** (Patient → New Registration): everything on one full screen, **no steps** — Patient section, Referral & Priority section, Tests & Samples section, Review & Payment section, all visible together with a live summary strip (patient, tests count, total, paid, balance).
2. **Popup** (Dashboard quick action and Patient List button): the same sections in **one view** (patient details → tests → payment → Save). On Save, the popup closes and the Patient List shows the newly registered patient, highlighted.

**Sections and fields:**

- **Patient:** Find Existing Patient (MR No / Lab No / Name / CNIC / Mobile) or add new — name, age/date of birth, sex, mobile, CNIC, address, city, blood group, emergency contact. Duplicate warning on match.
- **Referral & Priority (one grouped section):** Referring Doctor (searchable select), Patient Type / Panel (Self / Panel / Doctor referral — Section 9.4), Priority as a segmented control **[Routine | Urgent]**, Collection type segmented **[In Lab | Home Collection]** (camp entries use the camp context, Section 7.4).
- **Tests & Samples:** test search-and-add (Section 6.3), package selection, per-test rate from the applicable rate list (Section 9.2), discount (type: % or amount; value), sample type and container per test, barcode label preview.
- **Review & Payment:** invoice summary (tests, rates, discount, total), paid amount, balance, payment method (segmented: Cash / Card / Wallet / Online / Credit), print invoice + labels.

Saving creates the patient (if new), generates MR/Lab numbers (Section 6.5), creates the registration and invoice, creates samples with barcodes, and records payment. The same form serves walk-in, home collection and camp registration.

### 6.3 Test Selection by Search — Keyboard and Click

There are **no checkboxes and no long scrolling test list** at registration. Staff type in the **test search box by test code or test name**; matching tests appear in a short live-filtered dropdown with rate. Selection works **by keyboard arrow keys + Enter** (arrows move a visible highlight, Enter adds) **and by mouse click**. Already-added tests are marked in the dropdown and cannot be added twice. Added tests show as a clean list with rate, sample type and a remove button. The same search-and-add method is used for packages, and the same live search behavior applies everywhere a test is searched (rates, stock linking, MSDS, reports — Section 17.1).

### 6.4 Registration Field Control (Admin)

Admin → Registration Fields controls what appears on the registration form: every field can be set to **Shown**, **Hidden**, or **Compulsory**. The setting applies to both the full page and the popup, and compulsory validation is enforced on save (frontend and backend).

### 6.5 MR Number & Lab Number Setup (Admin → Numbering)

Separate settings for MR Number and Lab Number: prefix, format, auto generation. Numbering frequency: **Daily** or **Yearly** (admin selects), with reset rules. Duplicate numbers must be impossible, including offline (reserved number blocks, Section 22). The same number format shows on reports, invoices and labels.

### 6.6 Doctors

Patient → Doctors: doctor list, registration, profile (specialization, clinic/hospital, contact, group/category). Each doctor's detail lists **that doctor's patients** (from the patient list), referrals, doctor reports, doctor rate list link (Section 9.3), doctor profit (Section 9.6) and doctor activity. **Doctor Portal login:** dashboard, patient search, referral history, pending/completed reports, critical results, report view/download/print, notifications.

---

## 7. Samples

### 7.1 Sample Tracking

Sample status flow: **Pending → Collected → Received → Processing → Completed**; **Rejected** is a separate status with reason. Samples → Sample Tracking shows samples in a tracking board/list with: collection, receiving, processing, details, timeline, collector assignment, inter-center transfer record and chain-of-custody tracking. Rejection reasons: Insufficient Sample, Hemolyzed, Clotted, Wrong Container, Wrong Sample, Leaked, Delayed, Incorrect Label, Other — with re-collection logging. Filters: date presets, status, center (Super Admin), department, test, collector.

### 7.2 Labels & Barcodes

Auto barcode (Code 128) and QR code for patient, registration and sample. Barcode preview, scan, search, reprint; QR report verification. **Printed Labels** is its own operation (sample label printing from the patient/test screen), separate from invoice printing and report printing. The **specimen label** design is clean and professional and readable at small size: patient name, Lab No, test name, barcode, date/time, center. Label content is configurable in Admin → Print Settings.

### 7.3 Home Collection (Lab-Managed — No Collector App)

**No collector mobile app will be built or used.** The laboratory maintains the complete collection work inside the main software, and the lab informs the collector about everything (assignment details by notification, call or printed collection sheet). The collector only collects samples and cash in the field and hands them to the lab; lab staff enter all details in the system.

- **Booking (by lab staff):** patient, address, location, tests, date/time slot, assigned collector, payment, status tracking (Requested → Assigned → Collected → Received at Lab → Completed / Cancelled).
- **Collection details record (mandatory):** for every visit the lab records which **samples were collected** (test-wise list with barcode/label numbers), **how much amount was collected** (cash/payment received, balance if any), collection date/time, collector name, and remarks.
- **Collection options:** assign/reassign collector; print daily collection sheet per collector; mark collected / not collected with reason; receive samples at lab; collector-wise and date-wise collection summary (visits done, samples collected, total amount collected, pending visits); cash reconciliation with Accounting; Excel export of collection records.

### 7.4 Camps

Samples → Camps: camp list, create camp, staff and doctor assignment, package selection, patient registration at camp, test management, revenue, expenses, profit, pending reports.

- **Camp entries:** every patient entry made at the camp is recorded camp-wise (patient, tests, amount, status) and stays linked to the camp.
- **Camp records:** complete camp record — entries, tests performed, samples collected, reports pending/done, revenue, expenses, profit.
- **Camp rate list:** a separate rate list per camp (test-wise camp rates), used automatically for camp entries.
- **One-click Excel export:** single buttons to export (1) camp tests, (2) camp entries, and (3) camp records to Excel (.xlsx) — one click, no extra steps.

---

## 8. Test Results
- **Review dropdown:** review details open in a click dropdown/expandable panel (click → details shown there) in worklist/verification. **Barcode scan:** scanning a barcode anywhere in search fetches that Lab No/sample and shows the record; the printed **barcode (not QR)** on reports/invoices opens the **online report** when scanned by patient or lab. Barcode is the single standard — no QR codes.

This is the highest-priority working module. Menu name: **Test Results**. Screen name: **Result Entry**. Sub-pages: Result Entry (Workbench), Verification, Critical Values, Pending Reports, Patient Reports.

### 8.1 Top Search Bar and Date Filter

Test Results screens start with a **big search bar at the top** — the same style as the Patients page, above the list, not inside it — with a **date filter beside it**: presets **Today, Yesterday, Previous 7 Days, This Month, Previous Month, This Year**, plus a custom From–To range, and an **Apply Filter** button that fetches that date range's reports. **Find Patient** works by **MR Number, Lab Number, Patient Name, CNIC, or Mobile Number**; results show patient name, MR/Lab No, age/sex and pending tests; one click opens that patient's Result Entry screen. The same finder works in Patient, Samples and Reports.

### 8.2 Workbench Layout and Worklist

The Result Entry workbench has a **scrollable left worklist** of patient names with status filter buttons on top (**Pending / All**, plus In Progress / Verified / Approved where applicable) and the worksheet on the right. Worklists cover: department worklists (Hematology, Biochemistry, Microbiology, etc.), pending samples, pending results, machine results, manual results, verification queue, critical result queue, overdue list, outsourced list. Filters: date presets, location/center, department, test, machine, technician, priority, status. Real-time updates (WebSocket) — new work appears without page refresh.

### 8.3 Result Entry Screen

The screen works like a professional laboratory worksheet. Columns:

| Column | Function |
|---|---|
| Parameter | Parameter name |
| Normal Value | Configured reference value (age/sex matched) |
| Unit | Measurement unit |
| Result | Editable result |
| Sign | Medical symbol (Section 8.5) |
| Interpretation | Editable interpretation |
| Flag | Result flag: High / Low / Critical High / Critical Low (Section 8.4) |

Requirements:

- Parameter-wise entry with inline editing. Normal values visible beside every result.
- Automatic comparison with the reference range; flags set automatically (Section 8.4).
- **Plain typing boxes only. No up/down spinner arrows. Mouse scroll/wheel must never increase or decrease a result value.** Values change only by typing, so a result can never change by accident while scrolling the page.
- Keyboard navigation: Tab/Enter moves to the next result; Ctrl+S saves draft; Ctrl+Enter sends for verification. Decimal precision control per parameter.
- Automatic validation; incomplete results clearly identified. Previous result shown for comparison where available.
- Machine results and manual results both land on this same screen. **No separate processing entry screen exists.**
- Authorized staff can add an ad-hoc parameter at line level to a running test when needed (controlled from MSDS, Section 13.1).
- Tabs on the workbench: Worksheet, Interpretations, Report Preview, History.

### 8.4 Result Flags — High, Low, Critical High, Critical Low

Every result carries a proper laboratory flag computed from the parameter's configured ranges: **High (H), Low (L), Critical High (CH), Critical Low (CL)**, or normal (no flag). There is **no manual "critical" checkbox** — flags come only from the parameter's normal and critical limits (Section 13.4). Critical flags are visually distinct from ordinary High/Low and are visible inside the Result Entry screen while typing. Example: Haemoglobin 6.8 against a critical-low limit flags **CL — Critical Low** immediately.

### 8.5 Signs, Symbols and Result Types

Supported everywhere (setup, entry, printed report): Positive (+), Negative (−), Greater than (>), Less than (<), Plus/minus (±), High (H), Low (L), critical indicator.

- **Symbols in results:** results may carry symbols such as **<1.00, >, ≤, ≥, ±**. A symbol value is **calculated against the defined limits** using its numeric part (for example limit 1–5, result "<2" is treated as a proper value for flagging — **never shown invalid**).
- **Result types:** numeric (with symbols), text, Positive/Negative, Reactive/Non-Reactive, dropdown, titer, ratio, organism, sensitivity (culture), and calculated/formula results (for example eGFR, Globulin, Anion Gap, Indirect Bilirubin). Plus/minus is part of the value where applicable, not a separate field.
- **Blood Group:** standard groups A, B, AB, O with Rh Positive / Rh Negative (for example "A Positive", "O Negative", "AB+"). Blood group values are plain values — **never treated as positive/negative, invalid or abnormal. A negative Rh result is a valid normal result and must never be flagged as Low or abnormal.** Normal numeric High/Low logic does not apply to blood group results.

### 8.6 Save, Edit & Return for Correction — Per Test

Every test has its **own three buttons** (visible only to roles given that authority, Section 4.3):

- **Save (per test):** save one test without completing the full patient report. Already-saved tests stay saved. Clear save confirmation. No loss of typed results.
- **Edit (per test):** reopen a saved test to edit results or interpretation before verification (by permission). Original and edited values both stay in audit history with date, time and user.
- **Return for Correction (per test):** the verifier/pathologist sends that one test back to the technician with a written reason. Status becomes Returned; the technician corrects and saves again. Full return/correction history is maintained per test.
- Correction on an already-released report follows the amendment/reissue process — a new report version (Section 12.3). Report revision history is maintained.

### 8.7 Critical Values and Communication

- Critical limits are configured per parameter (Section 13.4); detection is automatic.
- **Critical Values queue** (Test Results → Critical Values): every critical result with patient, test, value, flag (CH/CL), time and communication status.
- **Communication record (mandatory):** who was informed (doctor/patient), by whom, method (call/WhatsApp/SMS), date/time, notes, acknowledgement and follow-up tracking, with full history.
- **Release blocking (workflow rule):** when enabled in Admin → Workflow Rules, a report containing an uncommunicated critical value **cannot be released** until the communication is recorded.
- Critical results show on the printed report and in the Dashboard Critical Alerts panel.

### 8.8 Verification & Release Flow

Result Entry → Technician Verification → Senior Technician / Pathologist Approval → Report Release.

- **Verification screen:** patient info, test info, all parameter results, ranges, flags, critical values, previous results, notes, interpretation. Actions: Verify, Reject, Send Back (Return for Correction), Add Comment, Request Review.
- **Pending Reports page:** pending samples, pending results, pending verification, pending approval, pending release, overdue, critical, machine-pending, outsourced — with totals and filters.

### 8.9 Result Entry Time

Actual result-entry date/time is captured per test. **Result-entry time is printed at the end of the report.** If tests were entered at different times, each test's time is supported. Result-entry time, report approval time and print time are three separate times and must never be mixed.

### 8.10 Patient Reports (under Test Results)

Patient report viewing and printing live under **Test Results → Patient Reports** (part of the results flow, not the Reports menu). The report shows: lab logo/header, patient information, doctor information, MR/Lab Number, tests, parameters, results, units, normal values, signs/flags, critical flags, interpretations/notes, pathologist name and signature, QR code, report number, release date, and result-entry time at the end. Report statuses: Draft, Verified, Approved, Released, Corrected, Cancelled. **Download Report** (PDF) and **Download Draft** (marked DRAFT, before approval) buttons are provided (Section 17.3).

### 8.11 Interpretations

Default interpretations per parameter and per test; multiple interpretation blocks per test/parameter; inline editing during result entry; custom report comments. Interpretation templates are maintained in MSDS → Interpretations (Section 13.5), separately from parameters.

---

## 9. Accounting
- **Rates landing — four sections:** clicking Rates shows four section cards — **Collection Center Rate List, Doctor Rate List, Panel Rate List, Rate Settings** — clicking a section opens that list. **Payment edit controls:** who can edit/delete already-added payments is a role authority (Users & Roles); without it, edit/delete buttons are hidden and backend rejects changes.

Menu name: **Accounting**. The printed bill is called **Invoice**. The word "Billing" is not used (Section 3.5). Sub-pages: Invoices, Payments, Center Rates, Doctor Rates, Panel Rates, Packages, Doctor Profit, Corporate, Summary Reports.

### 9.1 Registration & Invoice Flow

Patient Selection → Referring Doctor / Panel → Test/Package Selection (search-and-add, Section 6.3) → Discount (by permission) → Invoice → Payment → Receipt → Sample Label Printing.

- Registration statuses: Draft, Confirmed, Paid, Partially Paid, Sample Pending, Processing, Completed, Cancelled, Refunded.
- **Invoice:** patient info, MR/Lab Number, test details with rates and applied rate source (Center/Doctor/Panel), discount with bearer split (Section 9.2), center info, invoice date **and time**, invoice number, printable layout.
- **Payments:** cash, card, digital/mobile wallet, partial/split payments, outstanding balance, refunds (with approval), payment history, receipt printing.
- Expenses logging and outsourced-test cost tracking.
- **Rate source priority at registration:** Panel rate (if panel selected) → Doctor rate (if referring doctor selected) → Center rate list of the registration's location.

### 9.2 Center Rates (Accounting → Center Rates)

Per-location rate lists, each maintained separately: Main Laboratory (Standard) Rate (the default everywhere), a rate list per collection center location, Camp Rate, Home Collection Rate, Promotional Rate. (Doctor and Panel lists have their own sub-pages, Sections 9.3–9.4; Corporate rates live with Corporate, Section 9.6.) One test can have different rates in different lists; master rates stay centralized. Each rate supports effective date and expiry date, with history.

**Rate list tools (every list):**

- **Test search** inside the list (live, by code/name).
- **Bulk upload/update by Excel (.xlsx)** with downloadable template, row validation and error report (Section 17.2).
- **Duplicate rate list:** copy one collection center's rate list (rates + settings) to another center (source → target → confirm).
- **Percentage apply:** increase/decrease a whole list or a test category by a percentage (for example 50%) in bulk, preview, then **Save**. All percentage changes are audit-logged.
- **Rate List Settings per center:** **"Discount beared by Lab %"** and **"Discount beared by Collection Center %"** (exact labels; must total 100) plus **"Payment % to Main Lab"** (the center's association share payable to the Main Lab). These are **set in the Rate List only — never on the registration page**. Registration enters only the discount (% or amount); the bearer split is applied automatically from the center's rate list, stored on the invoice, and shown read-only on the invoice detail (for example "Discount beared by Lab 70% (Rs 40) / Discount beared by Collection Center 30% (Rs 17)"). Defaults: Main Lab 100/0; each center as agreed (for example 50/50).

### 9.3 Doctor Rates (Accounting → Doctor Rates)

Rates for referring doctors are set **category-wise and test-wise**:

- **Category %:** select doctor (or doctor group) → select test category from dropdown (Hematology, Biochemistry, Microbiology, etc.) → enter percentage → the change **applies live** as a preview to all tests in that category → **Save** button saves in bulk (built for hundreds of tests; never one-by-one only).
- **Test-wise doctor rates:** a searchable test list per doctor where each test's doctor rate can be edited directly and saved in bulk; per-test rates override the category percentage.
- The invoice automatically uses the doctor's rate for that test (test-wise first, then category).

### 9.4 Panel Rates (Accounting → Panel Rates)

Panels (corporate/insurance/organization panels) are maintained here: panel list (add/edit panel: name, code, contact, status) and a **per-panel test rate list** with the same tools as center lists (live search, edit rates, bulk % apply, Excel upload). **Panel identification in registration:** the registration form has Patient Type / Panel selection (Self / Panel / Doctor referral); when a panel is selected, panel rates apply automatically and the panel is identified on the patient record, the patient list and the invoice.

### 9.5 Packages

Package list and builder: add/remove tests, package price, discount, center availability, doctor rate, collection rate, validity period, search, status. Examples: Executive Health, Diabetic Profile, Cardiac Risk Panel. **Package counts:** the Packages page shows how many packages are available, how many have been given to patients, with a count per package.

### 9.6 Doctor Profit and Corporate

**Doctor Profit:** automatic doctor profit/commission calculation from configurable rules and doctor rate lists; doctor revenue, discount, cost, profit, profit charts and reports, doctor ledger. **Printable bill per doctor** showing patient number, test details and rate, with Print/Download. **Listing per doctor:** payments made, bills made, and remaining amount.

**Corporate:** corporate client list and profile, employees, registrations, revenue, outstanding balance, packages, corporate rates, reports, analytics.

### 9.7 Accounting Reports, Complete Payment Tracking and Center Payment Graphs

**Every test and every payment is recorded in Accounting — nothing stays outside.** Payments from all sources flow in automatically: lab counter, collection centers, home collection cash (Section 7.3), camp collections (Section 7.4), and online payments. Each payment stays linked to its invoice, patient, tests, date, location, collector (where applicable), doctor/panel and payment method, so any payment can be tracked and viewed in seconds.

**Accounting reports (all included, under Summary Reports with a report selector):** Daily Collection Report; Cash Book / Day Book; Payment Received Report (method-wise: cash, card, wallet, online); Outstanding / Dues Report (patient-wise and corporate-wise); Discount Report and Refund Report; Test-wise Revenue Report; Location-wise Collection Report (main lab + each collection center, by its payment type — Section 14.2); Collector-wise Collection Report (home collection cash reconciliation); Camp-wise Collection Report; Doctor Profit / Commission Report and Doctor Ledger; Patient Ledger; Corporate Ledger; Expense Report and Profit & Loss Summary.

**Compact Accounting view:** one compact screen shows today's collection, outstanding, refunds and expenses as summary numbers, with one-click drill-down into any report. Filters everywhere: date presets/range, patient, MR/Lab No, invoice no, location, collector, doctor, test, payment method. All reports export to Excel (.xlsx).

**Collection Center Payments graphs:** bar graphs show collection-center-wise payments to the Main Lab (for Main Admin / lab owner) on the Dashboard, in Accounting → Summary Reports, and in Reports → Analytics:

- Stacked bars per collection center with **three colours**: **Received**, **Approved**, **Remaining** — with a legend showing totals.
- **Day-wise / Month-wise** toggle for the columns.
- **Filters on every chart card:** center (Super Admin/Technical Admin only; a center login sees only its own center with no center selector), Day-wise/Month-wise, date range with presets, Apply/Reset.
- **Hover (and keyboard focus) on any bar shows complete detail:** center name, period, payment count, Received amount, Approved amount, Remaining amount and total.
- Clicking a bar drills down to that center's filtered list (within role permissions).

---

## 10. Stock

Menu name: **Stock**. Sub-pages: Stock List, Add Stock, Issue Stock, Expiry Alerts, Suppliers & Purchases, Test-wise Stock. **Product search** is available wherever products are listed (Stock List, Test-wise Stock, Suppliers & Purchases), because product counts are large.

### 10.1 Stock List and Stock Actions

Batch-wise stock list with remaining quantity and stock value, center/scope column and center filter (Super Admin). Row **stock actions**: **Add Stock**, **Issue Stock**, **Return**, **Reject**, plus detail view. **Returns and rejected stock** have their own listings with reasons and quantities. A movements listing shows every stock transaction (in / issue / transfer / return / reject / adjust) with date, quantity, user and center.

### 10.2 Add Stock

Add new stock: stock name, category (reagent, consumable, kit, chemical, tube, general), quantity, unit, purchase info, batch/lot number, expiry date, entry date, supplier. Opening stock entry, physical count adjustment, damaged/expired/lost/returned stock recording, wastage write-off (by permission).

### 10.3 Assign Stock to Centers; Center-wise Stock

The **Main Lab assigns stock to collection centers** (action: select center, quantity, batch). Each center maintains its own stock and stock entries; all center stock is **fully visible to the Main Lab**. A center login sees and maintains only its own center's stock. Inter-center stock transfer is recorded.

### 10.4 Expiry & Issue Dates; Issue Stock

Three dates are always separate: **entry/receipt date**, **issue date**, **expiry date**. Expired stock identification, near-expiry alerts, low-stock alerts (Expiry Alerts page). Issue stock: quantity, issue date, receiving department/center, issue history. Available stock updates automatically. **Issuing more than available stock must be blocked** (frontend and backend).

### 10.5 Test-wise Stock Link (Product-First Screen)

Linking starts from the **stock product** (for example a vial, reagent or tube), not from the test:

1. Open the stock product → **Linked Tests** panel shows tests already linked to this product.
2. **Search tests by code or name** (live search) and **add tests one by one** to the selected list.
3. Tests already linked appear **marked as already added** in search results.
4. Any selected test can be **deselected or deleted** from the selected list before saving.
5. Set quantity used per test, unit and cost for each selected test.
6. Press **Apply** to save the links. Consumption then tracks per test, department and location.

The reverse view also exists: opening a test shows its linked stock products. Auto-deduction happens only where the test's usage rule is configured; the link is configurable and must not force deduction on every test.

### 10.6 Suppliers & Purchases

Supplier list/profile, supplier purchase records, purchase invoices, goods received notes (GRN), supplier payments, supplier balance, purchase history, item history — with product search.

---

## 11. Quality Control, Equipment & Machines

Menu name: **Quality Control**. Sub-pages: QC Runs, QC Summary, Equipment, Machines.

### 11.1 QC Runs (Detailed)

- QC dashboard, QC runs, QC results (**Passed / Failed / Warning**), QC lot management, QC trends, QC history, QC reports with **Download (Excel/PDF)**.
- Each QC record in detail: date/time, test, parameter, machine, QC level (**Level 1 / Level 2 / Level 3**), lot number, expiry, target mean, SD, obtained value, CV%, result (Pass/Fail/Warning), performed by, remarks.
- **Date filter with presets** (Section 17.1) and a date-wise detailed records view.
- **Levey-Jennings chart per parameter:** run-by-run points against mean, ±1SD, ±2SD, ±3SD lines (line in main theme colour), with date filter and **Download Chart as Image** (PNG) plus Download report.
- **Westgard rules checked automatically:** 1-2s (warning), 1-3s, 2-2s, R-4s, 4-1s, 10x (reject). The violated rule is shown on the QC record.
- **QC failure actions:** on Fail, the system flags the test/machine, records corrective action (repeat QC, recalibrate, change lot, service call), and can block patient result release for that test until QC passes (Admin workflow rule, Section 14.5).
- **QC Summary page:** pass/fail/warning counts, failure rate by test/machine/level, filters (date presets, test, level, machine, center for Super Admin), summarized QC report with Download.
- QC stock (controls, calibrators, reference materials) is tracked separately in Stock with lot/expiry.

### 11.2 Equipment

Equipment list/details, maintenance history and schedule, calibration history and schedule, service history, documents, downtime logs, maintenance alerts, machine connection status and logs.

### 11.3 Machines (Analyzers) & Gateway

A standalone Python Machine Gateway runs inside the laboratory network. It keeps machines working even if the internet is down, and syncs with the main system over secure HTTPS/WebSocket (Section 22).

- Supported connections: Serial RS-232 / USB Virtual COM, TCP/IP, ASTM E1381/E1394, HL7 v2.x/XML/JSON file drop, vendor APIs.
- Two-way where supported: send test list to machine on barcode scan; receive results, parse, map units, match to patient sample.
- Machine setup: machine registration, test mapping, sample mapping, connection monitoring, retry, logs.
- **Machine Exception Queue:** unknown sample, unknown test, duplicate result, invalid result, missing registration, connection error. Actions: Review, Match, Map, Retry, Ignore, Escalate. Raw machine data stays viewable.
- Machine integration needs the vendor's protocol document (ASTM/HL7/Serial) from the manufacturer/client, and working cabling/network at the lab site (Section 25).

---

## 12. Reports

Menu name: **Reports**. Sub-pages: Print & Templates, Online Reports, Analytics. (Patient report viewing/printing lives under Test Results → Patient Reports, Section 8.10.)

### 12.1 Report Content and Statuses

Report shows: lab logo/header, patient information, doctor information, MR/Lab Number, tests, parameters, results, units, normal values, signs/flags, critical flags, interpretations/notes, pathologist name and signature, QR code, report number, release date, and **result-entry time at the end of the report** (Section 8.9). Report statuses: Draft, Verified, Approved, Released, Corrected, Cancelled.

### 12.2 Printing — Three Formats

1. **A4** — full page. 2. **A4 Half** — half page. 3. **Thermal** — thermal printer size.

Format is selectable per print job: correct page size, alignment, margins, professional typography, no cut-off text, same result on different printers. Applies to reports, invoices, receipts and labels, each with its own template settings in Admin → Print Settings. Invoice printing, label printing and report printing are separate operations.

### 12.3 Report Versions (Corrections)

Every correction creates a new version (v1 → v2 → v3) with previous result, updated result, change reason, changed by, change date, approved by. Old versions stay saved and viewable. Released reports are protected; changes only through this version process.

### 12.4 Template Builder — Header & Footer Layers

Reports, invoices and receipts use **layered templates** the lab can design without a developer (Reports → Print & Templates; defaults in Admin → Print Settings):

- **Template builder:** one big header box containing small **image-upload boxes** (Lab Logo, PHC Logo, association logos); each box has a **+ button** to add/upload an image (file picker, preview thumbnail, replace/remove); every element can be **shown or hidden**; page formats preview properly (A4 / A4 Half / Thermal) with live preview before saving.
- **Header layouts (choose per template):** full-width **100%**; split **50% / 50%**; split **30% / 70%**; split **70% / 30%**. One part carries lab name, address and contact; the other carries logos.
- **Logo slots:** Lab Logo, **PHC Logo**, and **multiple Association Logos** — each added, replaced or removed; logos print in their fixed header area on every report. Uploaded images are stored as files (Section 20).
- **Footer (fully editable):** pathologist/doctor **name, qualification and signature** (updatable anytime), lab address, phone/WhatsApp, disclaimer text, page/report info. Footer changes apply to new prints immediately.
- **8–10 ready-made templates** are provided to select from; custom templates can be created and maintained. Multiple saved templates per lab (for example one per location) with one default. Separate settings for A4 and A4 Half; Thermal uses a compact header/footer version of the same template.

### 12.5 Online Reports & Delivery

Online report portal on the login page: search by report number + patient verification, view, download PDF, print, QR verification, report history/versions; secure links with expiry. WhatsApp / SMS / Email delivery: report-ready message with PDF link, critical-result alerts, payment and sample notifications; delivery status and retry logs. Patient Mobile App and Doctor Portal show the same released reports.

### 12.6 Analytics

Patient analytics, test volume, financial analytics, doctor analytics, TAT (turnaround time) analytics, center comparison, stock analytics, machine analytics, QC analytics, and the Collection Center Payments graph (Section 9.7). Charts: line (main theme colour), bar, pie/donut, area, KPI cards, comparison tables, trend indicators. **Filters include date presets/range plus role-wise, patient-wise and device-wise activity filters.** Export to Excel.

### 12.7 Outsourced Tests

Pending, sent, received, verified, completed. External lab name, test, cost, dates, external report upload/attach, verify, outsource history.

---

## 13. MSDS (Masters)

Menu name: **MSDS**. This menu holds all master setup: Tests, Parameters, Normal Values, Interpretations, and laboratory Safety Sheets (material safety data documents). Routine setup here must never need a developer. Sub-pages: Tests, Parameters, Normal Values, Interpretations.

### 13.1 Test Setup and Edit Test in Detail

Add, edit, deactivate tests: test name, test code, category/department, sample type, container, method, unit, TAT, template, status. Link parameters to tests, set parameter order, set test-wise rates, link test-wise stock (Section 10.5). Additional parameter at line level (Section 8.3) is controlled from here.

**Edit Test in Detail (full screen):** editing a test opens its complete detail in one proper screen — test information plus its parameters one by one, each with: name, unit, method, result type (Section 8.5), decimal precision, normal low/high, critical low/high, **age-wise and sex-wise reference ranges with adjustable age bands** (add/remove bands; pregnancy ranges where applicable), flag rules, and interpretations Above/Below/Within. Save maintains everything; Result Entry uses these ranges for automatic flagging.

### 13.2 Test Search (Mandatory, Live Everywhere)

Fast **live search** everywhere a test is selected — registration, rates, Test-wise Stock, MSDS, reports: filters as the user types, by test name, test code and category. No checkboxes, no scrolling through long test lists (Section 6.3).

### 13.3 Parameters — Bulk and One-by-One

Add, edit, deactivate parameters: name, unit, decimal precision, result format/type, order, default interpretation, parameter notes. Parameter groups for profiles (for example CBC, LFT, Lipid Profile) with group headings. One parameter can be used in multiple tests.

**Bulk maintenance:** parameters can be maintained **in bulk, test-wise** — bulk create/upload through the Excel template (Section 17.2, Appendix C) — and also **added one by one**. Both paths end with validation and Save; bulk import reports failed rows with reasons and imports only correct rows after confirmation.

### 13.4 Normal Values & Reference Ranges

Every parameter supports: normal lower limit, normal upper limit, reference range text, unit, **age-specific** values, **sex-specific** values, pregnancy ranges where applicable, patient-category ranges, **critical lower/upper limits**, flag rules, validation rules, formula rules. Normal values display directly on the Result Entry screen and on the printed report. These limits drive the automatic flags (H/L/CH/CL, Section 8.4) and symbol-value calculation (Section 8.5).

### 13.5 Interpretations (Maintained Separately)

Interpretations are maintained **separately from parameters** on their own screen/list: default interpretation blocks per parameter and per test (Above / Below / Within range), multiple blocks, ordering, and editable templates. Result Entry selects and can edit the interpretation inline (Section 8.11).

### 13.6 Test Export & Excel Import

Export tests with parameters, normal values, units and settings to **Excel (.xlsx) only**, with filters applied before export; export follows user permissions. Bulk setup uses the same Excel files for import (Section 17.2).

---

## 14. Admin

Menu name: **Admin**. All settings live here. Sub-pages: Centers & Logins, Users & Roles, Workflow Rules, Numbering, Print Settings, Registration Fields, Workspace Settings, Audit Log, Technical Admin. Admin sub-menus open reliably on hover and click, listing all Admin sub-menus.

### 14.1 Centers — One Unified System

A collection center is **a location of the laboratory, not a separate entity or separate business.** Main laboratory and its collection points use **one same system and one same interface**. No duplicate modules, no separate "center admin" (Section 4.1). One records structure, shared test/parameter setup, common search and filters, standard rate management. A collection point may use its own rate list (Section 9.2) but remains part of the same laboratory. Differences between locations are handled by settings and location-wise permissions, not by separate software. Structure: Laboratory → Locations (main lab + collection points), with location-wise users, rates, stock and reports inside the one laboratory account.

### 14.2 Collection Center Types (By Payment Type)

Every collection center (location) has a **Type** and a **Payment Type**. The payment type decides how money flows into Accounting (Section 9.7):

| Center Type | Payment Type | How payment works |
|---|---|---|
| Lab-Owned Collection Center | Cash at Center | Own staff collect cash at the center; daily cash reconciled with lab Accounting |
| Partner / Franchise Collection Center | Cash at Center (share settled) | Partner collects cash; lab share/commission settled per agreement, recorded in Accounting |
| Non-Cash Collection Center | Non-Cash (No Cash at Center) | Center never handles cash; patient pays at main lab or online; center only collects samples |
| Credit / Account Collection Center | Monthly Credit Account | Tests run on account; one monthly invoice/settlement with the center |
| Camp / Temporary Point | Cash at Camp | Cash collected at camp, reconciled camp-wise (Section 7.4) |

Type and payment type are set per location in Admin. Reports, receipts and Accounting automatically follow the location's payment type. All types remain locations of the one laboratory — type changes only the payment flow, never creates a separate entity.

### 14.3 Collection Center Logins & Data Isolation

- **Every collection center gets its own separate login.** The Super Admin (Lab Super Admin, within Technical Admin limits) creates logins and assigns each login to exactly one collection center, with its role and allowed menus/sub-menus (Sections 4.2–4.4). Super Admin can deactivate a login or reset its password anytime.
- **Exclusive access:** a collection center login sees **only its own center's data** — its patients, registrations, samples, invoices, collections, stock and reports. It **cannot see any other center's details** and cannot switch into another center's login or data. One center's login never opens another center's records.
- The location filter for a center login is locked to its own center. Main Laboratory / Super Admin logins see all centers and can filter by center.
- Every record stores its center (location) ID, and the backend enforces center-wise separation on every request — hiding in the frontend alone is not enough (Section 19.3).
- All center logins are listed in Admin with center, username, role, status and last login, so the Super Admin can audit who accessed what.

### 14.4 Admin Sub-Pages

- **Centers & Logins:** locations (add/edit, type + payment type), center logins (create/assign/deactivate/reset), per-center payment % to Main Lab link to Center Rates.
- **Users & Roles:** users, roles, the checkbox assignment matrix and Preview as role (Section 4.4).
- **Workflow Rules:** plain-language toggles the lab defines, for example: block report release until critical communication is recorded (Section 8.7); block patient result release for a test whose QC failed (Section 11.1); auto-verification rules (Section 16). Rules are defined by the lab; the toggles and their effects are fixed by this scope.
- **Numbering:** MR/Lab prefixes, formats, Daily/Yearly frequency, reset rules (Section 6.5).
- **Print Settings:** report/invoice/receipt/label formats and template defaults (Section 12.2, 12.4).
- **Registration Fields:** Show / Hide / Compulsory per registration field (Section 6.4).
- **Workspace Settings:** lab profile, theme defaults, notification settings (WhatsApp/SMS/Email/push), system settings, backup and recovery.
- **Audit Log:** full audit history with **date filter, role-wise filter and patient-wise filter** — which role changed what, on which patient (Section 18).
- **Technical Admin:** platform-level controls (Section 4.1) — laboratories, role templates, locked settings, cross-lab invoices/users. Visible only to the Technical Admin login; locked-setting controls are **not given to Lab Super Admin** (hidden, not greyed).

---

## 15. Complete Workflow

1. Patient registration (new or existing patient search) — full-screen page or popup.
2. MR Number / Lab Number generated automatically.
3. Test search and selection (tests and/or packages) by keyboard or click; panel/doctor rates applied.
4. Test registration saved; invoice generated; payment taken (full or partial); discount bearer split applied from the center's rate list.
5. Sample labels printed (barcode/QR).
6. Sample collected (walk-in, home collection or camp), received and sent to department.
7. Machine processing and/or manual work.
8. Result Entry screen: parameter-wise results typed or received from machine; flags computed automatically.
9. Critical flag identified automatically; critical communication recorded (release may block until recorded).
10. Test-wise Save (each test saved separately); test-wise Edit / Return for Correction as needed, with history.
11. Technician verification.
12. Pathologist approval.
13. Report released; printed (A4 / A4 Half / Thermal) and/or sent by WhatsApp/SMS/Email; result-entry time printed at report end.
14. Patient/doctor views the report online with QR verification.
15. History, versions and audit records stay saved permanently.

Stock work runs alongside this flow (add, assign, issue, expiry checks, test-wise consumption). Accounting records every test and payment along the way.

---

## 16. Rules Engine — No AI

The system works only on **fixed rules set by administrators** (deterministic rules engine). **No Artificial Intelligence, Machine Learning or automated diagnosis is included in this scope.** Earlier road-map AI features (AI assistant, AI report QA, AI summaries, OCR, voice, predictions) are **excluded**. They can only be added later as a separate approved phase.

The Rules Engine does: reference-range checking (age/sex based) and High/Low/Critical flagging; symbol-value calculation against limits; critical-value detection and alerts; formula/calculated results; delta checks (current result vs previous result difference); unit conversion, result validation, consistency checks; TAT breach monitoring; Westgard QC rule evaluation; reflex/dependency rules and interpretation selection rules where configured; auto-verification only where the lab has configured and approved the rule — final release always follows the human verification flow (Section 8.8). Every diagnostic decision stays with qualified human staff and the approving pathologist.

---

## 17. Search, Filters, Excel & Downloads

### 17.1 Search and Date Filters

- **Global search:** patients, doctors, tests, samples, reports, invoices, barcodes, machines (Ctrl+K).
- **Find Patient** by MR No, Lab No, Name, CNIC, Mobile on Patient, Test Results, Samples and Reports screens.
- **Live test search** everywhere a test is selected (Section 13.2).
- **Date filter on all working screens:** presets **Today, Yesterday, Previous 7 Days, This Month, Previous Month, This Year**, plus custom From–To range, with Apply Filter and Reset; works together with other filters. Applies to registration date, test date, result-entry date, report date, invoice date, stock entry/issue/expiry dates, QC dates, audit dates, chart cards.
- **Test-wise search & reporting:** search one test, filter its records, view test-wise results and reports, export test setup and records (Excel).
- Every list/report page: filters (date, status, department, test, center for Super Admin, search) and summary totals on top.

### 17.2 Excel Everywhere (.xlsx Only)

All export and import uses **Excel (.xlsx) only — no CSV.** Downloadable Excel templates are provided for bulk import of tests, parameters, normal values, rate lists (center/doctor/panel), packages, stock items and opening stock (columns in Appendix C). Import validates every row, shows a clear error report for failed rows, and imports only correct rows after user confirmation. Exports: patient lists, test lists, reports data, stock, accounting, QC, audit, camp records — all permission-checked and center-scoped, all Excel.

### 17.3 Download Buttons

Every output has a clear **Download** button: patient report PDF download; **draft report download** (before approval, marked DRAFT); invoice/receipt download; QC records, QC summary and Levey-Jennings chart-as-image downloads; stock list and stock reports download; accounting and audit reports download (Excel); Doctor Profit bill download. Downloads respect role permissions and center isolation (a center login downloads only its own center's files). Every download is recorded in the audit log.

---

## 18. Security, Audit & Data Safety

- **Data integrity:** unique MR/Lab numbers, duplicate prevention, correct test–parameter links, correct range comparison, correct blood-group handling (Section 8.5), stock quantity validation (cannot issue more than available), expiry tracking.
- **History:** test-wise save/correction history; report version history; rate history; stock movement history.
- **Audit log:** user, role, action, old value, new value, date/time, IP address, device — for logins, patient changes, result changes, report changes, accounting changes, stock changes, machine logs, permission changes, downloads. Audit filters: date, role-wise, patient-wise (Section 14.4).
- **Security:** HTTPS/TLS; bcrypt/argon2 password hashing; JWT access + refresh tokens; MFA for high-privilege accounts; rate limiting; lab-wise and location-wise data separation enforced in the backend on every request; encrypted backups; file access control; security headers; CORS restricted to known origins.
- **Offline support (Desktop):** offline queue, pending/syncing/synced/failed status, conflict handling, retry, last sync time (Section 22).
- **Backup and recovery** procedure with tested restores; data validation on every form (frontend + backend).

---

## 19. Backend Specification & APIs

### 19.1 API Conventions

REST over HTTPS, JSON, base path `/api/v1`. OpenAPI/Swagger documentation generated from the code. Every list endpoint supports pagination (`page`, `page_size`), sorting, and the filters named in its module (date presets resolved server-side from `date_from`/`date_to`). Errors return a consistent envelope: `{ "error": { "code": "...", "message": "...", "details": [...] } }`. All timestamps are stored in UTC and returned in ISO 8601; the frontend renders in the lab's timezone. Money is stored as integer minor units (paisa) or decimal with fixed precision — never float.

### 19.2 Authentication and Authorization

- `POST /auth/login` (username + password) → access + refresh tokens; `POST /auth/refresh`; `POST /auth/logout`; `POST /auth/forgot-password`; `POST /auth/reset-password`; `POST /auth/change-password`; `GET /auth/me` (user, role, permissions, lab, center scope).
- Every protected endpoint checks: valid token → lab scope → role permission for the action → center scope (Section 19.3). Permission failures return 403 with no data leakage.
- Passwords hashed with bcrypt/argon2; login attempts rate-limited; sessions recorded in `login_history`.

### 19.3 Center Isolation Enforcement (Backend)

Every record that belongs to a location carries `location_id`. For a center-scoped user, the backend **forces** `location_id = user's center` on every list, read, write, export and download — client-supplied center filters are ignored or rejected. Cross-center reads return 404/403. Super Admin and Technical Admin may pass an explicit `location_id` filter. The same rule applies to WebSocket subscriptions and background-job outputs (files are generated per requesting scope).

### 19.4 API Endpoints by Module

| Module | Endpoints (representative, RESTful CRUD unless noted) |
|---|---|
| Platform (Technical Admin) | `GET/POST /platform/laboratories`, `PATCH /platform/laboratories/{id}` (suspend/activate), `GET /platform/laboratories/{id}/invoices`, `GET /platform/laboratories/{id}/users`, `GET/POST /platform/role-templates`, `PUT /platform/role-templates/{id}/permissions`, `GET/PUT /platform/locked-settings` |
| Users & Roles | `GET/POST /users`, `PATCH /users/{id}`, `POST /users/{id}/reset-password`, `POST /users/{id}/deactivate`, `GET /roles`, `PUT /roles/{id}/permissions` (checkbox matrix), `GET /permissions/catalog` (all menus/sub-menus/actions) |
| Centers | `GET/POST /locations`, `PATCH /locations/{id}` (type, payment type), `GET/POST /locations/{id}/logins` |
| Patients | `GET /patients?search=&date_from=&date_to=`, `POST /patients`, `GET/PATCH /patients/{id}`, `GET /patients/{id}/history`, `POST /patients/merge`, `GET /patients/find?q=` (MR/Lab/Name/CNIC/Mobile) |
| Doctors & Panels | `GET/POST /doctors`, `GET /doctors/{id}/patients`, `GET/POST /panels`, `GET/PUT /panels/{id}/rates` |
| Masters (MSDS) | `GET/POST /tests`, `GET /tests/{id}/detail` (Edit-in-Detail payload), `PUT /tests/{id}/detail`, `GET/POST /parameters`, `POST /parameters/bulk-import`, `GET/POST /interpretations`, `GET/PUT /reference-ranges`, `GET /tests/search?q=` (live search), `GET /tests/export`, `POST /tests/import` |
| Rates | `GET /rate-lists`, `GET /rate-lists/{id}/rates?search=`, `PUT /rate-lists/{id}/rates` (bulk save), `POST /rate-lists/{id}/apply-percentage`, `POST /rate-lists/{id}/duplicate` (to another center), `POST /rate-lists/{id}/import`, `GET/PUT /rate-lists/{id}/settings` (Discount beared by Lab %, Discount beared by Collection Center %, Payment % to Main Lab), `GET/PUT /doctor-rates/{doctor_id}` (category % + test-wise), `POST /doctor-rates/{doctor_id}/apply-category-percentage` |
| Packages | `GET/POST /packages`, `GET /packages/counts` (available vs given) |
| Registrations & Invoices | `POST /registrations` (patient + tests + payment, rate resolution Panel > Doctor > Center), `GET /registrations`, `GET /invoices/{id}`, `POST /invoices/{id}/payments`, `POST /invoices/{id}/refund`, `GET /invoices/{id}/pdf` |
| Samples | `GET /samples`, `PATCH /samples/{id}/status`, `POST /samples/{id}/reject`, `POST /samples/{id}/transfer`, `GET /samples/{id}/timeline`, `POST /labels/print`, `GET/POST /home-collections`, `PATCH /home-collections/{id}` (samples + amount collected), `GET /home-collections/summary`, `GET/POST /camps`, `GET /camps/{id}/entries`, `GET/PUT /camps/{id}/rates`, `GET /camps/{id}/export?kind=tests|entries|records` |
| Results | `GET /worklist?date_from=&date_to=&status=&search=`, `GET /results/{registration_id}`, `PUT /results/{registration_test_id}` (per-test save), `POST /results/{id}/return-for-correction`, `POST /results/{id}/verify`, `POST /results/{id}/approve`, `POST /results/{id}/release`, `GET /critical-results`, `POST /critical-results/{id}/communication`, `GET /reports/{id}`, `GET /reports/{id}/pdf`, `GET /reports/{id}/draft-pdf`, `GET /reports/{id}/versions` |
| Accounting | `GET /accounting/summary`, `GET /accounting/reports/{report_key}` (all Section 9.7 reports, Excel via `?format=xlsx`), `GET /accounting/center-payments?group_by=day|month&location_id=&date_from=&date_to=` (Received/Approved/Remaining series), `GET /doctor-profit`, `GET /doctor-profit/{doctor_id}/bill`, `POST /doctor-profit/{doctor_id}/payments`, `GET/POST /corporate-clients`, `GET/POST /expenses` |
| Stock | `GET /stock/items?search=&location_id=`, `POST /stock/items`, `POST /stock/assign` (Main Lab → center), `POST /stock/issue`, `POST /stock/return`, `POST /stock/reject`, `GET /stock/movements`, `GET /stock/expiry-alerts`, `GET/PUT /stock/items/{id}/test-links` (product-first linking, Apply), `GET/POST /suppliers`, `GET/POST /purchases` |
| QC & Machines | `GET/POST /qc/runs`, `GET /qc/summary`, `GET /qc/chart?parameter_id=&date_from=&date_to=` (Levey-Jennings series), `GET/POST /equipment`, `GET/POST /machines`, `GET /machines/exceptions`, `POST /machines/exceptions/{id}/resolve`, `POST /gateway/results` (gateway ingestion, signed) |
| Templates & Printing | `GET/POST /print-templates`, `POST /print-templates/{id}/images` (logo upload), `GET /print-templates/ready` (8–10 ready templates), `POST /print/render` (A4/Half/Thermal PDF) |
| Admin & System | `GET/PUT /settings/numbering`, `GET/PUT /settings/registration-fields`, `GET/PUT /settings/workflow-rules`, `GET/PUT /settings/print`, `GET/PUT /settings/workspace`, `GET /audit-logs?date_from=&date_to=&role=&patient_id=`, `GET /analytics/{area}` (role/patient/device filters), `POST /sync/push`, `GET /sync/pull` (Section 22), `WS /ws/worklist` (real-time updates) |

### 19.5 Background Jobs (Celery)

PDF generation (reports, invoices, bills), Excel import validation and export generation, WhatsApp/SMS/Email delivery with retry, critical-value alert dispatch, TAT breach checks, low-stock/expiry alerts, sync conflict processing, machine-result ingestion, scheduled backups. Jobs are idempotent and audit-logged.

### 19.6 Real-Time (WebSocket)

Worklist updates (new registrations, sample status, machine results, critical alerts, verification queue) pushed to subscribed clients, scoped by lab + center + role.

---

## 20. Database Schema (PostgreSQL)

Every table carries `id`, `lab_id` (laboratory separation), `created_at`, `updated_at`, `created_by`, `updated_by` where applicable. Lab separation is enforced on every query. Money columns use `NUMERIC(12,2)`. Soft-delete (`deleted_at`) is used for master data; financial and result records are never hard-deleted.

| Group | Tables with key fields |
|---|---|
| Platform (Technical Admin) | `platform_admins` (username, password_hash), `laboratories` (name, code, status, subscription_plan, subscription_expiry), `role_templates` (name, lab_id nullable for global), `role_permissions` (role_template_id, menu_key, submenu_key, action, allowed), `lab_settings` (key, value, is_locked), `subscriptions`, `platform_audit_logs` |
| Users & Access | `users` (username unique per lab, password_hash, full_name, role_id, location_id nullable, is_active, last_login_at), `roles` (name, template_id), `user_roles`, `sessions`, `login_history` (user_id, ip, device, success, at), `locations` (lab_id, name, code, type, payment_type, address, phone, is_main) |
| Patients & Doctors | `patients` (mr_number unique per lab, name, father_name, cnic, mobile, whatsapp, email, dob, gender, blood_group, address, city, emergency_contact, referring_doctor_id, panel_id), `patient_documents`, `doctors` (name, specialization, clinic, contact, group_id), `doctor_groups`, `doctor_category_rates` (doctor/group × test_category, percent or rate), `doctor_test_rates` (doctor × test override), `doctor_profit_ledger` (doctor_id, registration_id, profit_amount, paid_amount, status), `panels` (name, code, contact, is_active), `panel_rates` (panel × test) |
| Tests & Parameters | `test_categories` (name, department), `tests` (code unique per lab, name, category_id, sample_type, container, method, unit, tat_hours, template_id, is_active), `parameters` (name, unit, decimals, result_type, default_interpretation_id), `parameter_groups`, `test_parameters` (test_id, parameter_id, sort_order), `reference_ranges` (parameter_id, sex, age_from, age_to, pregnancy, normal_low, normal_high, range_text), `critical_limits` (parameter_id, critical_low, critical_high), `interpretations` (parameter/test, condition Above/Below/Within, text), `packages` (name, price, validity, is_active), `package_tests`, `rate_lists` (name, location_id, kind: center/doctor/panel/camp/promo, discount_beared_by_lab_pct, discount_beared_by_center_pct, payment_pct_to_main_lab), `rates` (rate_list_id, test_id, rate, effective_from, effective_to), `formulas` (parameter_id, expression) |
| Registration & Accounting | `registrations` (lab_number unique per lab, patient_id, location_id, doctor_id, panel_id, priority Routine/Urgent, collection_type, status, registered_at), `registration_tests` (registration_id, test_id, rate, rate_source, sample_type, status), `invoices` (invoice_number, registration_id, subtotal, discount_type, discount_value, discount_amount, discount_beared_by_lab_pct, discount_beared_by_center_pct, discount_lab_amount, discount_center_amount, total, paid, balance, issued_at), `invoice_items`, `payments` (invoice_id, amount, method, received_by, location_id, collector_id, paid_at, approval_status Received/Approved), `refunds`, `expenses`, `corporate_clients`, `corporate_employees` |
| Samples & Labels | `samples` (barcode unique, registration_test_id, status, container, collected_at, received_at), `sample_events` (sample_id, status, at, by, note), `sample_rejections` (reason, recollection_of), `barcodes`, `home_collections` (patient_id, address, slot_at, collector_id, status, amount_collected, samples_collected JSON, remarks), `camps` (name, date, location, staff), `camp_patients` (camp_id, registration_id) |
| Results & Reports | `results` (registration_test_id, parameter_id, value_text, value_numeric, symbol, flag H/L/CH/CL/null, unit, interpretation, entered_by, entered_at, status), `result_versions` (result_id, old_value, new_value, reason, by, at), `verifications` (registration_test_id, action Verify/Reject/Return/Approve, by, at, comment), `critical_results` (result_id, notified_to, notified_by, method, notified_at, acknowledged_at, follow_up), `reports` (report_number, registration_id, status, approved_by, released_at, template_id), `report_versions` (report_id, version_no, changed_by, reason, approved_by, at), `report_deliveries` (channel, to, status, retries) |
| Stock | `stock_items` (name, category, unit, supplier_id), `stock_batches` (item_id, lot_no, expiry_date, qty_received, qty_available, location_id), `stock_transactions` (batch_id, type in/issue/assign/transfer/return/reject/adjust, qty, from_location, to_location, at, by, reason), `test_stock_links` (stock_item_id, test_id, qty_per_test, unit, cost), `suppliers`, `purchases`, `purchase_items` |
| QC & Machines | `qc_lots` (test/parameter, level 1/2/3, lot_no, expiry, target_mean, sd), `qc_runs` (lot_id, machine_id, run_at, performed_by), `qc_results` (run_id, obtained_value, cv_pct, status Pass/Fail/Warning, westgard_rule, corrective_action), `equipment` (name, model, serial, status), `equipment_logs` (maintenance/calibration/service/downtime), `machines` (name, connection_type, status), `machine_test_mappings` (machine_code → test/parameter, unit conversion), `machine_results` (raw payload, matched sample), `machine_exceptions` (type, status, resolution) |
| System | `notifications`, `audit_logs` (user_id, role, action, entity, entity_id, patient_id, old_value, new_value, ip, device, at), `files` (path, kind: report_pdf/logo/upload, owner scope), `numbering_settings` (kind MR/Lab, prefix, format, frequency Daily/Yearly), `number_sequences` (kind, period, next_value, device block), `print_templates` (name, format A4/Half/Thermal, layout 100/50-50/30-70/70-30, header/footer JSON, logo file ids, is_default), `registration_field_settings` (field_key, visibility Show/Hide/Compulsory), `workflow_rules` (key, enabled), `sync_queue` (device_id, payload, status), `outsourced_tests` (external_lab, test_id, cost, status, report_file_id) |

**Key integrity rules:** unique MR/Lab numbers per lab (no duplicates, including offline blocks); results keep full version history; released reports immutable except via new version; stock quantity never negative (enforced in service layer + DB check); discount bearer percentages on a rate list must total 100 (DB check); every sensitive change writes an audit row; foreign keys with restrictive deletes on financial/clinical chains.

---

## 21. File & Folder Structure

**Backend (Python FastAPI) — `backend/`**

- `app/main.py` (entry), `app/api/` (routes per module: auth, platform, users, locations, patients, doctors, panels, tests, parameters, rates, packages, registrations, samples, results, reports, accounting, stock, qc, machines, templates, settings, audit, analytics, sync), `app/models/` (database tables), `app/schemas/` (request/response), `app/services/` (business logic + rules engine + rate resolution + flagging), `app/core/` (security, config, permissions, center-scope guard), `app/workers/` (Celery jobs), `app/ws/` (WebSocket), `alembic/` (migrations), `tests/`

**Web Frontend (React) — `frontend-web/`**

- `src/pages/` (one folder per menu: Dashboard, Patient, Samples, TestResults, Accounting, Stock, QualityControl, Reports, MSDS, Admin — with a file per sub-page), `src/components/` (shared UI + lab components: DatePresetFilter, TestSearchAdd, FlagBadge, ChartCard, DataTable, FormDialog), `src/layouts/` (NavbarLayout, SidebarLayout), `src/store/` (Zustand: auth, theme, view mode), `src/api/` (API client per module), `src/hooks/`, `src/utils/` (date presets, money, flags), `src/theme/` (design tokens)

**Desktop (Electron) — `frontend-desktop/`**

- `electron/` (main process, printer/scanner, local SQLite, sync engine), `src/` (shared React screens for reception, labels, result entry, printing)

**Mobile (React Native) — `mobile-patient/` only (no collector app, Section 7.3)**

- `src/screens/`, `src/navigation/`, `src/offline/` (SQLite queue + sync), `src/api/`, `src/components/`

**Machine Gateway (Python Service) — `machine-gateway/`**

- `gateway.py` (service entry), `parsers/` (ASTM, HL7, Serial, TCP, File), `mapping/` (test/sample mapping), `buffer/` (local store-and-forward), `config/` (machine settings)

**Shared / Project Root**

- `docs/` (this scope, API docs), `templates/excel/` (import templates), `templates/print/` (A4/Half/Thermal layouts + 8–10 ready templates), `docker/` (deployment), `scripts/` (backup, seed data)

---

## 22. Offline / Online Synchronization

**Where offline works:** Desktop App (reception, labels, result entry, printing). Web App, Patient App and Doctor Portal need internet. Home collection has no app (Section 7.3) — the collector works from the lab's printed collection sheet, and lab staff enter collection details in the main system.

**How it works:**

1. Every offline action is saved first in the local database (SQLite) with a unique ID, device ID, user and timestamp, and added to a **sync queue**.
2. When internet returns, the queue uploads in order to the backend (`POST /sync/push`). The server validates each record (permissions, center scope, duplicates, stock quantity, numbering) and replies success/failure per record.
3. Server changes (new tests, rates, results, report status) download to the device on the same sync (`GET /sync/pull`). The sync screen shows: Online/Offline, Pending, Syncing, Synced, Failed, Last Sync Time, Retry, Sync Now.
4. **Numbering offline:** the Desktop receives a reserved number block from the server (MR/Lab sequence ranges per device) so offline numbers never duplicate online numbers. Unused numbers return to the pool.
5. **Conflicts:** if the same record changed in two places, the server keeps both versions; results/reports follow the version rule (new version, never silent overwrite). Failed records stay in the queue with a clear error for staff to fix and retry — nothing is silently lost.
6. **Machine Gateway** buffers machine results locally during internet loss and forwards them when the connection returns, in original order.

---

## 23. Deployment & Environments

- **Environments:** development, staging, production — separate databases and secrets; configuration by environment variables (no secrets in code or documents).
- **Deployment:** Docker containers for backend, workers, Redis and PostgreSQL (or managed equivalents); frontend built static and served behind HTTPS; CI/CD pipeline runs tests (Vitest, Playwright, backend tests) before deploy; Alembic migrations run as a release step.
- **Backups:** automated daily encrypted backups with tested restore; backup retention per Technical Admin policy.
- **Monitoring:** health endpoints, error tracking, audit-log review, machine-gateway connection status, sync failure alerts.
- **Test prototype:** a static test app demonstrating this scope's workflows may be hosted separately for team testing; it uses fictional demo data only and is **not** the production system. Production logins are server-checked (Section 4.5) — demo credentials must never be used with real patient data.

---

## 24. Delivery Plan

### 24.1 Build Priorities

**Priority 1 — Core Laboratory System:** Patient, MR/Lab numbering, test search, test & parameter setup, normal values, Result Entry screen, test-wise Save/Edit/Return, flags, interpretations, report generation.

**Priority 2 — Printing & Reporting:** Report printing (A4, A4 Half, Thermal), template builder, invoice formats, printed labels, result-entry time on report, test export, online reports, WhatsApp/SMS/Email delivery.

**Priority 3 — Stock & Administration:** Stock add/assign/issue/expiry, test-wise stock link, unified centers and logins, rate lists (center/doctor/panel), date filters, Super Admin controls, user permissions, QC, equipment.

**Priority 4 — Quality & Machines:** Machine Gateway and exception queue, analytics and payment graphs, performance, audit completion, backup/recovery, full workflow testing, go-live training.

### 24.2 Phases (7 Months)

| Phase | Month | Work |
|---|---|---|
| 1. Architecture & Requirements | 1 | Final requirements, database design, machine gateway design, API contracts |
| 2. Core Platform & Access | 2 | Backend, database, web/desktop/mobile shells, login, roles, centers, audit base |
| 3. Masters, Rates & Tests | 3 | Patients, doctors, panels, doctor profit, rate lists, tests, parameters, packages |
| 4. Registration, Samples & Field Work | 4 | Registration, invoices, payments, labels, sample flow, home collection, camps |
| 5. Results, Rules & Reports | 5 | Worklists, rules engine, pending reports, PDF reports, versions, online reports, notifications |
| 6. Desktop Sync & Machines | 6 | Offline desktop sync, machine gateway, ASTM/HL7/Serial/TCP, exception queue |
| 7. Stock, QC & Go-Live | 7 | Test-wise stock, QC charts, equipment, analytics, security audit, load testing, training, pilot, launch |

---

## 25. Out of Scope & Assumptions

**Out of scope:**

- All AI/ML features (Section 16). No automated diagnosis.
- Hardware purchase and setup: servers (if on-premise), computers, phones, thermal printers, barcode printers/scanners, networking — client's responsibility.
- Third-party accounts and charges: SMS, WhatsApp, payment gateways — client maintains these accounts.
- Analyzer protocol documents: client/manufacturer must provide the ASTM/HL7/Serial specification for each machine; cabling and machine network must be working at the lab before gateway setup.

**Assumptions:**

- One software name/branding will be finalized by the owner before launch (naming from letters A, W, R, H, S is still open — no name is fixed in this scope).
- The 10 menu names in Section 3.3 are final. New functions will be placed inside these menus, not as new menus, unless the owner approves a change in writing.

---

## 26. Final Acceptance Checklist

The software is complete when **all** of the following are true:

- [ ] All laboratory work (registration → report) runs end-to-end in the 10 menus and their sub-pages.
- [ ] Both views work: Top Navbar view and Left Sidebar view, same 10 menus, Dashboard fixed in first position; menu bar in main colour with white text.
- [ ] Design system applied everywhere: grey professional theme, 0% AI look, no excessive cards/tags/animations, decluttered screens, grouped controls (Doctor + Priority section).
- [ ] Dashboard KPI cards show green/red trend (arrow + % vs last period); Critical Alerts and Pending Approvals panels work; dashboard line graph in main theme colour.
- [ ] Simple words rule followed: no "Order" anywhere, no "Billing" menu/label, Result Entry short name, no Processing Result Entry screen.
- [ ] Login portal with Username + Password; Super Admin creates/assigns logins; each login sees only its menus/sub-menus and center data.
- [ ] Technical Admin (Main Admin) works: manages labs, role templates and locked settings; views each lab's invoices and users; locked settings hidden from Lab Super Admin. No Center Admin role exists.
- [ ] Menu/button visibility: only assigned menus, sub-menus, buttons and settings appear; unassigned authorities fully hidden; Users & Roles checkbox matrix + Preview as role work.
- [ ] Patient menu opens Patient List; + New Registration opens the single-view popup; Save lands on Patient List with the new patient highlighted.
- [ ] Full-screen New Registration: no steps, all sections together (Patient, Referral & Priority, Tests, Review & Payment) with live summary; Dashboard quick actions open popups.
- [ ] Registration field control works: fields Shown/Hidden/Compulsory from Admin, enforced on page and popup.
- [ ] Patient registration with MR/Lab numbers; prefixes and Daily/Yearly numbering configurable; no duplicates (including offline).
- [ ] Test selection by live search (code/name) with keyboard arrows + Enter and click; no checkboxes, no long scrolling list; already-added tests marked.
- [ ] Find Patient works by MR Number, Lab Number, Name, CNIC and Mobile on result screens.
- [ ] Doctor's patients listed under each doctor; Doctor Portal works.
- [ ] Samples: tracking flow, rejection reasons, inter-center transfer; specimen label clean and readable; labels/invoices/reports print as separate operations.
- [ ] Home collection is lab-managed with no Collector App: collector informed by lab; samples collected and amount collected recorded per visit; collector-wise/date-wise summary and Excel export work.
- [ ] Camps: entries, records and camp rate list maintained camp-wise; one-click Excel export of camp tests, entries and records works.
- [ ] Test Results: big top search bar + date presets (Today, Yesterday, Previous 7 Days, This Month, Previous Month, This Year, Custom) with Apply; worklist Pending/All buttons work.
- [ ] Result Entry on one screen with Parameter, Normal Value, Unit, Result, Sign, Interpretation, Flag columns; plain typing boxes — no spinner arrows, mouse scroll never changes a value.
- [ ] Flags H/L/CH/CL automatic from ranges; no manual critical checkbox; symbol values (<1.00 etc.) calculated against limits, never invalid; Positive/Negative and Blood Group values maintained properly; Blood Group Rh Negative never flagged abnormal.
- [ ] Every test has Save, Edit and Return for Correction buttons (per authority), with full history.
- [ ] Critical Values queue with communication record; release blocking until communication recorded (when rule enabled); critical alerts on Dashboard and reports.
- [ ] Verification → Approval → Release flow works; Pending Reports totals correct.
- [ ] Result-entry time prints at the end of every report; entry/approval/print times kept separate.
- [ ] Patient Reports under Test Results; Download Report and Download Draft (marked DRAFT) work.
- [ ] Reports print correctly in A4, A4 Half and Thermal; report versions (v1, v2...) with full change history; released reports protected.
- [ ] Template builder: header layouts 100%, 50/50, 30/70, 70/30; logo upload boxes with + button (Lab, PHC, multiple association logos); show/hide per element; 8–10 ready templates; editable footer with doctor name/signature; live preview.
- [ ] Online reports with QR verification; WhatsApp/SMS/Email delivery with logs. Outsourced tests work.
- [ ] Rates sub-pages work separately: Center Rates (search, Excel bulk, duplicate list, % apply + Save, "Discount beared by Lab % / Discount beared by Collection Center %" + Payment % to Main Lab, totals 100); Doctor Rates (category % live + Save, test-wise doctor rates); Panel Rates (per-panel lists).
- [ ] Registration discount % works; bearer split applied automatically from the rate list and shown read-only on the invoice; panel selected in registration applies panel rates and is identified on patient/invoice.
- [ ] Doctor category-wise rates and per-test overrides applied automatically on invoices; Doctor Profit printable bill (patient number, test details, rate) + payments/bills/remaining listing.
- [ ] Packages: builder works; counts show packages available vs given to patients.
- [ ] Accounting: every test and every payment (counter, centers, home collection, camps, online) recorded and trackable; all reports in Section 9.7 work with filters and Excel export; compact summary view works.
- [ ] Collection Center Payments graphs (Dashboard, Summary Reports, Analytics): Received/Approved/Remaining colours, Day/Month toggle, filters on every card, hover shows complete detail; center login sees only its own center.
- [ ] Collection center types by payment type (Lab-Owned Cash, Partner Cash, Non-Cash, Monthly Credit, Camp Cash) drive Accounting correctly.
- [ ] Stock: add, assign Main Lab → centers, issue, expiry, batch, alerts, returns/rejected listings, movements; center-wise stock visible to Main Lab; cannot issue more than available; product search works.
- [ ] Stock product-first linking: search tests, add one by one, already-linked tests shown marked, deselect/delete from selected list, Apply saves links with quantity per test.
- [ ] QC detailed: levels, lots, mean/SD/CV%, Levey-Jennings with Download Chart as Image, Westgard rules, failure actions, QC Summary with filters, QC Runs date filter; equipment and machine status visible.
- [ ] Machine Gateway receives results (ASTM/HL7/Serial/TCP/file) and the Exception Queue handles unmatched results.
- [ ] MSDS: tests/parameters fully configurable without a developer; bulk parameter maintenance (Excel + one-by-one); interpretations maintained separately; Edit Test in Detail with age/sex range bands; normal values by age/sex; test export (Excel) works with filters.
- [ ] Excel (.xlsx) only: all exports and bulk imports use Excel templates with validation and error report. No CSV anywhere.
- [ ] Download buttons work for reports, drafts, invoices, QC, stock, accounting and audit (permission + center checked, audit-logged).
- [ ] Date filters (presets + range) work on all list screens; global search works; Analytics role/patient/device filters work.
- [ ] Each collection center has its own login created/assigned by Super Admin; a center login sees only its own center's data, cannot see or enter another center's data/login; backend enforces separation; Main Lab/Super Admin sees all centers.
- [ ] Every menu has sub-menus; each sub-menu is its own clean page; no Location selector in the top bar; all settings under Admin sub-menus.
- [ ] Roles and permissions enforced in backend; full audit log with old/new values and date/role/patient filters.
- [ ] Offline desktop sync works (queue, reserved number blocks, conflicts); backups tested.
- [ ] Database, APIs, file structure and sync are built as per Sections 19–22.
- [ ] No AI diagnosis anywhere; all results follow configured rules + human approval.
- [ ] Document version history is displayed in this scope document (front table) and kept current with every revision.

---

## 27. Sign-Off

By signing, both sides accept this scope, the 10-menu structure, the simple-words rule, the two-view design, and the delivery plan.

| Role | Client Representative | Service Provider Representative |
|---|---|---|
| Organization |  |  |
| Printed Name |  |  |
| Title / Position |  |  |
| Signature |  |  |
| Date |  |  |

---

## Appendix A — Simple Words: Old Term → Final Term

| Old / Long Term (Do Not Use) | Final Term (Use This) |
|---|---|
| Order, Create Order, Order List, Order Status | Registration, New Registration, Registration List, Registration Status |
| Result Entry Worksheet, Test Result Workbook | Test Results (menu), Result Entry (screen) |
| Processing Result Entry | Removed — use Result Entry only |
| Billing, Billing Dashboard | Accounting (menu), Invoice (printed bill) |
| Order Barcode | Registration Barcode |
| Patient Order History | Patient Registration History |
| Inventory Management (long form in menus) | Stock (menu) |
| Laboratory Information Management System (in daily screens) | Lab Software / software brand name (full name only on cover/documents) |
| Discount borne by … (any other spelling) | **Discount beared by Lab % / Discount beared by Collection Center %** (owner's exact labels) |

Rule for developers: if a word is not a daily laboratory word, shorten it. When in doubt, ask the owner before naming a screen, button or report.

---

## Appendix B — Reference Screens

**Reference 1 — Top Navbar View (Spike Admin).** Follow for: top menu bar layout and the 10 menu names. Do not follow for blue colour (grey theme + main-colour menu bar per Section 3.2).

![Reference 1 — Top Navbar View](ref-navbar-spike.jpg)

**Reference 2 — Left Sidebar View (Meditech).** Follow for: grouped left sidebar, top search bar, KPI cards with green/red trend, trend charts, Critical Alerts and Pending Approvals panels.

![Reference 2 — Left Sidebar View](ref-sidebar-meditech.jpg)

---

## Appendix C — Excel Import Template Columns

All templates are .xlsx with a header row; import validates every row and reports failures with row number and reason (Section 17.2).

| Template | Columns |
|---|---|
| Tests | test_code, test_name, category, sample_type, container, method, unit, tat_hours, is_active |
| Parameters (per test) | test_code, parameter_name, unit, decimals, result_type, sort_order, default_interpretation |
| Normal Values | test_code, parameter_name, sex, age_from, age_to, pregnancy, normal_low, normal_high, range_text, critical_low, critical_high |
| Rate List (center/doctor/panel/camp) | test_code, test_name, rate, effective_from, effective_to |
| Packages | package_name, test_code, package_price, validity_days |
| Stock Items / Opening Stock | item_name, category, unit, batch_lot, expiry_date, quantity, purchase_rate, supplier |
| Patients (migration) | mr_number, name, father_name, cnic, mobile, dob, gender, blood_group, address, city, doctor_name |

---

## Appendix D — Status Values Reference

| Entity | Statuses |
|---|---|
| Registration | Draft, Confirmed, Paid, Partially Paid, Sample Pending, Processing, Completed, Cancelled, Refunded |
| Sample | Pending, Collected, Received, Processing, Completed, Rejected |
| Home Collection | Requested, Assigned, Collected, Received at Lab, Completed, Cancelled |
| Result (per test) | Pending, In Progress, Saved, Returned, Verified, Approved, Released |
| Report | Draft, Verified, Approved, Released, Corrected, Cancelled |
| Payment | Received, Approved (settlement states used by center payment graphs; balance = Remaining) |
| QC Result | Pass, Fail, Warning |
| Outsourced Test | Pending, Sent, Received, Verified, Completed |
| Sync Record | Pending, Syncing, Synced, Failed |

*End of Final Master Project Scope v5.0 — 27 November 2026.*
