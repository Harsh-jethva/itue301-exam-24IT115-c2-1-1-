const ALLOWED_TIME_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '12:00',
  '12:30',
];

const VISIT_TYPES = ['in-person', 'video'];

const USER_ROLES = {
  PATIENT: 'patient',
  DOCTOR: 'doctor',
  ADMIN: 'admin',
};

const JWT_EXPIRY = '1h';

module.exports = {
  ALLOWED_TIME_SLOTS,
  VISIT_TYPES,
  USER_ROLES,
  JWT_EXPIRY,
};
