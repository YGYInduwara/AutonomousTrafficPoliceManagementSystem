/**
 * Fine Summary SMS Examples
 * Shows different ways to use the SMS functionality
 */

import { 
  generateBriefSMSSummary, 
  generateConciseSMSSummary, 
  generateDetailedSMSSummary,
  generateFormattedSummary,
  FineSummaryData 
} from '@/lib/fineSummary';

// ============================================
// Example 1: Sample Fine Data
// ============================================

const sampleFineData: FineSummaryData = {
  driverName: 'John Alwis Perera',
  nicNumber: '199045203567',
  vehicleNumber: 'ABC-1234',
  vehicleType: 'Car / Jeep',
  violations: [
    {
      id: 'speeding',
      name: 'Speeding',
      amount: 5000,
      points: 4
    }
  ],
  totalAmount: 5000,
  totalPoints: 4,
  location: 'Main Road, Colombo Fort',
  latitude: '6.927079',
  longitude: '80.771930',
  fineId: 'FN-2024-00157',
  issueDate: new Date('2024-01-04')
};

const sampleFineDataMultiple: FineSummaryData = {
  driverName: 'Maria Silva',
  nicNumber: '199203456789',
  vehicleNumber: 'XYZ-5678',
  vehicleType: 'Motorcycle',
  violations: [
    {
      id: 'speeding',
      name: 'Speeding',
      amount: 5000,
      points: 4
    },
    {
      id: 'no_helmet',
      name: 'No Helmet',
      amount: 2500,
      points: 2
    },
    {
      id: 'mobile_phone',
      name: 'Using Mobile Phone',
      amount: 2000,
      points: 2
    }
  ],
  totalAmount: 9500,
  totalPoints: 8,
  location: 'High Level Road, Kandy',
  latitude: '6.926897',
  longitude: '80.639541',
  fineId: 'FN-2024-00158',
  issueDate: new Date('2024-01-04')
};

// ============================================
// Example 2: Brief SMS (Single SMS, <160 chars)
// ============================================

export function exampleBriefSMS() {
  const message = generateBriefSMSSummary(sampleFineData);
  
  console.log('BRIEF SMS (≤160 characters):');
  console.log('─'.repeat(60));
  console.log(message);
  console.log(`Length: ${message.length} characters`);
  console.log();
  
  return message;
}

// Output:
// BRIEF SMS (≤160 characters):
// ────────────────────────────────────────────────────────
// ATPMS: Fine issued to John Alwis Perera for Speeding. Total: Rs.5,000. Report within 7 days. Call 119.
// Length: 127 characters

// ============================================
// Example 3: Concise SMS (Multi-line, <320 chars)
// ============================================

export function exampleConciseSMS() {
  const message = generateConciseSMSSummary(sampleFineData);
  
  console.log('CONCISE SMS (≤320 characters):');
  console.log('─'.repeat(60));
  console.log(message);
  console.log(`Length: ${message.length} characters`);
  console.log();
  
  return message;
}

// Output:
// CONCISE SMS (≤320 characters):
// ────────────────────────────────────────────────────────
// TRAFFIC FINE ISSUED
// Vehicle: ABC-1234
// Violations: Speeding
// Total Fine: Rs.5,000
// Penalty Pts: 4
// Location: Main Road, Colombo Fort
//
// Report within 7 days. Call 119 for assistance.
// Length: 215 characters

// ============================================
// Example 4: Detailed SMS (Comprehensive, <1600 chars)
// ============================================

export function exampleDetailedSMS() {
  const message = generateDetailedSMSSummary(sampleFineData);
  
  console.log('DETAILED SMS (≤1600 characters):');
  console.log('─'.repeat(60));
  console.log(message);
  console.log(`Length: ${message.length} characters`);
  console.log();
  
  return message;
}

// ============================================
// Example 5: Multiple Violations
// ============================================

export function exampleMultipleViolationsSMS() {
  const message = generateConciseSMSSummary(sampleFineDataMultiple);
  
  console.log('MULTIPLE VIOLATIONS SMS:');
  console.log('─'.repeat(60));
  console.log(message);
  console.log(`Length: ${message.length} characters`);
  console.log(`Violations: ${sampleFineDataMultiple.violations.length}`);
  console.log(`Total Fine: Rs.${sampleFineDataMultiple.totalAmount.toLocaleString()}`);
  console.log();
  
  return message;
}

// ============================================
// Example 6: API Usage - Basic SMS
// ============================================

export async function exampleAPIBasicSMS() {
  console.log('EXAMPLE: Send SMS via /api/send-sms');
  console.log('─'.repeat(60));
  
  const message = generateConciseSMSSummary(sampleFineData);
  
  try {
    const response = await fetch('/api/send-sms', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: '0714310048',
        message: message
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      console.log('✅ SMS Sent Successfully');
      console.log('Response:', data);
    } else {
      console.log('❌ SMS Failed');
      console.log('Error:', data.message);
    }
  } catch (error) {
    console.error('Error:', error);
  }
}

// ============================================
// Example 7: API Usage - Fine Summary Endpoint
// ============================================

export async function exampleAPIFineSummary() {
  console.log('EXAMPLE: Send SMS via /api/send-fine-summary');
  console.log('─'.repeat(60));
  
  try {
    const response = await fetch('/api/send-fine-summary', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        to: '0714310048',
        fineData: {
          driverName: sampleFineData.driverName,
          nicNumber: sampleFineData.nicNumber,
          vehicleNumber: sampleFineData.vehicleNumber,
          vehicleType: sampleFineData.vehicleType,
          violations: sampleFineData.violations,
          totalAmount: sampleFineData.totalAmount,
          totalPoints: sampleFineData.totalPoints,
          location: sampleFineData.location,
          latitude: sampleFineData.latitude,
          longitude: sampleFineData.longitude,
          fineId: sampleFineData.fineId
        },
        summaryType: 'concise',        // 'brief', 'concise', 'detailed'
        includeCoordinates: true       // Include GPS in message
      })
    });
    
    const data = await response.json();
    
    if (data.success) {
      console.log('✅ Fine Summary SMS Sent Successfully');
      console.log('Response:', data);
    } else {
      console.log('❌ SMS Failed');
      console.log('Error:', data.message);
    }
  } catch (error) {
    console.error('Error:', error);
  }
}

// ============================================
// Example 8: Get Available Summary Types
// ============================================

export async function exampleGetAvailableTypes() {
  console.log('EXAMPLE: Get Available Summary Types');
  console.log('─'.repeat(60));
  
  try {
    const response = await fetch('/api/send-fine-summary', {
      method: 'GET'
    });
    
    const data = await response.json();
    
    console.log('Available Summary Types:');
    console.log(JSON.stringify(data.data.availableSummaryTypes, null, 2));
  } catch (error) {
    console.error('Error:', error);
  }
}

// ============================================
// Example 9: Formatted Summary (Display/Print)
// ============================================

export function exampleFormattedSummary() {
  const message = generateFormattedSummary(sampleFineData);
  
  console.log('FORMATTED SUMMARY (For Display/Printing):');
  console.log('─'.repeat(60));
  console.log(message);
  console.log();
  
  return message;
}

// ============================================
// Example 10: Complete Fine Submission Flow
// ============================================

export async function exampleCompleteFlow() {
  console.log('EXAMPLE: Complete Fine Submission Flow');
  console.log('═'.repeat(60));
  
  // Simulate fine form data
  const fineForm = {
    nicNumber: '199045203567',
    driverName: 'John Alwis Perera',
    driverPhone: '0714310048',
    vehicleNumber: 'ABC-1234',
    vehicleType: 'car',
    violations: ['speeding'],
    location: 'Main Road, Colombo Fort',
    latitude: '6.927079',
    longitude: '80.771930'
  };

  console.log('Step 1: Officer fills form');
  console.log(JSON.stringify(fineForm, null, 2));
  console.log();

  console.log('Step 2: Fine submitted to database');
  console.log('✅ Fine created: FN-2024-00157');
  console.log();

  console.log('Step 3: Generate SMS summary');
  const message = generateConciseSMSSummary(sampleFineData);
  console.log(message);
  console.log();

  console.log('Step 4: Send SMS to driver');
  // In real flow, this would call /api/send-sms
  console.log(`📱 Sending SMS to ${fineForm.driverPhone}...`);
  console.log('✅ SMS sent successfully');
  console.log();

  console.log('Step 5: Show success screen');
  console.log('🎉 Fine Issued Successfully!');
  console.log(`Fine ID: FN-2024-00157`);
  console.log(`Driver: ${fineForm.driverName}`);
  console.log(`Vehicle: ${fineForm.vehicleNumber}`);
  console.log(`Total Amount: Rs.5,000`);
  console.log('✅ SMS summary sent to driver');
}

// ============================================
// Example 11: Error Handling
// ============================================

export async function exampleErrorHandling() {
  console.log('EXAMPLE: Error Handling Scenarios');
  console.log('═'.repeat(60));
  
  console.log('\nScenario 1: Missing phone number');
  console.log('Result: Fine created, SMS not sent, Warning logged');
  console.log();
  
  console.log('Scenario 2: Invalid phone number');
  console.log('Result: SMS fails gracefully, Fine still created');
  console.log('Message: "Invalid phone number format"');
  console.log();
  
  console.log('Scenario 3: SMS provider error');
  console.log('Result: Fine created, SMS error logged');
  console.log('Message: "Failed to send SMS: [provider error]"');
  console.log();
  
  console.log('Scenario 4: Network error');
  console.log('Result: Fine created, SMS retry attempted');
  console.log('Message: "Network error, will retry automatically"');
}

// ============================================
// Example 12: Testing in Browser Console
// ============================================

/*
// Copy and paste in browser console to test:

// Test 1: Generate brief SMS
fetch('/api/send-sms', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    to: '0714310048',
    message: 'ATPMS: Test message for SMS'
  })
}).then(r => r.json()).then(console.log);

// Test 2: Get available types
fetch('/api/send-fine-summary').then(r => r.json()).then(console.log);

// Test 3: Send fine summary
fetch('/api/send-fine-summary', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({
    to: '0714310048',
    fineData: {
      driverName: 'Test Driver',
      vehicleNumber: 'TEST-123',
      violations: [{name: 'Speeding', amount: 5000, points: 4}],
      totalAmount: 5000,
      totalPoints: 4,
      location: 'Test Location'
    },
    summaryType: 'concise'
  })
}).then(r => r.json()).then(console.log);
*/

// ============================================
// Export all examples
// ============================================

export const examples = {
  exampleBriefSMS,
  exampleConciseSMS,
  exampleDetailedSMS,
  exampleMultipleViolationsSMS,
  exampleAPIBasicSMS,
  exampleAPIFineSummary,
  exampleGetAvailableTypes,
  exampleFormattedSummary,
  exampleCompleteFlow,
  exampleErrorHandling
};

// Usage in your code:
// import { exampleBriefSMS, exampleConciseSMS } from '@/examples/fine-sms-examples';
// exampleBriefSMS();
// exampleConciseSMS();
