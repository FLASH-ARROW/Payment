# SpendWise

An AI-powered student expense intelligence platform — a personal financial OS for college students that combines wallet management, AI-driven insights, budgets, goals, gamification, and expense splitting.

## Run & Operate

- API server: runs automatically via the `artifacts/api-server: API Server` workflow (Python FastAPI on port 8080)
- Frontend: runs automatically via the `artifacts/student-wallet: web` workflow (Vite on port 19951)
- To restart the API server: `restart_workflow "artifacts/api-server: API Server"`
- Required env: `DATABASE_URL`, `SESSION_SECRET`

## Stack

- **API**: Python FastAPI + Uvicorn (replaces Node.js)
- **DB**: PostgreSQL + SQLAlchemy (psycopg2-binary)
- **Auth**: JWT via python-jose, bcrypt via passlib
- **AI Engine**: Rule-based analytics using pandas/numpy on real transaction data
- **Frontend**: React + Vite + TanStack Query + Tailwind CSS + Recharts
- **API Contracts**: OpenAPI spec in `lib/api-spec/openapi.yaml` → Orval codegen → hooks in `lib/api-client-react`

## Where things live

- `artifacts/api-server/main.py` — FastAPI entrypoint with all router mounts
- `artifacts/api-server/app/models.py` — SQLAlchemy models (source of truth for DB schema)
- `artifacts/api-server/app/ai/engine.py` — All AI analytics: insights, personality, predictions, risk score, heatmap, monthly comparison
- `artifacts/api-server/app/routers/` — One file per feature domain
- `artifacts/student-wallet/src/` — React frontend
- `lib/api-spec/openapi.yaml` — OpenAPI spec (source of truth for API contracts)
- `lib/api-client-react/src/generated/` — Generated hooks (do not edit)

## Architecture decisions

- Python FastAPI replaces the Node.js Express scaffold — better for AI/analytics features with pandas/numpy
- Database schema auto-created via `Base.metadata.create_all()` at startup — no migration tool needed for dev
- AI engine is fully rule-based and analytics-driven on real user transaction data (no external ML model)
- JWT stored in localStorage, passed as Bearer token via `setAuthTokenGetter` in the frontend
- All categories are static server-side data (no DB table needed)
- Gamification: EXP awarded on actions (transaction, budget, goal), level up at level×100 EXP

## Product

- Wallet management (top-up, send money, pay merchants)
- Full transaction tracking with AI-suggested categories
- Budget management with real-time utilization tracking
- Financial goals with contribution tracking
- AI Intelligence: spending personality, risk score, predictions, savings advice
- Analytics: overview, category breakdown, daily trends, heatmap, monthly comparison
- Gamification: EXP/levels/badges/leaderboard
- Expense splitting with friends
- Notification center
- Dark/light mode

## User preferences

- Backend: Python FastAPI (not Node.js Express)
- Currency default: INR (configurable per user)
- No emojis in UI — use Lucide icons instead

## Gotchas

- `Base.metadata.create_all()` runs at startup — DB tables are auto-created on first run
- The artifact.toml runs command as absolute path: `cd /home/runner/workspace/artifacts/api-server && uvicorn main:app ...`
- SQLAlchemy needs `postgresql+psycopg2://` prefix (auto-converted from `postgresql://` in database.py)
- Google Fonts `@import url(...)` must be the FIRST line in `index.css` before `@import "tailwindcss"`
- Do NOT run `pnpm --filter @workspace/api-server run dev` — that runs the old Node.js code

## Pointers

- See `pnpm-workspace` skill for monorepo structure
- API server `requirements.txt`: fastapi, uvicorn, sqlalchemy, psycopg2-binary, python-jose, passlib, pandas, numpy, scikit-learn
