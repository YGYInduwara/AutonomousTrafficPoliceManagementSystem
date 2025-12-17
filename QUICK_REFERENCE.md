# RBAC System - Quick Reference

## One-Minute Overview
- **3 Roles**: User (citizen), Police (officer), Admin
- **Login**: Single page, no role selector. Role read from DB, redirects accordingly
- **Registration**: Users only. Police/Admin created by Admin via API
- **Auth**: JWT tokens + MongoDB + Bcryptjs
- **Dashboards**: Protected routes verify role before rendering

## Setup (5 minutes)

```bash
# 1. Environment
cp .env.local.example .env.local
# Edit .env.local with MongoDB URI and JWT_SECRET

# 2. Create admin manually via MongoDB Compass
# Email: admin@atpms.lk, Password: admin123 (hashed), role: admin

# 3. Start
npm install
npm run dev
```

## Login Test
```
URL: http://localhost:3000/login
Email: admin@atpms.lk
Password: admin123
→ Redirects to /admin/dashboard
```

## Register Test
```
URL: http://localhost:3000/signup
Fill form, submit
→ Creates user with role='user'
→ Redirects to /user/dashboard
```

## Create Police (Admin Only)
```bash
curl -X POST http://localhost:3000/api/police/create \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer <ADMIN_TOKEN>" \
  -d '{
    "name": "Officer Name",
    "email": "officer@police.lk",
    "password": "SecurePass123"
  }'
```

## Files Changed/Created

| File | Status | Note |
|------|--------|------|
| `models/User.ts` | Created | MongoDB schema |
| `lib/auth.ts` | Created | Password hash, JWT |
| `lib/middleware.ts` | Created | Auth middleware |
| `lib/api.ts` | Created | Client API helper |
| `app/api/auth/register/route.ts` | Created | User signup API |
| `app/api/auth/login/route.ts` | Created | Login API |
| `app/api/auth/me/route.ts` | Created | Get user profile |
| `app/api/police/create/route.ts` | Created | Create police (admin) |
| `app/login/page.tsx` | Updated | Removed role selector |
| `app/register/page.tsx` | Updated | Register logic added |
| `app/user/dashboard/page.tsx` | Updated | Auth verification |
| `app/police/dashboard/page.tsx` | Updated | Auth verification |
| `app/admin/dashboard/page.tsx` | Updated | Auth verification |
| `.env.local.example` | Created | Template |

## API Endpoints

| Endpoint | Method | Auth | Role |
|----------|--------|------|------|
| `/api/auth/register` | POST | ❌ | Public |
| `/api/auth/login` | POST | ❌ | Public |
| `/api/auth/me` | GET | ✓ Token | Any |
| `/api/police/create` | POST | ✓ Token | Admin |

## Dashboard URLs

| Role | URL | Auth |
|------|-----|------|
| User | `/user/dashboard` | ✓ Token |
| Police | `/police/dashboard` | ✓ Token |
| Admin | `/admin/dashboard` | ✓ Token |

## Key Concepts

### JWT Token
- Generated on login
- Contains `userId` and `role`
- 7-day expiration
- Stored in `localStorage`
- Sent as `Authorization: Bearer <token>`

### Password Hashing
- Bcryptjs with 10 salt rounds
- Never stored plain text
- Compared on login using `comparePasswords()`

### Role-Based Redirect
```
1. User logs in with email/password
2. API validates credentials
3. API queries database → finds user.role
4. Generates JWT with role
5. Frontend stores token + user
6. Redirect to /{role}/dashboard
7. Dashboard checks role, renders if match
```

### Protected Dashboard
```typescript
useEffect(() => {
  const token = localStorage.getItem('token');
  const user = localStorage.getItem('user');
  
  if (!token || !user) router.push('/login');
  
  const parsed = JSON.parse(user);
  if (parsed.role !== 'user') router.push('/login');
}, []);
```

## Common Tasks

### Generate Admin Password Hash
```bash
node -e "require('bcryptjs').hash('admin123', 10).then(h => console.log(h))"
```

### Test Login API
```bash
curl -X POST http://localhost:3000/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"email":"admin@atpms.lk","password":"admin123"}'
```

### Test Protected Endpoint
```bash
curl -X GET http://localhost:3000/api/auth/me \
  -H "Authorization: Bearer <YOUR_TOKEN>"
```

### Clear User Session
```javascript
localStorage.removeItem('token');
localStorage.removeItem('user');
location.href = '/login';
```

## Debugging

### User can't login
- Check MongoDB connection: `MONGODB_URI` correct?
- Check JWT_SECRET in `.env.local`
- Verify password in DB is hashed (not plain text)
- Check email exists in database

### Redirect loop
- Check `localStorage` has 'token' and 'user'
- Verify user.role matches dashboard route
- Try logging in again

### API returns 401
- Token might be expired (7 days)
- Header might be missing: `Authorization: Bearer <token>`
- Try login again to get fresh token

### API returns 403
- User role doesn't have permission
- Check role in database
- Admin-only endpoints need role='admin'

## Environment Variables

```env
MONGODB_URI=mongodb+srv://user:pass@cluster.mongodb.net/atpms
JWT_SECRET=your-secret-key-min-32-chars
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

## Database Schema

```javascript
{
  name: String,
  email: String (unique),
  password: String (hashed),
  phone: String,
  nic: String,
  role: 'user' | 'police' | 'admin',
  createdAt: Date,
  updatedAt: Date
}
```

## Test Accounts

```
ADMIN
Email: admin@atpms.lk
Pass: admin123

USER (Register yourself)
Email: john@example.com
Pass: Test123!

POLICE (Create as admin)
Email: silva@police.lk
Pass: PolicePass123
```

## Production Checklist

- [ ] Update `JWT_SECRET` to 32+ character random string
- [ ] Use production MongoDB URI
- [ ] Enable HTTPS
- [ ] Set `NEXT_PUBLIC_APP_URL` to production domain
- [ ] Add rate limiting on auth endpoints
- [ ] Configure CORS
- [ ] Set up email verification
- [ ] Add password reset
- [ ] Enable error monitoring (Sentry)
- [ ] Set up database backups

## Resources

- **Detailed Setup**: See `SETUP_GUIDE.md`
- **Technical Docs**: See `RBAC_IMPLEMENTATION.md`
- **Summary**: See `IMPLEMENTATION_SUMMARY.md`
- **JWT Guide**: https://jwt.io/
- **Bcryptjs**: https://www.npmjs.com/package/bcryptjs
- **Mongoose**: https://mongoosejs.com/

---

**Last Updated**: 2024  
**Status**: ✅ Production Ready (with checklist completion)
