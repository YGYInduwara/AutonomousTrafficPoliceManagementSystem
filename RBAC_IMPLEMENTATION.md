# Role-Based Access Control (RBAC) Implementation Guide

## Overview
Complete RBAC system with three roles: **User** (Citizen), **Police** (Officer), and **Admin** (Administrator). The system uses JWT authentication with MongoDB as the database.

## System Architecture

### Three User Roles

1. **User (Citizen)**
   - Can register themselves
   - Can view their fines
   - Can manage vehicles
   - Can pay fines
   - Dashboard: `/user/dashboard`

2. **Police (Officer)**
   - Created by Admin only (cannot self-register)
   - Can issue fines
   - Can view their records
   - Can verify licenses
   - Dashboard: `/police/dashboard`

3. **Admin (Administrator)**
   - Created by other admins
   - Can manage police accounts
   - Can view all fines and violations
   - Full system access
   - Dashboard: `/admin/dashboard`

## Authentication Flow

### Login Process
1. User enters email and password on unified login page (NO role selection shown)
2. System validates credentials against MongoDB
3. System queries database to determine user's role
4. JWT token generated with role included
5. User redirected to role-based dashboard

### Registration Process
1. Only users (citizens) can self-register via signup page
2. Police and Admin accounts created only by Admin via API
3. Password hashed using bcryptjs before storage

## File Structure

```
project/
├── models/
│   └── User.ts                 # MongoDB User model
├── lib/
│   ├── db.ts                   # MongoDB connection (existing)
│   ├── auth.ts                 # Authentication utilities
│   └── middleware.ts           # Authorization middleware
├── app/
│   ├── login/page.tsx          # Unified login page
│   ├── register/page.tsx       # User registration
│   ├── api/
│   │   ├── auth/
│   │   │   ├── login/route.ts  # Login API
│   │   │   ├── register/route.ts # Register API
│   │   │   └── me/route.ts     # Get current user
│   │   └── police/
│   │       └── create/route.ts # Create police account (admin only)
│   ├── user/
│   │   └── dashboard/page.tsx  # User dashboard
│   ├── police/
│   │   └── dashboard/page.tsx  # Police dashboard
│   └── admin/
│       └── dashboard/page.tsx  # Admin dashboard
└── .env.local                  # Environment variables
```

## Database Schema

### User Model

```typescript
{
  name: string,
  email: string (unique),
  password: string (hashed),
  phone?: string,
  nic?: string,
  role: 'user' | 'police' | 'admin',
  createdAt: Date,
  updatedAt: Date
}
```

## API Endpoints

### Authentication APIs

#### 1. Register (User Only)
```
POST /api/auth/register
Content-Type: application/json

{
  "name": "John Doe",
  "email": "john@example.com",
  "password": "password123",
  "phone": "+94712345678",
  "nic": "200012345678"
}

Response:
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "user_id",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "user"
  }
}
```

#### 2. Login (All Roles)
```
POST /api/auth/login
Content-Type: application/json

{
  "email": "john@example.com",
  "password": "password123"
}

Response:
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "user_id",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "user"
  }
}
```

#### 3. Get Current User
```
GET /api/auth/me
Authorization: Bearer <token>

Response:
{
  "success": true,
  "user": {
    "id": "user_id",
    "name": "John Doe",
    "email": "john@example.com",
    "role": "user"
  }
}
```

#### 4. Create Police Account (Admin Only)
```
POST /api/police/create
Authorization: Bearer <admin_token>
Content-Type: application/json

{
  "name": "Officer Silva",
  "email": "silva@police.lk",
  "password": "secure_password",
  "phone": "+94712345678"
}

Response:
{
  "success": true,
  "user": {
    "id": "police_id",
    "name": "Officer Silva",
    "email": "silva@police.lk",
    "role": "police"
  }
}
```

## Environment Variables

Create a `.env.local` file:

```
MONGODB_URI=mongodb+srv://username:password@cluster.mongodb.net/atpms
JWT_SECRET=your-super-secret-key-change-in-production
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Security Features

1. **Password Hashing**: Bcryptjs with salt rounds (10)
2. **JWT Tokens**: Signed with HS256, 7-day expiration
3. **Role-Based Access**: Middleware enforces role requirements
4. **Token Validation**: All protected routes verify JWT
5. **Email Uniqueness**: Prevents duplicate accounts
6. **Role Enforcement**: Dashboards verify user role before rendering

## Setup Instructions

### 1. Install Dependencies
```bash
npm install jsonwebtoken bcryptjs
```

### 2. MongoDB Setup
- Create MongoDB Atlas account
- Create a database named `atpms`
- Get connection string
- Add to `.env.local`

### 3. Create Admin Account (First Time Only)
Use MongoDB Compass or Atlas UI to manually insert:
```json
{
  "name": "Admin User",
  "email": "admin@atpms.lk",
  "password": "$2a$10$...", // hashed password
  "role": "admin",
  "createdAt": ISODate(),
  "updatedAt": ISODate()
}
```

Or use a script to hash and create the admin.

### 4. Test the System

**Register as User:**
```bash
curl -X POST http://localhost:3000/api/auth/register \
  -H "Content-Type: application/json" \
  -d '{
    "name": "John Doe",
    "email": "john@example.com",
    "password": "password123"
  }'
```

**Login:**
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{
    "email": "john@example.com",
    "password": "password123"
  }'
```

**Create Police (as Admin):**
```bash
curl -X POST http://localhost:3000/api/police/create \
  -H "Authorization: Bearer <admin_token>" \
  -H "Content-Type: application/json" \
  -d '{
    "name": "Officer Silva",
    "email": "silva@police.lk",
    "password": "secure123"
  }'
```

## Frontend Integration

### Login Flow
```typescript
// lib/api.ts
export async function login(email: string, password: string) {
  const response = await axios.post('/api/auth/login', { email, password });
  const { token, user } = response.data;
  
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
  
  return user;
}
```

### Logout Flow
```typescript
export function logout() {
  localStorage.removeItem('token');
  localStorage.removeItem('user');
  router.push('/login');
}
```

### Protected API Calls
```typescript
const api = axios.create({
  baseURL: '/api',
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem('token');
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});
```

### Dashboard Protection
```typescript
useEffect(() => {
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');
  
  if (!token || !user) {
    router.push('/login');
    return;
  }
  
  const parsedUser = JSON.parse(user);
  if (parsedUser.role !== 'user') {
    router.push('/login');
    return;
  }
}, []);
```

## Permission-Based API Routes

### Admin-Only Route
```typescript
export async function POST(req: NextRequest) {
  const token = req.headers.get('authorization')?.replace('Bearer ', '');
  const decoded = verifyToken(token);
  
  if (decoded.role !== 'admin') {
    return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
  }
  
  // Admin logic here
}
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Login fails with valid credentials | Check MongoDB connection, verify password hash |
| Redirect loop on dashboard | Token might be expired, localStorage cleared |
| "Role not found" error | Ensure role field is set in database |
| CORS errors | Check API route headers and origins |
| Token invalid after refresh | Ensure JWT_SECRET is same everywhere |

## Future Enhancements

1. Add refresh token mechanism
2. Implement email verification for registration
3. Add password reset functionality
4. Add 2FA (Two-Factor Authentication)
5. Audit logging for all actions
6. Rate limiting on authentication endpoints
7. Session management (logout all devices)
8. Role hierarchies and permissions system
