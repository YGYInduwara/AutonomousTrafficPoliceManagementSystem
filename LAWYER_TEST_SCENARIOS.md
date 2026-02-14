# Lawyer Marketplace - Test Scenarios & Verification Guide

**Document:** Testing Plan for Phase 5.2 Implementation
**Status:** Ready for Testing
**Date:** 2026-02-14

---

## 🧪 Quick Test Checklist

### API Testing (Postman/cURL)

#### Lawyers List API
- `GET /api/lawyers`
  - [ ] Returns 200 with paginated lawyer array
  - [ ] Default: page=1, limit=12
  - [ ] Pagination includes: page, limit, total, totalPages
  - [ ] Returns fields: _id, name, email, phone, barCouncilId, specialization, rating, hourlyRate, casesHandled, experienceLevel, daysExperience
  - [ ] Auth required: 401 if no token
  - [ ] Accessible to all authenticated users

- `GET /api/lawyers?specialization=traffic`
  - [ ] Filters by specialization (case-insensitive)
  - [ ] Example: "Traffic", "traffic", "TRAFFIC" all match
  - [ ] No results returns 200 with empty array

- `GET /api/lawyers?minRating=4`
  - [ ] Filters by minimum rating (0-5)
  - [ ] Returns lawyers with rating >= 4
  - [ ] minRating=6 returns 400 error
  - [ ] minRating=-1 returns 400 error

- `GET /api/lawyers?maxHourlyRate=5000`
  - [ ] Filters by maximum hourly rate
  - [ ] Returns lawyers with hourlyRate <= 5000
  - [ ] maxHourlyRate=invalid returns 400 error
  - [ ] maxHourlyRate=-100 returns 400 error

- `GET /api/lawyers?search=john`
  - [ ] Searches by lawyer name (case-insensitive)
  - [ ] Also searches by barCouncilId
  - [ ] Returns partial matches (e.g., "John" matches "John Smith")

- `GET /api/lawyers?page=2&limit=20`
  - [ ] Returns page 2 with 20 results per page
  - [ ] page=0 normalized to page=1
  - [ ] limit=200 capped to limit=100
  - [ ] skip = (page-1)*limit (correct offset calculation)

- `GET /api/lawyers?specialization=traffic&minRating=4&maxHourlyRate=5000`
  - [ ] Multiple filters applied together (AND logic)
  - [ ] Only returns lawyers matching ALL criteria

#### Vault Lawyer Assignment API

- `GET /api/vaults/[vaultId]/lawyer`
  - [ ] Returns 200 with assigned lawyer details (if assigned)
  - [ ] Returns 200 with { success: true, lawyer: null } if not assigned
  - [ ] Auth required: 401 if no token
  - [ ] RBAC: Vault owner can view, escalated not-accessible without escalation
  - [ ] Returns 404 if vault doesn't exist

- `POST /api/vaults/[vaultId]/lawyer`
  - [ ] Requires lawyer_id in body
  - [ ] Requires Authorization header with valid token
  - [ ] RBAC: Only judge, court_staff, admin can assign (citizen/police get 403)
  - [ ] Validates lawyer exists and has role='lawyer'
  - [ ] Validates lawyer.isVerified = true
  - [ ] Validates vault exists and is accessible
  - [ ] Returns 201 on success with lawyer details
  - [ ] Adds lawyer_id to Vault
  - [ ] Adds lawyer_id to Vault.allowed_users
  - [ ] Updates CourtSchedule.lawyer_id if schedule exists
  - [ ] Creates AuditLog entry for vault update
  - [ ] Error: lawyer already assigned returns appropriate response
  - [ ] Error: non-escalated vault (if policy enforced) returns 400
  - [ ] Error: invalid lawyer_id returns 404

- `DELETE /api/vaults/[vaultId]/lawyer`
  - [ ] Requires Authorization header
  - [ ] RBAC: Only judge and admin can remove (court_staff/citizen get 403)
  - [ ] Removes lawyer_id from Vault (sets to null)
  - [ ] Removes from Vault.allowed_users
  - [ ] Clears CourtSchedule.lawyer_id if exists
  - [ ] Creates AuditLog entry for removal
  - [ ] Returns 200 on success
  - [ ] Returns 404 if vault doesn't exist

### Frontend Marketplace Testing

#### Page Load
- [ ] `/lawyer/marketplace` loads without errors
- [ ] Auth check redirects non-authenticated users to /login
- [ ] User info displays correctly in sidebar (name, role)
- [ ] Sidebar navigation menu displays correctly
- [ ] Top header with hamburger toggle renders
- [ ] Mobile: hamburger toggle works (sidebar appears/disappears)

#### Search & Filter Section
- [ ] All filter inputs render: search, specialization, minRating, maxHourlyRate
- [ ] "Clear Filters" button appears only when filters are active
- [ ] Filters update results in real-time (debounced)
- [ ] Search field (text input) works
- [ ] Specialization field (text input) works
- [ ] Min rating dropdown has options: (empty), 0, 2, 3, 4, 4.5
- [ ] Max hourly rate field (number input) works
- [ ] Combining multiple filters works correctly

#### Lawyer Cards Grid
- [ ] Grid displays lawyers (12 per page by default)
- [ ] Each card shows:
  - [ ] Lawyer name
  - [ ] Bar Council ID
  - [ ] Specialization badge (green)
  - [ ] Rating stars (filled/unfilled SVG)
  - [ ] Rating number (e.g., "4.5")
  - [ ] Hourly rate (LKR formatting)
  - [ ] Cases handled (count)
  - [ ] Experience level (calculated from createdAt)
  - [ ] "Profile" button
  - [ ] "Book" button (conditional on role)
- [ ] Cards are clickable (buttons are functional)
- [ ] Cards hover effect visible (shadow/color change)
- [ ] Grid is responsive: 1 col (mobile) → 2 cols (tablet) → 3 cols (desktop)

#### Pagination
- [ ] Pagination controls visible below lawyer cards
- [ ] "Previous" button disabled on page 1
- [ ] "Next" button disabled on last page
- [ ] Page indicator shows current page and total pages
- [ ] Clicking "Next" loads page 2
- [ ] Clicking "Previous" loads previous page
- [ ] Page state persists when opening/closing modals

#### Profile Modal
- [ ] Clicking "Profile" button opens profile modal
- [ ] Modal displays lawyer information:
  - [ ] Full name
  - [ ] Bar Council ID
  - [ ] Specialization
  - [ ] Rating (with stars)
  - [ ] Hourly rate (LKR)
  - [ ] Cases handled
  - [ ] Experience level
  - [ ] Contact info (email, phone)
- [ ] "Book Now" button visible (conditional on role)
- [ ] "Close" button closes modal
- [ ] Clicking outside modal (backdrop) closes it
- [ ] Modal scrolls on small screens

#### Booking Modal
- [ ] Clicking "Book" button opens booking modal
- [ ] Modal shows:
  - [ ] Selected lawyer name (readonly)
  - [ ] Case selection dropdown
  - [ ] Case dropdown populated with escalated_to_court vaults
  - [ ] Each case shows: "case_number - LKR fine_amount"
  - [ ] Notes textarea (optional)
- [ ] Case selection is required (form disabled without selection)
- [ ] Notes field is optional
- [ ] "Cancel" button closes modal without submitting
- [ ] "Confirm" button submits booking
- [ ] Loading spinner shows during submission
- [ ] Success message displays after booking
- [ ] Modal closes on success
- [ ] Error message displays if booking fails
- [ ] Error messages clear when attempting resubmission

#### Error Handling
- [ ] Network error shows error banner
- [ ] Invalid filters show error message
- [ ] Permission denied (403) shows appropriate message
- [ ] Not found (404) shows appropriate message
- [ ] Empty state displays when no lawyers found
- [ ] Empty state message: "No lawyers found. Try adjusting your filters."

#### Mobile Responsiveness
- [ ] Sidebar collapses on mobile (< 1024px)
- [ ] Hamburger menu appears on mobile
- [ ] Metric cards stack vertically on mobile
- [ ] Filter inputs stack vertically on mobile
- [ ] Lawyer cards stack single column on mobile
- [ ] Modals fit mobile viewport (scrollable if needed)
- [ ] Buttons remain clickable on mobile
- [ ] Text legible on small screens (no overflow)

---

## 🔬 End-to-End Test Scenarios

### Scenario 1: Browse Lawyers and Apply Filters

**Setup:**
- Database has 5+ lawyer accounts with varying specializations, ratings, and hourly rates
- Test data: 2 traffic lawyers (rating 4-5), 3 civil lawyers (rating 2-3)

**Steps:**
```
1. Navigate to /lawyer/marketplace
2. Marketplace loads with default 12 lawyers, page 1
3. Type "traffic" in specialization field
4. Results update to show only traffic lawyers
5. Verify: Count matches traffic lawyers in database
6. Select minRating = 4
7. Results update to show traffic lawyers with rating >= 4
8. Verify: Only high-rated traffic lawyers displayed
9. Enter maxHourlyRate = 3000
10. Results update to show traffic lawyers, rating >= 4, rate <= 3000
11. Click "Clear Filters" button
12. All filters reset, full lawyer list displays again
```

**Expected Result:**
- ✅ Filters work individually and combined
- ✅ Results update in real-time
- ✅ Pagination resets to page 1 on filter change
- ✅ Clear Filters button works

---

### Scenario 2: Judge Assigns Lawyer to Escalated Case

**Setup:**
- Logged in as judge user
- Database has 1 vault with status = escalated_to_court
- Lawyer account exists with role='lawyer' and isVerified=true

**Steps:**
```
1. Navigate to /lawyer/marketplace
2. Marketplace loads with lawyer list
3. Click "Book" button on selected lawyer (or "Profile" → "Book Now")
4. Booking modal opens
5. Case dropdown displays (should show escalated vault)
6. Select case from dropdown
7. Optionally add notes: "Request this specialist for traffic case"
8. Click "Confirm" button
9. Loading spinner shows
10. Success message displays: "Lawyer assigned successfully!"
11. Modal closes
12. Marketplace page refreshes
```

**Verify in Database:**
```javascript
// Vault collection
db.vaults.findOne({_id: ObjectId("...")})
// Should show:
{
  lawyer_id: ObjectId("..."),
  allowed_users: [ObjectId("..."), ObjectId("lawyer_id")],
  ...
}

// CourtSchedule collection
db.courtschedules.findOne({vault_id: ObjectId("...")})
// Should show:
{
  lawyer_id: ObjectId("..."),
  ...
}

// AuditLog collection
db.auditlogs.find({resource_type: "vault"})
// Should show entries for vault lawyer assignment
```

**Expected Result:**
- ✅ Booking succeeds
- ✅ Lawyer added to vault.allowed_users
- ✅ CourtSchedule.lawyer_id updated
- ✅ AuditLog records assignment
- ✅ Lawyer can now access vault

---

### Scenario 3: RBAC - Court Staff Cannot Assign Lawyer

**Setup:**
- Logged in as court_staff user

**Steps:**
```
1. Navigate to /lawyer/marketplace
2. View lawyer cards
3. Verify: "Book" button does NOT appear on any card (conditional rendering)
4. Verify: "Profile" button appears and opens modal
5. In profile modal, "Book Now" button should NOT appear
6. If attempting via API:
   POST /api/vaults/[vaultId]/lawyer
   Headers: Authorization: Bearer <court_staff_token>
   Body: {"lawyer_id": "..."}
   Expected: 403 Forbidden
   Message: "Only judges and administrators can assign lawyers"
```

**Expected Result:**
- ✅ "Book" button hidden from court_staff UI
- ✅ API call returns 403 Forbidden
- ✅ RBAC enforcement works correctly

---

### Scenario 4: RBAC - Citizen Cannot Assign Lawyer

**Setup:**
- Logged in as citizen user

**Steps:**
```
1. Navigate to /lawyer/marketplace
2. Verify: "Book" button does NOT appear
3. Verify: Can only view and filter lawyers
4. If attempting via API:
   POST /api/vaults/[vaultId]/lawyer (even own vault)
   Expected: 403 Forbidden
   Message: "Only judges and administrators can assign lawyers"
```

**Expected Result:**
- ✅ "Book" button hidden from citizen
- ✅ API returns 403 Forbidden
- ✅ Citizens can browse but not book

---

### Scenario 5: RBAC - Admin Can Assign Lawyer

**Setup:**
- Logged in as admin user

**Steps:**
```
1. Navigate to /lawyer/marketplace
2. Verify: "Book" button appears on all lawyer cards
3. Select lawyer and case
4. Click "Book" or "Profile" → "Book Now" → "Confirm"
5. Verify: Booking succeeds (201)
6. Assign same lawyer to different case
   Expected: 200 OK, assignment updated/added
```

**Expected Result:**
- ✅ Admin can book any lawyer for any case
- ✅ Multiple assignments tracked correctly

---

### Scenario 6: Mobile Responsiveness

**Setup:**
- Open browser on mobile device (< 768px width)

**Steps:**
```
1. Load /lawyer/marketplace
2. Verify sidebar is hidden (hamburger toggle visible)
3. Click hamburger button
4. Verify sidebar slides in from left
5. Click outside sidebar or click hamburger again
6. Verify sidebar slides out
7. View lawyer cards
8. Verify cards stack single column (not 3 columns)
9. Filters should be readable and clickable
10. Open profile modal
11. Verify modal fits viewport and is scrollable
12. Rotate screen to landscape
13. Verify layout reflows, no broken styling
```

**Expected Result:**
- ✅ Sidebar toggle works
- ✅ Cards stack on mobile (1 col)
- ✅ Filters are accessible
- ✅ Modals fit viewport
- ✅ No horizontal scroll overflow

---

### Scenario 7: Pagination Works Correctly

**Setup:**
- Database has 30+ lawyers (more than 12 per page)

**Steps:**
```
1. Navigate to /lawyer/marketplace
2. Verify: Page 1 shows 12 lawyers
3. Pagination shows: "Page 1 of X"
4. "Previous" button is disabled
5. Click "Next" button
6. Verify: Page 2 loads with next 12 lawyers
7. Pagination shows: "Page 2 of X"
8. "Previous" button is now enabled
9. Click "Previous" button
10. Verify: Returns to page 1
11. Apply filter (e.g., specialization=traffic)
12. Verify: Pagination resets to page 1
```

**Expected Result:**
- ✅ Pagination calculates correct skip/limit
- ✅ Page state updates correctly
- ✅ Button states reflect page position
- ✅ Filters reset pagination to page 1

---

### Scenario 8: Edge Case - Lawyer Already Assigned

**Setup:**
- Vault already has lawyer_id set
- Judge tries to assign different lawyer

**Steps:**
```
1. Click "Book" button
2. Select same vault (already has lawyer)
3. Select different lawyer
4. Click "Confirm"
5. Response: 400 or 409 (depending on policy)
   Message: "Lawyer already assigned. Remove first or update assignment."
OR
   If update policy: 200 OK, lawyer updated
```

**Expected Result:**
- ✅ Either prevents duplicate or updates
- ✅ Clear error message if prevented
- ✅ AuditLog reflects action

---

### Scenario 9: Filter Validation

**Test 1: Invalid minRating**
```
GET /api/lawyers?minRating=10
Expected: 400 Bad Request
Message: "Invalid minRating. Must be between 0 and 5."
```

**Test 2: Invalid maxHourlyRate**
```
GET /api/lawyers?maxHourlyRate=invalid
Expected: 400 Bad Request
Message: "Invalid maxHourlyRate. Must be a positive number."
```

**Test 3: Negative hourlyRate**
```
GET /api/lawyers?maxHourlyRate=-1000
Expected: 400 Bad Request
```

**Test 4: Pagination bounds**
```
GET /api/lawyers?page=0&limit=500
Expected: 200 OK, but page=1, limit=100 (clamped to bounds)
```

**Expected Result:**
- ✅ All invalid inputs caught and validated
- ✅ Helpful error messages returned
- ✅ Invalid pagination queries normalized

---

### Scenario 10: Audit Logging

**Setup:**
- Judge assigns lawyer to case
- Lawyer is subsequently removed

**Steps:**
```
1. POST /api/vaults/[vaultId]/lawyer
   Expected: AuditLog entries created
2. DELETE /api/vaults/[vaultId]/lawyer
   Expected: AuditLog entry for removal
3. Query AuditLog:
   db.auditlogs.find({resource_type: "vault", resource_id: ObjectId(...)})
```

**Verify Logged Entries:**
- Lawyer assignment entry
- Lawyer removal entry
- Each has: user_id, action, resource_type, description, timestamp

**Expected Result:**
- ✅ All lawyer operations logged
- ✅ Audit trail is complete
- ✅ Timestamps are accurate

---

## 📊 Test Execution Checklist

### Pre-Test Setup
- [ ] Database has 5+ lawyer accounts with variety of specialization/rating/rate
- [ ] Database has 2+ escalated_to_court vaults
- [ ] Test users exist: judge, court_staff, citizen, admin
- [ ] All users have valid JWT tokens (can login)
- [ ] Application deployed/running locally

### API Tests
- [ ] Run all GET /api/lawyers filters ✓
- [ ] Run all POST /api/vaults/[vaultId]/lawyer RBAC tests ✓
- [ ] Run DELETE /api/vaults/[vaultId]/lawyer tests ✓
- [ ] Verify AuditLog entries created ✓

### Frontend Tests
- [ ] Load marketplace, verify all components render ✓
- [ ] Test all filter combinations ✓
- [ ] Test pagination ✓
- [ ] Test modals (profile, booking) ✓
- [ ] Test mobile responsiveness ✓
- [ ] Test error scenarios ✓

### End-to-End Tests
- [ ] Judge books lawyer for case ✓
- [ ] Verify lawyer has vault access ✓
- [ ] Verify case queue shows lawyer assignment ✓
- [ ] Remove lawyer assignment ✓
- [ ] Verify lawyer access revoked ✓

### Security Tests
- [ ] Unauthorized access returns 401 ✓
- [ ] RBAC restrictions enforced (403) ✓
- [ ] Input validation prevents injection ✓
- [ ] Vault ownership verified ✓

---

## ✅ Test Summary

| Test Area | Count | Status |
|-----------|-------|--------|
| API endpoints | 5 | Ready |
| Filter scenarios | 8 | Ready |
| RBAC scenarios | 4 | Ready |
| Input validation | 4 | Ready |
| Frontend components | 8 | Ready |
| Mobile responsiveness | 5 | Ready |
| Pagination tests | 3 | Ready |
| End-to-end workflows | 3 | Ready |
| Edge cases | 3 | Ready |
| Audit logging | 1 | Ready |
| **Total Tests** | **44** | **Ready** |

---

## 🚀 Running Tests

### API Testing (cURL)
```bash
# Get lawyers
curl -H "Authorization: Bearer <TOKEN>" \
  "http://localhost:3000/api/lawyers?page=1&limit=12"

# Get lawyers with specialization filter
curl -H "Authorization: Bearer <TOKEN>" \
  "http://localhost:3000/api/lawyers?specialization=traffic&minRating=4"

# Assign lawyer to case
curl -X POST http://localhost:3000/api/vaults/[vaultId]/lawyer \
  -H "Authorization: Bearer <TOKEN>" \
  -H "Content-Type: application/json" \
  -d '{"lawyer_id": "..."}'

# Remove lawyer from case
curl -X DELETE http://localhost:3000/api/vaults/[vaultId]/lawyer \
  -H "Authorization: Bearer <TOKEN>"
```

### Frontend Testing
```bash
# Start dev server
npm run dev

# Navigate to
http://localhost:3000/lawyer/marketplace

# Test as different roles
# - Judge: Can browse and book
# - Court Staff: Can browse only
# - Citizen: Can browse only
# - Admin: Can browse and book
```

### Database Verification
```bash
# Connect to MongoDB
mongosh

# Check lawyers
db.users.find({role: "lawyer", isVerified: true}).pretty()

# Check vault lawyer assignments
db.vaults.find({lawyer_id: {$exists: true}}).pretty()

# Check audit logs
db.auditlogs.find({resource_type: "vault"}).pretty()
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

BROWSER: [Chrome/Firefox/Safari/Mobile]
DEVICE: [Desktop/Tablet/Mobile]
RESOLUTION: [e.g., 1920x1080]
```

---

**Ready to Start Testing!** 🚀

All components are implemented and ready for validation. Follow the test scenarios above to ensure the lawyer marketplace works correctly.
