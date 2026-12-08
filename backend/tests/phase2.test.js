const { after, before, beforeEach, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'phase2_test_jwt_secret';

const app = require('../app');
const { clearRegisteredModels, registerModel } = require('../config/models');

let server;
let baseUrl;

function createInMemoryUserModel() {
  const users = [];
  return {
    schema: { paths: { passwordHash: true } },
    async findOne({ email }) {
      return users.find((u) => u.email === email) || null;
    },
    async create(doc) {
      const created = {
        _id: `507f1f77bcf86cd7994390${String(users.length + 11).padStart(2, '0')}`,
        ...doc,
      };
      users.push(created);
      return created;
    },
    _users: users,
  };
}

async function requestJson(path, options = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    ...options,
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {}),
    },
  });
  const body = await response.json();
  return { status: response.status, body };
}

before(async () => {
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  clearRegisteredModels();
  await new Promise((resolve) => server.close(resolve));
});

beforeEach(() => {
  clearRegisteredModels();
});

describe('MediSlot Phase 2 Backend Verification', () => {
  it('returns 200 on health check and logs in [METHOD] [PATH] [STATUS] [RESPONSE-TIME ms] format', async () => {
    const logs = [];
    const originalLog = console.log;
    console.log = (...args) => logs.push(args.join(' '));

    try {
      const res = await requestJson('/api/v1/health');
      assert.equal(res.status, 200);
      assert.equal(res.body.success, true);
    } finally {
      console.log = originalLog;
    }

    assert.ok(
      logs.some((line) =>
        /^\[GET\] \[\/api\/v1\/health\] \[200\] \[\d+\.\d{2} ms\]$/.test(line)
      ),
      `Expected formatted requestLogger line, got: ${JSON.stringify(logs)}`
    );
  });

  it('registers patient only (ignoring client role), hashes password, omits hash, and enforces duplicate 409', async () => {
    const UserStub = createInMemoryUserModel();
    registerModel('User', UserStub);

    const regRes = await requestJson('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Nehang Pandya',
        email: 'nehang@charusat.edu.in',
        password: 'password123',
        role: 'admin',
      }),
    });

    assert.equal(regRes.status, 201);
    assert.equal(regRes.body.success, true);
    assert.equal(regRes.body.data.user.role, 'patient');
    assert.equal(regRes.body.data.user.password, undefined);
    assert.equal(regRes.body.data.user.passwordHash, undefined);

    const stored = UserStub._users[0];
    assert.notEqual(stored.passwordHash, 'password123');
    assert.equal(await bcrypt.compare('password123', stored.passwordHash), true);

    const dupRes = await requestJson('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Nehang Pandya',
        email: 'nehang@charusat.edu.in',
        password: 'password123',
      }),
    });
    assert.equal(dupRes.status, 409);
    assert.equal(dupRes.body.success, false);
  });

  it('logs in valid user with 1h JWT containing id & role, and rejects invalid password with 401', async () => {
    const UserStub = createInMemoryUserModel();
    registerModel('User', UserStub);

    await requestJson('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Nehang Pandya',
        email: 'nehang@charusat.edu.in',
        password: 'password123',
      }),
    });

    const badLogin = await requestJson('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'nehang@charusat.edu.in',
        password: 'wrongpassword',
      }),
    });
    assert.equal(badLogin.status, 401);
    assert.equal(badLogin.body.success, false);

    const okLogin = await requestJson('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({
        email: 'nehang@charusat.edu.in',
        password: 'password123',
      }),
    });
    assert.equal(okLogin.status, 200);
    assert.equal(okLogin.body.success, true);
    assert.ok(okLogin.body.data.token);

    const decoded = jwt.verify(okLogin.body.data.token, process.env.JWT_SECRET);
    assert.equal(decoded.role, 'patient');
    assert.ok(decoded.id);
    assert.equal(decoded.exp - decoded.iat, 3600);
  });

  it('enforces authGuard (401 on missing/invalid/expired JWT) and authorize (403 on wrong role)', async () => {
    const missingTokenRes = await requestJson('/api/v1/appointments/my');
    assert.equal(missingTokenRes.status, 401);

    const invalidTokenRes = await requestJson('/api/v1/appointments/my', {
      headers: { Authorization: 'Bearer invalid.jwt.token' },
    });
    assert.equal(invalidTokenRes.status, 401);

    const expiredToken = jwt.sign(
      { id: '507f1f77bcf86cd799439011', role: 'patient' },
      process.env.JWT_SECRET,
      { expiresIn: -10 }
    );
    const expiredRes = await requestJson('/api/v1/appointments/my', {
      headers: { Authorization: `Bearer ${expiredToken}` },
    });
    assert.equal(expiredRes.status, 401);

    const patientToken = jwt.sign(
      { id: '507f1f77bcf86cd799439011', role: 'patient' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );
    const forbiddenRes = await requestJson('/api/v1/doctors/507f1f77bcf86cd799439012', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${patientToken}` },
      body: JSON.stringify({ consultationFee: 700 }),
    });
    assert.equal(forbiddenRes.status, 403);
    assert.equal(forbiddenRes.body.success, false);
  });

  it('validates appointment ObjectId, date, timeSlot, and visitType with 400 before DB logic', async () => {
    const patientToken = jwt.sign(
      { id: '507f1f77bcf86cd799439011', role: 'patient' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    const badSlotRes = await requestJson('/api/v1/appointments', {
      method: 'POST',
      headers: { Authorization: `Bearer ${patientToken}` },
      body: JSON.stringify({
        doctorId: '507f1f77bcf86cd799439012',
        date: '2026-12-15',
        timeSlot: '15:00',
        visitType: 'video',
      }),
    });
    assert.equal(badSlotRes.status, 400);

    const badIdRes = await requestJson('/api/v1/appointments/not-an-objectid/cancel', {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${patientToken}` },
    });
    assert.equal(badIdRes.status, 400);

    // Valid input passes validation and reaches Phase 3 integration point (503 when model not registered)
    registerModel('Doctor', null);
    registerModel('Appointment', null);
    const validInputRes = await requestJson('/api/v1/appointments', {
      method: 'POST',
      headers: { Authorization: `Bearer ${patientToken}` },
      body: JSON.stringify({
        doctorId: '507f1f77bcf86cd799439012',
        date: '2026-12-15',
        timeSlot: '09:30',
        visitType: 'video',
      }),
    });
    assert.equal(validInputRes.status, 503);
    assert.equal(validInputRes.body.success, false);
  });

  it('returns structured 404 without stack trace for unknown routes', async () => {
    const res = await requestJson('/api/v1/unknown-endpoint');
    assert.equal(res.status, 404);
    assert.equal(res.body.success, false);
    assert.equal(res.body.stack, undefined);
  });
});
