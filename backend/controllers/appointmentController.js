const { getAppointmentModel } = require('../config/models');
const AppError = require('../utils/AppError');

function requireAppointmentModel() {
  const Appointment = getAppointmentModel();
  if (!Appointment) {
    throw new AppError(
      503,
      'Appointment model integration pending Phase 3 database schema.'
    );
  }
  return Appointment;
}

async function createAppointment(req, res, next) {
  try {
    requireAppointmentModel();
    throw new AppError(
      501,
      'Appointment booking business logic pending Phase 3 implementation.'
    );
  } catch (err) {
    return next(err);
  }
}

async function getMyAppointments(req, res, next) {
  try {
    const Appointment = requireAppointmentModel();
    const appointments = await Appointment.find({ patient: req.user.id });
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
    requireAppointmentModel();
    throw new AppError(
      501,
      'Appointment cancellation business logic pending Phase 3 implementation.'
    );
  } catch (err) {
    return next(err);
  }
}

async function updateAppointmentStatus(req, res, next) {
  try {
    requireAppointmentModel();
    throw new AppError(
      501,
      'Appointment status update business logic pending Phase 3 implementation.'
    );
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  createAppointment,
  getMyAppointments,
  cancelAppointment,
  updateAppointmentStatus,
};
