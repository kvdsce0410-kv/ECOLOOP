const bcrypt = require('bcryptjs');
const WasteCategory = require('../models/WasteCategory');
const Voucher = require('../models/Voucher');
const User = require('../models/User');
const Collector = require('../models/Collector');
const PickupRequest = require('../models/PickupRequest');
const RewardTransaction = require('../models/RewardTransaction');
const RecyclingIntake = require('../models/RecyclingIntake');
const Notification = require('../models/Notification');
const { DEFAULT_WASTE_CATEGORIES, PICKUP_STATUS } = require('../config/constants');
const env = require('../config/env');

const DEFAULT_VOUCHERS = [
  {
    title: 'GreenGrocer ₹150 Organic Credit',
    partner: 'GreenGrocer Market',
    description: 'Redeemable on fresh organic produce and zero-waste pantry refills.',
    pointsCost: 250,
    discountLabel: '₹150 OFF',
    category: 'Groceries',
    remainingStock: 100,
    active: true,
  },
  {
    title: 'Metro EcoPass Commute Credit',
    partner: 'City Metro Transit',
    description: 'Clean-transit travel credit added to your commuter smart card.',
    pointsCost: 300,
    discountLabel: '₹200 Credit',
    category: 'Transit',
    remainingStock: 75,
    active: true,
  },
  {
    title: 'RefillStation Zero-Waste Starter Kit',
    partner: 'RefillStation Co.',
    description: 'Bamboo toothbrush, stainless straw set, and reusable organic cotton tote.',
    pointsCost: 450,
    discountLabel: 'Free Kit',
    category: 'Lifestyle',
    remainingStock: 50,
    active: true,
  },
  {
    title: 'SolarCharge Power Bank Discount',
    partner: 'SunGrid Gear',
    description: '30% off certified solar-powered portable chargers.',
    pointsCost: 600,
    discountLabel: '30% OFF',
    category: 'Electronics',
    remainingStock: 40,
    active: true,
  },
];

async function ensureDefaultCategories() {
  for (const cat of DEFAULT_WASTE_CATEGORIES) {
    await WasteCategory.updateOne(
      { name: cat.name },
      {
        $setOnInsert: {
          name: cat.name,
          slug: cat.slug,
          isRecyclable: cat.isRecyclable,
          pointsPerKg: cat.pointsPerKg,
          carbonFactorPerKg: cat.carbonFactorPerKg,
          active: true,
        },
        $set: {
          acknowledgement: cat.acknowledgement,
          recyclingInstructions: cat.recyclingInstructions,
          disposalRecommendations: cat.disposalRecommendations,
          preparationTips: cat.preparationTips,
        },
      },
      { upsert: true }
    );
  }
}

async function ensureDefaultVouchers() {
  const count = await Voucher.countDocuments();
  if (count === 0) {
    await Voucher.insertMany(DEFAULT_VOUCHERS);
  }
}

async function ensureInitialSeedAccounts() {
  const userCount = await User.countDocuments();
  if (userCount > 0) return;

  const adminEmail = env.adminSeedEmail;
  const adminPassword = env.adminSeedPassword;

  const admin = await User.create({
    name: 'Priya Nair (Admin)',
    email: adminEmail,
    phone: '+91 98000 11223',
    address: 'EcoLoop Operations HQ, Bengaluru',
    passwordHash: await bcrypt.hash(adminPassword, 10),
    role: 'admin',
  });

  const agent = await User.create({
    name: 'Rohan Verma',
    email: 'agent@ecoloop.local',
    phone: '+91 98111 22334',
    address: 'EcoHub Dispatch Zone East, Bengaluru',
    passwordHash: await bcrypt.hash('EcoAgent@2026!', 10),
    role: 'agent',
  });

  await Collector.create({
    userId: agent._id,
    availability: 'available',
    serviceArea: 'Indiranagar & Koramangala',
  });

  const citizen = await User.create({
    name: 'Aarav Sharma',
    email: 'citizen@ecoloop.local',
    phone: '+91 98765 43210',
    address: '42 Green Park Avenue, Indiranagar, Bengaluru',
    passwordHash: await bcrypt.hash('EcoCitizen@2026!', 10),
    role: 'citizen',
    ecoPointsBalance: 200,
    totalPointsEarned: 200,
    totalWeightRecycled: 5.0,
    totalCo2Saved: 7.5,
  });

  const p1 = await PickupRequest.create({
    requestCode: 'PKP-SEED-1001',
    citizenId: citizen._id,
    assignedAgentId: agent._id,
    wasteCategory: 'Plastic',
    verifiedCategory: 'Plastic',
    estimatedWeight: 4.5,
    verifiedWeight: 5.0,
    pickupDate: new Date(Date.now() - 86400000 * 2),
    timeSlot: '10:00-12:00',
    address: citizen.address,
    lat: 12.9784,
    lng: 77.6408,
    location: { type: 'Point', coordinates: [77.6408, 12.9784] },
    status: PICKUP_STATUS.RECYCLED,
    trackingHistory: [
      {
        previousStatus: null,
        newStatus: PICKUP_STATUS.REQUESTED,
        updatedBy: citizen._id,
        updatedByRole: 'citizen',
        remarks: 'Sorted PET bottles ready for pickup',
      },
      {
        previousStatus: PICKUP_STATUS.REQUESTED,
        newStatus: PICKUP_STATUS.ASSIGNED,
        updatedBy: admin._id,
        updatedByRole: 'admin',
        remarks: 'Assigned to Rohan Verma',
      },
      {
        previousStatus: PICKUP_STATUS.ASSIGNED,
        newStatus: PICKUP_STATUS.COLLECTED,
        updatedBy: agent._id,
        updatedByRole: 'agent',
        remarks: 'Verified 5.0 kg clean PET & HDPE',
      },
      {
        previousStatus: PICKUP_STATUS.COLLECTED,
        newStatus: PICKUP_STATUS.RECYCLED,
        updatedBy: admin._id,
        updatedByRole: 'admin',
        remarks: 'Confirmed intake at Indiranagar MRF',
      },
    ],
    receipt: {
      receiptId: 'RCP-SEED-1001',
      issuedAt: new Date(Date.now() - 86400000 * 2),
      pointsAwarded: 200,
      co2Saved: 7.5,
      remarks: 'Verified clean PET',
    },
  });

  await RewardTransaction.create({
    citizenId: citizen._id,
    pickupId: p1._id,
    transactionType: 'earn',
    points: 200,
    balanceAfter: 200,
    description: 'Verified 5.00 kg Plastic (PKP-SEED-1001)',
  });

  await RecyclingIntake.create({
    intakeCode: 'INT-SEED-001',
    pickupId: p1._id,
    facilityName: 'Indiranagar MRF Center',
    batchNumber: 'BATCH-2026-01',
    acceptedCategory: 'Plastic',
    acceptedWeight: 5.0,
    rejectedWeight: 0,
    verifiedByAdminId: admin._id,
    notes: 'Seeded MRF intake record',
  });

  await Collector.updateOne(
    { userId: agent._id },
    {
      $addToSet: { assignedPickupIds: p1._id },
      $set: { completedPickupCount: 1, totalVerifiedWeight: 5.0 },
    }
  );

  await Notification.create({
    userId: citizen._id,
    title: 'Welcome to EcoLoop',
    message: 'Your initial Plastic pickup PKP-SEED-1001 has been processed and +200 Eco-Points credited.',
    type: 'reward',
    relatedPickupId: p1._id,
  });
}

module.exports = {
  ensureDefaultCategories,
  ensureDefaultVouchers,
  ensureInitialSeedAccounts,
  DEFAULT_VOUCHERS,
};
