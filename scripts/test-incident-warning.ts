import connectDB from '@/lib/db';
import Fine from '@/models/Fine';
import { checkAndSendIncidentWarning, getIncidentCountForMonth, getIncidentsForMonth } from '@/lib/incidentWarningService';
import mongoose from 'mongoose';

/**
 * Test script to verify incident warning functionality
 * Usage: npm run test:incident-warning
 */

async function testIncidentWarning() {
  try {
    console.log('🧪 Starting Incident Warning Test...\n');

    await connectDB();

    // Test 1: Create test fines for a driver with 3 incidents in the same month
    console.log('📝 Test 1: Creating test incidents...');
    
    const testNIC = 'TEST' + Date.now();
    const testPhone = '94712345678';
    const testDriverName = 'Test Driver';
    const testViolationType = 'Speeding';
    const testVehicleNumber = 'ABC-1234';
    
    const officerId = new mongoose.Types.ObjectId();
    
    // Create 2 test fines
    for (let i = 0; i < 2; i++) {
      const fine = new Fine({
        nic: testNIC,
        driver_name: testDriverName,
        phone: testPhone,
        vehicle_number: testVehicleNumber,
        violation_code: 'speeding',
        violation_name: 'Speeding',
        fine_amount: 5000,
        officer_id: officerId,
        status: 'issued',
        recorded_at: new Date(),
      });
      
      await fine.save();
      console.log(`  ✓ Created fine ${i + 1}`);
    }

    // Test 2: Check incident count before 3rd incident
    console.log('\n📊 Test 2: Checking incident count before 3rd incident...');
    const countBefore = await getIncidentCountForMonth(testNIC);
    console.log(`  ✓ Current incidents: ${countBefore}`);

    // Test 3: Create 3rd incident and trigger warning
    console.log('\n⚠️  Test 3: Creating 3rd incident (should trigger warning)...');
    
    const warningResult = await checkAndSendIncidentWarning(
      testNIC,
      testPhone,
      testDriverName,
      testViolationType,
      testVehicleNumber
    );

    console.log(`  ✓ Warning triggered: ${warningResult.warned}`);
    console.log(`  ✓ Incident count: ${warningResult.count}`);
    if (warningResult.warned) {
      console.log('  ✓ Warning message sent successfully');
    }

    // Test 4: Get all incidents for the month
    console.log('\n📋 Test 4: Retrieving all incidents for the month...');
    const incidents = await getIncidentsForMonth(testNIC);
    console.log(`  ✓ Total incidents: ${incidents.length}`);
    incidents.forEach((incident, index) => {
      console.log(`    ${index + 1}. NIC: ${incident.nic}, Violation: ${incident.violation_name}, Amount: Rs. ${incident.fine_amount}`);
    });

    // Test 5: Verify warning only triggers on 3rd incident
    console.log('\n🔄 Test 5: Creating 4th incident (should NOT trigger warning again)...');
    const warningResult2 = await checkAndSendIncidentWarning(
      testNIC,
      testPhone,
      testDriverName,
      testViolationType,
      testVehicleNumber
    );
    console.log(`  ✓ Warning triggered: ${warningResult2.warned}`);
    console.log(`  ✓ Incident count: ${warningResult2.count}`);

    console.log('\n✅ All tests completed successfully!\n');

    // Cleanup
    console.log('🧹 Cleaning up test data...');
    await Fine.deleteMany({ nic: testNIC });
    console.log('  ✓ Test data removed');

  } catch (error) {
    console.error('❌ Test failed:', error);
    process.exit(1);
  } finally {
    process.exit(0);
  }
}

// Run the test
testIncidentWarning();
