# Admin Features & Enhancement Guide

## Current Admin Capabilities

The admin dashboard (`/admin/dashboard`) currently displays:
- Total fines statistics
- Revenue tracking
- Recent violations
- Quick action buttons

## Next Steps for Admin Panel

### 1. Create Police Officer Account (Backend ✓ Frontend TODO)

**Backend API** (Already Implemented)
```
POST /api/police/create
Authorization: Bearer <admin_token>
{
  "name": "Officer Name",
  "email": "officer@police.lk",
  "password": "secure_password",
  "phone": "+94712345678"
}
```

**Frontend UI Option A: Use Form (Recommended)**

Create `app/admin/create-police/page.tsx`:

```typescript
'use client';

import { useState } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';

export default function CreatePoliceOfficer() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    phone: '',
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');
    setLoading(true);

    try {
      const token = localStorage.getItem('token');
      const response = await axios.post('/api/police/create', formData, {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });

      setSuccess(`Police officer ${response.data.user.name} created successfully!`);
      setFormData({ name: '', email: '', password: '', phone: '' });
      
      setTimeout(() => {
        router.push('/admin/dashboard');
      }, 2000);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create police officer');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-gray-100 py-16">
      <div className="max-w-2xl mx-auto px-4">
        <div className="bg-white rounded-lg shadow-lg p-8">
          <h1 className="text-3xl font-bold text-blue-900 mb-2">
            Create Police Officer
          </h1>
          <p className="text-gray-600 mb-8">
            Add a new police officer account to the system
          </p>

          {error && (
            <div className="mb-6 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
              {error}
            </div>
          )}

          {success && (
            <div className="mb-6 p-4 bg-green-100 border border-green-400 text-green-700 rounded-lg">
              {success}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div>
                <label className="block text-sm font-semibold text-blue-900 mb-2">
                  Full Name
                </label>
                <input
                  type="text"
                  name="name"
                  value={formData.name}
                  onChange={handleChange}
                  placeholder="Officer Name"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-blue-900 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-blue-900 mb-2">
                  Email Address
                </label>
                <input
                  type="email"
                  name="email"
                  value={formData.email}
                  onChange={handleChange}
                  placeholder="officer@police.lk"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-blue-900 focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-blue-900 mb-2">
                  Password
                </label>
                <input
                  type="password"
                  name="password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="••••••••"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-blue-900 focus:outline-none"
                  required
                  minLength={6}
                />
              </div>

              <div>
                <label className="block text-sm font-semibold text-blue-900 mb-2">
                  Phone Number
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="+94712345678"
                  className="w-full px-4 py-3 border-2 border-gray-200 rounded-lg focus:border-blue-900 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex space-x-4">
              <button
                type="submit"
                disabled={loading}
                className="flex-1 py-3 bg-blue-900 text-white font-semibold rounded-lg hover:bg-blue-800 disabled:opacity-50 transition"
              >
                {loading ? 'Creating...' : 'Create Police Officer'}
              </button>
              <button
                type="button"
                onClick={() => router.back()}
                className="flex-1 py-3 border-2 border-gray-200 text-blue-900 font-semibold rounded-lg hover:bg-gray-50 transition"
              >
                Cancel
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
}
```

### 2. List All Users

Create `app/admin/users/page.tsx`:

```typescript
'use client';

import { useState, useEffect } from 'react';
import axios from 'axios';
import { useRouter } from 'next/navigation';

export default function ManageUsers() {
  const router = useRouter();
  const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchUsers();
  }, []);

  const fetchUsers = async () => {
    try {
      const token = localStorage.getItem('token');
      const response = await axios.get('/api/admin/users', {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      });
      setUsers(response.data.users);
    } catch (err) {
      console.error('Failed to fetch users:', err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div>Loading...</div>;

  return (
    <div className="min-h-screen bg-gray-100 py-16">
      <div className="max-w-6xl mx-auto px-4">
        <h1 className="text-3xl font-bold text-blue-900 mb-8">
          Manage Users
        </h1>

        <div className="bg-white rounded-lg shadow-lg overflow-hidden">
          <table className="w-full">
            <thead className="bg-blue-900 text-white">
              <tr>
                <th className="px-6 py-4 text-left">Name</th>
                <th className="px-6 py-4 text-left">Email</th>
                <th className="px-6 py-4 text-left">Role</th>
                <th className="px-6 py-4 text-left">Phone</th>
                <th className="px-6 py-4 text-left">Created</th>
              </tr>
            </thead>
            <tbody>
              {users.map((user) => (
                <tr key={user._id} className="border-b hover:bg-gray-50">
                  <td className="px-6 py-4">{user.name}</td>
                  <td className="px-6 py-4">{user.email}</td>
                  <td className="px-6 py-4">
                    <span className={`px-3 py-1 rounded-full text-sm font-semibold ${
                      user.role === 'admin' ? 'bg-red-100 text-red-800' :
                      user.role === 'police' ? 'bg-blue-100 text-blue-800' :
                      'bg-green-100 text-green-800'
                    }`}>
                      {user.role}
                    </span>
                  </td>
                  <td className="px-6 py-4">{user.phone || '-'}</td>
                  <td className="px-6 py-4">
                    {new Date(user.createdAt).toLocaleDateString()}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
```

### 3. Create API to List Users

Create `app/api/admin/users/route.ts`:

```typescript
import { NextRequest, NextResponse } from 'next/server';
import connectDB from '@/lib/db';
import User from '@/models/User';
import { verifyToken } from '@/lib/auth';

export async function GET(req: NextRequest) {
  try {
    const token = req.headers.get('authorization')?.replace('Bearer ', '');

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const decoded = verifyToken(token);
    if (!decoded || decoded.role !== 'admin') {
      return NextResponse.json({ error: 'Forbidden' }, { status: 403 });
    }

    await connectDB();
    const users = await User.find({}, '-password').sort({ createdAt: -1 });

    return NextResponse.json({
      success: true,
      users,
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || 'Failed to fetch users' },
      { status: 500 }
    );
  }
}
```

## Enhancement Ideas

### Phase 1: User Management (Easy)
- [x] Create police officers
- [ ] List all users
- [ ] Edit user details
- [ ] Delete/deactivate users
- [ ] Export user list (CSV)

### Phase 2: Fine Management (Medium)
- [ ] View all fines with filters
- [ ] Fine status management
- [ ] Dispute handling
- [ ] Fine collection reports

### Phase 3: Advanced Features (Complex)
- [ ] Generate system reports
- [ ] User activity logs
- [ ] Financial statements
- [ ] Officer performance metrics
- [ ] Location analytics (heat maps)
- [ ] Dashboard customization

### Phase 4: System Settings (Advanced)
- [ ] Role and permission editor
- [ ] Email templates
- [ ] Fine categories and amounts
- [ ] Notification settings
- [ ] Backup scheduling
- [ ] System logs viewer

## Frontend Components to Add

### 1. Admin Navigation Update
Add to admin dashboard sidebar:
```typescript
const adminMenuItems = [
  { name: 'Dashboard', href: '/admin/dashboard' },
  { name: 'Create Officer', href: '/admin/create-police' },
  { name: 'Manage Users', href: '/admin/users' },
  { name: 'View Fines', href: '/admin/fines' },
  { name: 'Reports', href: '/admin/reports' },
  { name: 'Settings', href: '/admin/settings' },
];
```

### 2. Modal for Quick Actions
```typescript
// For creating police without navigation
<button onClick={() => setShowCreatePoliceModal(true)}>
  Create Police Officer
</button>
```

### 3. Data Table Component (Reusable)
```typescript
<DataTable
  columns={columns}
  data={users}
  onEdit={handleEdit}
  onDelete={handleDelete}
  pagination={true}
/>
```

## API Endpoints to Implement

```
GET    /api/admin/users              - List all users
POST   /api/admin/users              - Create user (admin)
GET    /api/admin/users/:id          - Get user details
PUT    /api/admin/users/:id          - Update user
DELETE /api/admin/users/:id          - Delete user

GET    /api/admin/fines              - List all fines
GET    /api/admin/fines/stats        - Violation statistics
GET    /api/admin/reports/revenue    - Revenue report

GET    /api/admin/logs               - System activity logs
GET    /api/admin/settings           - Get system settings
PUT    /api/admin/settings           - Update settings
```

## Implementation Order

1. **Week 1**: Police officer creation form + list users
2. **Week 2**: User management (edit, delete)
3. **Week 3**: Fine management and filtering
4. **Week 4**: Reports and analytics
5. **Week 5+**: Advanced features

## Current Status

✅ Implemented:
- User registration
- Role-based login
- JWT authentication
- Police creation API
- Dashboard protection

📋 TODO:
- Police creation UI
- User management UI
- Fine management
- Reports
- Analytics

## Notes

- All admin endpoints already require token with role check
- Database queries ready to support these features
- UI should match existing design system
- Test each feature with multiple roles
