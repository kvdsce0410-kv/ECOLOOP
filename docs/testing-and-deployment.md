# EcoLoop – Testing & Production Deployment Guide

## 1. Automated Test Coverage

### Backend (`backend/tests/`)
- `auth.test.js`: Valid citizen/agent registration, 403 block on public admin registration, duplicate email (409), invalid login (401), unauthenticated access (401), RBAC checks (403), seeded admin dashboard access.
- `pickup_rewards.test.js`: Invalid booking validation (400), 4-stage lifecycle (`Requested → Assigned → Collected → Recycled`), zero points prior to verification, unassigned agent rejection (403), exact Eco-Points & CO2e calculation, duplicate credit prevention, intake requirement before `Recycled`, insufficient balance rejection, and idempotent coupon redemption.
- `ai.test.js`: Multer file format rejection (400), honest `model_not_configured` handling, enriched live classification logging, and graceful 503 handling when FastAPI is offline.

### AI Service (`ai-service/tests/test_ai_service.py`)
- `/health` endpoint verification.
- Missing model honest `model_not_configured` response (no fake random scores).
- Invalid MIME format and corrupted image rejection (400).
- Low-confidence threshold flagging (`< 0.55`).

## 2. Deployment Guidance
1. **Database**: Provision a free or dedicated **MongoDB Atlas** cluster, enable network access, and set `MONGODB_URI` in the backend environment. Atlas runs as a replica set, enabling full multi-document ACID transactions inside `rewardService.js`.
2. **Backend (Node.js / Express)**: Deploy to Render, Railway, or AWS EC2/ECS with environment variables (`PORT`, `MONGODB_URI`, `JWT_SECRET`, `CORS_ORIGIN`, `AI_SERVICE_URL`). Run `node src/jobs/seed.js` once with strong `ADMIN_SEED_EMAIL` and `ADMIN_SEED_PASSWORD`.
3. **AI Microservice (FastAPI + MobileNetV2)**: Deploy on a Python 3.11 container/VM with `requirements.txt` + `requirements-ml.txt` and mount your trained `models/ecoloop_mobilenetv2.keras` + `models/ecoloop_mobilenetv2.classes.json`. Set `AI_SERVICE_URL` in the backend to point to this service.
4. **Frontend (React + Vite)**: Run `npm run build` and deploy `frontend/dist/` to Vercel, Netlify, or Cloudflare Pages with `VITE_API_BASE_URL=https://<your-backend-domain>/api`.
