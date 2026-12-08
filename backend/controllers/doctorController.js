const { getDoctorModel } = require('../config/models');
const { isValidObjectId } = require('../middleware/validateAppointment');
const AppError = require('../utils/AppError');
const {
  CACHE_KEYS,
  getCache,
  invalidateCache,
  setCache,
} = require('../utils/cache');

const ALLOWED_DOCTOR_UPDATE_FIELDS = [
  'name',
  'specialization',
  'consultationFee',
  'isAvailable',
];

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

function formatDoctor(doc) {
  return {
    id: String(doc._id),
    _id: doc._id,
    name: doc.name,
    specialization: doc.specialization,
    consultationFee: doc.consultationFee,
    isAvailable: doc.isAvailable,
  };
}

async function listDoctors(req, res, next) {
  try {
    const cachedDoctors = getCache(CACHE_KEYS.DOCTORS_LIST);
    if (cachedDoctors !== undefined) {
      return res.status(200).json({
        success: true,
        cached: true,
        data: cachedDoctors,
      });
    }

    const Doctor = requireDoctorModel();
    const doctors = await Doctor.find().sort({ name: 1 });
    const formatted = doctors.map(formatDoctor);
    setCache(CACHE_KEYS.DOCTORS_LIST, formatted);

    return res.status(200).json({
      success: true,
      cached: false,
      data: formatted,
    });
  } catch (err) {
    return next(err);
  }
}

async function updateDoctor(req, res, next) {
  try {
    if (!isValidObjectId(req.params.id)) {
      throw new AppError(400, 'Invalid doctor ObjectId.');
    }

    const Doctor = requireDoctorModel();
    const updates = {};
    for (const field of ALLOWED_DOCTOR_UPDATE_FIELDS) {
      if (Object.prototype.hasOwnProperty.call(req.body || {}, field)) {
        updates[field] = req.body[field];
      }
    }

    if (Object.keys(updates).length === 0) {
      throw new AppError(
        400,
        'No valid doctor fields provided for update.'
      );
    }

    const updated = await Doctor.findByIdAndUpdate(req.params.id, updates, {
      new: true,
      runValidators: true,
    });

    if (!updated) {
      throw new AppError(404, 'Doctor not found.');
    }

    invalidateCache(CACHE_KEYS.DOCTORS_LIST);

    return res.status(200).json({
      success: true,
      data: formatDoctor(updated),
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  listDoctors,
  updateDoctor,
};
