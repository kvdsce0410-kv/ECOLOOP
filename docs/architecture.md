# EcoLoop – System Architecture & Implementation Plan

## 1. Architectural Overview

EcoLoop follows a **modular three-tier architecture** paired with an **independently deployable Python AI microservice**:

```
┌────────────────────────────────────────────────────────────────────────────┐
│ Layer 1: Presentation Layer (React 19 + Vite + Tailwind CSS)              │
│ - Public Landing Page, Auth Pages, Role-Based Dashboards                  │
│ - Citizen (Scanner, Booking + Leaflet/OSM, Tracking, Wallet, Reports)     │
│ - Collection Agent (Assigned Pickups, Map, Weight Verification, Receipt)  │
│ - Administrator (Users, Agents, Pickup Assignment, Intake, Analytics)     │
└───────────────────────────────────┬────────────────────────────────────────┘
                                    │ HTTPS / JSON + JWT + Multipart
                                    ▼
┌────────────────────────────────────────────────────────────────────────────┐
│ Layer 2: Application Layer (Node.js + Express.js REST API)                │
│ - JWT Auth & Role-Based Access Control (citizen / agent / admin)          │
│ - Pickup State Machine (Requested → Assigned → Collected → Recycled)      │
│ - Atomic Reward Ledger & Coupon Redemption Engine                         │
│ - Real-time Notifications & Aggregated Analytics                        │
│ - Centralized Validation, Rate Limiting, Multer File Handling             │
└──────────────┬───────────────────────────────────────┬─────────────────────┘
               │ Mongoose ODM                          │ HTTP Multipart
               ▼                                       ▼
┌──────────────────────────────┐     ┌───────────────────────────────────────┐
│ Layer 3: Data Layer          │     │ Separate AI Layer                     │
│ MongoDB / MongoDB Atlas      │     │ Python FastAPI + TF/Keras MobileNetV2 │
│ - Users, Collectors          │     │ - Image Validation & Preprocessing    │
│ - PickupRequests, WasteItems │     │ - 6-Class MobileNetV2 Inference       │
│ - RewardTransactions         │     │ - Confidence Thresholding             │
│ - Vouchers, Redemptions      │     │ - Honest Model-Not-Configured /       │
│ - RecyclingIntakes           │     │   Explicit Demo Fallback Handling     │
│ - WasteCategories            │     └───────────────────────────────────────┘
│ - Notifications              │
└──────────────────────────────┘
```

## 2. Operating Modes: Live Mode vs. Demo Mode

EcoLoop strictly separates persisted database operations from offline demonstration data:

1. **Live Mode (`APP_MODE=live`)**
   - Express connects to MongoDB (`MONGODB_URI`).
   - All registrations, logins, pickups, verifications, reward credits, voucher redemptions, intakes, and Recharts analytics read/write real MongoDB documents.
   - AI classification forwards uploaded images to FastAPI (`AI_SERVICE_URL`). If FastAPI has a trained 6-class MobileNetV2 `.keras` model, it returns `mode: "live_model"` predictions. If the model file is absent, FastAPI returns `mode: "model_not_configured"` (or `mode: "demo_simulated"` only when explicitly configured with `AI_DEMO_MODE=true`), and the UI clearly displays that status.

2. **Demo Mode (`APP_MODE=demo` or frontend Demo Workspace)**
   - Available explicitly for academic walkthroughs when MongoDB/FastAPI are not running locally.
   - Frontend inspects `/api/health` on startup (and provides a clearly labelled **"Enter Demo Mode"** option on the Login page and banner in the UI).
   - Uses isolated in-memory/localStorage demo records with pre-seeded sample accounts for Citizen, Collection Agent, and Admin.
   - Displays a persistent **"DEMO MODE – Simulated Data"** indicator and never pretends demo actions are persisted to MongoDB or scored by a trained neural network.

## 3. Core Business Workflows & State Machine

### 3.1 Four-Stage Pickup Lifecycle
```
[Requested] ──(Admin assigns Agent)──▶ [Assigned] ──(Assigned Agent verifies category & weight)──▶ [Collected] ──(Admin confirms Recycling Center Intake)──▶ [Recycled]
```
- Transitions are strictly validated server-side via an explicit transition map.
- Citizens cannot mutate pickup statuses directly.
- Only the assigned agent (verified via `assignedAgentId === req.user.id`) can submit collection verification (`Assigned → Collected`).
- Only an administrator can record recycling center intake and advance `Collected → Recycled`.
- Every transition appends `{ previousStatus, newStatus, timestamp, updatedBy, remarks }` to `trackingHistory`.

### 3.2 Atomic Reward & Carbon Engine
- **Rates (default, configurable by Admin in `WasteCategory` collection):**
  - Plastic: `40 pts/kg` | Carbon factor: `1.50 kg CO2e/kg`
  - Paper: `20 pts/kg` | Carbon factor: `0.90 kg CO2e/kg`
  - Metal: `60 pts/kg` | Carbon factor: `4.00 kg CO2e/kg`
  - Glass: `25 pts/kg` | Carbon factor: `0.30 kg CO2e/kg`
  - E-Waste: `100 pts/kg` | Carbon factor: `2.50 kg CO2e/kg`
  - Organic: `10 pts/kg` | Carbon factor: `0.50 kg CO2e/kg`
  *(Carbon factors reflect conservative lifecycle emission-savings estimates based on US EPA WARM / DEFRA recycling emission factors, documented in `docs/carbon-factors.md`.)*
- **Integrity Rules:**
  - Points are **never** calculated from `estimatedWeight`.
  - Points are awarded **only once** upon `Assigned → Collected` verification.
  - `RewardTransaction` enforces a unique partial index on `(pickupId, transactionType: "earn")` so duplicate credits are impossible at the database level.
  - Citizen `ecoPointsBalance` and `totalPointsEarned` are updated atomically (inside a Mongoose transaction when MongoDB runs as a replica set, with atomic conditional `$inc` + `$gte` guards as safe fallback for standalone MongoDB instances).
  - Voucher redemption uses atomic balance deduction (`ecoPointsBalance >= cost`) and atomic voucher stock decrement, generating a unique coupon code (`ECO-XXXX-XXXX`) and preventing double redemption.

## 4. Security Architecture

- Passwords hashed with `bcryptjs` (salt rounds = 12).
- Public `/api/auth/register` strictly restricts `role` to `citizen` or `agent`; any attempt to register as `admin` returns `403 Forbidden`. Admin accounts are provisioned solely via the protected seed script or an existing admin.
- JWT (`Authorization: Bearer <token>`) with explicit expiration, verified on every protected endpoint via `authenticate` and `authorizeRoles(...)`.
- Express `helmet`, strict CORS allowlist, `express-rate-limit` on `/api/auth/*` and `/api/ai/*`, input sanitization, and Multer MIME/size validation (`image/jpeg`, `image/png`, `image/webp`, max 5 MB).

## 5. Folder Structure

- `frontend/` – React + Vite + Tailwind CSS + React Router + Axios + Recharts + React Leaflet
- `backend/` – Express + Mongoose + JWT + Multer + Express-Validator + Jest/Supertest + MongoDB Memory Server tests
- `ai-service/` – FastAPI + Uvicorn + Pillow + NumPy + TensorFlow/Keras MobileNetV2 pipeline + Pytest tests
- `docs/` – Architecture, DB schema, API contracts, Carbon factors, AI model documentation
