require('dotenv').config();
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const env = require('../config/env');
const { connectDatabase } = require('../config/database');
const { ensureDefaultCategories, ensureDefaultVouchers } = require('../services/seedDefaults');
const User = require('../models/User');
const Collector = require('../models/Collector');
const PickupRequest = require('../models/PickupRequest');
const RewardTransaction = require('../models/RewardTransaction');
const RecyclingIntake = require('../models/RecyclingIntake');
const Notification = require('../models/Notification');
const { PICKUP_STATUS } = require('../config/constants');

async function runSeed() {
  if (!env.mongodbUri) {
    throw new Error('MONGODB_URI must be set before running seed.');
  }

  await connectDatabase(env.mongodbUri);
  await ensureDefaultCategories();
  await ensureDefaultVouchers();

  const adminEmail = process.env.ADMIN_SEED_EMAIL || 'admin@ecoloop.local';
  const adminPassword = process.env.ADMIN_SEED_PASSWORD || 'EcoAdmin@2026!';

  let admin = await User.findOne({ email: adminEmail });
  if (!admin) {
    admin = await User.create({
      name: 'Priya Nair (Admin)',
      email: adminEmail,
      phone: '+91 98000 11223',
      address: 'EcoLoop Operations HQ, Bengaluru',
      passwordHash: await bcrypt.hash(adminPassword, 12),
      role: 'admin',
    });
    console.log(`Created Admin: ${adminEmail}`);
  }

  const agentEmail = 'agent@ecoloop.local';
  let agent = await User.findOne({ email: agentEmail });
  if (!agent) {
    agent = await User.create({
      name: 'Rohan Verma',
      email: agentEmail,
      phone: '+91 98111 22334',
      address: 'EcoHub Dispatch Zone East, Bengaluru',
      passwordHash: await bcrypt.hash('EcoAgent@2026!', 12),
      role: 'agent',
    });
    await Collector.create({
      userId: agent._id,
      availability: 'available',
      serviceArea: 'Indiranagar & Koramangala',
    });
    console.log(`Created Agent: ${agentEmail}`);
  }

  const citizenEmail = 'citizen@ecoloop.local';
  let citizen = await User.findOne({ email: citizenEmail });
  if (!citizen) {
    citizen = await User.create({
      name: 'Aarav Sharma',
      email: citizenEmail,
      phone: '+91 98765 43210',
      address: '42 Green Park Avenue, Indiranagar, Bengaluru',
      passwordHash: await bcrypt.hash('EcoCitizen@2026!', 12),
      role: 'citizen',
      ecoPointsBalance: 200,
      totalPointsEarned: 200,
      totalWeightRecycled: 5.0,
      totalCo2Saved: 7.5,
    });
    console.log(`Created Citizen: ${citizenEmail}`);
  }

  const existingPickups = await PickupRequest.countDocuments();
  if (existingPickups === 0) {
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

  console.log('EcoLoop database seed complete.');
  await mongoose.disconnect();
}

runSeed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
