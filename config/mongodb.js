const mongoose = require('mongoose');

function connectMongoDB() {
  console.log('🔍 Checking MongoDB configuration...');
  console.log('Environment variables loaded:', Object.keys(process.env).filter(key => key.includes('MONGODB')));

  if (!process.env.MONGODB_URI) {
    console.error('❌ MONGODB_URI environment variable is required but not set!');
    console.error('📝 Please add to your .env file:');
    console.error('   MONGODB_URI=mongodb://localhost:27017/bulk-email-sender');
    console.error('');
    console.error('🚀 To start MongoDB locally:');
    console.error('   - Install MongoDB: sudo apt-get install mongodb (Ubuntu/Debian)');
    console.error('   - Start MongoDB: sudo systemctl start mongodb');
    console.error('   - Or use Docker: docker run -d -p 27017:27017 mongo:latest');
    throw new Error('MONGODB_URI environment variable is required.');
  }

  console.log(`🔗 Connecting to MongoDB: ${process.env.MONGODB_URI.replace(/\/\/[^:]+:[^@]+@/, '//***:***@')}`);

  // Connect to MongoDB (no deprecated options needed in v4.0.0+)
  mongoose.connect(process.env.MONGODB_URI);

  const db = mongoose.connection;

  db.on('connected', () => {
    console.log('✅ MongoDB connected successfully');
  });

  db.on('error', (err) => {
    console.error('❌ MongoDB connection error:', err.message);
    if (err.code === 'ECONNREFUSED') {
      console.error('💡 Make sure MongoDB is running locally:');
      console.error('   - Check if MongoDB is installed: mongod --version');
      console.error('   - Start MongoDB: sudo systemctl start mongodb');
      console.error('   - Or use Docker: docker run -d -p 27017:27017 mongo:latest');
    }
    console.error('Full error:', err);
  });

  db.on('disconnected', () => {
    console.log('🔌 MongoDB connection disconnected');
  });

  return db;
}

module.exports = connectMongoDB;
