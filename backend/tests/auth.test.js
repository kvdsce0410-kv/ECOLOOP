const request = require('supertest');
const bcrypt = require('bcryptjs');
const app = require('../src/app');
const User = require('../src/models/User');

describe('Authentication & Authorization Workflows', () => {
  const citizenPayload = {
    name: 'Aarav Citizen',
    email: 'citizen@test.ecoloop',
    phone: '+91 98765 00001',
    address: '12 Eco Lane, Bengaluru',
    password: 'Password123!',
    role: 'citizen',
  };

  test('allows valid citizen registration and returns JWT', async () => {
    const res = await request(app).post('/api/auth/register').send(citizenPayload);
    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.role).toBe('citizen');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(res.body.data.user.lat).toBeNull();
    expect(res.body.data.user.lng).toBeNull();
  });

  test('persists geocoded lat, lng, and placeId on registration and citizen profile update', async () => {
    const reg = await request(app)
      .post('/api/auth/register')
      .send({
        ...citizenPayload,
        email: 'geocoded@test.ecoloop',
        address: '100 Feet Rd, Indiranagar, Bengaluru, Karnataka 560038, India',
        lat: 12.9784,
        lng: 77.6408,
        placeId: 'ChIJ_ecoloop_test_place',
      });
    expect(reg.status).toBe(201);
    expect(reg.body.data.user.lat).toBeCloseTo(12.9784, 4);
    expect(reg.body.data.user.lng).toBeCloseTo(77.6408, 4);
    expect(reg.body.data.user.placeId).toBe('ChIJ_ecoloop_test_place');

    const updateRes = await request(app)
      .put('/api/citizens/profile')
      .set('Authorization', `Bearer ${reg.body.data.token}`)
      .send({
        address: 'MG Road, Bengaluru, Karnataka 560001, India',
        lat: 12.9756,
        lng: 77.6066,
        placeId: 'ChIJ_ecoloop_updated_place',
      });
    expect(updateRes.status).toBe(200);
    expect(updateRes.body.data.user.lat).toBeCloseTo(12.9756, 4);
    expect(updateRes.body.data.user.lng).toBeCloseTo(77.6066, 4);
    expect(updateRes.body.data.user.placeId).toBe('ChIJ_ecoloop_updated_place');
  });

  test('allows registration as admin when role is admin', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ ...citizenPayload, email: 'newadmin@test.ecoloop', role: 'admin' });
    expect(res.status).toBe(201);
    expect(res.body.data.user.role).toBe('admin');
  });

  test('rejects duplicate email registration with 409', async () => {
    await request(app).post('/api/auth/register').send(citizenPayload);
    const res = await request(app).post('/api/auth/register').send(citizenPayload);
    expect(res.status).toBe(409);
  });

  test('rejects invalid login credentials with 401', async () => {
    await request(app).post('/api/auth/register').send(citizenPayload);
    const res = await request(app)
      .post('/api/auth/login')
      .send({ email: citizenPayload.email, password: 'WrongPassword!' });
    expect(res.status).toBe(401);
  });

  test('blocks unauthorized access without JWT', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(401);
  });

  test('enforces role-based access control on admin and agent routes', async () => {
    const reg = await request(app).post('/api/auth/register').send(citizenPayload);
    const citizenToken = reg.body.data.token;

    const adminRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(adminRes.status).toBe(403);

    const agentRes = await request(app)
      .get('/api/agents/dashboard')
      .set('Authorization', `Bearer ${citizenToken}`);
    expect(agentRes.status).toBe(403);
  });

  test('allows seeded admin login and access to admin dashboard', async () => {
    await User.create({
      name: 'Seeded Admin',
      email: 'admin@test.ecoloop',
      phone: '+91 98000 00001',
      address: 'HQ',
      passwordHash: await bcrypt.hash('AdminPass123!', 10),
      role: 'admin',
    });

    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: 'admin@test.ecoloop', password: 'AdminPass123!' });
    expect(loginRes.status).toBe(200);

    const dashRes = await request(app)
      .get('/api/admin/dashboard')
      .set('Authorization', `Bearer ${loginRes.body.data.token}`);
    expect(dashRes.status).toBe(200);
  });
});
