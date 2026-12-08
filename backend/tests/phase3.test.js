const { after, before, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const jwt = require('jsonwebtoken');

require('dotenv').config();

const User = require('../models/User');
const Doctor = require('../models/Doctor');
const Appointment = require('../models/Appointment');
const {
  calculateServerFee,
  normalizeToMidnightUTC,
} = require('../controllers/appointmentController');
const { globalErrorHandler } = require('../middleware/errorHandler');
const AppError = require('../utils/AppError');
const app = require('../app');
const { SEED_DOCTORS, seedDoctors } = require('../scripts/seedDoctors');

let atlasConnected = false;
let atlasError = null;
let server;
let baseUrl;

function createMockRes() {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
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
  if (!process.env.JWT_SECRET) {
    process.env.JWT_SECRET = 'phase3_test_jwt_secret';
  }

  if (process.env.MONGO_URI) {
    try {
      await mongoose.connect(process.env.MONGO_URI, {
        dbName: 'medislot_test',
        serverSelectionTimeoutMS: 3000,
      });
      await mongoose.connection.db.admin().ping();
      await Appointment.syncIndexes();
      atlasConnected = true;
    } catch (err) {
      atlasError = err.message;
      await mongoose.disconnect().catch(() => {});
    }
  } else {
    atlasError = 'MONGO_URI not configured';
  }

  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  if (atlasConnected) {
    await Appointment.deleteMany({}).catch(() => {});
    await Doctor.deleteMany({}).catch(() => {});
    await User.deleteMany({}).catch(() => {});
    await mongoose.disconnect().catch(() => {});
  }
  await new Promise((resolve) => server.close(resolve));
});

describe('MediSlot Phase 3 — Schemas, Indexes & Business Rules (Offline-Capable)', () => {
  it('validates User schema fields, lowercase email, 10-digit phone, and password select:false', () => {
    assert.equal(User.schema.path('password').options.select, false);

    const validUser = new User({
      name: 'Nehang Pandya',
      email: 'NEHANG@CHARUSAT.EDU.IN',
      password: 'hashed_password_value',
      phone: '9876543210',
    });
    assert.equal(validUser.validateSync(), undefined);
    assert.equal(validUser.email, 'nehang@charusat.edu.in');
    assert.equal(validUser.role, 'patient');

    const badPhoneUser = new User({
      name: 'Nehang Pandya',
      email: 'nehang@charusat.edu.in',
      password: 'hashed_password_value',
      phone: '12345',
    });
    const err = badPhoneUser.validateSync();
    assert.ok(err && err.errors.phone);
  });

  it('validates Doctor schema fee bounds (100-5000) and default availability', () => {
    const validDoc = new Doctor({
      name: 'Dr. Aarav Patel',
      specialization: 'General Physician',
      consultationFee: 500,
    });
    assert.equal(validDoc.validateSync(), undefined);
    assert.equal(validDoc.isAvailable, true);

    const lowFeeDoc = new Doctor({
      name: 'Dr. Low',
      specialization: 'General',
      consultationFee: 50,
    });
    assert.ok(lowFeeDoc.validateSync().errors.consultationFee);

    const highFeeDoc = new Doctor({
      name: 'Dr. High',
      specialization: 'General',
      consultationFee: 6000,
    });
    assert.ok(highFeeDoc.validateSync().errors.consultationFee);
  });

  it('validates Appointment schema fields and required indexes including active-slot partial unique index', () => {
    const validAppt = new Appointment({
      appointmentNo: 'MS1700000000123',
      patientId: new mongoose.Types.ObjectId(),
      doctorId: new mongoose.Types.ObjectId(),
      date: normalizeToMidnightUTC('2026-12-20'),
      timeSlot: '09:30',
      visitType: 'video',
      fee: 400,
    });
    assert.equal(validAppt.validateSync(), undefined);
    assert.equal(validAppt.status, 'booked');

    const badSlotAppt = new Appointment({
      appointmentNo: 'MS1700000000124',
      patientId: new mongoose.Types.ObjectId(),
      doctorId: new mongoose.Types.ObjectId(),
      date: normalizeToMidnightUTC('2026-12-20'),
      timeSlot: '14:00',
      visitType: 'in-person',
      fee: 500,
    });
    assert.ok(badSlotAppt.validateSync().errors.timeSlot);

    const indexes = Appointment.schema.indexes();
    const hasDoctorSlotIndex = indexes.some(
      ([fields, opts]) =>
        fields.doctorId === 1 &&
        fields.date === 1 &&
        fields.timeSlot === 1 &&
        !opts.unique
    );
    const hasPatientDateIndex = indexes.some(
      ([fields]) => fields.patientId === 1 && fields.date === -1
    );
    const hasPartialUniqueIndex = indexes.some(
      ([fields, opts]) =>
        fields.doctorId === 1 &&
        fields.date === 1 &&
        fields.timeSlot === 1 &&
        opts.unique === true &&
        opts.partialFilterExpression &&
        Array.isArray(opts.partialFilterExpression.status.$in)
    );

    assert.equal(hasDoctorSlotIndex, true);
    assert.equal(hasPatientDateIndex, true);
    assert.equal(hasPartialUniqueIndex, true);
  });

  it('calculates server-side fees accurately and normalizes dates to midnight UTC', () => {
    assert.equal(calculateServerFee(500, 'in-person'), 500);
    assert.equal(calculateServerFee(500, 'video'), 400);
    assert.equal(calculateServerFee(849, 'video'), 679);

    const normalized = normalizeToMidnightUTC('2026-12-25');
    assert.equal(normalized.toISOString(), '2026-12-25T00:00:00.000Z');
  });

  it('handles Mongoose ValidationError (400), CastError (400), 11000 (409), 404, 401, 403, and 500 cleanly', () => {
    const req = {};

    const valRes = createMockRes();
    const valErr = new mongoose.Error.ValidationError();
    valErr.message = 'Validation failed';
    globalErrorHandler(valErr, req, valRes, () => {});
    assert.equal(valRes.statusCode, 400);
    assert.equal(valRes.body.success, false);

    const castRes = createMockRes();
    const castErr = new mongoose.Error.CastError('ObjectId', 'bad-id', '_id');
    globalErrorHandler(castErr, req, castRes, () => {});
    assert.equal(castRes.statusCode, 400);

    const dupRes = createMockRes();
    globalErrorHandler({ code: 11000, message: 'E11000 duplicate key' }, req, dupRes, () => {});
    assert.equal(dupRes.statusCode, 409);

    const notFoundRes = createMockRes();
    globalErrorHandler(new AppError(404, 'Not found'), req, notFoundRes, () => {});
    assert.equal(notFoundRes.statusCode, 404);

    const unauthRes = createMockRes();
    globalErrorHandler(new AppError(401, 'Unauthorized'), req, unauthRes, () => {});
    assert.equal(unauthRes.statusCode, 401);

    const forbiddenRes = createMockRes();
    globalErrorHandler(new AppError(403, 'Forbidden'), req, forbiddenRes, () => {});
    assert.equal(forbiddenRes.statusCode, 403);

    const serverErrRes = createMockRes();
    globalErrorHandler(new Error('Sensitive DB detail'), req, serverErrRes, () => {});
    assert.equal(serverErrRes.statusCode, 500);
    assert.equal(serverErrRes.body.message, 'Internal server error.');
    assert.equal(serverErrRes.body.stack, undefined);
  });
});

describe('MediSlot Phase 3 — Live MongoDB Atlas Integration & Concurrency', () => {
  it('verifies seeding, auth persistence, booking, concurrency, cancellation, and status transitions on Atlas', async (t) => {
    if (!atlasConnected) {
      t.skip(`MongoDB Atlas connection unavailable: ${atlasError}`);
      return;
    }

    await Appointment.deleteMany({});
    await Doctor.deleteMany({});
    await User.deleteMany({});

    // 1. Seed doctors idempotently
    await seedDoctors();
    const seededAgain = await seedDoctors();
    assert.equal(seededAgain.length, SEED_DOCTORS.length);
    assert.ok(seededAgain.some((d) => d.isAvailable === false));

    const availableDoctor = seededAgain.find((d) => d.isAvailable === true);
    const unavailableDoctor = seededAgain.find((d) => d.isAvailable === false);

    // 2. Register and login two patients
    const reg1 = await requestJson('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Patient One',
        email: 'p1@charusat.edu.in',
        password: 'password123',
        phone: '9876543210',
        role: 'admin',
      }),
    });
    assert.equal(reg1.status, 201);
    assert.equal(reg1.body.data.user.role, 'patient');

    const reg2 = await requestJson('/api/v1/auth/register', {
      method: 'POST',
      body: JSON.stringify({
        name: 'Patient Two',
        email: 'p2@charusat.edu.in',
        password: 'password123',
        phone: '9876543211',
      }),
    });
    assert.equal(reg2.status, 201);

    const login1 = await requestJson('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'p1@charusat.edu.in', password: 'password123' }),
    });
    const login2 = await requestJson('/api/v1/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email: 'p2@charusat.edu.in', password: 'password123' }),
    });
    assert.equal(login1.status, 200);
    assert.equal(login2.status, 200);

    const token1 = login1.body.data.token;
    const token2 = login2.body.data.token;

    // 3. Reject unavailable doctor & past date
    const futureDate = '2027-01-15';
    const unavailRes = await requestJson('/api/v1/appointments', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        doctorId: String(unavailableDoctor._id),
        date: futureDate,
        timeSlot: '09:00',
        visitType: 'in-person',
      }),
    });
    assert.equal(unavailRes.status, 400);

    const pastRes = await requestJson('/api/v1/appointments', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token1}` },
      body: JSON.stringify({
        doctorId: String(availableDoctor._id),
        date: '2020-01-01',
        timeSlot: '09:00',
        visitType: 'in-person',
      }),
    });
    assert.equal(pastRes.status, 400);

    // 4. Simultaneous concurrent booking test on same doctor/date/slot
    const [concurrentA, concurrentB] = await Promise.all([
      requestJson('/api/v1/appointments', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token1}` },
        body: JSON.stringify({
          doctorId: String(availableDoctor._id),
          date: futureDate,
          timeSlot: '10:00',
          visitType: 'video',
          fee: 1, // should be ignored
        }),
      }),
      requestJson('/api/v1/appointments', {
        method: 'POST',
        headers: { Authorization: `Bearer ${token2}` },
        body: JSON.stringify({
          doctorId: String(availableDoctor._id),
          date: futureDate,
          timeSlot: '10:00',
          visitType: 'video',
        }),
      }),
    ]);

    const statuses = [concurrentA.status, concurrentB.status].sort((a, b) => a - b);
    assert.deepEqual(statuses, [201, 409]);

    const winnerRes = concurrentA.status === 201 ? concurrentA : concurrentB;
    const winnerToken = concurrentA.status === 201 ? token1 : token2;
    const otherToken = concurrentA.status === 201 ? token2 : token1;
    const apptId = winnerRes.body.data._id;

    assert.equal(
      winnerRes.body.data.fee,
      Math.round(availableDoctor.consultationFee * 0.8)
    );

    // 5. MyAppointments populated doctor info
    const myRes = await requestJson('/api/v1/appointments/my', {
      headers: { Authorization: `Bearer ${winnerToken}` },
    });
    assert.equal(myRes.status, 200);
    assert.equal(myRes.body.data.length, 1);
    assert.equal(myRes.body.data[0].doctorId.name, availableDoctor.name);

    // 6. Ownership enforcement on cancel + cancel + slot reuse
    const otherCancel = await requestJson(`/api/v1/appointments/${apptId}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${otherToken}` },
    });
    assert.equal(otherCancel.status, 403);

    const ownCancel = await requestJson(`/api/v1/appointments/${apptId}/cancel`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${winnerToken}` },
    });
    assert.equal(ownCancel.status, 200);
    assert.equal(ownCancel.body.data.status, 'cancelled');

    const rebookRes = await requestJson('/api/v1/appointments', {
      method: 'POST',
      headers: { Authorization: `Bearer ${otherToken}` },
      body: JSON.stringify({
        doctorId: String(availableDoctor._id),
        date: futureDate,
        timeSlot: '10:00',
        visitType: 'in-person',
      }),
    });
    assert.equal(rebookRes.status, 201);
    const rebookId = rebookRes.body.data._id;

    // 7. Doctor status transitions
    const doctorToken = jwt.sign(
      { id: new mongoose.Types.ObjectId().toString(), role: 'doctor' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    const skippedRes = await requestJson(`/api/v1/appointments/${rebookId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${doctorToken}` },
      body: JSON.stringify({ status: 'completed' }),
    });
    assert.equal(skippedRes.status, 400);

    for (const nextStatus of ['checked-in', 'in-consultation', 'completed']) {
      const stepRes = await requestJson(`/api/v1/appointments/${rebookId}/status`, {
        method: 'PATCH',
        headers: { Authorization: `Bearer ${doctorToken}` },
        body: JSON.stringify({ status: nextStatus }),
      });
      assert.equal(stepRes.status, 200);
      assert.equal(stepRes.body.data.status, nextStatus);
    }

    const afterComplete = await requestJson(`/api/v1/appointments/${rebookId}/status`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${doctorToken}` },
      body: JSON.stringify({ status: 'in-consultation' }),
    });
    assert.equal(afterComplete.status, 400);
  });
});
