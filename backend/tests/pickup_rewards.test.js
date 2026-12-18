const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const User = require('../src/models/User');
const Collector = require('../src/models/Collector');
const Voucher = require('../src/models/Voucher');
const RewardTransaction = require('../src/models/RewardTransaction');

async function createActors() {
  const citizenReg = await request(app).post('/api/auth/register').send({
    name: 'Meera Citizen',
    email: 'meera@test.ecoloop',
    phone: '+91 90000 11111',
    address: '100 Solar Street, Bengaluru',
    password: 'Password123!',
    role: 'citizen',
  });

  const agent1Reg = await request(app).post('/api/auth/register').send({
    name: 'Agent One',
    email: 'agent1@test.ecoloop',
    phone: '+91 90000 22222',
    address: 'Hub North',
    password: 'Password123!',
    role: 'agent',
  });

  const agent2Reg = await request(app).post('/api/auth/register').send({
    name: 'Agent Two',
    email: 'agent2@test.ecoloop',
    phone: '+91 90000 33333',
    address: 'Hub South',
    password: 'Password123!',
    role: 'agent',
  });

  const adminUser = await User.create({
    name: 'Admin User',
    email: 'opsadmin@test.ecoloop',
    phone: '+91 90000 44444',
    address: 'Ops Center',
    passwordHash: await bcrypt.hash('Password123!', 10),
    role: 'admin',
  });

  const adminLogin = await request(app)
    .post('/api/auth/login')
    .send({ email: 'opsadmin@test.ecoloop', password: 'Password123!' });

  return {
    citizen: citizenReg.body.data.user,
    citizenToken: citizenReg.body.data.token,
    agent1: agent1Reg.body.data.user,
    agent1Token: agent1Reg.body.data.token,
    agent2: agent2Reg.body.data.user,
    agent2Token: agent2Reg.body.data.token,
    admin: adminUser,
    adminToken: adminLogin.body.data.token,
  };
}

describe('Pickup Lifecycle, Verification, Rewards & Vouchers', () => {
  test('rejects invalid pickup booking details', async () => {
    const { citizenToken } = await createActors();
    const res = await request(app)
      .post('/api/pickups')
      .set('Authorization', `Bearer ${citizenToken}`)
      .send({
        wasteCategory: 'InvalidMaterial',
        estimatedWeight: -5,
        pickupDate: 'not-a-date',
        timeSlot: '08:00-10:00',
        address: 'Short',
        lat: 12.97,
        lng: 77.59,
      });
    expect(res.status).toBe(400);
  });

  test('executes full 4-stage lifecycle, atomic rewards, duplicate protection, and voucher redemption', async () => {
    const actors = await createActors();

    // 1. Citizen books Plastic pickup (est 3 kg) -> ZERO points awarded yet
    const bookRes = await request(app)
      .post('/api/pickups')
      .set('Authorization', `Bearer ${actors.citizenToken}`)
      .send({
        wasteCategory: 'Plastic',
        estimatedWeight: 3.0,
        pickupDate: new Date(Date.now() + 86400000).toISOString(),
        timeSlot: '10:00-12:00',
        address: '100 Solar Street, Bengaluru',
        lat: 12.9716,
        lng: 77.5946,
      });
    expect(bookRes.status).toBe(201);
    const pickup = bookRes.body.data.pickup;
    expect(pickup.status).toBe('Requested');

    // Verify no rewards before collection verification
    const preWallet = await request(app)
      .get('/api/rewards/wallet')
      .set('Authorization', `Bearer ${actors.citizenToken}`);
    expect(preWallet.body.data.wallet.ecoPointsBalance).toBe(0);

    // 2. Citizen cannot directly modify pickup status
    const directMutate = await request(app)
      .patch(`/api/pickups/${pickup._id}/status`)
      .set('Authorization', `Bearer ${actors.citizenToken}`)
      .send({ status: 'Collected' });
    expect(directMutate.status).toBe(403);

    // 3. Cannot verify before agent assignment
    const verifyEarly = await request(app)
      .post(`/api/pickups/${pickup._id}/verify`)
      .set('Authorization', `Bearer ${actors.agent1Token}`)
      .send({ actualCategory: 'Plastic', verifiedWeight: 6.0 });
    expect(verifyEarly.status).toBe(403);

    // 4. Admin assigns Agent 1
    const assignRes = await request(app)
      .patch(`/api/pickups/${pickup._id}/assign`)
      .set('Authorization', `Bearer ${actors.adminToken}`)
      .send({ agentId: actors.agent1._id });
    expect(assignRes.status).toBe(200);
    expect(assignRes.body.data.pickup.status).toBe('Assigned');

    const collectorDoc = await Collector.findOne({ userId: actors.agent1._id });
    expect(collectorDoc.assignedPickupIds.map(String)).toContain(pickup._id);

    // 5. Unassigned Agent 2 cannot verify this pickup
    const unauthAgentVerify = await request(app)
      .post(`/api/pickups/${pickup._id}/verify`)
      .set('Authorization', `Bearer ${actors.agent2Token}`)
      .send({ actualCategory: 'Plastic', verifiedWeight: 6.5 });
    expect(unauthAgentVerify.status).toBe(403);

    // 6. Assigned Agent 1 verifies 6.5 kg Plastic -> 6.5 * 40 = 260 pts, 6.5 * 1.5 = 9.75 kg CO2e
    const verifyRes = await request(app)
      .post(`/api/pickups/${pickup._id}/verify`)
      .set('Authorization', `Bearer ${actors.agent1Token}`)
      .send({ actualCategory: 'Plastic', verifiedWeight: 6.5, remarks: 'Clean PET bottles' });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.pickup.status).toBe('Collected');
    expect(verifyRes.body.data.reward.pointsAwarded).toBe(260);
    expect(verifyRes.body.data.reward.co2Saved).toBe(9.75);
    expect(verifyRes.body.data.receipt.receiptId).toMatch(/^RCP-/);

    // 7. Re-verifying the same pickup cannot award duplicate points
    const dupVerify = await request(app)
      .post(`/api/pickups/${pickup._id}/verify`)
      .set('Authorization', `Bearer ${actors.agent1Token}`)
      .send({ actualCategory: 'Plastic', verifiedWeight: 6.5 });
    expect(dupVerify.status).toBe(400);

    const earnCount = await RewardTransaction.countDocuments({
      pickupId: pickup._id,
      transactionType: 'earn',
    });
    expect(earnCount).toBe(1);

    // 8. Admin cannot mark Collected -> Recycled without authorized RecyclingIntake
    const invalidRecycled = await request(app)
      .patch(`/api/pickups/${pickup._id}/status`)
      .set('Authorization', `Bearer ${actors.adminToken}`)
      .send({ status: 'Recycled' });
    expect(invalidRecycled.status).toBe(400);

    // 9. Admin records authorized intake -> transitions to Recycled
    const intakeRes = await request(app)
      .post('/api/admin/intakes')
      .set('Authorization', `Bearer ${actors.adminToken}`)
      .send({
        pickupId: pickup._id,
        facilityName: 'Central MRF',
        batchNumber: 'BATCH-TEST-01',
        acceptedWeight: 6.5,
      });
    expect(intakeRes.status).toBe(201);
    expect(intakeRes.body.data.pickup.status).toBe('Recycled');

    // 10. Voucher redemption checks: insufficient balance vs valid redemption + idempotency
    const expensiveVoucher = await Voucher.findOne({ pointsCost: 600 });
    const cheapVoucher = await Voucher.findOne({ pointsCost: 250 });

    const failRedeem = await request(app)
      .post('/api/rewards/redeem')
      .set('Authorization', `Bearer ${actors.citizenToken}`)
      .send({ voucherId: expensiveVoucher._id });
    expect(failRedeem.status).toBe(400);

    const idempKey = 'test-redeem-once-001';
    const okRedeem = await request(app)
      .post('/api/rewards/redeem')
      .set('Authorization', `Bearer ${actors.citizenToken}`)
      .send({ voucherId: cheapVoucher._id, idempotencyKey: idempKey });
    expect(okRedeem.status).toBe(201);
    expect(okRedeem.body.data.couponCode).toMatch(/^ECO-/);
    expect(okRedeem.body.data.balanceAfter).toBe(10); // 260 - 250

    // Duplicate redemption with same idempotencyKey replays original coupon without deducting points again
    const replayRedeem = await request(app)
      .post('/api/rewards/redeem')
      .set('Authorization', `Bearer ${actors.citizenToken}`)
      .send({ voucherId: cheapVoucher._id, idempotencyKey: idempKey });
    expect(replayRedeem.status).toBe(201);
    expect(replayRedeem.body.data.couponCode).toBe(okRedeem.body.data.couponCode);
    expect(replayRedeem.body.data.balanceAfter).toBe(10);

    // 11. Verify cross-role notifications were generated across Citizen, Admin, and Agent
    const [citNotifs, adminNotifs, agentNotifs] = await Promise.all([
      request(app).get('/api/notifications').set('Authorization', `Bearer ${actors.citizenToken}`),
      request(app).get('/api/notifications').set('Authorization', `Bearer ${actors.adminToken}`),
      request(app).get('/api/notifications').set('Authorization', `Bearer ${actors.agent1Token}`),
    ]);
    expect(citNotifs.body.data.notifications.length).toBeGreaterThanOrEqual(4);
    expect(adminNotifs.body.data.notifications.some((n) => n.title.includes('New Pickup Request'))).toBe(true);
    expect(agentNotifs.body.data.notifications.some((n) => n.title.includes('New Pickup Assigned'))).toBe(true);
  });

  test('supports Accept & Reject lifecycle and prevents duplicate active bookings', async () => {
    const actors = await createActors();
    const targetDate = new Date(Date.now() + 2 * 86400000).toISOString();

    const firstBooking = await request(app)
      .post('/api/pickups')
      .set('Authorization', `Bearer ${actors.citizenToken}`)
      .send({
        wasteCategory: 'Paper',
        estimatedWeight: 2,
        pickupDate: targetDate,
        timeSlot: '08:00-10:00',
        address: '42 Green Avenue, Bengaluru',
        lat: 12.9716,
        lng: 77.5946,
      });
    expect(firstBooking.status).toBe(201);
    const id1 = firstBooking.body.data.pickup._id;

    // Duplicate booking for identical slot within active window returns 409
    const duplicateBooking = await request(app)
      .post('/api/pickups')
      .set('Authorization', `Bearer ${actors.citizenToken}`)
      .send({
        wasteCategory: 'Paper',
        estimatedWeight: 2,
        pickupDate: targetDate,
        timeSlot: '08:00-10:00',
        address: '42 Green Avenue, Bengaluru',
        lat: 12.9716,
        lng: 77.5946,
      });
    expect(duplicateBooking.status).toBe(409);

    // Admin accepts request -> Assigned -> Admin cannot skip straight to Recycled
    const acceptRes = await request(app)
      .patch(`/api/pickups/${id1}/status`)
      .set('Authorization', `Bearer ${actors.adminToken}`)
      .send({ status: 'Accepted', remarks: 'Confirmed for morning route' });
    expect(acceptRes.status).toBe(200);
    expect(acceptRes.body.data.pickup.status).toBe('Accepted');

    // Second booking rejected by Admin
    const secondBooking = await request(app)
      .post('/api/pickups')
      .set('Authorization', `Bearer ${actors.citizenToken}`)
      .send({
        wasteCategory: 'Metal',
        estimatedWeight: 4,
        pickupDate: targetDate,
        timeSlot: '14:00-16:00',
        address: '42 Green Avenue, Bengaluru',
        lat: 12.9716,
        lng: 77.5946,
      });
    expect(secondBooking.status).toBe(201);
    const id2 = secondBooking.body.data.pickup._id;

    const rejectRes = await request(app)
      .patch(`/api/pickups/${id2}/status`)
      .set('Authorization', `Bearer ${actors.adminToken}`)
      .send({ status: 'Rejected', remarks: 'Hazardous industrial tank outside curbside policy' });
    expect(rejectRes.status).toBe(200);
    expect(rejectRes.body.data.pickup.status).toBe('Rejected');
    expect(rejectRes.body.data.pickup.rejectionReason).toContain('Hazardous');
  });
});
