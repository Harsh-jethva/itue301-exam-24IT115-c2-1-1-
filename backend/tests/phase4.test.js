const { after, before, beforeEach, describe, it } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'phase4_test_jwt_secret';

const app = require('../app');
const { clearRegisteredModels, registerModel } = require('../config/models');
const { flushCache, getCacheStats } = require('../utils/cache');
const {
  appointmentEmitter,
  cancelScheduledReminder,
  clearAllReminders,
  getScheduledReminderCount,
  scheduleReminder,
} = require('../utils/appointmentEvents');

let server;
let baseUrl;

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
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
  clearAllReminders();
  flushCache();
  clearRegisteredModels();
  await new Promise((resolve) => server.close(resolve));
});

beforeEach(() => {
  clearAllReminders();
  flushCache();
  clearRegisteredModels();
});

describe('MediSlot Phase 4 — Node-Cache & EventEmitter Reminders', () => {
  it('caches GET /api/v1/doctors (miss -> hit) and invalidates cache on PATCH /api/v1/doctors/:id', async () => {
    let dbQueryCount = 0;
    const doctorDoc = {
      _id: '507f1f77bcf86cd799439011',
      name: 'Dr. Aarav Patel',
      specialization: 'General Physician',
      consultationFee: 500,
      isAvailable: true,
    };

    registerModel('Doctor', {
      find() {
        dbQueryCount += 1;
        return {
          async sort() {
            return [doctorDoc];
          },
        };
      },
      async findByIdAndUpdate(id, updates) {
        Object.assign(doctorDoc, updates);
        return doctorDoc;
      },
    });

    const first = await requestJson('/api/v1/doctors');
    assert.equal(first.status, 200);
    assert.equal(first.body.cached, false);
    assert.equal(dbQueryCount, 1);

    const second = await requestJson('/api/v1/doctors');
    assert.equal(second.status, 200);
    assert.equal(second.body.cached, true);
    assert.equal(dbQueryCount, 1);

    const statsAfterHit = getCacheStats();
    assert.equal(statsAfterHit.misses, 1);
    assert.equal(statsAfterHit.hits, 1);

    const doctorToken = jwt.sign(
      { id: '507f1f77bcf86cd799439099', role: 'doctor' },
      process.env.JWT_SECRET,
      { expiresIn: '1h' }
    );

    const patchRes = await requestJson(`/api/v1/doctors/${doctorDoc._id}`, {
      method: 'PATCH',
      headers: { Authorization: `Bearer ${doctorToken}` },
      body: JSON.stringify({ isAvailable: false }),
    });
    assert.equal(patchRes.status, 200);
    assert.equal(patchRes.body.data.isAvailable, false);

    // Cache must be invalidated so next GET fetches updated DB state
    const third = await requestJson('/api/v1/doctors');
    assert.equal(third.status, 200);
    assert.equal(third.body.cached, false);
    assert.equal(dbQueryCount, 2);
    assert.equal(third.body.data[0].isAvailable, false);
  });

  it('schedules reminders once for eligible booked appointments and cleans up on cancel/status change', () => {
    const futureAppointment = {
      appointmentNo: 'MS-REM-101',
      date: '2027-06-15T00:00:00.000Z',
      timeSlot: '10:00',
      visitType: 'video',
      fee: 400,
      status: 'booked',
    };

    assert.equal(scheduleReminder(futureAppointment), true);
    assert.equal(getScheduledReminderCount(), 1);

    // Duplicate scheduling is prevented
    assert.equal(scheduleReminder(futureAppointment), false);
    assert.equal(getScheduledReminderCount(), 1);

    // Past or non-booked appointments are ineligible
    assert.equal(
      scheduleReminder({
        ...futureAppointment,
        appointmentNo: 'MS-REM-102',
        status: 'cancelled',
      }),
      false
    );
    assert.equal(getScheduledReminderCount(), 1);

    // Emitting cancellation clears reminder
    appointmentEmitter.emit('appointment:cancelled', futureAppointment);
    assert.equal(getScheduledReminderCount(), 0);

    // Re-schedule and test statusChanged cleanup
    assert.equal(scheduleReminder(futureAppointment), true);
    assert.equal(getScheduledReminderCount(), 1);
    appointmentEmitter.emit('appointment:statusChanged', {
      ...futureAppointment,
      status: 'checked-in',
    });
    assert.equal(getScheduledReminderCount(), 0);
    assert.equal(cancelScheduledReminder('MS-REM-101'), false);
  });
});
