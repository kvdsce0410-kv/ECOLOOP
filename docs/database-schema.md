# EcoLoop – Database Schema Design (MongoDB / Mongoose)

## 1. Collections & Relationships

```
User (1) ──────────< PickupRequest (N) [citizenId]
User (1, agent) ────< PickupRequest (N) [assignedAgentId]
User (1, agent) ──── (1) Collector [userId]
PickupRequest (1) ─── (1) WasteItem [pickupId]
PickupRequest (1) ───< RewardTransaction (N) [pickupId]
User (1) ───────────< RewardTransaction (N) [citizenId]
Voucher (1) ────────< RewardTransaction (N) [voucherId]
PickupRequest (1) ─── (1) RecyclingIntake [pickupId]
User (1) ───────────< Notification (N) [userId]
```

## 2. Collection Specifications

### `users` (`User`)
- `name`: String, required, trimmed (2–100 chars)
- `email`: String, required, unique, lowercase, indexed
- `phone`: String, required, validated phone format
- `passwordHash`: String, required (`select: false`)
- `role`: Enum `['citizen', 'agent', 'admin']`, required, default `'citizen'`
- `address`: String, required
- `accountStatus`: Enum `['active', 'inactive']`, default `'active'`
- `ecoPointsBalance`: Number, default `0`, min `0`
- `totalPointsEarned`: Number, default `0`, min `0`
- `totalWeightRecycled`: Number, default `0`, min `0`
- `totalCo2Saved`: Number, default `0`, min `0`
- `timestamps`: `createdAt`, `updatedAt`

### `collectors` (`Collector`)
- `userId`: ObjectId ref `User`, required, unique
- `availability`: Enum `['available', 'busy', 'offline']`, default `'available'`
- `assignedPickupIds`: `[ObjectId ref PickupRequest]`
- `completedPickupCount`: Number, default `0`
- `totalVerifiedWeight`: Number, default `0`
- `performanceMetrics`: `{ averageTurnaroundHours: Number, completionRate: Number, lastCompletedAt: Date }`
- `serviceArea`: String, default `'City Central'`

### `wastecategories` (`WasteCategory`)
- `name`: Enum `['Plastic', 'Paper', 'Metal', 'Glass', 'E-Waste', 'Organic']`, unique, required
- `slug`: String, unique
- `pointsPerKg`: Number, required, min `0`
- `carbonFactorPerKg`: Number, required, min `0` (kg CO2e saved per kg recycled)
- `recyclingInstructions`: String
- `preparationTips`: `[String]`
- `active`: Boolean, default `true`

### `pickuprequests` (`PickupRequest`)
- `requestCode`: String, unique (e.g., `PKP-2026-0001`)
- `citizenId`: ObjectId ref `User`, required, indexed
- `assignedAgentId`: ObjectId ref `User`, default `null`, indexed
- `wasteCategory`: Enum `['Plastic', 'Paper', 'Metal', 'Glass', 'E-Waste', 'Organic']`, required
- `verifiedCategory`: Enum `['Plastic', 'Paper', 'Metal', 'Glass', 'E-Waste', 'Organic', null]`
- `estimatedWeight`: Number, required, min `0.1`, max `1000`
- `verifiedWeight`: Number, default `null`, min `0`
- `pickupDate`: Date, required
- `timeSlot`: Enum `['08:00-10:00', '10:00-12:00', '12:00-14:00', '14:00-16:00', '16:00-18:00']`, required
- `address`: String, required
- `location`: `{ type: 'Point', coordinates: [Number, Number] }` (`[lng, lat]`) + `lat`: Number, `lng`: Number
- `additionalInstructions`: String
- `aiScanId`: ObjectId ref `WasteItem`, default `null`
- `status`: Enum `['Requested', 'Assigned', 'Collected', 'Recycled']`, default `'Requested'`, indexed
- `trackingHistory`: `[{ previousStatus, newStatus, timestamp, updatedBy, updatedByRole, remarks }]`
- `receipt`: `{ receiptId, issuedAt, pointsAwarded, co2Saved, remarks }`
- `timestamps`: `createdAt`, `updatedAt`

### `wasteitems` (`WasteItem`)
- `pickupId`: ObjectId ref `PickupRequest`, default `null`, indexed
- `citizenId`: ObjectId ref `User`, required, indexed
- `category`: String, required
- `imageReference`: String
- `predictedCategory`: String
- `confidence`: Number (0–1)
- `aiMode`: Enum `['live_model', 'demo_simulated', 'model_not_configured', 'manual']`
- `verifiedWeight`: Number, default `0`
- `pointsAwarded`: Number, default `0`
- `co2Saved`: Number, default `0`
- `timestamps`: `createdAt`, `updatedAt`

### `rewardtransactions` (`RewardTransaction`)
- `citizenId`: ObjectId ref `User`, required, indexed
- `pickupId`: ObjectId ref `PickupRequest`, default `null`
- `voucherId`: ObjectId ref `Voucher`, default `null`
- `transactionType`: Enum `['earn', 'redeem']`, required
- `points`: Number, required (positive for earn, negative for redeem)
- `balanceAfter`: Number, required
- `description`: String, required
- `couponCode`: String, sparse unique index
- `idempotencyKey`: String, unique sparse index
- **Unique Partial Index**: `{ pickupId: 1, transactionType: 1 }` with `partialFilterExpression: { pickupId: { $type: 'objectId' }, transactionType: 'earn' }` to guarantee zero duplicate pickup rewards.

### `vouchers` (`Voucher`)
- `title`: String, required
- `partner`: String, required
- `description`: String, required
- `pointsCost`: Number, required, min `1`
- `discountLabel`: String, required
- `category`: String
- `remainingStock`: Number, default `100`, min `0`
- `active`: Boolean, default `true`
- `expiryDate`: Date

### `recyclingintakes` (`RecyclingIntake`)
- `intakeCode`: String, unique
- `pickupId`: ObjectId ref `PickupRequest`, required, unique
- `facilityName`: String, required
- `batchNumber`: String, required
- `acceptedCategory`: String, required
- `acceptedWeight`: Number, required, min `0.01`
- `rejectedWeight`: Number, default `0`, min `0`
- `verifiedByAdminId`: ObjectId ref `User`, required
- `notes`: String
- `confirmedAt`: Date, default `Date.now`

### `notifications` (`Notification`)
- `userId`: ObjectId ref `User`, required, indexed
- `title`: String, required
- `message`: String, required
- `type`: Enum `['pickup', 'reward', 'system', 'verification']`, default `'system'`
- `read`: Boolean, default `false`
- `relatedPickupId`: ObjectId ref `PickupRequest`, default `null`
- `createdAt`: Date
