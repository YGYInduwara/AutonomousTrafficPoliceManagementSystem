/**
 * Script to verify analytics data in the database
 * Run: npx ts-node scripts/verify-analytics-data.ts
 */

import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import Violation from '@/models/Violation';

async function verifyAnalyticsData() {
  try {
    console.log('🔍 Connecting to database...');
    await connectDB();
    console.log('✅ Connected to database');

    // Check total fines
    const totalFines = await Fine.countDocuments({});
    console.log(`\n📊 Total Fines in Database: ${totalFines}`);

    if (totalFines === 0) {
      console.log('⚠️  No fines found. Please add some fines first.');
      return;
    }

    // Get sample fines
    const sampleFines = await Fine.find({})
      .populate('violation_id', 'id description')
      .limit(5);

    console.log('\n📋 Sample Fine Records:');
    sampleFines.forEach((fine: any, index: number) => {
      const fineObj = fine.toObject();
      console.log(`\nFine #${index + 1}:`);
      console.log(`  ID: ${fineObj._id}`);
      console.log(`  Driver: ${fineObj.driver_name}`);
      console.log(`  Vehicle: ${fineObj.vehicle_number}`);
      console.log(`  Violation Name: ${fineObj.violation_name || 'NOT SET'}`);
      console.log(`  Violation Code: ${fineObj.violation_code || 'NOT SET'}`);
      console.log(`  Violation ID: ${fineObj.violation_id || 'NOT SET'}`);
      console.log(`  Location: ${fineObj.location_address || 'NOT SET'}`);
      console.log(`  Fine Amount: ${fineObj.fine_amount}`);
      console.log(`  Status: ${fineObj.status}`);
    });

    // Check violation coverage
    console.log('\n🏷️  Violations Analysis:');
    const violationsWithoutName = await Fine.countDocuments({ violation_name: { $in: [null, '', undefined] } });
    const violationsWithoutLocation = await Fine.countDocuments({ location_address: { $in: [null, '', undefined] } });
    
    console.log(`  Fines missing violation_name: ${violationsWithoutName}`);
    console.log(`  Fines missing location_address: ${violationsWithoutLocation}`);

    // Violation types distribution
    const violationStats = await Fine.aggregate([
      {
        $group: {
          _id: '$violation_name',
          count: { $sum: 1 },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);

    console.log('\n📈 Top Violation Types:');
    violationStats.forEach((stat: any, index: number) => {
      console.log(`  ${index + 1}. ${stat._id || 'Unknown'}: ${stat.count} violations`);
    });

    // Location analysis
    const locationStats = await Fine.aggregate([
      {
        $group: {
          _id: '$location_address',
          count: { $sum: 1 },
          avgAmount: { $avg: '$fine_amount' },
        },
      },
      { $sort: { count: -1 } },
      { $limit: 10 },
    ]);

    console.log('\n📍 Top Violation Locations:');
    locationStats.forEach((stat: any, index: number) => {
      console.log(`  ${index + 1}. ${stat._id || 'Unknown Location'}: ${stat.count} violations (Avg: Rs.${stat.avgAmount?.toFixed(2) || 0})`);
    });

    // Check all violations in database
    const allViolations = await Violation.find({});
    console.log(`\n✅ Total Violations in Database: ${allViolations.length}`);
    if (allViolations.length > 0) {
      console.log('  Sample violations:');
      allViolations.slice(0, 5).forEach((v: any) => {
        console.log(`    - ${v.id}: ${v.description}`);
      });
    }

    console.log('\n✅ Verification Complete!');
    console.log('💡 If data looks incomplete, ensure fines are properly created with violation_name and location_address.');

  } catch (error) {
    console.error('❌ Error:', error);
    process.exit(1);
  }
}

verifyAnalyticsData();
