const {
  getAppointmentModel,
  getDoctorModel,
} = require('../config/models');
const AppError = require('../utils/AppError');
const { appointmentEmitter } = require('../utils/appointmentEvents');
const {
  ACTIVE_APPOINTMENT_STATUSES,
  APPOINTMENT_STATUSES,
  STATUS_TRANSITIONS,
  USER_ROLES,
} = require('../utils/constants');

function requireModels() {
  const Appointment = getAppointmentModel();
  const Doctor = getDoctorModel();
  if (!Appointment || !Doctor) {
    throw new AppError(
      503,
      'Appointment/Doctor model integration pending Phase 3 database schema.'
    );
  }
  return { Appointment, Doctor };
}

function normalizeToMidnightUTC(dateStr) {
  const [year, month, day] = String(dateStr).split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day));
}

function getTodayMidnightUTC() {
  const now = new Date();
  return new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
}

function calculateServerFee(consultationFee, visitType) {
  if (visitType === 'video') {
    return Math.round(consultationFee * 0.8);
  }
  return Math.round(consultationFee);
}

function generateAppointmentNo() {
  const randomDigits = Math.floor(100 + Math.random() * 900);
  return `MS${Date.now()}${randomDigits}`;
}

async function createAppointment(req, res, next) {
  try {
    const { Appointment, Doctor } = requireModels();
    const { doctorId, doctor, date, timeSlot, visitType = 'in-person' } = req.body || {};
    const targetDoctorId = doctorId || doctor;

    if (!req.user || !req.user.id) {
      throw new AppError(401, 'Authenticated patient is required.');
    }

    const normalizedDate = normalizeToMidnightUTC(date);
    if (normalizedDate < getTodayMidnightUTC()) {
      throw new AppError(400, 'Cannot book an appointment in the past.');
    }

    const foundDoctor = await Doctor.findById(targetDoctorId);
    if (!foundDoctor) {
      throw new AppError(404, 'Doctor not found.');
    }

    if (foundDoctor.isAvailable !== true) {
      throw new AppError(400, 'Selected doctor is currently unavailable.');
    }

    const existingActive = await Appointment.findOne({
      doctorId: foundDoctor._id,
      date: normalizedDate,
      timeSlot,
      status: { $in: ACTIVE_APPOINTMENT_STATUSES },
    });

    if (existingActive) {
      throw new AppError(409, 'This doctor time slot is already booked.');
    }

    // Server-side fee calculation; client-supplied fee is always ignored
    const serverFee = calculateServerFee(foundDoctor.consultationFee, visitType);

    let savedAppointment = null;
    for (let attempt = 0; attempt < 3; attempt += 1) {
      try {
        savedAppointment = await Appointment.create({
          appointmentNo: generateAppointmentNo(),
          patientId: req.user.id,
          doctorId: foundDoctor._id,
          date: normalizedDate,
          timeSlot,
          visitType,
          fee: serverFee,
          status: APPOINTMENT_STATUSES.BOOKED,
        });
        break;
      } catch (err) {
        if (err && err.code === 11000) {
          if (err.keyPattern && err.keyPattern.appointmentNo && attempt < 2) {
            continue;
          }
          throw new AppError(409, 'This doctor time slot is already booked.');
        }
        throw err;
      }
    }

    setImmediate(() => {
      appointmentEmitter.emit('appointment:created', savedAppointment);
    });

    return res.status(201).json({
      success: true,
      message: 'Appointment booked successfully.',
      data: savedAppointment,
    });
  } catch (err) {
    return next(err);
  }
}

async function getMyAppointments(req, res, next) {
  try {
    const { Appointment } = requireModels();
    const appointments = await Appointment.find({ patientId: req.user.id })
      .sort({ date: -1, createdAt: -1 })
      .populate('doctorId', 'name specialization consultationFee isAvailable');

    return res.status(200).json({
      success: true,
      data: appointments,
    });
  } catch (err) {
    return next(err);
  }
}

async function cancelAppointment(req, res, next) {
  try {
    const { Appointment } = requireModels();
    const appointment = await Appointment.findById(req.params.id);

    if (!appointment) {
      throw new AppError(404, 'Appointment not found.');
    }

    if (
      req.user.role === USER_ROLES.PATIENT &&
      String(appointment.patientId) !== String(req.user.id)
    ) {
      throw new AppError(403, 'You can only cancel your own appointments.');
    }

    if (appointment.status !== APPOINTMENT_STATUSES.BOOKED) {
      throw new AppError(
        400,
        `Cannot cancel an appointment with status "${appointment.status}".`
      );
    }

    appointment.status = APPOINTMENT_STATUSES.CANCELLED;
    await appointment.save();

    setImmediate(() => {
      appointmentEmitter.emit('appointment:cancelled', appointment);
    });

    return res.status(200).json({
      success: true,
      message: 'Appointment cancelled successfully.',
      data: appointment,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateAppointmentStatus(req, res, next) {
  try {
    const { Appointment } = requireModels();
    const { status: nextStatus } = req.body || {};

    if (!nextStatus || typeof nextStatus !== 'string') {
      throw new AppError(400, 'Target appointment status is required.');
    }

    const appointment = await Appointment.findById(req.params.id);
    if (!appointment) {
      throw new AppError(404, 'Appointment not found.');
    }

    if (
      appointment.status === APPOINTMENT_STATUSES.COMPLETED ||
      appointment.status === APPOINTMENT_STATUSES.CANCELLED
    ) {
      throw new AppError(
        400,
        `Cannot change status of a ${appointment.status} appointment.`
      );
    }

    const expectedNext = STATUS_TRANSITIONS[appointment.status];
    if (!expectedNext || nextStatus !== expectedNext) {
      throw new AppError(
        400,
        `Invalid status transition from "${appointment.status}" to "${nextStatus}". Expected "${expectedNext}".`
      );
    }

    appointment.status = nextStatus;
    await appointment.save();

    setImmediate(() => {
      appointmentEmitter.emit('appointment:statusChanged', appointment);
    });

    return res.status(200).json({
      success: true,
      message: 'Appointment status updated successfully.',
      data: appointment,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createAppointment,
  getMyAppointments,
  cancelAppointment,
  updateAppointmentStatus,
  calculateServerFee,
  normalizeToMidnightUTC,
};
