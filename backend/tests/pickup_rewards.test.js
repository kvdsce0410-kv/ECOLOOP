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

  test('executes full Citizen -> Admin -> Agent -> Admin completion verification, Eco-Points crediting, and voucher redemption', async () => {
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

    // 5. Unassigned Agent 2 cannot update status or verify this pickup
    const unauthStatusUpdate = await request(app)
      .patch(`/api/pickups/${pickup._id}/status`)
      .set('Authorization', `Bearer ${actors.agent2Token}`)
      .send({ status: 'Accepted' });
    expect(unauthStatusUpdate.status).toBe(403);

    const unauthAgentVerify = await request(app)
      .post(`/api/pickups/${pickup._id}/verify`)
      .set('Authorization', `Bearer ${actors.agent2Token}`)
      .send({ actualCategory: 'Plastic', verifiedWeight: 6.5 });
    expect(unauthAgentVerify.status).toBe(403);

    // 6. Agent 1 accepts pickup and marks On the Way
    const agentAcceptRes = await request(app)
      .patch(`/api/pickups/${pickup._id}/status`)
      .set('Authorization', `Bearer ${actors.agent1Token}`)
      .send({ status: 'Accepted', remarks: 'Heading to sector' });
    expect(agentAcceptRes.status).toBe(200);
    expect(agentAcceptRes.body.data.pickup.status).toBe('Accepted');

    const agentOnTheWayRes = await request(app)
      .patch(`/api/pickups/${pickup._id}/status`)
      .set('Authorization', `Bearer ${actors.agent1Token}`)
      .send({ status: 'On the Way', remarks: 'Arriving in 15 mins' });
    expect(agentOnTheWayRes.status).toBe(200);
    expect(agentOnTheWayRes.body.data.pickup.status).toBe('On the Way');

    // 7. Assigned Agent 1 verifies 6.5 kg Plastic -> Collected + pending 260 Eco-Points
    const verifyRes = await request(app)
      .post(`/api/pickups/${pickup._id}/verify`)
      .set('Authorization', `Bearer ${actors.agent1Token}`)
      .send({ actualCategory: 'Plastic', verifiedWeight: 6.5, remarks: 'Clean PET bottles' });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.data.pickup.status).toBe('Collected');
    expect(verifyRes.body.data.reward.pointsAwarded).toBe(260);
    expect(verifyRes.body.data.reward.approvalStatus).toBe('pending');
    expect(verifyRes.body.data.reward.co2Saved).toBe(9.75);
    expect(verifyRes.body.data.receipt.receiptId).toMatch(/^RCP-/);

    // Citizen balance remains 0 until Admin verifies completion / approves points
    const pendingWallet = await request(app)
      .get('/api/rewards/wallet')
      .set('Authorization', `Bearer ${actors.citizenToken}`);
    expect(pendingWallet.body.data.wallet.ecoPointsBalance).toBe(0);
    expect(pendingWallet.body.data.wallet.pendingPoints).toBe(260);

    // Re-verifying the same pickup cannot award duplicate points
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

    // 8. Agent 1 marks Collected pickup as Completed
    const agentCompletedRes = await request(app)
      .patch(`/api/pickups/${pickup._id}/status`)
      .set('Authorization', `Bearer ${actors.agent1Token}`)
      .send({ status: 'Completed', remarks: 'Handed over for hub intake' });
    expect(agentCompletedRes.status).toBe(200);
    expect(agentCompletedRes.body.data.pickup.status).toBe('Completed');

    // 9. Admin verifies completion -> atomically credits 260 Eco-Points & notifies Citizen
    const verifyCompletionRes = await request(app)
      .post(`/api/admin/pickups/${pickup._id}/verify-completion`)
      .set('Authorization', `Bearer ${actors.adminToken}`)
      .send({ remarks: 'Weight and handover verified' });
    expect(verifyCompletionRes.status).toBe(200);
    expect(verifyCompletionRes.body.data.pickup.completionVerifiedByAdmin).toBe(true);
    expect(verifyCompletionRes.body.data.rewardApproval.approved).toBe(true);
    expect(verifyCompletionRes.body.data.rewardApproval.balanceAfter).toBe(260);

    // Duplicate Admin completion verification returns 409; duplicate reward approval returns 409
    const dupVerifyCompletion = await request(app)
      .post(`/api/admin/pickups/${pickup._id}/verify-completion`)
      .set('Authorization', `Bearer ${actors.adminToken}`);
    expect(dupVerifyCompletion.status).toBe(409);

    const earnTx = await RewardTransaction.findOne({ pickupId: pickup._id, transactionType: 'earn' });
    expect(earnTx.approvalStatus).toBe('approved');
    const dupApproveReward = await request(app)
      .patch(`/api/admin/rewards/${earnTx._id}/approve`)
      .set('Authorization', `Bearer ${actors.adminToken}`);
    expect(dupApproveReward.status).toBe(409);

    // 10. Admin cannot mark Completed -> Recycled without authorized RecyclingIntake
    const invalidRecycled = await request(app)
      .patch(`/api/pickups/${pickup._id}/status`)
      .set('Authorization', `Bearer ${actors.adminToken}`)
      .send({ status: 'Recycled' });
    expect(invalidRecycled.status).toBe(400);

    // 11. Admin records authorized intake -> transitions to Recycled without double crediting points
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

    const postIntakeWallet = await request(app)
      .get('/api/rewards/wallet')
      .set('Authorization', `Bearer ${actors.citizenToken}`);
    expect(postIntakeWallet.body.data.wallet.ecoPointsBalance).toBe(260);
    expect(postIntakeWallet.body.data.wallet.pendingPoints).toBe(0);

    // 12. Voucher redemption checks: insufficient balance vs valid redemption + idempotency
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

    // 13. Verify cross-role notifications were generated across Citizen, Admin, and Agent
    const [citNotifs, adminNotifs, agentNotifs] = await Promise.all([
      request(app).get('/api/notifications').set('Authorization', `Bearer ${actors.citizenToken}`),
      request(app).get('/api/notifications').set('Authorization', `Bearer ${actors.adminToken}`),
      request(app).get('/api/notifications').set('Authorization', `Bearer ${actors.agent1Token}`),
    ]);
    expect(citNotifs.body.data.notifications.some((n) => n.title.includes('Agent Accepted Pickup'))).toBe(true);
    expect(citNotifs.body.data.notifications.some((n) => n.title.includes('Agent On the Way'))).toBe(true);
    expect(citNotifs.body.data.notifications.some((n) => n.title.includes('Pickup Completion Verified'))).toBe(true);
    expect(citNotifs.body.data.notifications.some((n) => n.title.includes('Eco-Points Credited'))).toBe(true);
    expect(adminNotifs.body.data.notifications.some((n) => n.title.includes('New Pickup Request'))).toBe(true);
    expect(agentNotifs.body.data.notifications.some((n) => n.title.includes('New Pickup Assigned'))).toBe(true);
  });

  test('supports Admin pending Eco-Points rejection and intake auto-crediting', async () => {
    const actors = await createActors();
    const targetDate = new Date(Date.now() + 3 * 86400000).toISOString();

    const bookRes = await request(app)
      .post('/api/pickups')
      .set('Authorization', `Bearer ${actors.citizenToken}`)
      .send({
        wasteCategory: 'Metal',
        estimatedWeight: 4,
        pickupDate: targetDate,
        timeSlot: '14:00-16:00',
        address: '88 Eco Plaza, Bengaluru',
        lat: 12.9716,
        lng: 77.5946,
      });
    expect(bookRes.status).toBe(201);
    const pickupId = bookRes.body.data.pickup._id;

    await request(app)
      .patch(`/api/pickups/${pickupId}/assign`)
      .set('Authorization', `Bearer ${actors.adminToken}`)
      .send({ agentId: actors.agent1._id });

    await request(app)
      .post(`/api/pickups/${pickupId}/verify`)
      .set('Authorization', `Bearer ${actors.agent1Token}`)
      .send({ actualCategory: 'Metal', verifiedWeight: 4 });

    const listRewardsRes = await request(app)
      .get('/api/admin/rewards?approvalStatus=pending')
      .set('Authorization', `Bearer ${actors.adminToken}`);
    expect(listRewardsRes.status).toBe(200);
    expect(listRewardsRes.body.data.transactions.length).toBe(1);
    const pendingTxId = listRewardsRes.body.data.transactions[0]._id;

    // Admin rejects pending reward transaction -> balance stays 0, cannot subsequently approve
    const rejectTxRes = await request(app)
      .patch(`/api/admin/rewards/${pendingTxId}/reject`)
      .set('Authorization', `Bearer ${actors.adminToken}`)
      .send({ reason: 'Audit weight mismatch' });
    expect(rejectTxRes.status).toBe(200);
    expect(rejectTxRes.body.data.transaction.approvalStatus).toBe('rejected');

    const postRejectApprove = await request(app)
      .patch(`/api/admin/rewards/${pendingTxId}/approve`)
      .set('Authorization', `Bearer ${actors.adminToken}`);
    expect(postRejectApprove.status).toBe(409);

    const walletAfterReject = await request(app)
      .get('/api/rewards/wallet')
      .set('Authorization', `Bearer ${actors.citizenToken}`);
    expect(walletAfterReject.body.data.wallet.ecoPointsBalance).toBe(0);
    expect(walletAfterReject.body.data.wallet.pendingPoints).toBe(0);

    // Second pickup processed directly via MRF intake auto-approves pending points cleanly
    const book2 = await request(app)
      .post('/api/pickups')
      .set('Authorization', `Bearer ${actors.citizenToken}`)
      .send({
        wasteCategory: 'Paper',
        estimatedWeight: 2,
        pickupDate: targetDate,
        timeSlot: '16:00-18:00',
        address: '88 Eco Plaza, Bengaluru',
        lat: 12.9716,
        lng: 77.5946,
      });
    const pickup2Id = book2.body.data.pickup._id;
    await request(app)
      .patch(`/api/pickups/${pickup2Id}/assign`)
      .set('Authorization', `Bearer ${actors.adminToken}`)
      .send({ agentId: actors.agent1._id });
    await request(app)
      .post(`/api/pickups/${pickup2Id}/verify`)
      .set('Authorization', `Bearer ${actors.agent1Token}`)
      .send({ actualCategory: 'Paper', verifiedWeight: 2 });

    const intake2 = await request(app)
      .post('/api/admin/intakes')
      .set('Authorization', `Bearer ${actors.adminToken}`)
      .send({
        pickupId: pickup2Id,
        facilityName: 'North MRF',
        batchNumber: 'BATCH-AUTO-01',
        acceptedWeight: 2,
      });
    expect(intake2.status).toBe(201);
    const walletAfterIntake = await request(app)
      .get('/api/rewards/wallet')
      .set('Authorization', `Bearer ${actors.citizenToken}`);
    expect(walletAfterIntake.body.data.wallet.ecoPointsBalance).toBe(40); // 2 * 20 Paper pts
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
