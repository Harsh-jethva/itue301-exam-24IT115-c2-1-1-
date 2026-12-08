const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { getUserModel } = require('../config/models');
const AppError = require('../utils/AppError');
const { JWT_EXPIRY, USER_ROLES } = require('../utils/constants');

function sanitizeUser(userDoc) {
  const id = userDoc._id ? String(userDoc._id) : String(userDoc.id);
  return {
    id,
    name: userDoc.name,
    email: userDoc.email,
    role: userDoc.role,
  };
}

async function findUserByEmail(User, email) {
  const query = User.findOne({ email });
  if (query && typeof query.select === 'function') {
    return query.select('+password +passwordHash');
  }
  return query;
}

async function register(req, res, next) {
  try {
    const { name, email, password, phone } = req.body || {};

    if (!name || typeof name !== 'string' || !name.trim()) {
      throw new AppError(400, 'Name is required.');
    }

    if (!email || typeof email !== 'string' || !email.includes('@')) {
      throw new AppError(400, 'Valid email is required.');
    }

    if (!password || typeof password !== 'string' || password.length < 6) {
      throw new AppError(400, 'Password must be at least 6 characters.');
    }

    const User = getUserModel();
    if (!User) {
      throw new AppError(
        503,
        'User model integration pending Phase 3 database schema.'
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const existing = await User.findOne({ email: normalizedEmail });
    if (existing) {
      throw new AppError(409, 'An account with this email already exists.');
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const usesPasswordHashField = Boolean(User.schema?.paths?.passwordHash);

    const payload = {
      name: name.trim(),
      email: normalizedEmail,
      ...(phone !== undefined ? { phone: String(phone).trim() } : {}),
      // Always enforce patient role on self-registration; ignore client-supplied role
      role: USER_ROLES.PATIENT,
      ...(usesPasswordHashField
        ? { passwordHash: hashedPassword }
        : { password: hashedPassword }),
    };

    const createdUser = await User.create(payload);

    return res.status(201).json({
      success: true,
      message: 'Patient registered successfully.',
      data: {
        user: sanitizeUser(createdUser),
      },
    });
  } catch (err) {
    return next(err);
  }
}

async function login(req, res, next) {
  try {
    const { email, password } = req.body || {};

    if (!email || typeof email !== 'string' || !password || typeof password !== 'string') {
      throw new AppError(400, 'Email and password are required.');
    }

    const User = getUserModel();
    if (!User) {
      throw new AppError(
        503,
        'User model integration pending Phase 3 database schema.'
      );
    }

    const normalizedEmail = email.trim().toLowerCase();
    const user = await findUserByEmail(User, normalizedEmail);

    const storedHash = user ? user.passwordHash || user.password : null;
    if (!user || !storedHash) {
      throw new AppError(401, 'Invalid email or password.');
    }

    const isMatch = await bcrypt.compare(password, storedHash);
    if (!isMatch) {
      throw new AppError(401, 'Invalid email or password.');
    }

    const secret = process.env.JWT_SECRET;
    if (!secret) {
      throw new AppError(500, 'Server authentication configuration error.');
    }

    const userId = user._id ? String(user._id) : String(user.id);
    const token = jwt.sign(
      { id: userId, role: user.role },
      secret,
      { expiresIn: JWT_EXPIRY }
    );

    return res.status(200).json({
      success: true,
      message: 'Login successful.',
      data: {
        token,
        user: sanitizeUser(user),
      },
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  register,
  login,
};
