# EcoLoop – AI-Assisted Smart Waste Collection & Incentive-Based Recycling Platform

EcoLoop is a full-stack smart sustainability platform connecting **Citizens**, **Collection Agents**, and **Administrators** through AI-assisted waste classification, geo-located doorstep pickup scheduling, weight-verified digital receipts, Eco-Points rewards, and real-time environmental analytics.

## System Architecture
- **Frontend (`frontend/`)**: React 18, Vite, Tailwind CSS, React Router DOM, Axios, Recharts, React Leaflet + OpenStreetMap, Lucide React.
- **Backend (`backend/`)**: Node.js, Express.js, Mongoose ODM, MongoDB / MongoDB Atlas, JWT authentication, `bcryptjs`, Multer v2, Express Validator, Helmet, Rate Limiting.
- **AI Microservice (`ai-service/`)**: Python FastAPI, Pillow, NumPy, TensorFlow/Keras MobileNetV2 6-class image classification (`Plastic`, `Paper`, `Metal`, `Glass`, `E-Waste`, `Organic`).
- **Documentation (`docs/`)**: System architecture, database schema, REST API contracts, carbon factor methodology, and testing/deployment guide.

## Operating Modes: Live Mode vs. Demo Mode
1. **Live Mode**:
   - Backend connects to MongoDB / MongoDB Atlas (`MONGODB_URI`), signs JWTs with `JWT_SECRET`, and persists all registrations, pickups, verifications, intakes, reward ledgers, and analytics.
   - AI Scanner sends uploaded images to the FastAPI microservice (`AI_SERVICE_URL`). If a fine-tuned 6-class MobileNetV2 model is present at `ai-service/models/ecoloop_mobilenetv2.keras`, live inference runs (`mode: "live_model"`). If absent, it honestly reports `mode: "model_not_configured"` without fabricating scores.
2. **Demo Mode**:
   - Accessible from `/login` via **Interactive Demo Mode** (Citizen / Agent / Admin buttons) when MongoDB Atlas or the AI service is offline.
   - Uses an isolated `localStorage` workspace (`demoStore.js`) with a persistent amber banner clearly identifying simulated data.

## Quick Start (Local Development)

### 1. Backend Setup
```bash
cd backend
cp .env.example .env
# Edit .env with your MONGODB_URI and a 32+ char JWT_SECRET
npm install
npm run seed    # Creates default WasteCategories, Vouchers, Admin, Agent, Citizen & sample pickup
npm run dev     # Starts Express API on http://localhost:5000
```

**Seeded Live Accounts** (from `src/jobs/seed.js`, override Admin credentials via `.env`):
- **Admin**: `admin@ecoloop.local` / `EcoAdmin@2026!` (or `ADMIN_SEED_EMAIL` / `ADMIN_SEED_PASSWORD`)
- **Collection Agent**: `agent@ecoloop.local` / `EcoAgent@2026!`
- **Citizen**: `citizen@ecoloop.local` / `EcoCitizen@2026!`

### 2. AI Microservice Setup
```bash
cd ai-service
python -m venv .venv
# Windows: .venv\Scripts\activate
pip install -r requirements.txt
# On Python 3.10-3.12 with TensorFlow support:
pip install -r requirements-ml.txt

uvicorn app.main:app --host 0.0.0.0 --port 8000 --reload
```

### 3. Frontend Setup
```bash
cd frontend
cp .env.example .env
npm install
npm run dev     # Starts Vite dev server on http://localhost:5173
```

## Running Automated Tests
- **Backend Integration Tests (Jest + Supertest + MongoDB Memory Server)**:
  ```bash
  cd backend
  npm test
  ```
- **AI Microservice Tests (Pytest + FastAPI TestClient)**:
  ```bash
  cd ai-service
  pytest -v
  ```
- **Frontend Production Build Check**:
  ```bash
  cd frontend
  npm run build
  ```

## Project Documentation
- [Architecture & Workflows](docs/architecture.md)
- [Database Schema](docs/database-schema.md)
- [REST API Contracts](docs/api-contracts.md)
- [Carbon Factor Methodology](docs/carbon-factors.md)
- [Testing & Deployment Guide](docs/testing-and-deployment.md)
