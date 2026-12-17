# EcoLoop – REST API Contracts

Base URL: `/api`
Standard Response Envelope:
```json
{
  "success": true,
  "message": "Human readable summary",
  "data": { ... },
  "meta": { "page": 1, "limit": 10, "total": 42 }
}
```
Error Envelope:
```json
{
  "success": false,
  "message": "Validation or authorization message",
  "errors": [ { "field": "email", "message": "Invalid email address" } ]
}
```

## 1. Public & Health
- `GET /api/health` – Returns backend status, MongoDB connection state, AI service reachability, and operating mode (`live` / `demo`).
- `GET /api/public/stats` – Returns aggregated public statistics (`totalWeightRecycled`, `totalCo2Saved`, `activeCitizens`, `completedPickups`, `wasteCategories`, `isLiveDatabase`).

## 2. Authentication (`/api/auth`)
- `POST /api/auth/register` – Public registration (`citizen` or `agent` only; rejects `admin` with `403`).
- `POST /api/auth/login` – Email + password login; returns `{ token, user }`.
- `GET /api/auth/me` – Authenticated user profile.

## 3. Citizens (`/api/citizens`) [Role: `citizen`]
- `GET /api/citizens/profile`
- `PUT /api/citizens/profile`
- `GET /api/citizens/dashboard` – Points, recycled weight, CO2 saved, active requests, recent activities, unread notifications count.
- `GET /api/citizens/history` – Paginated collection & environmental impact history.

## 4. AI Scanner (`/api/ai`) [Authenticated]
- `POST /api/ai/classify` – Multipart image upload (`image`). Validates MIME/size, forwards to FastAPI `/predict`, enriches response with `WasteCategory` rate, recycling instructions, preparation tips, and logs `WasteItem` scan record.

## 5. Pickup Requests (`/api/pickups`)
- `POST /api/pickups` (`citizen`) – Book pickup with category, estimatedWeight, date, timeSlot, address, lat, lng, instructions.
- `GET /api/pickups/my` (`citizen`) – Citizen's own pickup requests (paginated & filterable).
- `GET /api/pickups` (`admin`, `agent` scoped) – List requests with `?status=&category=&fromDate=&toDate=&page=&limit=`.
- `GET /api/pickups/:id` (owner citizen, assigned agent, or admin) – Detailed request + tracking timeline + receipt.
- `PATCH /api/pickups/:id/assign` (`admin`) – Assign or reassign an active `agentId`; transitions `Requested → Assigned` (or reassigns while `Assigned`).
- `POST /api/pickups/:id/verify` (`agent` assigned only) – Verify `actualCategory`, `verifiedWeight`, `remarks`; transitions `Assigned → Collected`, generates digital receipt, atomically credits Eco-Points & CO2 savings, creates `RewardTransaction`.
- `PATCH /api/pickups/:id/status` (`admin`) – Controlled status transition endpoint; requires authorized intake record when advancing `Collected → Recycled`.

## 6. Collection Agents (`/api/agents`) [Role: `agent`]
- `GET /api/agents/dashboard` – Assigned, pending, completed pickups, daily collection weight.
- `GET /api/agents/assigned-pickups` – Active & historical assigned pickups with coordinates.
- `GET /api/agents/performance` – Completion metrics and verified weight summary.
- `PATCH /api/agents/availability` – Update agent availability (`available`, `busy`, `offline`).

## 7. Rewards & Vouchers (`/api/rewards`)
- `GET /api/rewards/wallet` (`citizen`) – Balance, total earned, total redeemed, carbon saved, breakdown.
- `GET /api/rewards/transactions` (`citizen`) – Paginated earn/redeem ledger.
- `GET /api/rewards/vouchers` (authenticated) – Active vouchers catalog.
- `POST /api/rewards/redeem` (`citizen`) – Atomic redemption with `voucherId` + optional `idempotencyKey`; returns unique coupon code.

## 8. Administration (`/api/admin`) [Role: `admin`]
- `GET /api/admin/dashboard` – Platform KPIs.
- `GET /api/admin/users` – Paginated/searchable users list (`?role=&search=&status=`).
- `PATCH /api/admin/users/:id` – Update permitted account fields / activate or deactivate user.
- `GET /api/admin/agents` – Agents with collector metrics & assigned counts.
- `POST /api/admin/agents` – Provision a new Collection Agent account.
- `GET /api/admin/analytics` – Real MongoDB aggregations: category distribution, weekly volume, monthly trends, CO2 savings, status distribution, agent performance.
- `GET /api/admin/reports` – Exportable summary report.
- `POST /api/admin/intakes` – Record Recycling Center intake for a `Collected` pickup and transition it to `Recycled`.
- `GET /api/admin/intakes` – List recycling center intake records.
- `GET /api/admin/categories` / `PUT /api/admin/categories/:id` – Manage waste categories, Eco-Points rates, and carbon factors.

## 9. Notifications (`/api/notifications`) [Authenticated]
- `GET /api/notifications` – User notifications.
- `PATCH /api/notifications/:id/read` – Mark notification read.
- `PATCH /api/notifications/read-all` – Mark all read.
