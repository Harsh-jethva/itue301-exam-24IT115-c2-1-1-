const mongoose = require('mongoose');

async function connectDB(uri = process.env.MONGO_URI) {
  if (!uri) {
    throw new Error('MONGO_URI is not configured in environment variables.');
  }

  await mongoose.connect(uri);
  return mongoose.connection;
}

module.exports = { connectDB };
