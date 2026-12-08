const express = require('express');
const {
  cancelAppointment,
  createAppointment,
  getMyAppointments,
  updateAppointmentStatus,
} = require('../controllers/appointmentController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const {
  validateAppointment,
  validateAppointmentId,
} = require('../middleware/validateAppointment');
const { USER_ROLES } = require('../utils/constants');

const router = express.Router();

router.post(
  '/',
  authGuard,
  authorize(USER_ROLES.PATIENT),
  validateAppointment,
  createAppointment
);

router.get(
  '/my',
  authGuard,
  authorize(USER_ROLES.PATIENT),
  getMyAppointments
);

router.patch(
  '/:id/cancel',
  authGuard,
  authorize(USER_ROLES.PATIENT, USER_ROLES.DOCTOR, USER_ROLES.ADMIN),
  validateAppointmentId,
  cancelAppointment
);

router.patch(
  '/:id/status',
  authGuard,
  authorize(USER_ROLES.DOCTOR, USER_ROLES.ADMIN),
  validateAppointmentId,
  updateAppointmentStatus
);

module.exports = router;
