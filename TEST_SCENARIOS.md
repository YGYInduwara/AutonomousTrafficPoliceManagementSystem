# Citizen Vault Flow - Test Scenarios

**Document:** Test Plan for Phase 4 Implementation
**Status:** Ready for Testing
**Date:** 2026-02-14

---

## 📋 QUICK REFERENCE - FILES MODIFIED/CREATED

### New Files ✅
- ✅ `app/api/auth/otp/route.ts` - OTP generation & verification with audit logging
- ✅ `app/citizen/vault/[vaultId]/page.tsx` - Citizen vault access page with accept/challenge flows
- ✅ `app/citizen/dashboard/page.tsx` - Citizen dashboard to list vaults
- ✅ `app/citizen/payments/page.tsx` - Payment page (stub)

### Modified Files ✅
- ✅ `app/citizen/vault/[vaultId]/page.tsx` - Added localStorage token storage, fixed navigation
- ✅ `app/api/auth/otp/route.ts` - Added audit logging for OTP verification

---

## 🧪 TEST SCENARIO 1: Happy Path - Accept Fine

### Prerequisites
1. **Create Test Data:**
   - Police Officer account with valid credentials
   - Driver/Citizen with NIC (e.g., `200012345678`)
   - Phone number for OTP (e.g., `0714310048`)

2. **Issue Test Fine:**
   ```bash
   POST /api/police/fines
   Authorization: Bearer <police_token>

   {
     "nic": "200012345678",
     "driver_name": "Test Driver",
     "phone": "0714310048",
     "vehicle_number": "CAB-1234",
     "violation_id": "speeding",
     "fine_amount": 5000,
     "location_address": "Main Street",
     "latitude": "6.934972",
     "longitude": "79.842574"
   }
   ```
   **Expected Response:**
   ```json
   {
     "success": true,
     "vault": {
       "vault_id": "VLT-20260214-XXXXX",
       "citizen_access_link": "/citizen/vault/VLT-20260214-XXXXX",
       "citizen_linked": false
     }
   }
   ```

### Test Steps

| # | Step | Action | Expected Result | Status |
|---|------|--------|-----------------|--------|
| 1 | Access vault | Visit `/citizen/vault/VLT-20260214-XXXXX` in browser | NIC verification form displayed | ⏳ |
| 2 | Enter NIC | Input `200012345678` and click "Send OTP" | OTP step shown, phone hint displayed | ⏳ |
| 3 | Check SMS/Console | OTP sent via SMS or logged to console | OTP code received (e.g., `123456`) | ⏳ |
| 4 | Enter OTP | Input 6-digit OTP and click "Verify Code" | Token stored in localStorage, vault details loaded | ⏳ |
| 5 | Review Fine | Scroll through fine details and evidence | Fine amount, violation, officer info visible | ⏳ |
| 6 | Accept Fine | Click "Accept Fine" button | Confirmation modal shown with amount | ⏳ |
| 7 | Confirm | Click "Yes, Accept Fine" button | Success screen shown | ⏳ |
| 8 | Navigate | Click "Proceed to Payment" | Redirected to `/citizen/payments` | ⏳ |
| 9 | Verify State | Go back and check dashboard | Vault shows status as "closed", decision as "accept" | ⏳ |
| 10 | Verify Logs | Check MongoDB AuditLog | Records show OTP generation, verification, and accept decision | ⏳ |

### Expected Audit Logs
```
1. OTP generated for vault VLT-20260214-XXXXX
2. OTP verification failed - 1 attempts made (if test wrong OTP first)
3. OTP verification successful for vault VLT-20260214-XXXXX
4. Vault status updated: accept → closed
5. (Any challenge uploads would be logged)
```

---

## 🧪 TEST SCENARIO 2: Dispute Path - Challenge Fine

### Prerequisites
1. **Same as Scenario 1** - Issue fine and receive vault ID

### Test Steps

| # | Step | Action | Expected Result | Status |
|---|------|--------|-----------------|--------|
| 1-5 | Setup | Same as Scenario 1, steps 1-5 | Vault details displayed | ⏳ |
| 6 | Challenge Fine | Click "Challenge Fine" button | Challenge form displayed | ⏳ |
| 7 | Select Reason | Choose from dropdown (e.g., "Wrong Vehicle") | Reason selected in form | ⏳ |
| 8 | Add Explanation | Type explanation in textarea | Text appears in form | ⏳ |
| 9 | Upload Evidence | Drag/drop evidence files (images, PDFs, etc.) | Files listed in form, can be removed | ⏳ |
| 10 | Add Witness | Fill in optional witness details | Witness info captured | ⏳ |
| 11 | Submit Challenge | Click "Submit Challenge" button | Success screen shown | ⏳ |
| 12 | Verify State | Check dashboard | Vault status = "escalated_to_court", decision = "dispute" | ⏳ |
| 13 | Verify Files | Check evidence files in vault | Challenge evidence uploaded with correct path | ⏳ |
| 14 | Verify Logs | Check AuditLog | Challenge submission logged with reason and file count | ⏳ |

### Expected Audit Logs
```
1. OTP generated for vault
2. OTP verification successful
3. Vault status updated: dispute → escalated_to_court
4. Evidence files uploaded (1+ records)
5. Witness details logged (if witness added)
```

---

## 🧪 TEST SCENARIO 3: Edge Cases & Error Handling

### 3.1 Invalid NIC
| Step | Action | Expected | Status |
|------|--------|----------|--------|
| 1 | Enter invalid NIC | Enter non-matching NIC and click "Send OTP" | Error: "NIC does not match the fine record" | ⏳ |

### 3.2 OTP Expiration
| Step | Action | Expected | Status |
|------|--------|----------|--------|
| 1 | Generate OTP | Send OTP (expires in 5 min) | OTP is active | ⏳ |
| 2 | Wait 5+ minutes | Wait for OTP to expire | OTP entry still allowed | ⏳ |
| 3 | Enter expired OTP | Enter OTP after 5 min | Error: "OTP has expired" | ⏳ |
| 4 | Request new | Click "Resend OTP" | New OTP sent | ⏳ |

### 3.3 Failed OTP Attempts
| Step | Action | Expected | Status |
|------|--------|----------|--------|
| 1 | Enter wrong OTP | Enter incorrect 6-digit code | Error: "Invalid OTP. 4 attempts remaining" | ⏳ |
| 2 | Attempt 2-5 | Enter wrong OTP 4 more times | Counter decrements: 3, 2, 1, 0 attempts | ⏳ |
| 3 | Locked out | Try after 5 failed attempts | Error: "Too many failed attempts. Request new OTP" | ⏳ |

### 3.4 Rate Limiting (OTP Resend)
| Step | Action | Expected | Status |
|------|--------|----------|--------|
| 1 | Send OTP | Click "Send OTP" | OTP sent | ⏳ |
| 2 | Resend immediately | Click "Resend OTP" before 60s | Error: "Wait 60 seconds" (or countdown shown) | ⏳ |
| 3 | Wait 60s | Wait for cooldown | Button becomes enabled | ⏳ |
| 4 | Resend | Click "Resend OTP" | New OTP sent | ⏳ |

### 3.5 Token Persistence
| Step | Action | Expected | Status |
|------|--------|----------|--------|
| 1 | Verify OTP | Complete OTP on vault page | Token stored in localStorage | ⏳ |
| 2 | Refresh page | Press F5 or reload | Page reloads, token in localStorage | ⏳ |
| 3 | State persists | Vault details still visible | No need to re-verify OTP | ⏳ |

### 3.6 Vault Already Closed
| Step | Action | Expected | Status |
|------|--------|----------|--------|
| 1 | Accept fine | Complete accept flow | Vault status = "closed" | ⏳ |
| 2 | Try again | Navigate to same vault again | Vault shows "Already Decided" banner | ⏳ |
| 3 | View only | View details | Can see fine & evidence, buttons disabled | ⏳ |

---

## 📊 TEST CHECKLIST

### OTP Route (`/api/auth/otp`)
- [ ] POST with `action: "generate"` returns OTP and phone hint
- [ ] SMS is sent (or console logs OTP if not configured)
- [ ] Rate limiting prevents rapid resends
- [ ] NIC validation blocks mismatched NICs
- [ ] POST with `action: "verify"` validates OTP format
- [ ] Failed attempts tracked (limit 5)
- [ ] Expired OTP rejected after 5 minutes
- [ ] Successful verification returns token + vault data
- [ ] Auto-creates citizen account if not registered
- [ ] Audit logs created for all actions

### Citizen Vault Page
- [ ] NIC input validates non-empty
- [ ] OTP resend shows 60-second countdown
- [ ] OTP input accepts only digits (max 6)
- [ ] Vault details display fine information
- [ ] Police evidence files shown (images, videos, documents)
- [ ] Officer information displayed (name, ID, department)
- [ ] Accept flow: confirmation modal shows fine amount
- [ ] Challenge flow: all form fields capture data
- [ ] React-dropzone upload allows multi-file selection
- [ ] Challenge form validation requires reason + explanation
- [ ] Success screen shows appropriate message (accept vs dispute)
- [ ] Navigation redirects to correct pages

### Citizen Dashboard
- [ ] Auth check: redirects to login if no token
- [ ] Vaults listed with fine details
- [ ] Status badges show correct colors
- [ ] Decision badges show correct status
- [ ] Click vault → navigates to `/citizen/vault/[vaultId]`
- [ ] Logout → clears localStorage, redirects to login
- [ ] Empty state shown if no vaults

### Payments Page
- [ ] Auth check: redirects to login if no token
- [ ] Placeholder message shown (pending implementation)
- [ ] Back to Dashboard button works

### Audit Logging
- [ ] OTP generation logged
- [ ] OTP verification success logged
- [ ] OTP verification failure logged (per attempt)
- [ ] Account auto-creation logged
- [ ] Decision submission logged

---

## 🔴 Known Limitations (Phase 4.1)

### Not Yet Implemented
- ❌ Payment gateway integration (Stripe/PayPal)
- ❌ Court escalation notifications
- ❌ Complaint record creation on dispute
- ❌ Witness verification
- ❌ Challenge evidence full-screen viewer
- ❌ Evidence file deletion

### Working Around These Limitations for Testing
1. **Payment Gateway:** Use stub page (`/citizen/payments`), manually mark fine as paid in DB
2. **Court Escalation:** Check vault status = "escalated_to_court" in DB instead of SMS
3. **Complaint Record:** Manually create in DB or skip for Phase 4.1
4. **Witness:** Data captured but not validated—test with dummy data

---

## 📝 Test Data Script

```javascript
// Paste in browser console to create test scenario
const testFine = {
  nic: "200012345678",
  driver_name: "John Test Driver",
  phone: "0714310048", // For real SMS: use valid LK number
  vehicle_number: "CAB-1234",
  violation_id: "speeding",
  fine_amount: 5000,
  location_address: "Colombo Fort Railway Station",
  latitude: "6.934972",
  longitude: "79.842574"
};

// Copy this fine data when issuing test fine in police portal
console.log(JSON.stringify(testFine));
```

---

## ✅ Definition of Done (For Phase 4)

- [x] OTP route created with SMS integration
- [x] Citizen vault page created with both decision flows
- [x] Token stored in localStorage (persistence fixed)
- [x] Navigation corrected (no redirect to /login)
- [x] Citizen dashboard created (access point)
- [x] Payments page created (stub)
- [x] Audit logging added (OTP + decisions)
- [x] All 3 test scenarios documented
- [ ] All edge cases tested and passing
- [ ] No console errors on production build
- [ ] Mobile responsive UI working
- [ ] Ready for Phase 4.2 (Payment integration)

---

## 🚀 Next Steps After Testing

1. **If all tests pass:**
   - Move to Phase 4.2 (Payment integration)
   - Add court escalation notifications
   - Create complaint records on disputes

2. **If issues found:**
   - Document in issue tracker
   - Fix and re-test
   - Update this test plan

---

## 📞 Support Notes

- **OTP Not Sending?** Check `SEND_LK_API_TOKEN` and `SEND_LK_SENDER_ID` in `.env.local`
- **Console Shows OTP?** SMS not configured—check console for test code
- **Token Lost on Refresh?** Verify localStorage keys: `citizen_token`, `citizen_nic`, `current_vault_id`
- **Dashboard Empty?** Ensure fine was issued and `citizen_linked: true` in response

---

**Ready to test? Start with Test Scenario 1: Happy Path - Accept Fine**
