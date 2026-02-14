# Payment Flow Test Scenarios

**Document:** Payment Testing Guide
**Status:** Ready for Testing
**Date:** 2026-02-14

---

## 🧪 TEST SCENARIO 4: Payment Processing (Success Path)

### Prerequisites
1. Complete Test Scenario 1 (Accept Fine) up to the success screen
2. Have transaction details (vault_id, fine_id, amount)
3. Be on success screen with "Proceed to Payment" button

### Test Steps

| # | Step | Action | Expected Result | Status |
|---|------|--------|-----------------|--------|
| 1 | Access payment | Click "Proceed to Payment" | Redirected to `/citizen/vault/[vaultId]/payment` | ⏳ |
| 2 | Load payment page | Wait for page load | Vault details displayed, form ready | ⏳ |
| 3 | Verify vault data | Check displayed details | Fine amount, violin, vehicle number correct | ⏳ |
| 4 | Select payment method | Choose "Credit/Debit Card" | Card selected (radio button filled) | ⏳ |
| 5 | Review amount | Verify "Pay LKR [amount]" | Amount matches fine amount exactly | ⏳ |
| 6 | Submit payment | Click "Pay LKR [amount]" button | Loading shown, button disabled, spinner visible | ⏳ |
| 7 | Wait for processing | Wait 2-3 seconds | Mock processor executes (95% success) | ⏳ |
| 8 | Success screen | Success page appears | Green checkmark, transaction ID, confirmation code | ⏳ |
| 9 | Verify details | Check payment info | Transaction ID, confirmation code, amount displayed | ⏳ |
| 10 | Navigate | Click "Back to Dashboard" | Redirected to `/citizen/dashboard` | ⏳ |

### Expected Outcomes

**On Success Screen:**
- ✅ Green checkmark icon
- ✅ "Payment Completed!" heading
- ✅ Transaction ID displayed (TXN-...)
- ✅ Confirmation code displayed (CONF-...)
- ✅ Amount shown: "LKR [amount]"
- ✅ Payment summary box (fine, vehicle, status: Paid & Archived)
- ✅ "Download receipt" text
- ✅ Back to Dashboard button functional

**In Database:**

```bash
# Check payment created
db.payments.findOne({ transaction_id: "TXN-..." })
  → status: "completed"
  → paid_at: (current date)
  → payer_id: (citizen id)
  → amount: (fine amount)

# Check vault archived
db.vaults.findOne({ vault_id: "VLT-..." })
  → status: "archived"
  → closed_at: (current date)
  → citizen_decision: "accept"

# Check fine marked paid
db.fines.findOne({ _id: ObjectId(...) })
  → status: "paid"
  → paid_at: (current date)
  → payment_method: "card"

# Check audit logs
db.auditlogs.find({
  resource_type: { $in: ["payment", "vault", "fine"] }
}).sort({ createdAt: -1 }).limit(10)
  → Should see entries for:
    - Payment created
    - Payment completed
    - Vault archived
```

---

## 🧪 TEST SCENARIO 5: Payment Processing (Failure Path)

### Prerequisites
- Same as Scenario 4
- Run test multiple times to trigger failure (5% failure rate)

### Test Steps

| # | Step | Action | Expected Result | Status |
|---|------|--------|-----------------|--------|
| 1-6 | Setup | Same as Scenario 4 | Payment form ready | ⏳ |
| 7 | Submit payment | Click "Pay" | Loading spinner shows | ⏳ |
| 8 | Wait for failure | Wait 2-3 seconds | Mock processor fails (5% chance) | ⏳ |
| 9 | Error displayed | Error message shown | "Payment declined. Please try another..." | ⏳ |
| 10 | Retry option | Form still visible | Can select different method and retry | ⏳ |
| 11 | Vault unchanged | Check vault status | Still "closed", not archived | ⏳ |

### Expected Outcomes

**On Failure:**
- ✅ Red error banner with message
- ✅ Payment form still visible
- ✅ Can select different payment method
- ✅ Can click "Pay" again to retry
- ✅ Back to Vault button available

**In Database:**
```bash
db.payments.findOne({ transaction_id: "TXN-..." })
  → status: "failed"
  → paid_at: null (not set)
  → gateway_response: { status: "failed", ... }

db.vaults.findOne({ vault_id: "VLT-..." })
  → status: "closed" (unchanged, NOT archived)

db.fines.findOne({ _id: ObjectId(...) })
  → status: "issued" (unchanged, NOT paid)

db.auditlogs.find({...})
  → "Payment failed" log entry created
```

---

## 🧪 TEST SCENARIO 6: Payment Edge Cases

### Case 6.1: Amount Mismatch
| Step | Action | Expected | Status |
|------|--------|----------|--------|
| 1 | Intercept API call | Change amount in request | Error: "Amount mismatch" | ⏳ |
| 2 | Verify DB | No payment created | Clean state | ⏳ |

### Case 6.2: Invalid Payment Method
| Step | Action | Expected | Status |
|------|--------|----------|--------|
| 1 | Intercept payment | Send invalid method | Error: "Invalid payment method" | ⏳ |
| 2 | UI shows allowed | Card/Transfer/Online/Wallet | Only valid options shown | ⏳ |

### Case 6.3: Unauthorized Payment
| Step | Action | Expected | Status |
|------|--------|----------|--------|
| 1 | Use different token | Citizen B tries Citizen A's vault | Error: "Permission denied" | ⏳ |
| 2 | Verify vault unchanged | Vault status still "closed" | No payment created | ⏳ |

### Case 6.4: Vault Not Found
| Step | Action | Expected | Status |
|------|--------|----------|--------|
| 1 | Invalid vault ID | Submit with non-existent vault_id | Error: "Vault not found" | ⏳ |
| 2 | User returned | Can see error clear on page | Graceful error handling | ⏳ |

### Case 6.5: Wrong Vault Status
| Step | Action | Expected | Status |
|------|--------|----------|--------|
| 1 | Vault not closed | Try paying for vault in 'open' status | Error: "Payment only after accept" | ⏳ |
| 2 | Vault not escalated | Try paying for escalated vault | Error message shown | ⏳ |

### Case 6.6: Unauthenticated Request
| Step | Action | Expected | Status |
|------|--------|----------|--------|
| 1 | No token | Remove token and submit | Error: "Unauthorized" | ⏳ |
| 2 | Redirect | Redirected to /login | Auth enforced | ⏳ |

---

## 🧪 TEST SCENARIO 7: UI Responsiveness & UX

### Mobile Testing

| Feature | Desktop | Tablet | Mobile | Status |
|---------|---------|--------|--------|--------|
| Payment form layout | ✓ visible | scrollable | scrollable | ⏳ |
| Summary sidebar | Sticky | Scrolls | Collapses | ⏳ |
| Button size | 48px | 44px | 44px | ⏳ |
| Text readability | Readable | Readable | Readable | ⏳ |
| Dropdown menu | Open | Open | Touch friendly | ⏳ |

### Loading States

| State | Indicator | Time | Status |
|-------|-----------|------|--------|
| Page load | Spinner | 0.5-1s | ⏳ |
| Payment processing | Spinner + text | 2-3s | ⏳ |
| Error persistence | Banner | Until dismissed | ⏳ |
| Success transition | Auto-navigate | 2s | ⏳ |

### Accessibility

| Feature | Expected | Status |
|---------|----------|--------|
| Radio buttons | Keyboard accessible | ⏳ |
| Form labels | Associated with inputs | ⏳ |
| Error text | Clear & descriptive | ⏳ |
| Button labels | Descriptive ("Pay LKR X") | ⏳ |

---

## 📊 Test Data & Scripts

### Quick Payment Test (cURL)

```bash
# 1. Get token from login/OTP flow
TOKEN="eyJ..."
VAULT_ID="VLT-20260214-XXXXX"
FINE_ID="507f1f77bcf86cd799439011"
AMOUNT=5000

# 2. Submit payment
curl -X POST http://localhost:3000/api/payments \
  -H "Authorization: Bearer $TOKEN" \
  -H "Content-Type: application/json" \
  -d "{
    \"vault_id\": \"$VAULT_ID\",
    \"fine_id\": \"$FINE_ID\",
    \"amount\": $AMOUNT,
    \"payment_method\": \"card\"
  }"

# 3. Check payment status
TXN_ID="TXN-..."
curl -X GET "http://localhost:3000/api/payments?transaction_id=$TXN_ID" \
  -H "Authorization: Bearer $TOKEN"

# 4. Verify in database
mongosh
db.payments.findOne({ transaction_id: "$TXN_ID" })
db.vaults.findOne({ vault_id: "$VAULT_ID" })
```

### Test Payment Run Script

```bash
#!/bin/bash
# Run 10 payment tests to trigger both success & failure paths

for i in {1..10}; do
  echo "Test $i..."
  curl -s -X POST http://localhost:3000/api/payments \
    -H "Authorization: Bearer $TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
      \"vault_id\": \"$VAULT_ID\",
      \"fine_id\": \"$FINE_ID\",
      \"amount\": 5000,
      \"payment_method\": \"card\"
    }" | jq '.payment.status'
  sleep 1
done
```

---

## ✅ Comprehensive Checklist

### API Functionality
- [ ] POST /api/payments creates payment record
- [ ] POST /api/payments processes mock payment
- [ ] POST /api/payments with success updates vault & fine
- [ ] POST /api/payments with failure doesn't update vault
- [ ] GET /api/payments retrieves payment status
- [ ] GET /api/payments validates ownership
- [ ] All responses include proper error messages
- [ ] All requests validated (amount, method, etc)

### Payment Page UI
- [ ] Page loads vault details correctly
- [ ] All payment methods visible
- [ ] Summary sidebar displays correct amounts
- [ ] Form validates before submit
- [ ] Loading spinner shows during processing
- [ ] Success screen displays correctly
- [ ] Error messages clear and actionable
- [ ] Back buttons work from all states

### Database Integration
- [ ] Payment record created with correct fields
- [ ] Vault status changes to "archived" on success
- [ ] Fine status changes to "paid" on success
- [ ] Audit logs created for all events
- [ ] Timestamps set correctly (paid_at, closed_at)
- [ ] No orphaned records on failure
- [ ] Rollback works if payment fails

### Security
- [ ] JWT validation enforces authentication
- [ ] Role check prevents non-citizens from paying
- [ ] Ownership check prevents paying for others
- [ ] Amount validation prevents over/under payment
- [ ] Status check prevents double-payment
- [ ] No SQL injection via inputs
- [ ] No XSS vulnerabilities in displayed data

### Error Handling
- [ ] Network timeout handled gracefully
- [ ] Database errors don't crash page
- [ ] Invalid vault handled properly
- [ ] Missing auth redirects to login
- [ ] Validation errors show user-friendly messages
- [ ] User can retry after failure
- [ ] Error doesn't persist after fix & retry

### UX/Navigation
- [ ] Accept flow directs to /citizen/vault/.../payment
- [ ] Success directs to /citizen/dashboard
- [ ] Back buttons available from all states
- [ ] Breadcrumbs show location
- [ ] Loading states prevent clicking
- [ ] Success message clear
- [ ] Receipt/confirmation code visible

---

## 📈 Success Criteria

| Criteria | Target | Current |
|----------|--------|---------|
| Payment success rate | 95% | ⏳ |
| Page load time | < 2s | ⏳ |
| Payment processing time | 2-3s | ⏳ |
| Error clarity | 100% | ⏳ |
| Mobile responsive | Yes | ⏳ |
| Audit logging | 100% | ⏳ |

---

## 🚀 Ready for Testing

All payment components are implemented and ready for comprehensive testing. Follow the scenarios above in order:

1. **Scenario 4** - Verify success path
2. **Scenario 5** - Verify failure path
3. **Scenario 6** - Test edge cases
4. **Scenario 7** - UI/UX verification
5. **Checklist** - Validate all requirements

Expected testing time: **30-45 minutes**

---

## 📝 Known Behaviors

**Mock Payment Processor:**
- 95% success rate (deterministic based on Math.random())
- Processes instantly (2-3s simulated)
- No external API calls
- Confirmation codes generated locally
- All test payments are simulated

**Not Implemented (Phase 4.3):**
- Stripe/PayPal integration
- Real card processing
- PCI compliance
- Webhook handling
- Refund processing
- Receipt PDF generation
- Email confirmations

---

**Status: Ready for QA Testing ✅**

Report any failures to the implementation team with transaction_id and vault_id for debugging.
