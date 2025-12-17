# ATPMS RBAC System - Setup Guide

## Quick Start

### 1. Environment Configuration

Copy the example environment file:
```bash
cp .env.local.example .env.local
```

Edit `.env.local` with your credentials:
```
MONGODB_URI=mongodb+srv://your_username:your_password@your_cluster.mongodb.net/atpms?retryWrites=true&w=majority
JWT_SECRET=your-very-secure-random-string-here-minimum-32-characters
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

### 2. Install Dependencies

The required packages are already in `package.json`. Just install:
```bash
npm install
```

**Key authentication packages:**
- `jsonwebtoken` - JWT token generation and verification
- `bcryptjs` - Password hashing
- `mongoose` - MongoDB ODM (already installed)

### 3. MongoDB Setup

#### Option A: MongoDB Atlas (Recommended)
1. Go to [MongoDB Atlas](https://www.mongodb.com/cloud/atlas)
2. Create a free account
3. Create a new project and cluster
4. Add a database user (Username/Password)
5. Get connection string
6. Add your IP address to IP whitelist
7. Update `MONGODB_URI` in `.env.local`

#### Option B: Local MongoDB
1. Install MongoDB locally
2. Start MongoDB service
3. Create database: `atpms`
4. Update `MONGODB_URI` to: `mongodb://localhost:27017/atpms`

### 4. Create Initial Admin Account

Since only admins can create police accounts, you need at least one admin. Two methods:

#### Method A: MongoDB Compass (GUI)
1. Install [MongoDB Compass](https://www.mongodb.com/products/compass)
2. Connect to your MongoDB
3. Create database `atpms` and collection `users`
4. Insert document:

```json
{
  "name": "Admin User",
  "email": "admin@atpms.lk",
  "password": "$2a$10$slYQmyNdGzin7olVF4OMCuFQGQ8uKD.YPQfSG1xBHlAXMQMhVpjLi",
  "phone": "+94712345678",
  "role": "admin",
  "createdAt": {"$date": "2024-01-01T00:00:00Z"},
  "updatedAt": {"$date": "2024-01-01T00:00:00Z"}
}
```

**Note:** This password hash is for "admin123". Generate your own hash using a tool or bcrypt.

#### Method B: Create Admin Script

Create `scripts/create-admin.js`:
```javascript
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

const createAdmin = async () => {
  await mongoose.connect(process.env.MONGODB_URI);
  
  const password = await bcrypt.hash('admin123', 10);
  
  await mongoose.connection.collection('users').insertOne({
    name: 'Admin User',
    email: 'admin@atpms.lk',
    password,
    role: 'admin',
    createdAt: new Date(),
    updatedAt: new Date()
  });
  
  console.log('Admin created. Email: admin@atpms.lk, Password: admin123');
  process.exit(0);
};

createAdmin().catch(err => {
  console.error(err);
  process.exit(1);
});
```

Run: `node scripts/create-admin.js`

### 5. Start Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Testing the System

### Test 1: User Registration & Login

1. Go to [http://localhost:3000/signup](http://localhost:3000/signup)
2. Register new account:
   - Name: John Citizen
   - Email: john@example.com
   - Password: Test123!
3. Should be redirected to `/user/dashboard`
4. Click Logout
5. Go to [http://localhost:3000/login](http://localhost:3000/login)
6. Login with same credentials
7. Should go to `/user/dashboard`

### Test 2: Admin Creates Police Account

1. Login as admin:
   - Email: admin@atpms.lk
   - Password: admin123
2. Should be on `/admin/dashboard`
3. Use API to create police account:

```bash
curl -X POST http://localhost:3000/api/police/create \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <YOUR_ADMIN_TOKEN>" \
  -d '{
    "name": "Officer Silva",
    "email": "silva@police.lk",
    "password": "PolicePass123",
    "phone": "+94712345678"
  }'
```

4. Save the response token or create another police via dashboard in future versions

### Test 3: Police Login

1. Logout from admin
2. Login as police:
   - Email: silva@police.lk
   - Password: PolicePass123
3. Should be on `/police/dashboard`

### Test 4: Verify Access Control

1. User tries to access `/admin/dashboard` directly → Redirected to `/login`
2. Police tries to access `/user/dashboard` → Redirected to `/login`
3. Admin tries to access `/police/dashboard` → Redirected to `/login`
4. Invalid role in localStorage → Redirected to `/login`

## API Testing with cURL

### Register User
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Test User",
    "email": "test@example.com",
    "password": "Test123!",
    "nic": "200012345678",
    "phone": "+94712345678"
  }'
```

### Login
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "test@example.com",
    "password": "Test123!"
  }'
```

### Get Current User (Protected)
```bash
curl -X GET http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer <YOUR_TOKEN>"
```

### Create Police Account (Admin Only)
```bash
curl -X POST http://localhost:3000/api/police/create \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -d '{
    "name": "Officer Name",
    "email": "officer@police.lk",
    "password": "SecurePass123",
    "phone": "+94712345678"
  }'
```

## User Credentials for Testing

### Admin Account (Create via Method A or B)
- Email: admin@atpms.lk
- Password: admin123
- Role: admin

### Test User (Register via UI)
- Email: john@example.com
- Password: Test123!
- Role: user

### Test Police (Create via API as Admin)
- Email: silva@police.lk
- Password: PolicePass123
- Role: police

## File Reference

| File | Purpose |
|------|---------|
| `models/User.ts` | MongoDB User schema |
| `lib/auth.ts` | Password hashing, JWT generation/verification |
| `lib/middleware.ts` | Auth/Role-based middleware |
| `app/api/auth/register/route.ts` | User registration endpoint |
| `app/api/auth/login/route.ts` | Login endpoint (all roles) |
| `app/api/auth/me/route.ts` | Get current user |
| `app/api/police/create/route.ts` | Create police account (admin only) |
| `app/login/page.tsx` | Unified login page |
| `app/register/page.tsx` | User registration page |
| `app/user/dashboard/page.tsx` | Citizen dashboard |
| `app/police/dashboard/page.tsx` | Police officer dashboard |
| `app/admin/dashboard/page.tsx` | Administrator dashboard |

## Deployment Checklist

- [ ] Update `JWT_SECRET` to long random string (32+ chars)
- [ ] Set `MONGODB_URI` to production MongoDB instance
- [ ] Enable password reset functionality
- [ ] Set up email verification for registration
- [ ] Configure CORS if frontend on different domain
- [ ] Set `NEXT_PUBLIC_APP_URL` to production domain
- [ ] Run `npm run build` to test production build
- [ ] Use environment variables from deployment platform
- [ ] Set up monitoring and logging
- [ ] Implement rate limiting on auth endpoints

## Troubleshooting

### "Cannot find module 'jsonwebtoken'"
```bash
npm install jsonwebtoken bcryptjs
npm install --save-dev @types/jsonwebtoken @types/bcryptjs
```

### "MONGODB_URI is not defined"
- Ensure `.env.local` file exists
- Verify variable name matches exactly: `MONGODB_URI`
- Restart dev server after adding env variable

### "Invalid token"
- Token might be expired (7-day expiration)
- Check JWT_SECRET matches between generation and verification
- Clear localStorage and login again

### Password mismatch on login
- Verify bcryptjs is installed
- Check password hash was created correctly
- Ensure password is hashed before storage

### Redirect loop after login
- Check localStorage for token and user
- Verify user.role matches dashboard requirements
- Check browser console for errors

## Next Steps

1. Implement password reset feature
2. Add email verification for new users
3. Create admin panel for managing users
4. Add API pagination for large datasets
5. Implement audit logging
6. Set up automated testing
7. Configure production database backups
8. Set up error monitoring (Sentry, etc.)
