const mongoose = require('mongoose');
const User = require('./models/User');
const config = require('./config');

async function seedUser() {
  try {
    // Connect to MongoDB (will use in-memory if configured)
    let mongoUri = config.mongodb.uri;
    try {
      await mongoose.connect(mongoUri);
    } catch (err) {
      const { MongoMemoryServer } = require('mongodb-memory-server');
      const mongoServer = await MongoMemoryServer.create();
      mongoUri = mongoServer.getUri();
      await mongoose.connect(mongoUri);
    }

    // Check if admin user already exists
    const existingUser = await User.findOne({ email: 'admin@example.com' });
    if (existingUser) {
      console.log('Admin user already exists');
      process.exit(0);
    }

    // Create admin user
    const adminUser = await User.create({
      name: 'Admin User',
      email: 'admin@example.com',
      password: 'password123',
      role: 'admin',
    });

    console.log('Admin user created successfully:');
    console.log('  Email: admin@example.com');
    console.log('  Password: password123');
    console.log('  Role: admin');

    // Create a regular user
    const regularUser = await User.create({
      name: 'Test User',
      email: 'user@example.com',
      password: 'password123',
      role: 'user',
    });

    console.log('\nRegular user created successfully:');
    console.log('  Email: user@example.com');
    console.log('  Password: password123');
    console.log('  Role: user');

    process.exit(0);
  } catch (error) {
    console.error('Error seeding users:', error);
    process.exit(1);
  }
}

seedUser();
