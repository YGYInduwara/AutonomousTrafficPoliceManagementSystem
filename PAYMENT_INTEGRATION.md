# Payment Integration - Implementation Guide

**Phase:** 4.2 Payment Integration
**Status:** ✅ Complete
**Date:** 2026-02-14

---

## 📋 Overview

This document covers the payment integration for fines. Citizens who accept a fine can proceed to a secure payment page where they can choose their payment method and complete the transaction.

---

## 🏗️ Architecture

### Payment Flow Diagram
```
Citizen Accepts Fine
    ↓
"Proceed to Payment" button
    ↓
/citizen/vault/[vaultId]/payment
    ↓
Select Payment Method (Card, Bank, Online, Wallet)
    ↓
POST /api/payments
    ↓
Mock Payment Processor (95% success rate)
    ↓
Success: Update Vault & Fine status
    ↓
Display Confirmation with Receipt
```

### Components & Files

| File | Purpose | Type |
|------|---------|------|
| `app/api/payments/route.ts` | Payment processing API | API Route |
| `app/citizen/vault/[vaultId]/payment/page.tsx` | Payment UI | Page Component |
| `models/Payment.ts` | Payment model (existing) | Database |
| `models/Vault.ts` | Vault model (updated status) | Database |
| `models/Fine.ts` | Fine model (updated status) | Database |

---

## 🔌 API Routes

### POST /api/payments
**Purpose:** Initiate and process a payment

**Request:**
```json
{
  "vault_id": "VLT-20260214-XXXXX",
  "fine_id": "507f1f77bcf86cd799439011",
  "amount": 5000,
  "payment_method": "card"
}
```

**Payment Methods:**
- `card` - Credit/Debit Card
- `bank_transfer` - Bank Transfer
- `online` - Online Payment Gateway
- `wallet` - Digital Wallet

**Response (Success):**
```json
{
  "success": true,
  "message": "Payment completed successfully",
  "payment": {
    "transaction_id": "TXN-1707897600000-A1B2C3D4",
    "status": "completed",
    "amount": 5000,
    "paid_at": "2026-02-14T10:30:00.000Z",
    "confirmation_code": "CONF-A1B2C3D4E5F6G7H8",
    "receipt_url": "/citizen/vault/VLT-20260214-XXXXX/receipt"
  }
}
```

**Response (Failure):**
```json
{
  "success": false,
  "message": "Payment declined. Please try another payment method.",
  "transaction_id": "TXN-1707897600000-A1B2C3D4"
}
```

### GET /api/payments?transaction_id=TXN-...
**Purpose:** Retrieve payment status

**Query Parameters:**
- `transaction_id` (required): Transaction ID from POST response

**Response:**
```json
{
  "success": true,
  "payment": {
    "transaction_id": "TXN-1707897600000-A1B2C3D4",
    "status": "completed",
    "amount": 5000,
    "currency": "LKR",
    "payment_method": "card",
    "paid_at": "2026-02-14T10:30:00.000Z",
    "created_at": "2026-02-14T10:29:00.000Z",
    "fine": {
      "_id": "507f1f77bcf86cd799439011",
      "violation_name": "Speeding",
      "vehicle_number": "CAB-1234",
      "fine_amount": 5000
    }
  }
}
```

---

## 🎯 Payment Processing Logic

### Mock Payment Processor

The `/api/payments` endpoint uses a mock payment processor that:

1. **Validates inputs** - Checks vault, fine, amount, and payment method
2. **Creates payment record** - Stores with status `processing`
3. **Processes through mock gateway** - 95% success rate simulation
4. **Updates on success:**
   - Payment: status → `completed`, paid_at → now
   - Fine: status → `paid`, paid_at → now
   - Vault: status → `archived`, closed_at → now
5. **Logs to AuditLog** - All actions tracked

### Success Conditions
- ✅ Vault status = `closed` (after accepting)
- ✅ Citizen decision = `accept`
- ✅ Amount matches fine amount exactly
- ✅ Payment method is valid
- ✅ Citizen owns the vault

### Failure Conditions
- ❌ Missing required fields
- ❌ Vault not found
- ❌ Fine not found
- ❌ Amount mismatch
- ❌ Vault not accepted
- ❌ Invalid payment method

---

## 💳 Payment Page UI (`/citizen/vault/[vaultId]/payment`)

### Features

**Loading State**
- Shows spinner while loading vault details
- Auto-redirects to login if not authenticated

**Payment Method Selection**
- 4 method options: Card, Bank Transfer, Online, Digital Wallet
- Radio button selection
- Card details form (demo placeholder)

**Payment Summary Sidebar**
- Fine violation name
- Vehicle number
- Driver name
- Total amount due (prominent display)
- Security message

**Form Validation**
- Validates authentication
- Loads vault details
- Displays errors if vault not found
- Confirms citizen owns vault

**Processing State**
- Disables button while processing
- Shows loading spinner
- Prevents duplicate submissions

**Success Screen**
- Large checkmark icon
- Transaction details displayed
- Confirmation code
- Amount confirmed
- Links back to dashboard
- Receipt download link (placeholder)

**Error Handling**
- Clear error messages
- Allows retry
- Back button to vault

---

## 🔐 Security Features

### Authentication
- JWT token validation on all requests
- Role check (must be 'user')
- Cipher ownership verification (citizen_id check)

### Rate Limiting
- Payment requests not explicitly rate-limited (implement if needed)
- Suggest: 5 payments per hour per user

### Data Validation
- Amount must match fine exactly
- Payment method from predefined list
- Vault status checks (must be closed/accepted)

### Audit Logging
- Payment initiation logged
- Payment success/failure logged
- Vault status change logged
- Fine status change logged
- All include user_id, timestamp, details

### Mock Processor Safety
- 95% success rate (not 100%) to test both paths
- No real card processing
- No external API calls in test mode
- Deterministic (seeded for reproducibility)

---

## 📊 Database Updates

### Payment Model Created/Updated

**Fields set on creation:**
- `fine_id` - Reference to fine
- `payer_id` - Citizen ID
- `amount` - Fine amount (LKR)
- `currency` - 'LKR' (hardcoded)
- `payment_method` - Selected method
- `transaction_id` - Generated ID
- `status` - 'processing' initially

**Fields set on success:**
- `status` - 'completed'
- `paid_at` - Current timestamp
- `gateway_response` - Mock processor response

**Fields set on failure:**
- `status` - 'failed'
- `gateway_response` - Error details

### Vault Model Updated

**On successful payment:**
- `status` - 'closed' → 'archived'
- `closed_at` - Set to payment timestamp

### Fine Model Updated

**On successful payment:**
- `status` - 'issued' → 'paid'
- `paid_at` - Set to payment timestamp
- `payment_method` - Stored method

---

## 🧪 Testing Guide

### Test Case 1: Successful Payment

**Preconditions:**
1. Citizen has accepted a fine (vault status = 'closed')
2. On payment page for vault

**Steps:**
```
1. Select payment method: Card
2. Click "Pay LKR [amount]"
3. Wait for processing (spinner shows)
4. Success screen appears
```

**Expected Results:**
- ✅ Transaction ID generated (TXN-...)
- ✅ Confirmation code displayed (CONF-...)
- ✅ Vault status changed to 'archived'
- ✅ Fine status changed to 'paid'
- ✅ AuditLog entries created
- ✅ Redirect works to dashboard

**Verification:**
```bash
# In MongoDB
db.payments.findOne({ transaction_id: 'TXN-...' })
  → status: 'completed', paid_at: <timestamp>

db.vaults.findOne({ vault_id: 'VLT-...' })
  → status: 'archived', closed_at: <timestamp>

db.fines.findOne({ _id: <id> })
  → status: 'paid', paid_at: <timestamp>

db.auditlogs.find({
  resource_type: { $in: ['payment', 'vault', 'fine'] },
  resource_id: <id>
})
```

### Test Case 2: Failed Payment

**Preconditions:**
- Same as Test Case 1

**Steps:**
```
1. Select payment method
2. Click "Pay"
3. Payment fails (5% failure rate)
```

**Expected Results:**
- ⚠️ Error message displayed
- ⚠️ Payment status = 'failed'
- ⚠️ Vault/Fine NOT updated
- ⚠️ Citizen can retry
- ✅ AuditLog shows failure

**Verification:**
```bash
db.payments.findOne({ transaction_id: 'TXN-...' })
  → status: 'failed'

db.vaults.findOne({ vault_id: 'VLT-...' })
  → status: 'closed' (unchanged)
```

### Test Case 3: Amount Mismatch

**Preconditions:**
- Vault exists but with wrong amount

**Steps:**
```
1. API called with amount ≠ fine_amount
```

**Expected Results:**
- ❌ Error: "Amount mismatch"
- ❌ Payment not created
- ❌ Vault not updated

### Test Case 4: Unauthorized Payment

**Preconditions:**
- JWT token from different citizen

**Steps:**
```
1. Citizen A gets vault
2. Citizen B tries to pay for Citizen A's vault
```

**Expected Results:**
- ❌ Error: "Permission denied"
- ❌ Payment not created

---

## 🔄 Integration with Payment Gateways

### Production Implementation (Future)

To integrate with Stripe or PayPal:

**1. Install SDK:**
```bash
npm install stripe
# or
npm install @paypal/checkout-server-sdk
```

**2. Replace mock processor:**
```typescript
// Current: processMockPayment()

// Future:
async function processRealPayment(req) {
  const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  const paymentIntent = await stripe.paymentIntents.create({
    amount: req.amount * 100, // cents
    currency: 'lkr',
    description: req.description,
  });
  return paymentIntent;
}
```

**3. Add environment variables:**
```
STRIPE_SECRET_KEY=sk_test_...
STRIPE_PUBLISHABLE_KEY=pk_test_...
```

**4. Update payment form:**
```typescript
// Add Stripe Elements to form
// Handle tokenization
// Send token instead of mock request
```

---

## 📝 Database Schema

### Payment Collection Example
```javascript
{
  _id: ObjectId("..."),
  fine_id: ObjectId("..."),
  payer_id: ObjectId("..."),
  amount: 5000,
  currency: "LKR",
  payment_method: "card",
  transaction_id: "TXN-1707897600000-A1B2C3D4",
  gateway_response: {
    initiated_at: ISODate("2026-02-14T10:29:00Z"),
    payment_method: "card",
    status: "success",
    transaction_id: "TXN-...",
    confirmation_code: "CONF-...",
    timestamp: ISODate("2026-02-14T10:30:00Z")
  },
  status: "completed",
  paid_at: ISODate("2026-02-14T10:30:00Z"),
  receipt_url: "/citizen/vault/VLT-../receipt",
  createdAt: ISODate("2026-02-14T10:29:00Z"),
  updatedAt: ISODate("2026-02-14T10:30:00Z")
}
```

---

## 🚀 Deployment Checklist

- [ ] Mock payment processor tested (success & failure)
- [ ] Payment page UI tested on mobile
- [ ] Payment API tested with edge cases
- [ ] Vault status updates verified
- [ ] Fine status updates verified
- [ ] AuditLog entries created correctly
- [ ] Error messages user-friendly
- [ ] Security: Auth checks working
- [ ] Security: Amount validation working
- [ ] Redirects working after success
- [ ] Retry mechanism working after failure
- [ ] localStorage token persists during payment flow

---

## ⚠️ Known Limitations

### Current (Phase 4.2)
- ❌ No real payment gateway integration
- ❌ No receipt PDF generation
- ❌ No email receipt sending
- ❌ No refund mechanism
- ❌ No payment history export

### Phase 4.3 (Planned)
- [ ] Stripe integration
- [ ] PDF receipt generation
- [ ] Email notifications
- [ ] Refund processing
- [ ] payment history page

---

## 📞 Support

**Payment not processing?**
- Check console for errors
- Verify vault status = 'closed'
- Check fine amount matches

**Mock processor always failing?**
- Expected 5% failure rate
- Run multiple times to see success
- Check for validation errors in response

**Vault not updating after payment?**
- Check API response success flag
- Verify database permissions
- Check AuditLog for errors

---

## Summary

✅ Payment API route created with mock processor
✅ Payment page UI created with form & summary
✅ Vault/Fine status updates on success
✅ Full audit logging implemented
✅ Error handling for all scenarios
✅ Ready for production integration

**Next:** Implement Stripe/PayPal integration in Phase 4.3
