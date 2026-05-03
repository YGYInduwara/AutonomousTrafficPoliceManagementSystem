/**
 * Comprehensive Database Seed Script
 * Run: node scripts/seed-all.js
 *
 * This script creates comprehensive test data:
 * - 1 admin, 3 police officers, 5 citizens, 2 judges, 1 court staff, 3 lawyers
 * - 10 sample fines with various statuses
 * - Vaults in different statuses (active, challenged, resolved, archived)
 * - Sample evidence files
 * - 2 court schedules with time slots
 * - 2 sample verdicts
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
// MONGOOSE MODELS (Inline Definition)
// ============================================================================

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true, minlength: 6, select: false },
    phone: String,
    nic: String,
    role: {
      type: String,
      enum: ['user', 'police', 'admin', 'court_staff', 'judge', 'lawyer'],
      default: 'user',
      required: true,
    },
    officerId: String,
    department: String,
    courtId: String,
    barCouncilId: String,
    specialization: String,
    rating: { type: Number, default: 0, min: 0, max: 5 },
    hourlyRate: Number,
    isVerified: { type: Boolean, default: false },
    language_preference: { type: String, enum: ['en', 'si', 'ta'], default: 'en' },
  },
  { timestamps: true }
);

const violationSchema = new mongoose.Schema(
  {
    violation_code: { type: String, required: true, unique: true, index: true },
    violation_name: { type: String, required: true },
    default_fine_amount: { type: Number, required: true },
    description: String,
  },
  { timestamps: true }
);

const fineSchema = new mongoose.Schema(
  {
    nic: { type: String, required: true, index: true },
    driver_name: { type: String, required: true },
    phone: { type: String, required: true },
    vehicle_number: { type: String, required: true, uppercase: true, index: true },
    violation_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Violation' },
    violation_code: { type: String, index: true },
    violation_name: String,
    fine_amount: { type: Number, required: true },
    latitude: String,
    longitude: String,
    location_address: String,
    description: String,
    officer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    status: { type: String, enum: ['issued', 'pending', 'paid', 'appealed', 'cancelled'], default: 'issued', index: true },
    recorded_at: { type: Date, default: Date.now, index: true },
    paid_at: Date,
    payment_method: String,
    notes: String,
  },
  { timestamps: true }
);

const vaultSchema = new mongoose.Schema(
  {
    vault_id: { type: String, required: true, unique: true, index: true },
    fine_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Fine', required: true, index: true },
    citizen_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    officer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    title: { type: String, required: true, trim: true },
    description: String,
    status: {
      type: String,
      enum: ['open', 'under_review', 'escalated_to_court', 'closed', 'archived'],
      default: 'open',
      index: true,
    },
    citizen_decision: { type: String, enum: ['pending', 'accept', 'dispute'], default: 'pending', index: true },
    access_level: { type: String, enum: ['public', 'restricted', 'confidential'], default: 'restricted' },
    allowed_users: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    tags: [String],
    opened_at: { type: Date, default: Date.now },
    closed_at: Date,
  },
  { timestamps: true }
);

const evidenceFileSchema = new mongoose.Schema(
  {
    vault_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Vault', required: true, index: true },
    uploaded_by: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    file_name: { type: String, required: true },
    original_name: { type: String, required: true },
    file_type: { type: String, enum: ['image', 'video', 'document', 'audio', 'other'], required: true, index: true },
    mime_type: { type: String, required: true },
    file_size: { type: Number, required: true },
    file_url: { type: String, required: true },
    thumbnail_url: String,
    hash: String,
    description: String,
    metadata: mongoose.Schema.Types.Mixed,
    is_tampered: { type: Boolean, default: false },
    uploaded_at: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const courtScheduleSchema = new mongoose.Schema(
  {
    fine_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Fine', required: true, index: true },
    vault_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Vault', required: true, index: true },
    citizen_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    judge_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    lawyer_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    court_name: { type: String, required: true },
    court_room: String,
    case_number: { type: String, required: true, unique: true, index: true },
    hearing_date: { type: Date, required: true, index: true },
    hearing_time: { type: String, required: true },
    hearing_type: { type: String, enum: ['initial', 'follow_up', 'final', 'appeal'], default: 'initial' },
    status: { type: String, enum: ['scheduled', 'in_progress', 'adjourned', 'completed', 'cancelled'], default: 'scheduled', index: true },
    notes: String,
    adjournment_reason: String,
    next_hearing_date: Date,
  },
  { timestamps: true }
);

const verdictSchema = new mongoose.Schema(
  {
    court_schedule_id: { type: mongoose.Schema.Types.ObjectId, ref: 'CourtSchedule', required: true, index: true },
    fine_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Fine', required: true, index: true },
    vault_id: { type: mongoose.Schema.Types.ObjectId, ref: 'Vault', required: true, index: true },
    judge_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    citizen_id: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    verdict_type: { type: String, enum: ['guilty', 'not_guilty', 'dismissed', 'settled', 'reduced_fine'], required: true, index: true },
    original_fine_amount: { type: Number, required: true },
    final_fine_amount: { type: Number, required: true },
    penalty_points: Number,
    license_suspension_days: Number,
    community_service_hours: Number,
    summary: { type: String, required: true },
    detailed_judgment: String,
    is_appealable: { type: Boolean, default: true },
    appeal_deadline: Date,
    pronounced_at: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

const User = mongoose.model('User', userSchema);
const Violation = mongoose.model('Violation', violationSchema);
const Fine = mongoose.model('Fine', fineSchema);
const Vault = mongoose.model('Vault', vaultSchema);
const EvidenceFile = mongoose.model('EvidenceFile', evidenceFileSchema);
const CourtSchedule = mongoose.model('CourtSchedule', courtScheduleSchema);
const Verdict = mongoose.model('Verdict', verdictSchema);

// ============================================================================
// PASSWORD HASHING
// ============================================================================

async function hashPassword(password) {
  const salt = await bcryptjs.genSalt(10);
  return bcryptjs.hash(password, salt);
}

// ============================================================================
// SEED FUNCTIONS
// ============================================================================

async function seedUsers() {
  console.log('\n👤 Creating users...');

  const users = [
    // Admin
    { name: 'Admin User', email: 'admin@atpms.lk', password: 'admin123', role: 'admin', phone: '+94712345678' },
    // Police Officers
    { name: 'Officer John Silva', email: 'police1@atpms.lk', password: 'police123', role: 'police', phone: '+94701234567', officerId: 'P001', department: 'Traffic Police' },
    { name: 'Officer Maria Fernando', email: 'police2@atpms.lk', password: 'police123', role: 'police', phone: '+94702234567', officerId: 'P002', department: 'Traffic Police' },
    { name: 'Officer Raj Kumar', email: 'police3@atpms.lk', password: 'police123', role: 'police', phone: '+94703234567', officerId: 'P003', department: 'Traffic Police' },
    // Citizens
    { name: 'Citizen Samantha', email: 'citizen1@example.com', password: 'citizen123', role: 'user', phone: '+94704234567', nic: '920456789V' },
    { name: 'Citizen Arjun', email: 'citizen2@example.com', password: 'citizen123', role: 'user', phone: '+94705234567', nic: '930756123V' },
    { name: 'Citizen Anushka', email: 'citizen3@example.com', password: 'citizen123', role: 'user', phone: '+94706234567', nic: '910254678V' },
    { name: 'Citizen Priya', email: 'citizen4@example.com', password: 'citizen123', role: 'user', phone: '+94707234567', nic: '950345678V' },
    { name: 'Citizen Vikram', email: 'citizen5@example.com', password: 'citizen123', role: 'user', phone: '+94708234567', nic: '940123456V' },
    // Judges
    { name: 'Judge Perera', email: 'judge1@court.lk', password: 'judge123', role: 'judge', phone: '+94709234567', courtId: 'C001' },
    { name: 'Judge Lakshmi', email: 'judge2@court.lk', password: 'judge123', role: 'judge', phone: '+947010234567', courtId: 'C001' },
    // Court Staff
    { name: 'Court Staff Officer', email: 'court_staff@court.lk', password: 'staff123', role: 'court_staff', phone: '+947011234567', courtId: 'C001' },
    // Lawyers
    {
      name: 'Lawyer Dissanayake',
      email: 'lawyer1@law.lk',
      password: 'lawyer123',
      role: 'lawyer',
      phone: '+947012234567',
      barCouncilId: 'BCD001',
      specialization: 'Traffic Law',
      rating: 4.8,
      hourlyRate: 2500,
    },
    {
      name: 'Lawyer Gupta',
      email: 'lawyer2@law.lk',
      password: 'lawyer123',
      role: 'lawyer',
      phone: '+947013234567',
      barCouncilId: 'BCD002',
      specialization: 'Criminal Law',
      rating: 4.6,
      hourlyRate: 2800,
    },
    {
      name: 'Lawyer Rodrigues',
      email: 'lawyer3@law.lk',
      password: 'lawyer123',
      role: 'lawyer',
      phone: '+947014234567',
      barCouncilId: 'BCD003',
      specialization: 'Constitutional Law',
      rating: 4.9,
      hourlyRate: 3200,
    },
  ];

  const createdUsers = [];
  for (const userData of users) {
    const existingUser = await User.findOne({ email: userData.email });
    if (existingUser) {
      console.log(`⏭️  ${userData.email} already exists`);
      createdUsers.push(existingUser);
      continue;
    }

    const hashedPassword = await hashPassword(userData.password);
    const user = new User({
      ...userData,
      password: hashedPassword,
    });

    await user.save();
    createdUsers.push(user);
    console.log(`✅ Created ${userData.role}: ${userData.email}`);
  }

  return createdUsers;
}

async function seedViolations() {
  console.log('\n⚠️  Creating violations...');

  const violations = [
    { violation_code: 'V001', violation_name: 'Speeding', default_fine_amount: 3000, description: 'Exceeding speed limits' },
    { violation_code: 'V002', violation_name: 'No Seat Belt', default_fine_amount: 2000, description: 'Not wearing seat belt' },
    { violation_code: 'V003', violation_name: 'Mobile Phone Usage', default_fine_amount: 5000, description: 'Using mobile phone while driving' },
    { violation_code: 'V004', violation_name: 'Illegal Parking', default_fine_amount: 1500, description: 'Parking in prohibited area' },
    { violation_code: 'V005', violation_name: 'Rash Driving', default_fine_amount: 7500, description: 'Dangerous or reckless driving' },
  ];

  const createdViolations = [];
  for (const violationData of violations) {
    const existingViolation = await Violation.findOne({ violation_code: violationData.violation_code });
    if (existingViolation) {
      console.log(`⏭️  ${violationData.violation_code} already exists`);
      createdViolations.push(existingViolation);
      continue;
    }

    const violation = new Violation(violationData);
    await violation.save();
    createdViolations.push(violation);
    console.log(`✅ Created violation: ${violationData.violation_code}`);
  }

  return createdViolations;
}

async function seedFinesAndVaults(users, violations) {
  console.log('\n💰 Creating fines and vaults...');

  const policeOfficers = users.filter(u => u.role === 'police');
  const citizens = users.filter(u => u.role === 'user');

  const fineStatuses = ['issued', 'pending', 'paid', 'appealed'];
  const vaultStatuses = ['open', 'under_review', 'escalated_to_court', 'closed', 'archived'];

  const createdItems = { fines: [], vaults: [], evidenceFiles: [] };

  const fineData = [
    { driver_name: 'John Perera', phone: '+94771234567', vehicle_number: 'CAL-5432', violation: 0, amount: 3000, location: 'Colombo Fort' },
    { driver_name: 'Lisa Nair', phone: '+94772234567', vehicle_number: 'CAL-5433', violation: 1, amount: 2000, location: 'Mount Lavinia Road' },
    { driver_name: 'Ahmad Khan', phone: '+94773234567', vehicle_number: 'CAL-5434', violation: 2, amount: 5000, location: 'Galle Road' },
    { driver_name: 'Sarah Smith', phone: '+94774234567', vehicle_number: 'CAL-5435', violation: 3, amount: 1500, location: 'Colombo 3' },
    { driver_name: 'Ravi Shankar', phone: '+94775234567', vehicle_number: 'CAL-5436', violation: 4, amount: 7500, location: 'Kandy Road' },
    { driver_name: 'Maya Desai', phone: '+94776234567', vehicle_number: 'CAL-5437', violation: 0, amount: 3000, location: 'Colombo 5' },
    { driver_name: 'David Brown', phone: '+94777234567', vehicle_number: 'CAL-5438', violation: 1, amount: 2000, location: 'Negombo Road' },
    { driver_name: 'Emma Wilson', phone: '+94778234567', vehicle_number: 'CAL-5439', violation: 2, amount: 5000, location: 'Colombo 1' },
    { driver_name: 'Arun Patel', phone: '+94779234567', vehicle_number: 'CAL-5440', violation: 3, amount: 1500, location: 'Colombo 7' },
    { driver_name: 'Nina Kumar', phone: '+94780234567', vehicle_number: 'CAL-5441', violation: 4, amount: 7500, location: 'Colombo 4' },
  ];

  for (let i = 0; i < fineData.length; i++) {
    const data = fineData[i];
    const officer = policeOfficers[i % policeOfficers.length];
    const citizen = citizens[i % citizens.length];
    const violation = violations[data.violation];

    // Create Fine
    const fine = new Fine({
      nic: citizen.nic || `NIC${i}`,
      driver_name: data.driver_name,
      phone: data.phone,
      vehicle_number: data.vehicle_number,
      violation_id: violation._id,
      violation_code: violation.violation_code,
      violation_name: violation.violation_name,
      fine_amount: data.amount,
      location_address: data.location,
      latitude: `6.${9000 + i}`,
      longitude: `80.${6000 + i}`,
      officer_id: officer._id,
      status: fineStatuses[i % fineStatuses.length],
      recorded_at: new Date(Date.now() - Math.random() * 30 * 24 * 60 * 60 * 1000),
    });

    await fine.save();
    createdItems.fines.push(fine);
    console.log(`✅ Created fine: ${fine.vehicle_number}`);

    // Create Vault
    const vaultStatus = vaultStatuses[i % vaultStatuses.length];
    const vault = new Vault({
      vault_id: `VAULT-${Date.now()}-${i}`,
      fine_id: fine._id,
      citizen_id: citizen._id,
      officer_id: officer._id,
      title: `${fine.vehicle_number} - ${violation.violation_name}`,
      description: `Vault for fine issued on vehicle ${fine.vehicle_number}`,
      status: vaultStatus,
      citizen_decision: i % 3 === 0 ? 'dispute' : 'pending',
      access_level: 'restricted',
      allowed_users: [citizen._id, officer._id],
      tags: ['traffic', violation.violation_code.toLowerCase()],
      opened_at: fine.recorded_at,
      closed_at: vaultStatus === 'closed' || vaultStatus === 'archived' ? new Date() : undefined,
    });

    await vault.save();
    createdItems.vaults.push(vault);
    console.log(`   📦 Created vault: ${vault.vault_id}`);

    // Create Evidence Files
    const evidenceTypes = [
      { name: 'dashcam_footage.mp4', type: 'video', mime: 'video/mp4', size: 15728640 },
      { name: 'traffic_photo.jpg', type: 'image', mime: 'image/jpeg', size: 2097152 },
      { name: 'police_report.pdf', type: 'document', mime: 'application/pdf', size: 1048576 },
    ];

    for (let j = 0; j < Math.min(2, evidenceTypes.length); j++) {
      const evData = evidenceTypes[j];
      const evidence = new EvidenceFile({
        vault_id: vault._id,
        uploaded_by: officer._id,
        file_name: `${fine._id}-${evData.name}`,
        original_name: evData.name,
        file_type: evData.type,
        mime_type: evData.mime,
        file_size: evData.size,
        file_url: `/evidence/${vault._id}/${evData.name}`,
        description: `${evData.type} evidence for violation`,
        is_tampered: false,
      });

      await evidence.save();
      createdItems.evidenceFiles.push(evidence);
    }
  }

  return createdItems;
}

async function seedCourtSchedules(fines, vaults, users) {
  console.log('\n📋 Creating court schedules...');

  const judges = users.filter(u => u.role === 'judge');
  const lawyers = users.filter(u => u.role === 'lawyer');

  const createdSchedules = [];

  const schedulesData = [
    {
      fineIdx: 0, vaultIdx: 0, judgeIdx: 0, lawyerIdx: 0,
      court_name: 'Colombo Magistrate Court', court_room: 'Room A',
      case_number: 'CMC-2026-001', daysFromNow: 15, hearing_time: '10:00 AM',
      hearing_type: 'initial', status: 'scheduled',
      notes: 'Initial hearing for traffic violation case',
    },
    {
      fineIdx: 4, vaultIdx: 4, judgeIdx: 1, lawyerIdx: 1,
      court_name: 'Colombo District Court', court_room: 'Room B',
      case_number: 'CDC-2026-002', daysFromNow: 25, hearing_time: '02:00 PM',
      hearing_type: 'follow_up', status: 'scheduled',
      notes: 'Follow-up hearing',
    },
  ];

  for (const data of schedulesData) {
    const existing = await CourtSchedule.findOne({ case_number: data.case_number });
    if (existing) {
      console.log(`⏭️  ${data.case_number} already exists`);
      createdSchedules.push(existing);
      continue;
    }

    const schedule = new CourtSchedule({
      fine_id: fines[data.fineIdx]._id,
      vault_id: vaults[data.vaultIdx]._id,
      citizen_id: vaults[data.vaultIdx].citizen_id,
      judge_id: judges[data.judgeIdx]._id,
      lawyer_id: lawyers[data.lawyerIdx]._id,
      court_name: data.court_name,
      court_room: data.court_room,
      case_number: data.case_number,
      hearing_date: new Date(Date.now() + data.daysFromNow * 24 * 60 * 60 * 1000),
      hearing_time: data.hearing_time,
      hearing_type: data.hearing_type,
      status: data.status,
      notes: data.notes,
    });

    await schedule.save();
    createdSchedules.push(schedule);
    console.log(`✅ Created court schedule: ${schedule.case_number}`);
  }

  return createdSchedules;
}

async function seedVerdicts(courtSchedules, fines, vaults, users) {
  console.log('\n⚖️  Creating verdicts...');

  const judges = users.filter(u => u.role === 'judge');
  const createdVerdicts = [];

  const verdictTypes = ['guilty', 'not_guilty', 'dismissed', 'settled', 'reduced_fine'];

  for (let i = 0; i < Math.min(2, courtSchedules.length); i++) {
    const schedule = courtSchedules[i];
    const fine = fines[i];
    const vault = vaults[i];
    const verdictType = verdictTypes[i % verdictTypes.length];

    // Check if verdict already exists for this schedule
    const existingVerdict = await Verdict.findOne({ court_schedule_id: schedule._id });
    if (existingVerdict) {
      console.log(`⏭️  Verdict for ${schedule.case_number} already exists`);
      createdVerdicts.push(existingVerdict);
      continue;
    }

    let finalAmount = fine.fine_amount;
    if (verdictType === 'reduced_fine') {
      finalAmount = Math.round(fine.fine_amount * 0.6);
    } else if (verdictType === 'dismissed') {
      finalAmount = 0;
    }

    const verdict = new Verdict({
      court_schedule_id: schedule._id,
      fine_id: fine._id,
      vault_id: vault._id,
      judge_id: judges[i % judges.length]._id,
      citizen_id: vault.citizen_id,
      verdict_type: verdictType,
      original_fine_amount: fine.fine_amount,
      final_fine_amount: finalAmount,
      penalty_points: verdictType === 'guilty' ? 10 + i * 2 : 0,
      license_suspension_days: verdictType === 'guilty' ? 30 + i * 10 : 0,
      summary: `The court has reviewed the case and issues a ${verdictType} verdict.`,
      detailed_judgment: `Detailed judgment for case ${schedule.case_number}. Evidence was reviewed and analyzed thoroughly.`,
      is_appealable: verdictType !== 'dismissed',
      appeal_deadline: verdictType !== 'dismissed' ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000) : undefined,
      pronounced_at: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000),
    });

    await verdict.save();
    createdVerdicts.push(verdict);
    console.log(`✅ Created verdict: ${verdict.verdict_type} for case ${schedule.case_number}`);
  }

  return createdVerdicts;
}

// ============================================================================
// MAIN EXECUTION
// ============================================================================

async function main() {
  try {
    console.log('\n╔════════════════════════════════════════╗');
    console.log('║   ATPMS Comprehensive Seed Script      ║');
    console.log('╚════════════════════════════════════════╝\n');

    // Connect to database
    await connectDB();

    // Clear existing data (optional - comment out to keep existing data)
    // const clearData = process.argv.includes('--clear');
    // if (clearData) {
    //   console.log('\n🗑️  Clearing existing data...');
    //   await Promise.all([
    //     User.deleteMany({}),
    //     Fine.deleteMany({}),
    //     Vault.deleteMany({}),
    //     EvidenceFile.deleteMany({}),
    //     CourtSchedule.deleteMany({}),
    //     Verdict.deleteMany({}),
    //     Violation.deleteMany({}),
    //   ]);
    //   console.log('✅ Data cleared');
    // }

    // Seed data
    const users = await seedUsers();
    const violations = await seedViolations();
    const { fines, vaults, evidenceFiles } = await seedFinesAndVaults(users, violations);
    const courtSchedules = await seedCourtSchedules(fines, vaults, users);
    const verdicts = await seedVerdicts(courtSchedules, fines, vaults, users);

    // Print summary
    console.log('\n╔════════════════════════════════════════╗');
    console.log('║   ✅ Seeding Complete                 ║');
    console.log('╚════════════════════════════════════════╝\n');

    console.log('📊 Summary:');
    console.log(`   👤 Users: ${users.length}`);
    console.log(`   ⚠️  Violations: ${violations.length}`);
    console.log(`   💰 Fines: ${fines.length}`);
    console.log(`   📦 Vaults: ${vaults.length}`);
    console.log(`   📄 Evidence Files: ${evidenceFiles.length}`);
    console.log(`   📋 Court Schedules: ${courtSchedules.length}`);
    console.log(`   ⚖️  Verdicts: ${verdicts.length}`);

    console.log('\n📋 Test Credentials:');
    console.log('\n   ADMIN');
    console.log('   Email: admin@atpms.lk');
    console.log('   Password: admin123');

    console.log('\n   POLICE OFFICERS');
    console.log('   Email: police1@atpms.lk, police2@atpms.lk, police3@atpms.lk');
    console.log('   Password: police123');

    console.log('\n   CITIZENS');
    console.log('   Email: citizen1@example.com - citizen5@example.com');
    console.log('   Password: citizen123');

    console.log('\n   JUDGES');
    console.log('   Email: judge1@court.lk, judge2@court.lk');
    console.log('   Password: judge123');

    console.log('\n   LAWYERS');
    console.log('   Email: lawyer1@law.lk, lawyer2@law.lk, lawyer3@law.lk');
    console.log('   Password: lawyer123');

    console.log('\n💡 Next Steps:');
    console.log('   1. Go to http://localhost:3000/login');
    console.log('   2. Use any credentials above to login');
    console.log('   3. Explore the different portals with test data\n');

    process.exit(0);
  } catch (error) {
    console.error('\n❌ Seeding failed:', error.message);
    console.error(error);
    process.exit(1);
  }
}

// Run script
main();
