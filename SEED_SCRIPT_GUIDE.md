# Seed Admin Script Guide

## Overview

The `scripts/seed-admin.js` is a standalone Node.js script that creates an initial admin user in your MongoDB database. All code is self-contained - no imports from other files.

## Features

✅ Creates admin user with hashed password  
✅ Checks for existing admin (prevents duplicates)  
✅ Updates password if admin already exists  
✅ Creates test users (optional)  
✅ Beautiful console output with emojis  
✅ Error handling and validation  
✅ Zero external dependencies (only bcryptjs + mongoose)  

## Prerequisites

```bash
# Install packages (if not done already)
npm install

# Ensure .env.local exists with:
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/atpms
JWT_SECRET=your-secret-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## How to Use

### Method 1: Create Admin Only

```bash
node scripts/seed-admin.js
```

**Output:**
```
╔════════════════════════════════════════╗
║     ATPMS Admin Seed Script              ║
╚════════════════════════════════════════╝

🔗 Connecting to MongoDB...
✅ MongoDB connected successfully

📝 Creating admin account...
   Name: Admin User
   Email: admin@atpms.lk
   Role: admin
   🔐 Hashing password...

✅ Admin user created successfully!

📋 Login Credentials:
   Email: admin@atpms.lk
   Password: admin123
   Role: admin

💡 Next Steps:
   1. Go to http://localhost:3000/login
   2. Enter the credentials above
   3. You will be redirected to /admin/dashboard
   4. Use the admin panel to create police officers

╔════════════════════════════════════════╗
║     ✅ Seeding Complete                ║
╚════════════════════════════════════════╝
```

### Method 2: Create Admin + Test Users

```bash
node scripts/seed-admin.js --with-test-data
```

**Creates:**
- Admin account
- Test Citizen (email: citizen@example.com)
- Test Police Officer (email: police@example.com)

**Output includes all test credentials**

## What Gets Created

### Admin Account
```
Name: Admin User
Email: admin@atpms.lk
Password: admin123
Role: admin
Phone: +94712345678
```

### Test Citizen (Optional)
```
Name: Test Citizen
Email: citizen@example.com
Password: Citizen123
Role: user
Phone: +94712345678
```

### Test Police Officer (Optional)
```
Name: Test Police Officer
Email: police@example.com
Password: Police123
Role: police
Phone: +94787654321
```

## Script Contents (Self-Contained)

The script includes:

1. **MongoDB Connection** - Direct connection without external modules
2. **User Schema** - Full Mongoose schema defined inline
3. **Password Hashing** - Bcryptjs hashing function
4. **Admin Creation** - Main function with duplicate checking
5. **Test User Seeding** - Optional batch creation
6. **Error Handling** - Comprehensive error messages
7. **Beautiful Output** - Formatted console logs

## Modifying the Script

### Change Default Admin Credentials

Edit the `createAdminUser` call in `main()`:

```javascript
await createAdminUser({
  name: 'Super Admin',
  email: 'superadmin@atpms.lk',
  password: 'YourSecurePassword123',
  phone: '+94712345678',
});
```

### Add More Test Users

In `seedTestUsers()` function, add to `testUsers` array:

```javascript
const testUsers = [
  // ... existing users
  {
    name: 'Another Test User',
    email: 'another@example.com',
    password: 'AnotherPass123',
    role: 'user',
    phone: '+94798765432',
  },
];
```

### Change Role Options

The script supports these roles:
- `'user'` - Regular citizen
- `'police'` - Police officer
- `'admin'` - Administrator

All validated by Mongoose enum.

## Running in Different Environments

### Local MongoDB
```bash
# .env.local
MONGODB_URI=mongodb://localhost:27017/atpms

node scripts/seed-admin.js
```

### MongoDB Atlas (Cloud)
```bash
# .env.local
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/atpms?retryWrites=true&w=majority

node scripts/seed-admin.js
```

### With Custom Environment
```bash
# Create .env.production.local for production
MONGODB_URI=mongodb+srv://prod-user:prod-pass@prod-cluster.mongodb.net/atpms

NODE_ENV=production node scripts/seed-admin.js
```

## Troubleshooting

### Error: "Cannot find module 'mongoose'"
```bash
npm install mongoose bcryptjs
```

### Error: "MONGODB_URI is not defined"
- Check `.env.local` file exists
- Verify exact variable name: `MONGODB_URI`
- Ensure no quotes around value
- Restart terminal after adding .env

### Error: "Admin with email already exists"
This is normal. The script will:
1. Detect existing admin
2. Update the password
3. Return success

To verify it worked:
```
Login at http://localhost:3000/login
Email: admin@atpms.lk
Password: admin123 (or your new password)
```

### Error: "Connection refused"
- MongoDB server not running
- Wrong MongoDB URI
- Network connectivity issue
- Check MongoDB Atlas IP whitelist (if using cloud)

### Error: "E11000 duplicate key error"
- User already exists in database
- Script will detect and update instead
- Check MongoDB for existing users

## Verification

After running the script:

### 1. Check MongoDB
**MongoDB Compass:**
1. Connect to your database
2. Find `users` collection
3. Look for document with `email: admin@atpms.lk`
4. Verify `role: "admin"`
5. Check `password` is hashed (starts with `$2a$`)

### 2. Test Login
1. Go to http://localhost:3000/login
2. Enter: `admin@atpms.lk`
3. Enter password: `admin123`
4. Click "Sign In"
5. Should redirect to `/admin/dashboard`

### 3. Check Database Connection
```bash
# Test MongoDB connection
node -e "require('mongoose').connect(process.env.MONGODB_URI).then(() => console.log('✅ Connected')).catch(e => console.log('❌', e.message))"
```

## Database Schema

The script creates users with this structure:

```javascript
{
  _id: ObjectId,
  name: String,
  email: String (unique, lowercase),
  password: String (hashed with bcryptjs),
  phone: String,
  nic: String (optional),
  role: 'user' | 'police' | 'admin',
  createdAt: Date,
  updatedAt: Date,
  __v: Number
}
```

## Security Notes

✅ Passwords are hashed with bcryptjs (10 salt rounds)  
✅ Email is lowercased for consistency  
✅ Role is validated via enum  
✅ Duplicate emails prevented by unique index  
✅ Never logs or exposes plain passwords  

## NPM Script (Optional)

Add to `package.json` for easier execution:

```json
{
  "scripts": {
    "seed": "node scripts/seed-admin.js",
    "seed:with-test": "node scripts/seed-admin.js --with-test-data"
  }
}
```

Then run:
```bash
npm run seed
npm run seed:with-test
```

## Flow Diagram

```
┌─────────────────────────────────────┐
│   node scripts/seed-admin.js        │
└────────────────┬────────────────────┘
                 ↓
         ┌───────────────┐
         │ Connect to    │
         │ MongoDB       │
         └───────┬───────┘
                 ↓
    ┌────────────────────────┐
    │ Check if admin exists  │
    └────────────┬───────────┘
                 ↓
    ┌────────────────────────────┐
    │ Hash password with bcryptjs│
    └────────────┬───────────────┘
                 ↓
    ┌────────────────────────────┐
    │ Save user to MongoDB       │
    └────────────┬───────────────┘
                 ↓
    ┌────────────────────────────┐
    │ Display credentials        │
    │ and next steps             │
    └────────────┬───────────────┘
                 ↓
    ┌────────────────────────────┐
    │ ✅ Script Complete         │
    └────────────────────────────┘
```

## After Seeding

1. ✅ Admin account created
2. Login at `/login` with credentials
3. Go to `/admin/dashboard`
4. Create police officers via API or future UI
5. Police and users can login separately

## Future Enhancements

- [ ] Interactive CLI prompts for credentials
- [ ] Batch import from CSV
- [ ] Reset all users option
- [ ] Role assignment UI
- [ ] Email verification setup
- [ ] Two-factor authentication setup

## Support

If you encounter issues:

1. Check MongoDB is running
2. Verify `.env.local` has correct `MONGODB_URI`
3. Check npm packages installed: `npm install`
4. Review error message carefully
5. Check MongoDB logs: `MongoDB Compass → Network → Logs`

---

**Status**: ✅ Ready to use  
**Last Updated**: 2024  
**Maintained**: Yes
