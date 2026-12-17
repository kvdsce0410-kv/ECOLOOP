# EcoLoop – Carbon Factor Methodology & Sources

EcoLoop computes avoided greenhouse gas emissions using the formula:

$$\text{CO}_2\text{ Saved (kg CO}_2\text{e)} = \text{Verified Weight (kg)} \times \text{Configured Carbon Factor (kg CO}_2\text{e/kg)}$$

## Default Configured Factors

| Waste Category | Eco-Points / kg | Carbon Factor (kg CO2e / kg) | Basis / Reference Assumption |
|---|---:|---:|---|
| Plastic | 40 | 1.50 | Conservative mixed PET/HDPE closed-loop recycling savings vs. virgin resin production (EPA WARM / DEFRA) |
| Paper | 20 | 0.90 | Recycled corrugated/mixed paper avoided methane & forestry savings (EPA WARM / DEFRA) |
| Metal | 60 | 4.00 | Blended ferrous steel & aluminum scrap recovery savings (aluminum ~8–9 kg, steel ~1.5 kg; weighted residential mix ~4.0 kg) |
| Glass | 25 | 0.30 | Cullet substitution reducing furnace energy & raw carbonate calcination (EPA WARM / DEFRA) |
| E-Waste | 100 | 2.50 | Precious & base metal recovery + avoided hazardous landfill/smelting footprint |
| Organic | 10 | 0.50 | Aerobic composting vs. anaerobic landfill methane generation (IPCC / EPA WARM) |

## Configurability & Auditability
- All rates and carbon factors are stored in the `WasteCategory` MongoDB collection and editable by Administrators via `/api/admin/categories/:id`.
- Every verified pickup snapshots the calculated `pointsAwarded` and `co2Saved` into both `PickupRequest.receipt` and `WasteItem` so historical environmental reports remain accurate even if rates are adjusted later.
