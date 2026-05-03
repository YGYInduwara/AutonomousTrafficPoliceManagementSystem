# Scripts Directory

Utility scripts for database management and seeding.

## Available Scripts

### seed-admin.js
**Create initial admin user in MongoDB**

```bash
# Create admin only
node scripts/seed-admin.js

# Create admin + test users
node scripts/seed-admin.js --with-test-data
```

**What it does:**
- Creates admin account with hashed password
- Checks for existing admin (prevents duplicates)
- Optionally creates test user and police accounts
- Displays login credentials
- Beautiful formatted output

**Default Credentials:**
```
Email: admin@atpms.lk
Password: admin123
Role: admin
```

**Features:**
- ✅ Inline model definitions (no imports)
- ✅ Self-contained code
- ✅ Error handling
- ✅ Duplicate checking
- ✅ Password hashing with bcryptjs
- ✅ MongoDB connection pooling

**See:** [SEED_SCRIPT_GUIDE.md](../SEED_SCRIPT_GUIDE.md) for detailed documentation

## Usage Examples

### Run with default admin
```bash
node scripts/seed-admin.js
```

### Run with test data
```bash
node scripts/seed-admin.js --with-test-data
```

### Using npm scripts (add to package.json)
```bash
npm run seed
npm run seed:with-test
```

## File Structure

```
scripts/
├── seed-admin.js      # Create admin user
└── README.md          # This file
```

## Requirements

- Node.js 14+
- MongoDB connection
- `.env.local` with `MONGODB_URI`
- `npm install` (mongoose, bcryptjs)

## Troubleshooting

| Issue | Solution |
|-------|----------|
| `Cannot find module` | Run `npm install` |
| `MONGODB_URI not defined` | Check `.env.local` exists |
| `Connection refused` | Start MongoDB service |
| `Email already exists` | Normal - password gets updated |

## Quick Setup

```bash
# 1. Install dependencies
npm install

# 2. Create .env.local with MongoDB URI
cp .env.local.example .env.local
# Edit .env.local with your MongoDB connection

# 3. Seed admin user
node scripts/seed-admin.js

# 4. Login at http://localhost:3000/login
# Email: admin@atpms.lk
# Password: admin123
```

## Next Steps

After seeding admin:
1. Go to http://localhost:3000/login
2. Login with admin credentials
3. Access `/admin/dashboard`
4. Create police officers via API or future UI
5. Test user and police logins

## Adding More Scripts

To add new scripts:
1. Create file in `scripts/` folder
2. Add shebang: `#!/usr/bin/env node`
3. Include all code inline (no imports)
4. Add documentation
5. Test thoroughly

Example structure:
```javascript
#!/usr/bin/env node
const mongoose = require('mongoose');
require('dotenv').config({ path: '.env.local' });

// Define all code inline
// ...

async function main() {
  // Main logic
}

main().catch(err => {
  console.error(err);
  process.exit(1);
});
```

---

**Last Updated**: 2024  
**Status**: ✅ Production Ready
