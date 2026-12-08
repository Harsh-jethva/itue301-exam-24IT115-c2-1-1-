const EventEmitter = require('node:events');
const { APPOINTMENT_STATUSES } = require('./constants');

const appointmentEmitter = new EventEmitter();
const scheduledReminders = new Map();

// Cap Node.js setTimeout delay (~24.8 days) to avoid 32-bit signed integer overflow
const MAX_TIMEOUT_MS = 2147483647;
const REMINDER_LEAD_TIME_MS = 30 * 60 * 1000; // 30 minutes before slot

function computeSlotTimestampMs(dateValue, timeSlot) {
  const baseDate = new Date(dateValue);
  if (Number.isNaN(baseDate.getTime()) || typeof timeSlot !== 'string') {
    return null;
  }
  const [hoursStr, minutesStr] = timeSlot.split(':');
  const hours = Number(hoursStr);
  const minutes = Number(minutesStr);
  if (!Number.isFinite(hours) || !Number.isFinite(minutes)) {
    return null;
  }

  return Date.UTC(
    baseDate.getUTCFullYear(),
    baseDate.getUTCMonth(),
    baseDate.getUTCDate(),
    hours,
    minutes,
    0,
    0
  );
}

function cancelScheduledReminder(appointmentNo) {
  const timer = scheduledReminders.get(appointmentNo);
  if (timer) {
    clearTimeout(timer);
    scheduledReminders.delete(appointmentNo);
    return true;
  }
  return false;
}

function scheduleReminder(appointment) {
  if (
    !appointment ||
    !appointment.appointmentNo ||
    appointment.status !== APPOINTMENT_STATUSES.BOOKED
  ) {
    return false;
  }

  // Prevent duplicate reminder timers for the same appointment
  if (scheduledReminders.has(appointment.appointmentNo)) {
    return false;
  }

  const slotMs = computeSlotTimestampMs(appointment.date, appointment.timeSlot);
  if (!slotMs) {
    return false;
  }

  const nowMs = Date.now();
  if (slotMs <= nowMs) {
    return false;
  }

  const delayMs = Math.min(
    Math.max(slotMs - REMINDER_LEAD_TIME_MS - nowMs, 0),
    MAX_TIMEOUT_MS
  );

  const timer = setTimeout(() => {
    scheduledReminders.delete(appointment.appointmentNo);
    console.log(
      `[REMINDER] Appointment ${appointment.appointmentNo} (${appointment.visitType}) at ${appointment.timeSlot} is upcoming.`
    );
  }, delayMs);

  if (typeof timer.unref === 'function') {
    timer.unref();
  }

  scheduledReminders.set(appointment.appointmentNo, timer);
  return true;
}

// Separate listener: appointment created -> log + schedule background reminder
appointmentEmitter.on('appointment:created', (appointment) => {
  console.log(
    `[EVENT] appointment:created ${appointment.appointmentNo} (${appointment.visitType}, ₹${appointment.fee})`
  );
  scheduleReminder(appointment);
});

// Separate listener: appointment cancelled -> log + clear pending reminder
appointmentEmitter.on('appointment:cancelled', (appointment) => {
  console.log(`[EVENT] appointment:cancelled ${appointment.appointmentNo}`);
  cancelScheduledReminder(appointment.appointmentNo);
});

// Separate listener: appointment status updated -> log + clear reminder once no longer booked
appointmentEmitter.on('appointment:statusChanged', (appointment) => {
  console.log(
    `[EVENT] appointment:statusChanged ${appointment.appointmentNo} -> ${appointment.status}`
  );
  if (appointment.status !== APPOINTMENT_STATUSES.BOOKED) {
    cancelScheduledReminder(appointment.appointmentNo);
  }
});

function clearAllReminders() {
  for (const timer of scheduledReminders.values()) {
    clearTimeout(timer);
  }
  scheduledReminders.clear();
}

function getScheduledReminderCount() {
  return scheduledReminders.size;
}

module.exports = {
  appointmentEmitter,
  scheduleReminder,
  cancelScheduledReminder,
  clearAllReminders,
  getScheduledReminderCount,
};
