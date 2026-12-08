const { getDoctorModel } = require('../config/models');
const AppError = require('../utils/AppError');

function requireDoctorModel() {
  const Doctor = getDoctorModel();
  if (!Doctor) {
    throw new AppError(
      503,
      'Doctor model integration pending Phase 3 database schema.'
    );
  }
  return Doctor;
}

async function listDoctors(req, res, next) {
  try {
    const Doctor = requireDoctorModel();
    const doctors = await Doctor.find();
    return res.status(200).json({
      success: true,
      data: doctors,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateDoctor(req, res, next) {
  try {
    const Doctor = requireDoctorModel();
    const updated = await Doctor.findByIdAndUpdate(req.params.id, req.body, {
      new: true,
      runValidators: true,
    });

    if (!updated) {
      throw new AppError(404, 'Doctor not found.');
    }

    return res.status(200).json({
      success: true,
      data: updated,
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listDoctors,
  updateDoctor,
};
