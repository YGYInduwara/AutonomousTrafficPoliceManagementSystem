/**
 * Admin Seed Script
 * Run: node scripts/seed-admin.js
 * 
 * This script creates an initial admin account in MongoDB
 * All models and utilities are defined inline (no imports)
 */

const mongoose = require('mongoose');
const bcryptjs = require('bcryptjs');
require('dotenv').config({ path: '.env.local' });

// ============================================================================
// MONGODB CONNECTION
// ============================================================================

const MONGODB_URI = process.env.MONGODB_URI || 'mongodb+srv://tbandara295:12345@cluster0.lxxbaar.mongodb.net/ATPMS?appName=Cluster0';

async function connectDB() {
  try {
    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
    });
    console.log('✅ MongoDB connected successfully');
    return mongoose.connection;
  } catch (error) {
    console.error('❌ MongoDB connection failed:', error.message);
    throw error;
  }
}

// ============================================================================
// USER MODEL (Inline Definition)
// ============================================================================

const userSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Please provide a name'],
      trim: true,
    },
    email: {
      type: String,
      required: [true, 'Please provide an email'],
      unique: true,
      lowercase: true,
      match: [/^\w+([\.-]?\w+)*@\w+([\.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email'],
    },
    password: {
      type: String,
      required: [true, 'Please provide a password'],
      minlength: 6,
      select: false,
    },
    phone: {
      type: String,
      trim: true,
    },
    nic: {
      type: String,
      trim: true,
    },
    role: {
      type: String,
      enum: ['user', 'police', 'admin'],
      default: 'user',
      required: true,
    },
  },
  {
    timestamps: true,
  }
);

const User = mongoose.model('User', userSchema);

// ============================================================================
// PASSWORD HASHING (Inline Implementation)
// ============================================================================

async function hashPassword(password) {
  const salt = await bcryptjs.genSalt(10);
  return bcryptjs.hash(password, salt);
}

// ============================================================================
// ADMIN CREATION FUNCTION
// ============================================================================

async function createAdminUser(adminData) {
  const {
    name = 'Admin User',
    email = 'admin@atpms.lk',
    password = 'admin123',
    phone = '+94712345678',
  } = adminData;

  try {
    console.log('\n📝 Creating admin account...');
    console.log(`   Name: ${name}`);
    console.log(`   Email: ${email}`);
    console.log(`   Role: admin`);

    // Check if admin already exists
    const existingAdmin = await User.findOne({ email: email.toLowerCase() });
    if (existingAdmin) {
      console.warn(`⚠️  Admin with email "${email}" already exists`);
      console.log(`   Updating password instead...`);
      
      const hashedPassword = await hashPassword(password);
      existingAdmin.password = hashedPassword;
      await existingAdmin.save();
      
      console.log('✅ Admin password updated successfully');
      return existingAdmin;
    }

    // Hash password
    console.log('   🔐 Hashing password...');
    const hashedPassword = await hashPassword(password);

    // Create admin user
    const adminUser = new User({
      name,
      email: email.toLowerCase(),
      password: hashedPassword,
      phone,
      role: 'admin',
      status: 'active',
    });

    await adminUser.save();

    console.log('\n✅ Admin user created successfully!');
    console.log('\n📋 Login Credentials:');
    console.log(`   Email: ${email}`);
    console.log(`   Password: ${password}`);
    console.log(`   Role: admin`);
    console.log('\n💡 Next Steps:');
    console.log('   1. Go to http://localhost:3000/login');
    console.log('   2. Enter the credentials above');
    console.log('   3. You will be redirected to /admin/dashboard');
    console.log('   4. Use the admin panel to create police officers\n');

    return adminUser;
  } catch (error) {
    console.error('❌ Failed to create admin user:', error.message);
    throw error;
  }
}

// ============================================================================
// BATCH SEED FUNCTION (Optional: Create multiple test users)
// ============================================================================

async function seedTestUsers() {
  try {
    console.log('\n🌱 Seeding test users...');

    const testUsers = [
      {
        name: 'Test Citizen',
        email: 'citizen@example.com',
        password: 'Citizen123',
        role: 'user',
        phone: '+94712345678',
      },
      {
        name: 'Test Police Officer',
        email: 'police@example.com',
        password: 'Police123',
        role: 'police',
        phone: '+94787654321',
      },
    ];

    for (const userData of testUsers) {
      const existingUser = await User.findOne({ email: userData.email });
      
      if (existingUser) {
        console.log(`⏭️  ${userData.email} already exists, skipping...`);
        continue;
      }

      const hashedPassword = await hashPassword(userData.password);
      const user = new User({
        ...userData,
        password: hashedPassword,
      });

      await user.save();
      console.log(`✅ Created ${userData.role}: ${userData.email}`);
    }

    console.log('\n📋 Test Credentials:');
    testUsers.forEach((user) => {
      console.log(`\n   ${user.role.toUpperCase()}`);
      console.log(`   Email: ${user.email}`);
      console.log(`   Password: ${user.password}`);
    });
  } catch (error) {
    console.error('❌ Failed to seed test users:', error.message);
    throw error;
  }
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================

async function main() {
  try {
    console.log('\n╔════════════════════════════════════════╗');
    console.log('║     ATPMS Admin Seed Script              ║');
    console.log('╚════════════════════════════════════════╝\n');

    // Connect to database
    await connectDB();

    // Create admin user
    await createAdminUser({
      name: 'Admin User',
      email: 'admin@atpms.lk',
      password: 'admin123',
      phone: '+94712345678',
    });

    // Optionally seed test users (uncomment to enable)
    const seedTestData = process.argv.includes('--with-test-data');
    if (seedTestData) {
      await seedTestUsers();
    } else {
      console.log('\n💡 Tip: Run with --with-test-data to create test users');
      console.log('   Example: node scripts/seed-admin.js --with-test-data\n');
    }

    console.log('╔════════════════════════════════════════╗');
    console.log('║     ✅ Seeding Complete                ║');
    console.log('╚════════════════════════════════════════╝\n');

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Seeding failed:', error.message);
    process.exit(1);
  }
}

// Run script
main();
