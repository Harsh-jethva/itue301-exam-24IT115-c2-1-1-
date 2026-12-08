const mongoose = require('mongoose');
const { ALLOWED_TIME_SLOTS, VISIT_TYPES } = require('../utils/constants');

function isValidObjectId(value) {
  return typeof value === 'string' && mongoose.Types.ObjectId.isValid(value);
}

function isValidDateString(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }
  const [year, month, day] = value.split('-').map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

function validateAppointmentId(req, res, next) {
  const { id } = req.params;
  if (!isValidObjectId(id)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid appointment ObjectId.',
    });
  }
  return next();
}

function validateAppointment(req, res, next) {
  const { doctorId, doctor, date, timeSlot, visitType } = req.body || {};
  const targetDoctorId = doctorId || doctor;

  if (!isValidObjectId(targetDoctorId)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid or missing doctor ObjectId.',
    });
  }

  if (!isValidDateString(date)) {
    return res.status(400).json({
      success: false,
      message: 'Invalid date. Expected YYYY-MM-DD format.',
    });
  }

  if (!ALLOWED_TIME_SLOTS.includes(timeSlot)) {
    return res.status(400).json({
      success: false,
      message: `Invalid timeSlot. Allowed slots: ${ALLOWED_TIME_SLOTS.join(', ')}.`,
    });
  }

  if (!VISIT_TYPES.includes(visitType)) {
    return res.status(400).json({
      success: false,
      message: `Invalid visitType. Allowed values: ${VISIT_TYPES.join(', ')}.`,
    });
  }

  return next();
}

module.exports = {
  validateAppointment,
  validateAppointmentId,
  isValidObjectId,
  isValidDateString,
};
