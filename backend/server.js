require('dotenv').config();
const app = require('./app');
const { connectDB } = require('./config/db');

const PORT = Number(process.env.PORT) || 5000;

async function startServer() {
  if (process.env.MONGO_URI) {
    try {
      await connectDB(process.env.MONGO_URI);
      console.log('MongoDB connected.');
    } catch (err) {
      console.warn(`MongoDB connection unavailable: ${err.message}`);
    }
  }

  return app.listen(PORT, () => {
    console.log(`MediSlot backend listening on port ${PORT}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };
