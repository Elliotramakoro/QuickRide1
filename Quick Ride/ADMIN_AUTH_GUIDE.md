# 👑 Admin Registration & Login Guide

## Overview
Your Quick Ride app **fully supports admin registration and login** with the same flow as riders and drivers!

---

## ✅ How It Works

### Admin Registration Flow
1. User goes to **Register** page
2. Selects **"Admin"** as their role (currently defaults to rider, but dropdown supports admin)
3. Enters required fields:
   - Full Name
   - Email
   - Phone
   - Password (8+ chars, uppercase, lowercase, number, special char)
   - **Admin Registration Code** (security requirement)
4. Completes reCAPTCHA
5. System validates admin code
6. Admin account is **auto-verified** (no email verification needed for admins)
7. Redirects to login

### Admin Login Flow
1. User goes to **Login** page
2. Enters email and password
3. Completes reCAPTCHA
4. System authenticates user
5. If admin role, redirects to **`/admin/dashboard`**

---

## 🔐 Admin Registration Code

**Default Admin Code:** `ADMIN2025`

This code is required during registration to prevent unauthorized admin accounts.

**Environment Variable:** 
```
ADMIN_REGISTRATION_CODE=ADMIN2025
```

To change it, update your `.env` file in the backend directory.

---

## 🚀 Quick Start: Register as Admin

### Step 1: Go to Registration Page
```
http://localhost:3000/register
```

### Step 2: Fill Registration Form
```
Full Name: John Admin
Email: admin@quickride.com
Phone: 27712345678
Password: SecurePass123!@
Confirm Password: SecurePass123!@
Role: Admin (select from dropdown)
Admin Code: ADMIN2025
```

### Step 3: Complete reCAPTCHA
Click the reCAPTCHA checkbox

### Step 4: Register
- Click "Register" button
- System shows: "Admin account created successfully! You can now login."
- **Automatically redirected to login** (no email verification needed for admins)

### Step 5: Login
```
http://localhost:3000/login
```

Enter credentials:
```
Email: admin@quickride.com
Password: SecurePass123!@
```

Complete reCAPTCHA and click "Login"

### Step 6: Access Admin Dashboard
```
http://localhost:3000/admin/dashboard
```

---

## 🔍 What's Different About Admin Accounts?

| Feature | Rider/Driver | Admin |
|---------|-------------|-------|
| Email Verification Required | ✅ Yes | ❌ No (auto-verified) |
| Account Status | Active after verification | Active immediately |
| Requires Special Code | ❌ No | ✅ Yes (ADMIN_REGISTRATION_CODE) |
| Dashboard Access | Rider/Driver Dashboard | Admin Dashboard |
| 2FA Support | ✅ Yes (optional) | ✅ Yes (optional) |

---

## 📋 Backend Implementation Details

### Registration Endpoint
```javascript
POST /api/auth/register
Body: {
  fullName: "John Admin",
  email: "admin@quickride.com",
  phone: "27712345678",
  password: "SecurePass123!@",
  role: "admin",
  adminCode: "ADMIN2025",
  recaptchaToken: "..."
}
```

**Validation:**
1. ✅ All fields validated
2. ✅ Admin code checked against `ADMIN_REGISTRATION_CODE` env var
3. ✅ If code is incorrect → 403 Forbidden
4. ✅ If code is valid → account created immediately
5. ✅ Admin account status set to "active"
6. ✅ Admin email marked as verified automatically

**Response:**
```json
{
  "success": true,
  "message": "Admin account created successfully! You can now login.",
  "requiresVerification": false,
  "role": "admin"
}
```

### Login Endpoint
```javascript
POST /api/auth/login
Body: {
  email: "admin@quickride.com",
  password: "SecurePass123!@",
  recaptchaToken: "..."
}
```

**Response (Admin):**
```json
{
  "success": true,
  "token": "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...",
  "user": {
    "id": "507f1f77bcf86cd799439011",
    "fullName": "John Admin",
    "email": "admin@quickride.com",
    "phone": "27712345678",
    "role": "admin",
    "emailVerified": true
  },
  "sessionExpiry": "2025-11-17T10:30:45Z"
}
```

---

## 🛡️ Protected Routes (Frontend)

Admin dashboard is protected:
```javascript
// src/App.js
<Route
  path="/admin/dashboard"
  element={
    <ProtectedRoute requiredRole="admin">
      <AdminDashboard />
    </ProtectedRoute>
  }
/>
```

Requirements:
- ✅ Valid JWT token
- ✅ User role must be "admin"
- ❌ Any other role → redirect to home page

---

## 📊 Admin Dashboard Features

Once logged in, admins can access:

### 📈 Overview Tab
- Total users, active drivers, active rides
- Platform earnings
- Total riders, verified drivers
- Recent activity feed
- Quick stats

### 💰 Earnings Tab
- Wallet balance
- Monthly earnings
- Platform fees collected
- Total earnings
- Earnings breakdown by category
- Fee structure information

### 🔗 Blockchain Tab
- View blockchain statistics
- Inspect blocks
- Verify ride records
- View transaction history

### Users/Rides/Complaints/Settings Tabs
- Coming soon (placeholders implemented)

---

## ❌ Troubleshooting

### "Invalid admin registration code" Error
**Problem:** Wrong admin code entered
**Solution:** Check `.env` file for correct `ADMIN_REGISTRATION_CODE`
**Default:** `ADMIN2025`

### Admin can't access dashboard
**Problem:** Role not set to "admin" or token invalid
**Solution:** 
1. Verify registration completed with `role: admin`
2. Check browser DevTools > Application > localStorage for token
3. Try logging in again

### "Admin account created but can't login"
**Problem:** Account not yet active or email not verified
**Solution:** 
- Admin accounts are auto-verified and auto-activated
- If still can't login, check backend logs for errors
- Try registering again with different email

### reCAPTCHA verification failed
**Problem:** Invalid reCAPTCHA token
**Solution:**
1. Check reCAPTCHA keys in `.env`
2. Ensure site key matches in frontend
3. For testing, use `recaptchaToken: 'bypass-for-testing'`

---

## 🧪 Testing Admin Auth

### Test in Development
```bash
# Start backend
cd backend
npm run dev

# Start frontend
cd quick-ride
npm start
```

### Test Registration
```
URL: http://localhost:3000/register
Email: test-admin@example.com
Password: TestAdmin123!@
Admin Code: ADMIN2025
```

### Test Login
```
URL: http://localhost:3000/login
Email: test-admin@example.com
Password: TestAdmin123!@
```

### Test JWT Token
```javascript
// Browser Console
JSON.parse(localStorage.getItem('user'))
// Output:
// {
//   id: "...",
//   fullName: "Test Admin",
//   email: "test-admin@example.com",
//   role: "admin",
//   ...
// }

localStorage.getItem('token')
// Output: eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
```

---

## 🔑 Environment Variables Required

In `backend/.env`:
```env
# JWT Configuration
JWT_SECRET=your-secret-key-here
JWT_EXPIRE=7d

# Admin Registration
ADMIN_REGISTRATION_CODE=ADMIN2025

# reCAPTCHA
RECAPTCHA_SECRET_KEY=your-recaptcha-secret
RECAPTCHA_SITE_KEY=your-recaptcha-site-key

# Email (for verification)
SENDGRID_API_KEY=your-sendgrid-key
EMAIL_FROM=noreply@quickride.com

# Database
MONGODB_URI=mongodb://...
```

---

## 📝 Code Locations

### Frontend
- **Register Page:** `quick-ride/src/pages/Register.js`
  - Admin code input field at line ~18
  - Role selection with "admin" option
  - Admin code validation in `validateForm()` function

- **Login Page:** `quick-ride/src/pages/Login.js`
  - Login form handles all roles equally
  - Role check at line ~150+ redirects to `/admin/dashboard`

- **Admin Dashboard:** `quick-ride/src/pages/AdminDashboard.js`
  - Main admin interface
  - Protected by `ProtectedRoute` component in `App.js`

- **App Router:** `quick-ride/src/App.js`
  - Admin route protection at line ~35+

### Backend
- **Auth Routes:** `backend/routes/auth.js`
  - Registration endpoint with admin code validation (line ~180+)
  - Login endpoint with role-based routing (line ~330+)
  - Admin account auto-verification logic

- **User Model:** `backend/models/User.js`
  - Stores admin role
  - Tracks emailVerified status
  - Session management

---

## ✨ Next Steps

1. ✅ Admin registration is already fully functional
2. ✅ Admin login is already fully functional
3. ✅ Admin dashboard is ready to use
4. Customize admin code in `.env` if desired
5. Implement missing dashboard tabs (Users, Rides, Complaints, Settings)
6. Add admin-specific features and permissions

---

## 🎯 Summary

**Your app ALREADY supports full admin authentication!**

- Admins can **register** with a special code
- Admins can **login** immediately (no email verification)
- Admins get redirected to **dedicated admin dashboard**
- Admin accounts have special privileges (auto-verified)
- Everything is protected with JWT tokens and role-based access

**To create an admin account:**
1. Register with email, password, and admin code: `ADMIN2025`
2. Login with same credentials
3. Access `/admin/dashboard` automatically

🎉 **You're all set!**

---

*Last Updated: November 14, 2025*
*Admin Auth Status: ✅ FULLY FUNCTIONAL*
