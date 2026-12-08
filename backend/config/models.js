const path = require('path');
const mongoose = require('mongoose');

const registeredModels = {};

/**
 * Resolve a model for Phase 2 -> Phase 3 integration without duplicating schemas.
 * Resolution order:
 * 1. Explicitly registered/injected model (e.g. from Phase 3 bootstrap or tests)
 * 2. Mongoose compiled model (mongoose.models[name])
 * 3. Phase 3 model module at ../models/<name>.js if present
 */
function resolveModel(name) {
  if (Object.prototype.hasOwnProperty.call(registeredModels, name)) {
    return registeredModels[name];
  }

  if (mongoose.models && mongoose.models[name]) {
    return mongoose.models[name];
  }

  try {
    // eslint-disable-next-line import/no-dynamic-require, global-require
    const loaded = require(path.join(__dirname, '..', 'models', `${name}.js`));
    return loaded && loaded.default ? loaded.default : loaded;
  } catch (err) {
    if (err.code === 'MODULE_NOT_FOUND') {
      return null;
    }
    throw err;
  }
}

function registerModel(name, model) {
  registeredModels[name] = model;
}

function clearRegisteredModels() {
  Object.keys(registeredModels).forEach((key) => {
    delete registeredModels[key];
  });
}

module.exports = {
  getUserModel: () => resolveModel('User'),
  getDoctorModel: () => resolveModel('Doctor'),
  getAppointmentModel: () => resolveModel('Appointment'),
  registerModel,
  clearRegisteredModels,
};
