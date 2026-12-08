require('dotenv').config();
const mongoose = require('mongoose');
const { connectDB } = require('../config/db');
const Doctor = require('../models/Doctor');

const SEED_DOCTORS = [
  {
    name: 'Dr. Aarav Patel',
    specialization: 'General Physician',
    consultationFee: 500,
    isAvailable: true,
  },
  {
    name: 'Dr. Meera Shah',
    specialization: 'Cardiology',
    consultationFee: 850,
    isAvailable: true,
  },
  {
    name: 'Dr. Rohan Desai',
    specialization: 'Dermatology',
    consultationFee: 650,
    isAvailable: true,
  },
  {
    name: 'Dr. Kavita Joshi',
    specialization: 'Pediatrics',
    consultationFee: 600,
    isAvailable: false,
  },
];

async function seedDoctors() {
  for (const doctor of SEED_DOCTORS) {
    await Doctor.updateOne(
      { name: doctor.name, specialization: doctor.specialization },
      { $set: doctor },
      { upsert: true, runValidators: true }
    );
  }
  return Doctor.find().sort({ name: 1 });
}

if (require.main === module) {
  (async () => {
    try {
      await connectDB();
      const doctors = await seedDoctors();
      console.log(`Seeded ${doctors.length} doctor records.`);
      await mongoose.disconnect();
      process.exit(0);
    } catch (err) {
      console.error(`Doctor seeding failed: ${err.message}`);
      await mongoose.disconnect().catch(() => {});
      process.exit(1);
    }
  })();
}

module.exports = { SEED_DOCTORS, seedDoctors };
