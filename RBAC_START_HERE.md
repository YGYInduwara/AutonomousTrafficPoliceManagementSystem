# 🚀 RBAC System - START HERE

Welcome to the Autonomous Traffic Police Management System RBAC implementation. This guide will get you started in 5 minutes.

## ⚡ Quick Start (5 minutes)

### Step 1: Install Dependencies
```bash
npm install
```

### Step 2: Create .env.local File
```bash
cp .env.local.example .env.local
```

**Edit `.env.local`:**
```
MONGODB_URI=your_mongodb_connection_string_here
JWT_SECRET=your-secret-key-change-in-production
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### Step 3: Seed Admin Account
```bash
node scripts/seed-admin.js
```

You'll see:
```
✅ Admin user created successfully!

📋 Login Credentials:
   Email: admin@atpms.lk
   Password: admin123
```

### Step 4: Start Development Server
```bash
npm run dev
```

Open [http://localhost:3000/login](http://localhost:3000/login)

### Step 5: Login
```
Email: admin@atpms.lk
Password: admin123
→ Redirects to /admin/dashboard ✅
```

**Done! Your RBAC system is ready.**

---

## 📚 Documentation

Choose based on your needs:

### I'm a developer setting up the system
→ **[SETUP_GUIDE.md](./SETUP_GUIDE.md)**
- Step-by-step installation
- MongoDB setup
- Testing procedures
- Troubleshooting

### I need a quick reference
→ **[QUICK_REFERENCE.md](./QUICK_REFERENCE.md)**
- Common commands
- API endpoints
- Test accounts
- Debugging tips

### I want technical details
→ **[RBAC_IMPLEMENTATION.md](./RBAC_IMPLEMENTATION.md)**
- System architecture
- Authentication flow
- Database schema
- Security features

### I want to see everything created
→ **[COMPLETE_RBAC_SUMMARY.md](./COMPLETE_RBAC_SUMMARY.md)**
- All files created
- Implementation checklist
- API reference
- Deployment guide

### I need seed script help
→ **[SEED_SCRIPT_GUIDE.md](./SEED_SCRIPT_GUIDE.md)**
- How to run seed script
- Creating test data
- Troubleshooting
- Customization

### I want to build admin features
→ **[ADMIN_FEATURES.md](./ADMIN_FEATURES.md)**
- Planned enhancements
- Code examples
- API endpoints
- Feature roadmap

---

## 🎯 What Was Implemented

### ✅ Three User Roles
- **User (Citizen)**: Self-register, view fines, manage vehicles
- **Police (Officer)**: Created by admin, issue fines, manage records
- **Admin**: Manage all users, system administration

### ✅ Unified Login
- Single login page (no role selector visible to user)
- User enters email + password
- System reads role from database
- Auto-redirects to correct dashboard

### ✅ Backend APIs
```
POST /api/auth/register     - User self-registration
POST /api/auth/login        - Login (all roles)
GET  /api/auth/me           - Get current user
POST /api/police/create     - Create police (admin only)
```

### ✅ Protected Dashboards
```
/user/dashboard             - Citizen dashboard (protected)
/police/dashboard           - Police dashboard (protected)
/admin/dashboard            - Admin dashboard (protected)
```

### ✅ Security
- JWT token-based authentication
- Bcryptjs password hashing
- Role-based access control
- Admin-only endpoints
- Protected routes

---

## 🧪 Test the System

### Test 1: Admin Login
```bash
# Visit: http://localhost:3000/login

Email: admin@atpms.lk
Password: admin123

# Redirects to: /admin/dashboard ✅
```

### Test 2: User Registration
```bash
# Visit: http://localhost:3000/signup

Register new account
Fill in the form
Submit

# Redirects to: /user/dashboard ✅
```

### Test 3: User Login
```bash
# Visit: http://localhost:3000/login

Email: (your registered email)
Password: (your password)

# Redirects to: /user/dashboard ✅
```

### Test 4: Create Police (Admin Only)
```bash
# As admin, run:

curl -X POST http://localhost:3000/api/police/create \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -d '{
    "name": "Officer Name",
    "email": "officer@police.lk",
    "password": "SecurePass123"
  }'

# Returns police credentials ✅
```

---

## 📁 Key Files

### Frontend (Pages)
- `app/login/page.tsx` - Login page (no role selector)
- `app/register/page.tsx` - Registration page (users only)
- `app/user/dashboard/page.tsx` - Citizen dashboard
- `app/police/dashboard/page.tsx` - Police dashboard
- `app/admin/dashboard/page.tsx` - Admin dashboard

### Backend (APIs & Logic)
- `app/api/auth/register/route.ts` - Registration API
- `app/api/auth/login/route.ts` - Login API
- `app/api/auth/me/route.ts` - Get user API
- `app/api/police/create/route.ts` - Create police API
- `lib/auth.ts` - Auth utilities
- `lib/middleware.ts` - Auth middleware
- `models/User.ts` - User model

### Scripts
- `scripts/seed-admin.js` - Create admin account

### Configuration
- `.env.local.example` - Environment template

---

## 🔐 Login Credentials

### Admin (After running seed script)
```
Email: admin@atpms.lk
Password: admin123
Role: admin
Dashboard: /admin/dashboard
```

### User (Register yourself)
```
Email: (your email)
Password: (your password)
Role: user (automatic)
Dashboard: /user/dashboard
```

### Police (Create via admin API)
```
Email: (created by admin)
Password: (created by admin)
Role: police
Dashboard: /police/dashboard
```

---

## 🚨 Common Issues & Solutions

### "Cannot connect to MongoDB"
1. Check `MONGODB_URI` in `.env.local`
2. Verify MongoDB is running
3. Check MongoDB Atlas IP whitelist (if using cloud)

### "Seed script fails"
1. Check `.env.local` exists
2. Verify `MONGODB_URI` is correct
3. Run: `npm install`
4. Try: `node scripts/seed-admin.js`

### "Login doesn't work"
1. Check admin was seeded: `node scripts/seed-admin.js`
2. Try credentials: `admin@atpms.lk` / `admin123`
3. Check MongoDB has users collection

### "Redirect loop after login"
1. Clear localStorage: DevTools → Application → Clear All
2. Try logging in again
3. Check browser console for errors

### "Role not recognized"
1. Verify user exists in MongoDB
2. Check role field has value: 'user', 'police', or 'admin'
3. Re-seed admin: `node scripts/seed-admin.js`

---

## 🎓 How It Works

### Login Flow (Simplified)
```
User enters email + password
        ↓
API validates credentials
        ↓
Query database to get user.role
        ↓
Generate JWT token with role
        ↓
Return token to frontend
        ↓
Frontend stores token + user
        ↓
Redirect to /{role}/dashboard
        ↓
Dashboard checks token and role
        ↓
Render dashboard if match
```

### Registration Flow
```
User fills registration form
        ↓
API validates all fields
        ↓
Hash password with bcryptjs
        ↓
Create user with role='user'
        ↓
Generate JWT token
        ↓
Return token to frontend
        ↓
Redirect to /user/dashboard
```

---

## 📖 Documentation Map

```
RBAC_START_HERE.md ← You are here (quick overview)
│
├─ SETUP_GUIDE.md (detailed setup instructions)
├─ QUICK_REFERENCE.md (quick commands & APIs)
├─ RBAC_IMPLEMENTATION.md (technical deep dive)
├─ COMPLETE_RBAC_SUMMARY.md (everything implemented)
├─ SEED_SCRIPT_GUIDE.md (seed script details)
└─ ADMIN_FEATURES.md (future enhancements)
```

**Pick one that matches your needs above** ⬆️

---

## ⚙️ Environment Setup

### MongoDB Options

**Option A: MongoDB Atlas (Recommended)**
1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create cluster
3. Get connection string
4. Add to `.env.local`

**Option B: Local MongoDB**
1. Install MongoDB locally
2. Create database: `atpms`
3. Connection: `mongodb://localhost:27017/atpms`
4. Add to `.env.local`

### .env.local Example
```env
MONGODB_URI=mongodb+srv://user:password@cluster.mongodb.net/atpms
JWT_SECRET=your-secret-key-min-32-characters
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## 🎯 Next Steps

### 1. Get it Working
- [ ] Install dependencies: `npm install`
- [ ] Create `.env.local` file
- [ ] Seed admin: `node scripts/seed-admin.js`
- [ ] Start server: `npm run dev`
- [ ] Test login

### 2. Understand the System
- [ ] Read SETUP_GUIDE.md
- [ ] Review QUICK_REFERENCE.md
- [ ] Test all three login types

### 3. Customize (Optional)
- [ ] Change admin credentials
- [ ] Add test users
- [ ] Modify dashboard layouts
- [ ] Add custom features

### 4. Deploy (When Ready)
- [ ] Change JWT_SECRET
- [ ] Set production MongoDB URI
- [ ] Run `npm run build`
- [ ] Deploy to Vercel/Heroku/etc

---

## 📞 Need Help?

### Quick Questions?
→ See [QUICK_REFERENCE.md](./QUICK_REFERENCE.md)

### Setup Problems?
→ See [SETUP_GUIDE.md](./SETUP_GUIDE.md) Troubleshooting

### Want to Understand Everything?
→ See [RBAC_IMPLEMENTATION.md](./RBAC_IMPLEMENTATION.md)

### Seed Script Issues?
→ See [SEED_SCRIPT_GUIDE.md](./SEED_SCRIPT_GUIDE.md)

---

## ✨ Features Summary

✅ Three user roles (User, Police, Admin)  
✅ Role-based login (no selector shown)  
✅ Database-driven role assignment  
✅ Secure password hashing  
✅ JWT authentication  
✅ Protected dashboards  
✅ Admin-only APIs  
✅ Seed script for quick setup  
✅ Comprehensive documentation  
✅ Unchanged UI design  
✅ Production-ready  
✅ Easy to extend  

---

## 🎉 You're Ready!

**Your RBAC system is fully implemented and ready to use.**

1. ✅ Install dependencies
2. ✅ Setup environment file
3. ✅ Run seed script
4. ✅ Start server
5. ✅ Test login

**That's it! Choose your next step from the documentation map above.**

---

**Status**: ✅ Production Ready  
**Last Updated**: 2024  
**Version**: 1.0  

Happy coding! 🚀
