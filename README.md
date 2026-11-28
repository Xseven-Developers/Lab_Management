# Medical Laboratory Management Software (Scope v5.1)

Full-stack production build mapped to `docs/FINAL-SCOPE-v5.1.md`.

## Stack
- **Frontend:** React 18 + TypeScript + Vite (`frontend/`)
- **Backend:** Python 3.12 + FastAPI + SQLAlchemy (`backend/`)
- **Database:** PostgreSQL (`database/schema.sql`) with SQLite (`lab_dev.db`) fallback for local development
- **Deployment:** Docker Compose + Nginx (`deployment/`)

## Quick Start (Local Development)

### 1. Backend
```powershell
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --reload --port 8000
```
API docs: http://localhost:8000/docs

### 2. Frontend
```powershell
cd frontend
npm install
npm run dev
```
Open http://localhost:5173

## Demo Logins (Development Seed)
- Super Admin: `admin / admin123`
- Main Laboratory: `mainlab / main123`
- Gulberg Center (isolated): `gulberg / gulberg123`
- Liberty Center (isolated): `liberty / liberty123`
- Cashier (limited payment authority): `cashier / cashier123`
- Technical Admin: `techadmin / tech123`
- Technician: `bilal / tech123`
- Pathologist: `sana / patho123`
