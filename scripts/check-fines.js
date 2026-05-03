/**
 * Diagnostic script to check what fines exist in the database
 * Usage: node scripts/check-fines.js
 */

require('dotenv').config({ path: '.env.local' });
const mongoose = require('mongoose');

const MONGODB_URI = process.env.MONGODB_URI;

if (!MONGODB_URI) {
  console.error('❌ ERROR: MONGODB_URI not found in .env.local');
  process.exit(1);
}

// Define Fine schema inline
const fineSchema = new mongoose.Schema({
  nic: String,
  driver_name: String,
  phone: String,
  vehicle_number: String,
  violation_code: String,
  violation_name: String,
  fine_amount: Number,
  status: String,
  recorded_at: Date,
  officer_id: mongoose.Schema.Types.ObjectId,
}, { timestamps: true });

const Fine = mongoose.model('Fine', fineSchema);

async function checkFines() {
  try {
    console.log('🔗 Connecting to MongoDB...');
    await mongoose.connect(MONGODB_URI);
    console.log('✅ Connected to MongoDB');

    // Get total count
    const totalCount = await Fine.countDocuments();
    console.log(`\n📊 Total Fines in Database: ${totalCount}`);

    if (totalCount === 0) {
      console.log('⚠️ No fines found. You need to create some test data first.');
      console.log('\n📝 To add test data, use the Add Fine feature in the admin panel.');
      await mongoose.disconnect();
      return;
    }

    // Get all fines
    const fines = await Fine.find().limit(10).sort({ recorded_at: -1 });
    
    console.log(`\n📋 First ${Math.min(10, fines.length)} Fines:`);
    console.log('─'.repeat(100));

    fines.forEach((fine, index) => {
      console.log(`\n${index + 1}. Fine Record:`);
      console.log(`   NIC: ${fine.nic}`);
      console.log(`   Driver: ${fine.driver_name}`);
      console.log(`   Phone: ${fine.phone}`);
      console.log(`   Vehicle: ${fine.vehicle_number}`);
      console.log(`   Violation: ${fine.violation_name} (${fine.violation_code})`);
      console.log(`   Amount: ${fine.fine_amount}`);
      console.log(`   Status: ${fine.status}`);
      console.log(`   Date: ${fine.recorded_at}`);
    });

    // Get unique NICs
    const uniqueNICs = await Fine.distinct('nic');
    console.log(`\n🔍 Unique NICs in Database:`);
    uniqueNICs.slice(0, 10).forEach((nic) => {
      console.log(`   - ${nic}`);
    });
    console.log(`   ... and ${Math.max(0, uniqueNICs.length - 10)} more`);

    // Test search
    if (uniqueNICs.length > 0) {
      const testNIC = uniqueNICs[0];
      console.log(`\n🧪 Test Search (NIC: "${testNIC}"):`);
      const results = await Fine.find({ nic: { $regex: testNIC, $options: 'i' } });
      console.log(`   Found: ${results.length} records`);
    }

    console.log('\n✅ Check Complete');
  } catch (error) {
    console.error('❌ Error:', error.message);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

checkFines();
