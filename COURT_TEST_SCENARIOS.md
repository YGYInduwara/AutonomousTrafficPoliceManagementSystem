# Court Module - Test Scenarios & Verification Guide

**Document:** Testing Plan for Phase 5.1 Implementation
**Status:** Ready for Testing
**Date:** 2026-02-14

---

## 🧪 Quick Test Checklist

### API Testing (Postman/cURL)

#### Court Schedules API
- `GET /api/court/schedules`
  - [ ] Returns 200 with empty array (or schedules if data exists)
  - [ ] Judge role sees only their schedules
  - [ ] Court staff sees all schedules
  - [ ] Admin sees all schedules

- `POST /api/court/schedules`
  - [ ] Creates schedule with valid vault (escalated_to_court)
  - [ ] Validates vault must be escalated (400 if not)
  - [ ] Validates hearing_date is future (400 if past)
  - [ ] Returns 400 for missing required fields
  - [ ] Returns 201 on success with populated response

- `PATCH /api/court/schedules/:id`
  - [ ] Updates allowed fields (hearing_date, time, court_name, judge_id, status)
  - [ ] Validates status transitions (e.g., adjourned requires next_hearing_date)
  - [ ] Returns 400 if next_hearing_date is past when status=adjourned
  - [ ] Returns 200 on success with audit log recorded

#### Court Verdicts API
- `GET /api/court/verdicts`
  - [ ] Returns 200 with verdict array
  - [ ] Judge sees only their verdicts
  - [ ] Returns populated verdict with case details

- `POST /api/court/verdicts`
  - [ ] Creates verdict with valid verdict_type
  - [ ] Validates verdict_type is in allowed list (400 if invalid)
  - [ ] Requires explanation field
  - [ ] For "reduced_fine": requires reduced_fine_amount
  - [ ] Validates reduced_fine_amount < original (400 if not)
  - [ ] Updates Fine status correctly:
    - Guilty/Settled/Reduced_fine → "appealed"
    - Not_guilty/Dismissed → "closed"
  - [ ] Calculates appeal_deadline (30 days) for appealable verdicts
  - [ ] Creates 2 AuditLog entries (verdict + fine update)
  - [ ] Judge-only operation (403 for court_staff)

#### Court Dashboard API
- `GET /api/court/dashboard`
  - [ ] Returns 200 with metrics object
  - [ ] metrics contains: total_scheduled, pending_hearings, verdicts_issued, pending_verdicts, average_resolution_time
  - [ ] Returns recent_cases array
  - [ ] Returns pending_verdicts array
  - [ ] Judge sees only their data
  - [ ] Status breakdown counts are accurate

### Frontend Dashboard Testing

#### Page Load
- [ ] `/court/dashboard` loads without errors
- [ ] Auth check redirects non-judge/court_staff users to login
- [ ] User info displays correctly in sidebar
- [ ] Sidebar navigation menu displays correctly
- [ ] Top header with hamburger toggle renders
- [ ] Mobile: hamburger toggle works (sidebar appears/disappears)

#### Dashboard Metrics
- [ ] 4 metric cards display (scheduled, pending, issued, avg)
- [ ] Metric values match API response data
- [ ] Status badges show correct colors (green/orange/blue/purple)

#### Case Queue Table
- [ ] Table displays all schedules (up to 10)
- [ ] Column headers visible: Case Number, Citizen, Fine, Hearing Date, Status, Action
- [ ] Clickable "View" button on each row
- [ ] Status badges show correct color coding
- [ ] Mobile: Table columns hidden on small screens (placeholder works)

#### Case Details Modal
- [ ] Modal opens when "View" button clicked
- [ ] Displays correct case information (number, status, dates, court)
- [ ] Displays fine details (driver, vehicle, violation, amount)
- [ ] Displays citizen details (name, NIC, email, phone)
- [ ] Close button (X) closes modal
- [ ] Clicking outside modal backdrop closes it

#### Verdict Form (Judge Only)
- [ ] "Issue Verdict" button appears for judges (not court_staff)
- [ ] Button only shows on in_progress/completed hearings (not scheduled)
- [ ] Clicking button shows verdict form
- [ ] Verdict type dropdown has 5 options: guilty, not_guilty, dismissed, settled, reduced_fine
- [ ] Explanation textarea is required
- [ ] "Reduced fine" shows conditional reduced_fine_amount input
- [ ] Validation prevents submit if:
  - verdict_type not selected (button disabled or error)
  - explanation is empty
  - reduced_fine_amount >= original fine (for reduced_fine)
- [ ] Optional fields (penalty_points, license_suspension, community_service) accept numbers
- [ ] Appealable checkbox defaults to checked
- [ ] Submit button shows loading spinner during submission
- [ ] Success message shows after verdict submission
- [ ] Dashboard refreshes after verdict submitted

#### Error Handling
- [ ] Network error shows error banner
- [ ] Invalid verdict type shows error message
- [ ] Permission denied (403) redirects to login or shows error
- [ ] Form validation errors highlighted clearly
- [ ] Toast/banner messages clear on button click

#### Mobile Responsiveness
- [ ] Sidebar collapses on mobile (< 1024px)
- [ ] Hamburger menu appears on mobile
- [ ] Metric cards stack vertically (1 column on mobile)
- [ ] Table becomes card layout on tablet/mobile
- [ ] Modal fits screen on mobile (scrollable)
- [ ] Buttons remain clickable on mobile

---

## 🔬 End-to-End Test Scenarios

### Scenario 1: Court Staff Creates Hearing Schedule

**Setup:**
- Need a vault with status = `escalated_to_court`
- Test data: NIC who caused dispute in Phase 4

**Steps:**
```
1. Create/find escalated vault:
   - Issue fine via police API (phase 3)
   - Citizen disputes case via citizen vault page (phase 4)
   - Vault status should now be "escalated_to_court"

2. Court staff creates schedule:
   POST /api/court/schedules
   Headers: Authorization: Bearer <court_staff_token>
   Body:
   {
     "vault_id": "<vault_id_or_mongodb_id>",
     "hearing_date": "2026-03-01",
     "hearing_time": "09:30",
     "court_name": "Colombo District Court",
     "case_number": "CD-2026-001",
     "hearing_type": "initial"
   }

3. Verify:
   - Response 201 with schedule data
   - Check AuditLog: "Court hearing scheduled" entry
   - GET /api/court/schedules returns 200 with created schedule
```

**Expected Result:**
- ✅ Schedule created successfully
- ✅ Validates vault is escalated
- ✅ Hearing date is accepted (future date)

---

### Scenario 2: Judge Issues Guilty Verdict

**Setup:** Completed Scenario 1 (schedule exists)

**Steps:**
```
1. Load court dashboard as judge
   GET /court/dashboard

2. Dashboard should show:
   - Metrics: 1 total scheduled, 1 pending hearing, 0 verdicts, 1 pending verdict

3. Click "View" on case in queue

4. Modal opens, click "Issue Verdict" button

5. Fill form:
   - Verdict Type: "guilty"
   - Explanation: "Driver violated traffic law clearly"
   - is_appealable: checked (default)

6. Click "Submit Verdict"

7. Verify:
   POST /api/court/verdicts
   Headers: Authorization: Bearer <judge_token>
   Response: 201 with verdict data
```

**Expected Result:**
- ✅ Verdict created
- ✅ Fine status changed to "appealed"
- ✅ Appeal deadline set to 30 days from now
- ✅ AuditLog shows both operations
- ✅ Dashboard refreshes, pending_verdicts count decreases

**Verify in Database:**
```javascript
// Verdict collection
db.verdicts.findOne({court_schedule_id: ObjectId("...")})
// Should show: verdict_type: "guilty", issued_at: now, appeal_deadline: 30 days

// Fine collection
db.fines.findOne({_id: ObjectId("...")})
// Should show: status: "appealed", appeal_deadline: 30 days
```

---

### Scenario 3: Judge Issues Reduced Fine Verdict

**Setup:** Another escalated vault with schedule

**Steps:**
```
1. Open case modal

2. Click "Issue Verdict"

3. Fill form:
   - Verdict Type: "reduced_fine"
   - Reduced Fine Amount: "2500" (less than original)
   - Explanation: "Circumstances warrant reduction"
   - Penalty Points: "5"
   - License Suspension: "15"

4. Submit

5. Verify:
   - Verdict created with reduced_fine_amount
   - Fine.fine_amount updated to 2500
   - Fine.status = "appealed"
   - AuditLog shows fine amount change
```

**Expected Result:**
- ✅ Reduced verdict recorded
- ✅ Fine amount updated in database
- ✅ Appeal available (30 days)

---

### Scenario 4: Judge Issues Dismissed Verdict

**Setup:** Another escalated vault with schedule

**Steps:**
```
1. Open case modal
2. Issue Verdict:
   - Verdict Type: "dismissed"
   - Explanation: "No evidence of violation"
   - is_appealable: checked

3. Submit

4. Verify:
   - Verdict created
   - Fine.status = "closed" (NO appeal)
   - No appeal_deadline set
```

**Expected Result:**
- ✅ Dismissal recorded
- ✅ Case resolved (no appeal period)
- ✅ Fine status = closed

---

### Scenario 5: RBAC Enforcement

**Test 1: Court Staff Cannot Issue Verdict**
```
POST /api/court/verdicts
Headers: Authorization: Bearer <court_staff_token>
Body: {...verdict data...}

Expected: 403 Forbidden
Message: "Only judges can issue verdicts"
```

**Test 2: Citizen Cannot Access Court Dashboard**
```
GET /court/dashboard
Headers: Authorization: Bearer <citizen_token>

Expected: Redirect to login (or 403 error)
```

**Test 3: Judge Sees Only Their Cases**
```
GET /api/court/dashboard
Headers: Authorization: Bearer <judge_token>

Expected: Returns only cases assigned to this judge
(Verified by checking judge_id in returned data)
```

---

### Scenario 6: Input Validation

**Test 1: Hearing Date Must Be Future**
```
POST /api/court/schedules
Body: {
  ...
  "hearing_date": "2025-01-01", // Past date
  ...
}

Expected: 400 Bad Request
Message: "Hearing date must be in the future"
```

**Test 2: Reduced Fine Must Be Less Than Original**
```
POST /api/court/verdicts
Body: {
  ...
  "verdict_type": "reduced_fine",
  "reduced_fine_amount": 10000, // >= original of 5000
  ...
}

Expected: 400 Bad Request
Message: "Reduced fine amount must be less than original"
```

**Test 3: Vault Must Be Escalated to Court**
```
POST /api/court/schedules
Body: {
  "vault_id": "<non_escalated_vault_id>",
  ...
}

Expected: 400 Bad Request
Message: "Vault must be escalated to court before scheduling"
```

**Test 4: Cannot Issue Verdict for Adjourned Hearing**
```
// Update schedule to status: "adjourned"
PATCH /api/court/schedules/:id
Body: {
  "status": "adjourned",
  "next_hearing_date": "2026-04-01"
}

// Then try to issue verdict
POST /api/court/verdicts
Body: {
  "court_schedule_id": "<adjourned_schedule_id>",
  ...
}

Expected: 400 Bad Request
Message: "Cannot issue verdict for adjourned hearing"
```

---

## 📊 Data Verification Checklist

### After Creating Schedule
```javascript
db.courtschedules.findOne({case_number: "CD-2026-001"})
// Should have:
{
  _id: ObjectId("..."),
  vault_id: ObjectId("..."),
  fine_id: ObjectId("..."),
  citizen_id: ObjectId("..."),
  hearing_date: ISODate("2026-03-01T00:00:00Z"),
  hearing_time: "09:30",
  court_name: "Colombo District Court",
  case_number: "CD-2026-001",
  status: "scheduled",
  created_at: ISODate("..."),
  updated_at: ISODate("...")
}
```

### After Issuing Guilty Verdict
```javascript
db.verdicts.findOne({})  // Latest verdict
// Should have:
{
  verdict_type: "guilty",
  court_schedule_id: ObjectId("..."),
  judge_id: ObjectId("..."),
  final_fine_amount: 5000,
  appeal_deadline: ISODate("2026-02-44"), // 30 days from now
  is_appealable: true,
  issued_at: ISODate("...")
}

db.fines.findOne({})  // Updated fine
// Should have:
{
  status: "appealed",
  appeal_deadline: ISODate("2026-02-44")
}
```

### After Issuing Reduced Fine Verdict
```javascript
db.verdicts.findOne({verdict_type: "reduced_fine"})
// Should have:
{
  verdict_type: "reduced_fine",
  reduced_fine_amount: 2500,
  final_fine_amount: 2500,
  ...
}

db.fines.findOne({})  // Updated fine
// Should have:
{
  fine_amount: 2500, // Updated!
  status: "appealed",
  ...
}
```

### Audit Logging
```javascript
db.auditlogs.find({action: "create", resource_type: "court_schedule"})
// Should show all schedule creations

db.auditlogs.find({action: "create", resource_type: "verdict"})
// Should show all verdicts issued

db.auditlogs.find({action: "update", resource_type: "fine"})
// Should show fine status updates from verdicts
```

---

## ✅ Testing Summary

| Test Area | Count | Status |
|-----------|-------|--------|
| API endpoints | 6 | Ready |
| RBAC scenarios | 3 | Ready |
| Input validation | 4 | Ready |
| Frontend components | 8 | Ready |
| Mobile responsiveness | 5 | Ready |
| End-to-end workflows | 5 | Ready |
| Database integrations | 3 | Ready |
| **Total Tests** | **34** | **Ready** |

---

## 🚀 Running Tests

### 1. API Testing (Using cURL)
```bash
# Get schedules
curl -H "Authorization: Bearer <TOKEN>" \
  http://localhost:3000/api/court/schedules

# Create schedule
curl -X POST http://localhost:3000/api/court/schedules \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "vault_id": "VLT-...",
    "hearing_date": "2026-03-01",
    "hearing_time": "09:30",
    "court_name": "Court Name",
    "case_number": "CD-001"
  }'
```

### 2. Frontend Testing
```bash
# Start dev server
npm run dev

# Navigate to
http://localhost:3000/court/dashboard

# Test as judge: Use judge account credentials
# Test as court_staff: Use court_staff account
# Test RBAC: Try accessing with citizen account (should redirect)
```

### 3. Database Verification
```bash
# Connect to MongoDB
mongosh

# Check schedules
db.courtschedules.find().pretty()

# Check verdicts
db.verdicts.find().pretty()

# Check audit logs
db.auditlogs.find({resource_type: "verdict"}).pretty()
```

---

## 📝 Test Report Template

Use this template to document test results:

```
TEST CASE: [Name]
Date: [Date]
Tester: [Name]
Environment: Development/Production

STEPS:
[List steps taken]

EXPECTED RESULT:
[Expected outcome]

ACTUAL RESULT:
[What actually happened]

STATUS: ✅ PASS / ❌ FAIL

COMMENTS:
[Any issues or notes]
```

---

**Ready to Start Testing!** 🚀

All components are implemented and ready for validation. Follow the test scenarios above to ensure the court module works correctly.
