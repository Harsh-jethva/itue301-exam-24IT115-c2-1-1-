const mongoose = require('mongoose');
const {
  ACTIVE_APPOINTMENT_STATUSES,
  ALLOWED_TIME_SLOTS,
  APPOINTMENT_STATUSES,
  VISIT_TYPES,
} = require('../utils/constants');

const appointmentSchema = new mongoose.Schema(
  {
    appointmentNo: {
      type: String,
      required: [true, 'Appointment number is required.'],
      unique: true,
      trim: true,
    },
    patientId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Patient reference is required.'],
    },
    doctorId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Doctor',
      required: [true, 'Doctor reference is required.'],
    },
    date: {
      type: Date,
      required: [true, 'Appointment date is required.'],
    },
    timeSlot: {
      type: String,
      required: [true, 'Time slot is required.'],
      enum: {
        values: ALLOWED_TIME_SLOTS,
        message: `Time slot must be one of: ${ALLOWED_TIME_SLOTS.join(', ')}.`,
      },
    },
    visitType: {
      type: String,
      enum: {
        values: VISIT_TYPES,
        message: 'Visit type must be in-person or video.',
      },
      default: 'in-person',
    },
    fee: {
      type: Number,
      required: [true, 'Fee is required.'],
      min: [0, 'Fee cannot be negative.'],
    },
    status: {
      type: String,
      enum: {
        values: Object.values(APPOINTMENT_STATUSES),
        message: 'Invalid appointment status.',
      },
      default: APPOINTMENT_STATUSES.BOOKED,
    },
  },
  {
    timestamps: true,
  }
);

// General lookup index for doctor schedule queries
appointmentSchema.index({ doctorId: 1, date: 1, timeSlot: 1 });

// Patient appointment history index (newest first)
appointmentSchema.index({ patientId: 1, date: -1 });

// Database-enforced concurrency protection: only one active appointment per doctor/date/slot.
// Cancelled appointments are excluded so cancelled slots can be re-booked.
appointmentSchema.index(
  { doctorId: 1, date: 1, timeSlot: 1 },
  {
    name: 'unique_active_doctor_slot',
    unique: true,
    partialFilterExpression: {
      status: { $in: ACTIVE_APPOINTMENT_STATUSES },
    },
  }
);

module.exports =
  mongoose.models.Appointment || mongoose.model('Appointment', appointmentSchema);
