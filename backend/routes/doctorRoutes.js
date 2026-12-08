const express = require('express');
const { listDoctors, updateDoctor } = require('../controllers/doctorController');
const authGuard = require('../middleware/authGuard');
const authorize = require('../middleware/authorize');
const { USER_ROLES } = require('../utils/constants');

const router = express.Router();

router.get('/', listDoctors);
router.patch(
  '/:id',
  authGuard,
  authorize(USER_ROLES.DOCTOR, USER_ROLES.ADMIN),
  updateDoctor
);

module.exports = router;
