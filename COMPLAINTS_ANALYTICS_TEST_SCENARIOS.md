# Phase 5.3: Complaints & Analytics - Test Scenarios & Verification Guide

**Document:** Comprehensive Testing Plan for Phase 5.3 Implementation
**Status:** Ready for QA Testing
**Date:** 2026-02-15

---

## 🧪 Quick Test Checklist

### API Testing (Postman/cURL)

#### Complaints API Endpoints

**GET /api/complaints**
- [ ] Returns 200 with paginated complaint array
- [ ] Default: page=1, limit=20
- [ ] Pagination includes: page, limit, total, totalPages
- [ ] Returns fields: _id, complaint_type, status, priority, subject, days_since_submitted
- [ ] Auth required: 401 if no token
- [ ] Accessible to all authenticated users
- [ ] RBAC: Citizen sees only own, police see against them, admin sees all

**GET /api/complaints?status=submitted**
- [ ] Filters by status (case-sensitive)
- [ ] Returns only complaints with status=submitted
- [ ] No results returns 200 with empty array

**GET /api/complaints?complaint_type=wrongful_fine**
- [ ] Filters by complaint type
- [ ] Types: misconduct, wrongful_fine, evidence_tampering, procedural_violation, corruption, other
- [ ] Case-insensitive matching

**GET /api/complaints?priority=high**
- [ ] Filters by priority (low, medium, high, critical)
- [ ] Returns only complaints with priority=high

**GET /api/complaints?against_officer_id=X**
- [ ] Filters by officer being complained against
- [ ] Returns complaints for specific officer

**GET /api/complaints?page=2&limit=10**
- [ ] Returns page 2 with 10 results per page
- [ ] skip = (page-1)*limit = (2-1)*10 = 10
- [ ] page < 1 normalizes to page=1
- [ ] limit > 100 caps at limit=100

**GET /api/complaints?sort_by=submitted_at&sort_order=desc**
- [ ] Sorts by field and direction
- [ ] Default: submitted_at, desc (newest first)

**POST /api/complaints**
- [ ] Requires Authorization header with valid token
- [ ] Required body: complaint_type, subject, description, priority
- [ ] Optional body: against_officer_id, fine_id, vault_id, supporting_evidence
- [ ] Validates: complaint_type enum, description length (50+ chars)
- [ ] Rules: Cannot file against self, fine/officer must exist if provided
- [ ] Checks: No duplicate within 7 days
- [ ] Actions: Creates complaint with status=submitted, auto-assigns to admin
- [ ] Logs: 2 AuditLog entries (submission + assignment)
- [ ] Returns: 201 with created complaint data
- [ ] Error: 400 if required fields missing
- [ ] Error: 409 if duplicate complaint exists

**PATCH /api/complaints/:id**
- [ ] Requires Authorization header
- [ ] Allowed fields: status, priority, resolution, assigned_to
- [ ] Validates: Status transitions (submitted → under_review → investigating → resolved/dismissed/escalated)
- [ ] Rules: resolved/dismissed requires resolution text
- [ ] Actions: Updates complaint, creates AuditLog entry
- [ ] Returns: 200 with updated complaint
- [ ] Error: 400 if status transition invalid
- [ ] Error: 404 if complaint not found
- [ ] RBAC: Admin or assigned_to user only (403 otherwise)

**DELETE /api/complaints/:id**
- [ ] Requires Authorization header
- [ ] Validates: Can only delete if status=submitted
- [ ] Actions: Soft deletes complaint (marks deleted), creates AuditLog entry
- [ ] Returns: 200 success
- [ ] Error: 400 if cannot delete (already reviewed)
- [ ] Error: 404 if complaint not found
- [ ] RBAC: Admin only (403 for other roles)

#### Analytics API Endpoint

**GET /api/analytics/officers**
- [ ] Returns 200 with officer analytics array
- [ ] No auth: 401
- [ ] Non-admin: 403 Forbidden
- [ ] Returns fields: officer_id, officer_name, department, total_fines_issued
- [ ] Computes: accuracy_rate (%), false_fine_rate (%), complaint_rate (%)
- [ ] Includes: total_complaints, complaints_by_type breakdown
- [ ] Includes: trend (improving/stable/declining)
- [ ] Includes: top_violations array (top 5)

**GET /api/analytics/officers?period=last_month**
- [ ] Filters data to last 30 days
- [ ] Period options: last_month, last_quarter, last_year, custom
- [ ] Calculates date ranges correctly
- [ ] Returns metrics for period

**GET /api/analytics/officers?period=custom&start_date=2026-01-01&end_date=2026-01-31**
- [ ] Custom date range filtering
- [ ] Validates: start_date < end_date
- [ ] Returns metrics for custom range

**GET /api/analytics/officers?officer_id=X**
- [ ] Filters to single officer
- [ ] Returns single officer's metrics
- [ ] Returns 200 even if officer has no data

**Caching Verification**
- [ ] First request: GET /api/analytics/officers (slower, calculates metrics)
- [ ] Second identical request: (instant, served from cache)
- [ ] Different officer_id: Calculates fresh (not cached)
- [ ] After 1 hour: Cache expires, recalculates

---

### Frontend Marketplace Testing

#### Page Load
- [ ] `/admin/analytics` loads without errors
- [ ] Auth check redirects non-authenticated users to /login
- [ ] Auth check redirects non-admin users to /login
- [ ] User info displays correctly in sidebar (name, role)
- [ ] Sidebar navigation renders correctly
- [ ] Top header with hamburger toggle renders
- [ ] Mobile: hamburger toggle works (sidebar appears/disappears)

#### Filter Section
- [ ] Period selector renders: Last Month, Quarter, Year options
- [ ] Department dropdown populated with departments from data
- [ ] Officer dropdown populated with officers
- [ ] Filters update results in real-time (debounced)
- [ ] Changing period: All charts update with new data
- [ ] Selecting officer: All data filters to that officer

#### KPI Cards
- [ ] 5 cards display: Total Officers, Avg Accuracy, Avg Complaint Rate, Total Complaints, Total Fines
- [ ] Numbers update when filters change
- [ ] Formatting: Numbers properly formatted (percentages, counts)
- [ ] Cards visible and readable on all screen sizes

#### Charts Section
- [ ] Bar Chart: Officer Accuracy Rates renders
  - [ ] X-axis: Officer names
  - [ ] Y-axis: Accuracy percentage (0-100%)
  - [ ] Colors: Green (>80%), Yellow (60-80%), Red (<60%)
  - [ ] Responsive to filter changes
  - [ ] Hover tooltips show exact percentages

- [ ] Scatter Chart: False Fine Rate vs Complaint Rate renders
  - [ ] X-axis: False fine rate %
  - [ ] Y-axis: Complaint rate %
  - [ ] Bubble size represents total fines
  - [ ] Responsive and interactive

#### Officer Table
- [ ] Table renders with all officers
- [ ] Columns: Name, Department, Accuracy%, Complaint Rate%, Fines, Complaints, Trend, Details
- [ ] Sortable: Click column header to sort
- [ ] Color-coded: Green (>80%), Yellow (60-80%), Red (<60%) for accuracy
- [ ] Pagination: 20 per page with Previous/Next buttons
- [ ] Pagination disabled appropriately on first/last page
- [ ] Details button opens modal
- [ ] Data updates when filters change

#### Officer Details Modal
- [ ] Clicking "Details" button opens modal
- [ ] Modal displays:
  - [ ] Officer name and ID
  - [ ] Department
  - [ ] Performance metrics (accuracy, false fine rate, complaint rate)
  - [ ] Complaints count and recent complaints list
- [ ] "Close" button closes modal
- [ ] Clicking outside modal (backdrop) closes it
- [ ] Modal scrolls on small screens if content too large

#### Error Handling
- [ ] Network error shows error banner
- [ ] API error (403) shows appropriate permission error
- [ ] API error (500) shows server error message
- [ ] Empty state displays when no officers found
- [ ] Loading spinner shows while fetching data

#### Mobile Responsiveness
- [ ] Sidebar collapses on mobile (< 1024px)
- [ ] Hamburger menu appears and functions
- [ ] KPI metric cards stack vertically
- [ ] Filter inputs stack vertically
- [ ] Lawyer cards stack single column
- [ ] Charts reflow to single column
- [ ] Modals fit mobile viewport (scrollable if needed)
- [ ] Buttons remain clickable and properly sized
- [ ] Text legible (no overflow or truncation issues)
- [ ] Portrait and landscape orientations work correctly

---

## 🔬 End-to-End Test Scenarios

### Scenario 1: Citizen Files Complaint Against Officer

**Setup:**
- Logged in as citizen user
- Fine exists (issued by target officer)
- Officer (police) account exists

**Steps:**
```
1. Navigate to complaint filing UI (to be created in Phase 5.4)
2. Fill complaint form:
   - complaint_type: "wrongful_fine"
   - against_officer_id: [selected officer]
   - fine_id: [associated fine]
   - subject: "Fine issued incorrectly"
   - description: "I was not speeding, officer issued fine unjustly" (50+ chars)
   - priority: "medium"
3. Click submit

API Call: POST /api/complaints
  - Validates: Description > 50 chars ✓
  - Validates: Officer exists ✓
  - Validates: Fine exists ✓
  - Validates: No self-reporting ✓
  - Checks: No duplicate in last 7 days ✓
  - Action: Creates complaint, status=submitted
  - Action: Auto-assigns to first available admin
  - Action: Creates 2 AuditLog entries

Database Verification:
  - Complaint created in complaints collection
  - status = "submitted"
  - assigned_to = [admin_id]
  - submitted_at = current timestamp
  - AuditLog entries: submission + assignment

Expected Result:
  - ✅ Complaint filed successfully
  - ✅ Citizen receives confirmation
  - ✅ Admin notified (async, future implementation)
```

---

### Scenario 2: Admin Reviews and Resolves Complaint

**Setup:**
- Complaint exists with status=submitted
- Admin user logged in
- Complaint details available

**Steps:**
```
1. Admin navigates to complaints management UI (future)
2. Opens complaint: sees type, subject, description, citizen, officer
3. Changes status: submitted → under_review
   API: PATCH /api/complaints/:id
   Body: { status: "under_review" }
   Expected: 200, AuditLog entry created

4. Reviews evidence, investigates
5. Changes status: under_review → resolved
   API: PATCH /api/complaints/:id
   Body: { status: "resolved", resolution: "Fine upheld after investigation" }
   Expected: 200, resolution saved, AuditLog entry

Database Verification:
  - Complaint.status = "resolved"
  - Complaint.resolution = "Fine upheld after investigation"
  - Complaint.resolved_at = current timestamp
  - AuditLog entries: 2 (status changes)

Expected Result:
  - ✅ Status transitions validated
  - ✅ Resolution documented
  - ✅ Audit trail complete
```

---

### Scenario 3: Admin Views Analytics Dashboard

**Setup:**
- 5+ officers with varying fines issued
- Complaints exist against some officers
- Verdicts issued for some fines (some guilty, some dismissed)
- Admin user logged in

**Steps:**
```
1. Navigate to /admin/analytics
   - Auth check passes (admin role)
   - Page loads: sidebar, header, filters, KPIs, charts

2. Default view (last_month):
   - GET /api/analytics/officers?period=last_month
   - API calculates metrics for all officers
   - Cache check: first request (calculates)
   - Results: Officer list with metrics

3. View KPI Cards:
   - Total Officers: Shows count (e.g., 5)
   - Avg Accuracy: Shows percentage (e.g., 75.5%)
   - Avg Complaint Rate: Shows percentage (e.g., 2.3%)
   - Total Complaints: Shows count (e.g., 12)
   - Total Fines: Shows count (e.g., 520)

4. Charts render:
   - Bar Chart: Shows accuracy for each officer
   - Scatter Chart: Shows false fine rate vs complaint rate

5. Table loads:
   - 20 officers per page
   - Columns: name, department, accuracy%, complaint_rate%, fines, complaints, trend, details
   - Color-coding: Based on accuracy rates
   - Sortable columns

5. Change period to last_quarter:
   - GET /api/analytics/officers?period=last_quarter
   - Page updates: All charts, table, KPIs refresh
   - Data: Last 90 days

6. Select specific officer:
   - Dropdown: officer="officer_id"
   - API call with officer filter
   - Charts update: Show only selected officer's data
   - Table shows: Only that officer's row

7. Click "Details" button:
   - Modal opens with officer profile
   - Shows: Name, ID, department, fines, accuracy, complaints, complaint rate
   - Modal closes: Click X or outside

8. Mobile view:
   - Resize window < 768px
   - Sidebar collapses (hamburger visible)
   - Charts reflow (1 column)
   - Table converts to card layout
   - KPIs stack vertically

Database/Cache Verification:
  - First analytics request: Slower (calculates metrics)
  - Second request (identical): Instant (cache hit)
  - Third request (different period): Slower (cache miss, recalculates)

Expected Result:
  - ✅ Dashboard loads and renders correctly
  - ✅ Filters work and cascade to all visualizations
  - ✅ Charts render with Recharts
  - ✅ Metrics calculate correctly
  - ✅ Caching improves performance
  - ✅ Mobile responsive
```

---

### Scenario 4: RBAC - Officer Cannot View Analytics

**Setup:**
- Logged in as police (officer) user
- Analytics endpoint exists

**Steps:**
```
1. Police officer tries accessing /admin/analytics
   - Auth check: Detects role ≠ admin
   - Action: Redirects to /login
   Expected: 302 redirect to /login

2. Police officer attempts API call:
   GET /api/analytics/officers
   Headers: Authorization: Bearer [officer_token]
   Expected: 403 Forbidden
   Message: "Permission denied. Only admins can access analytics"

Expected Result:
  - ✅ UI redirects unauthorized users
  - ✅ API returns 403 for non-admin
  - ✅ RBAC enforcement working
```

---

### Scenario 5: RBAC - Citizen Cannot Delete Complaints

**Setup:**
- Complaint exists (citizen filed it, status=submitted)
- Citizen user logged in

**Steps:**
```
1. Citizen attempts to delete own complaint:
   DELETE /api/complaints/:id
   Authorization: Bearer [citizen_token]
   Expected: 403 Forbidden
   Message: "Only admins can delete complaints"

2. Admin attempts to delete (status=submitted):
   DELETE /api/complaints/:id
   Authorization: Bearer [admin_token]
   Expected: 200 success
   Action: Complaint soft-deleted, AuditLog entry created

3. Admin attempts to delete (status=resolved):
   DELETE /api/complaints/:id
   Authorization: Bearer [admin_token]
   Expected: 400 Bad Request
   Message: "Can only delete complaints with status=submitted"

Expected Result:
  - ✅ Citizens cannot delete
  - ✅ Admins can delete (status=submitted only)
  - ✅ RBAC prevents unintended deletions
```

---

### Scenario 6: Caching Works Correctly

**Setup:**
- Analytics API endpoint working
- Cache TTL: 1 hour

**Steps:**
```
1. Request analytics (first time):
   GET /api/analytics/officers?period=last_month
   - Cache check: Miss (no cached data)
   - Action: Calculate metrics for all officers
   - Duration: ~500ms (calculation time)
   - Action: Store in cache with timestamp
   - Return: 200 with analytics data

2. Request identical analytics (cache hit):
   GET /api/analytics/officers?period=last_month
   - Cache check: Hit (data exists, timestamp < 1 hour old)
   - Duration: ~10ms (cache lookup)
   - Return: 200 with cached data

3. Request analytics (different period, cache miss):
   GET /api/analytics/officers?period=last_quarter
   - Cache check: Miss (different parameters)
   - Action: Calculate metrics for quarter
   - Duration: ~500ms (calculation time)
   - Return: 200 with new data

4. Wait > 1 hour:
   GET /api/analytics/officers?period=last_month
   - Cache check: Expired (timestamp > 1 hour old)
   - Action: Recalculate metrics
   - Duration: ~500ms (calculation time)
   - Return: 200 with refreshed data

Expected Result:
  - ✅ Cache improves response time (50x faster)
  - ✅ Cache expires correctly (1 hour)
  - ✅ Different queries not cached together
```

---

### Scenario 7: Metrics Calculation Accuracy

**Setup:**
- Known data in database:
  - Officer A: 10 fines issued
  - Verdicts: 8 guilty, 1 dismissed, 1 not_guilty
  - Complaints: 3 against Officer A
  - Violations: 5 speeding, 3 parking, 2 other

**Calculation Verification:**
```
Accuracy Rate:
  - Upheld verdicts: guilty (8) + settled (0) + reduced_fine (0) = 8
  - Total verdicts: 8 + 1 + 1 = 10
  - Accuracy: (8 / 10) × 100 = 80%
  - Expected: 80.0%

False Fine Rate:
  - Complaints: 3
  - Dismissed/not_guilty: 1 + 1 = 2
  - Problematic: 3 + 2 = 5
  - Total fines: 10
  - False rate: (5 / 10) × 100 = 50%
  - Expected: 50.0%

Complaint Rate:
  - Complaints: 3
  - Fines: 10
  - Rate: (3 / 10) × 100 = 30%
  - Expected: 30.0%

API Response Verification:
  - GET /api/analytics/officers?officer_id=A
  - Response.data[0].accuracy_rate: 80.0 ✓
  - Response.data[0].false_fine_rate: 50.0 ✓
  - Response.data[0].complaint_rate: 30.0 ✓

Expected Result:
  - ✅ Accuracy rate calculated correctly
  - ✅ False fine rate calculated correctly
  - ✅ Complaint rate calculated correctly
```

---

### Scenario 8: Trend Analysis

**Setup:**
- Officer data for last 3 months:
  - Month 1: 50 complaints
  - Month 2: 40 complaints
  - Month 3: 30 complaints (declining)

**Steps:**
```
1. GET /api/analytics/officers?officer_id=X&period=last_quarter
   - API analyzes last 3 months
   - Month 1 complaints: 50
   - Month 2 complaints: 40
   - Month 3 complaints: 30
   - Trend: Declining (each month < previous)
   - Expected: trend = "improving"

2. Officer with stable trend:
   - Month 1: 25 complaints
   - Month 2: 26 complaints
   - Month 3: 24 complaints
   - Trend: Relatively flat
   - Expected: trend = "stable"

3. Officer with declining trend:
   - Month 1: 10 complaints
   - Month 2: 15 complaints
   - Month 3: 20 complaints
   - Trend: Increasing (each month > previous)
   - Expected: trend = "declining"

Expected Result:
  - ✅ Trend calculation correct
  - ✅ Icons match trend (📈/→/📉)
```

---

## 📊 Test Execution Checklist

### Pre-Test Setup
- [ ] Database populated with test data:
  - [ ] 10+ officer accounts
  - [ ] 50+ fines issued by various officers
  - [ ] 20+ complaints filed
  - [ ] 15+ verdicts issued
- [ ] Test users exist:
  - [ ] citizen_test, police_test, judge_test, admin_test
- [ ] All users have valid JWT tokens
- [ ] Application deployed/running locally (npm run dev)

### API Tests (Using Postman/cURL)
- [ ] All GET /api/complaints filters work ✓
- [ ] All POST /api/complaints validation works ✓
- [ ] All PATCH /api/complaints updates work ✓
- [ ] All DELETE /api/complaints restrictions work ✓
- [ ] GET /api/analytics/officers returns metrics ✓
- [ ] Caching works (1-hour TTL) ✓
- [ ] RBAC enforcement across all endpoints ✓
- [ ] AuditLog entries created for operations ✓

### Frontend Tests
- [ ] Page loads, renders without errors ✓
- [ ] Auth check works correctly ✓
- [ ] All filter combinations work ✓
- [ ] Charts render with correct data ✓
- [ ] Table sortable and paginated ✓
- [ ] Modal opens/closes correctly ✓
- [ ] Mobile responsive (< 768px) ✓
- [ ] Error states display clearly ✓
- [ ] Loading states show while fetching ✓

### End-to-End Tests
- [ ] Citizen files complaint ✓
- [ ] Admin reviews and resolves ✓
- [ ] Analytics calculated correctly ✓
- [ ] Trend analysis accurate ✓
- [ ] Metrics match expected values ✓
- [ ] RBAC prevents unauthorized access ✓
- [ ] Caching improves performance ✓
- [ ] Audit logging complete ✓

### Security Tests
- [ ] Unauthorized access returns 401 ✓
- [ ] RBAC restrictions return 403 ✓
- [ ] Input validation prevents injection ✓
- [ ] Complaint ownership verified ✓
- [ ] Officer existence validated ✓

---

## 🧯 Testing Edge Cases

### Edge Case 1: Officer with No Fines
```
Officer exists but has issued 0 fines.
Expected: Analytics returns all zeros, trend = "stable"
Actual: _______________
```

### Edge Case 2: Complaint with Missing Officer
```
POST /api/complaints with non-existent against_officer_id
Expected: 400 or 404 error, clear message
Actual: _______________
```

### Edge Case 3: Status Transition Backward
```
PATCH /api/complaints with status: resolved → submitted
Expected: 400 error, "Invalid status transition"
Actual: _______________
```

### Edge Case 4: Resolve Without Resolution Text
```
PATCH /api/complaints with status: resolved, no resolution field
Expected: 400 error, "Resolution text required"
Actual: _______________
```

### Edge Case 5: Duplicate Complaint Within 7 Days
```
POST first complaint: timestamp X
POST second similar complaint: timestamp X + 2 days
Expected: 409 error, "Duplicate complaint exists"
Actual: _______________
```

### Edge Case 6: Analytics with No Data
```
GET /api/analytics/officers for officer with 0 fines
Expected: Returns officer with metrics = 0, not null
Actual: _______________
```

---

## 📝 Test Report Template

Use this for documenting results:

```
TEST CASE: File Complaint - Wrongful Fine
Date: ________________
Tester: ________________
Environment: Development

STEPS:
1. POST /api/complaints with valid body
2. Verify response 201
3. Check AuditLog entries

EXPECTED:
- Status 201 Created
- Complaint in database with status=submitted
- 2 AuditLog entries created

ACTUAL:
_________________________

STATUS: ✅ PASS / ❌ FAIL

NOTES:
_________________________
```

---

## 🚀 Running the Tests

### API Testing with cURL
```bash
# File complaint
curl -X POST http://localhost:3000/api/complaints \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{
    "complaint_type": "wrongful_fine",
    "against_officer_id": "...",
    "subject": "Fine issued incorrectly",
    "description": "Officer issued fine without proper justification...",
    "priority": "high"
  }'

# Get complaints
curl -H "Authorization: Bearer <TOKEN>" \
  "http://localhost:3000/api/complaints?status=submitted&priority=high"

# Get analytics
curl -H "Authorization: Bearer <TOKEN>" \
  "http://localhost:3000/api/analytics/officers?period=last_month"
```

### Frontend Testing
```bash
# Start dev server
npm run dev

# Navigate to
http://localhost:3000/admin/analytics

# Test as different roles using browser dev tools (change token in localStorage)
```

### Database Verification
```bash
# Connect to MongoDB
mongosh

# Check complaints
db.complaints.findOne({status: "submitted"})

# Check audit logs
db.auditlogs.find({resource_type: "complaint"}).pretty()

# Check analytics data
db.fines.aggregate([{$group: {_id: "$officer_id", count: {$sum: 1}}}])
```

---

## ✅ Test Summary

| Category | Count | Status |
|----------|-------|--------|
| API endpoints | 6 | Ready |
| Filter scenarios | 10 | Ready |
| RBAC scenarios | 5 | Ready |
| Input validation | 8 | Ready |
| Frontend components | 7 | Ready |
| Mobile responsiveness | 6 | Ready |
| Pagination tests | 4 | Ready |
| End-to-end workflows | 4 | Ready |
| Edge cases | 6 | Ready |
| Security tests | 5 | Ready |
| Caching tests | 4 | Ready |
| Metrics calculation | 3 | Ready |
| **Total Tests** | **68** | **Ready** |

---

**Ready to Begin QA Testing!** 🚀

All test scenarios are documented and ready to execute. Follow the checklists above to validate Phase 5.3 implementation.
