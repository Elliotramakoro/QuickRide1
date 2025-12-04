// create_admin_demo.js - Simple script to create admin account
const axios = require('axios');

const API_BASE = 'http://localhost:5000/api';

// Admin account details
const adminData = {
  fullName: 'Platform Administrator',
  email: 'admin@quickride.com',
  phone: '26711111111',
  password: 'AdminSecure123!',
  role: 'admin',
  adminCode: 'ADMIN2025',
  recaptchaToken: 'bypass-for-testing'
};

async function createAdmin() {
  console.log('👑 Creating Quick Ride Admin Account...\n');

  console.log('📋 Admin Details:');
  console.log(`   Name: ${adminData.fullName}`);
  console.log(`   Email: ${adminData.email}`);
  console.log(`   Phone: ${adminData.phone}`);
  console.log(`   Role: ${adminData.role}`);
  console.log(`   Admin Code: ${adminData.adminCode}`);
  console.log('');

  try {
    console.log('🚀 Sending registration request...');

    const response = await axios.post(`${API_BASE}/auth/register`, adminData);

    if (response.data.success) {
      console.log('✅ SUCCESS: Admin account created!');
      console.log('');
      console.log('🎯 Next Steps:');
      console.log('1. Start your frontend: npm start');
      console.log('2. Go to: http://localhost:3000/login');
      console.log('3. Login with:');
      console.log(`   Email: ${adminData.email}`);
      console.log(`   Password: ${adminData.password}`);
      console.log('4. You will be automatically redirected to /admin/dashboard');
      console.log('');
      console.log('💰 Admin Features:');
      console.log('• View platform earnings (20% fee on every ride)');
      console.log('• Access blockchain records');
      console.log('• Monitor user statistics');
      console.log('• Manage platform operations');
    }

  } catch (error) {
    if (error.response?.status === 400 && error.response?.data?.message?.includes('already registered')) {
      console.log('ℹ️ Admin account already exists!');
      console.log('');
      console.log('🔑 Login Details:');
      console.log(`   Email: ${adminData.email}`);
      console.log(`   Password: ${adminData.password}`);
      console.log('   URL: http://localhost:3000/admin/dashboard');
    } else {
      console.log('❌ Failed to create admin account:');
      console.log('Error:', error.response?.data?.message || error.message);
      console.log('');
      console.log('🔧 Troubleshooting:');
      console.log('1. Make sure backend server is running: npm run dev');
      console.log('2. Check MongoDB connection');
      console.log('3. Verify environment variables are set');
    }
  }
}

// Instructions
console.log('='.repeat(60));
console.log('🚀 QUICK RIDE ADMIN ACCOUNT CREATOR');
console.log('='.repeat(60));
console.log('');
console.log('This script creates an admin account for your Quick Ride platform.');
console.log('');
console.log('REQUIREMENTS:');
console.log('• Backend server must be running (npm run dev)');
console.log('• MongoDB must be connected');
console.log('• Environment variables set');
console.log('');
console.log('ADMIN FEATURES:');
console.log('• Earn 20% platform fee on every completed ride');
console.log('• View all blockchain records');
console.log('• Monitor platform statistics');
console.log('• Access admin-only dashboard');
console.log('');

// Run the creation
createAdmin().catch(console.error);
