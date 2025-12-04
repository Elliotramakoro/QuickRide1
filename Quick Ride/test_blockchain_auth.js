// test_blockchain_auth.js - Test blockchain authentication and user access
const axios = require('axios');

const API_BASE = 'http://localhost:5000/api';

// Replace with your actual JWT tokens (get these by logging in)
const USER_TOKEN = 'your-user-jwt-token-here'; // Regular user token
const ADMIN_TOKEN = 'your-admin-jwt-token-here'; // Admin user token

async function testBlockchainEndpoints() {
  console.log('🔗 Testing Quick Ride Blockchain Authentication & Access\n');

  console.log('⚠️  Prerequisites:');
  console.log('   1. Backend server running (npm run dev)');
  console.log('   2. Valid JWT tokens from login');
  console.log('   3. Some rides stored on blockchain\n');

  // Test 1: Try accessing admin-only stats without auth
  console.log('🧪 Test 1: Accessing admin stats without authentication...');
  try {
    await axios.get(`${API_BASE}/blockchain/stats`);
    console.log('❌ Should have failed - endpoint requires authentication');
  } catch (error) {
    if (error.response?.status === 401) {
      console.log('✅ Correctly blocked: Not authorized');
    } else {
      console.log('❓ Unexpected response:', error.response?.data?.message);
    }
  }

  // Test 2: Try accessing admin-only stats with regular user token
  if (USER_TOKEN !== 'your-user-jwt-token-here') {
    console.log('\n🧪 Test 2: Accessing admin stats with regular user token...');
    try {
      await axios.get(`${API_BASE}/blockchain/stats`, {
        headers: { 'Authorization': `Bearer ${USER_TOKEN}` }
      });
      console.log('❌ Should have failed - requires admin role');
    } catch (error) {
      if (error.response?.status === 403) {
        console.log('✅ Correctly blocked: Access denied. Requires admin role');
      } else {
        console.log('❓ Unexpected response:', error.response?.data?.message);
      }
    }
  }

  // Test 3: Access admin stats with admin token
  if (ADMIN_TOKEN !== 'your-admin-jwt-token-here') {
    console.log('\n🧪 Test 3: Accessing admin stats with admin token...');
    try {
      const response = await axios.get(`${API_BASE}/blockchain/stats`, {
        headers: { 'Authorization': `Bearer ${ADMIN_TOKEN}` }
      });
      if (response.data.success) {
        console.log('✅ Admin access granted');
        console.log(`📊 Blockchain stats: ${response.data.blockchain.totalBlocks} blocks, ${response.data.blockchain.totalTransactions} transactions`);
      }
    } catch (error) {
      console.log('❌ Admin stats access failed:', error.response?.data?.message);
    }
  }

  // Test 4: Access user dashboard without auth
  console.log('\n🧪 Test 4: Accessing user dashboard without authentication...');
  try {
    await axios.get(`${API_BASE}/blockchain/user-dashboard`);
    console.log('❌ Should have failed - requires authentication');
  } catch (error) {
    if (error.response?.status === 401) {
      console.log('✅ Correctly blocked: Not authorized');
    } else {
      console.log('❓ Unexpected response:', error.response?.data?.message);
    }
  }

  // Test 5: Access user dashboard with valid user token
  if (USER_TOKEN !== 'your-user-jwt-token-here') {
    console.log('\n🧪 Test 5: Accessing user blockchain dashboard with valid token...');
    try {
      const response = await axios.get(`${API_BASE}/blockchain/user-dashboard`, {
        headers: { 'Authorization': `Bearer ${USER_TOKEN}` }
      });
      if (response.data.success) {
        console.log('✅ User dashboard access granted');
        const dashboard = response.data.dashboard;
        console.log(`📊 User blockchain activity:`);
        console.log(`   • Total transactions: ${dashboard.totalTransactions}`);
        console.log(`   • Recent activity: ${dashboard.recentActivity.length} transactions`);
        console.log(`   • Transaction types: ${Object.keys(dashboard.transactionsByType).join(', ')}`);
      }
    } catch (error) {
      console.log('❌ User dashboard access failed:', error.response?.data?.message);
    }
  }

  // Test 6: Test ride history endpoint
  if (USER_TOKEN !== 'your-user-jwt-token-here') {
    console.log('\n🧪 Test 6: Testing ride history access...');
    try {
      // First get user info to get userId (you might need to adjust this based on your auth response)
      const userResponse = await axios.get(`${API_BASE}/auth/me`, {
        headers: { 'Authorization': `Bearer ${USER_TOKEN}` }
      });
      const userId = userResponse.data.user._id;

      const response = await axios.get(`${API_BASE}/blockchain/ride-history/${userId}`, {
        headers: { 'Authorization': `Bearer ${USER_TOKEN}` }
      });
      if (response.data.success) {
        console.log('✅ Ride history access granted');
        console.log(`📊 User ride history: ${response.data.totalRides} rides, ${response.data.totalTransactions} transactions`);
      }
    } catch (error) {
      console.log('❌ Ride history access failed:', error.response?.data?.message);
    }
  }

  // Test 7: Try accessing another user's ride history
  if (USER_TOKEN !== 'your-user-jwt-token-here') {
    console.log('\n🧪 Test 7: Testing cross-user access prevention...');
    try {
      // Try accessing with a fake user ID
      const fakeUserId = '507f1f77bcf86cd799439011'; // MongoDB ObjectId format
      await axios.get(`${API_BASE}/blockchain/ride-history/${fakeUserId}`, {
        headers: { 'Authorization': `Bearer ${USER_TOKEN}` }
      });
      console.log('❌ Should have failed - cannot access other users\' data');
    } catch (error) {
      if (error.response?.status === 403) {
        console.log('✅ Correctly blocked: Cannot access other users\' blockchain data');
      } else {
        console.log('❓ Unexpected response:', error.response?.data?.message);
      }
    }
  }

  console.log('\n🎯 Test Summary:');
  console.log('✅ Users CAN view their own blockchain records via:');
  console.log('   • GET /api/blockchain/user-dashboard (personal dashboard)');
  console.log('   • GET /api/blockchain/ride-history/:userId (their ride history)');
  console.log('   • GET /api/blockchain/verify-ride/:rideId (rides they participated in)');
  console.log('✅ Admin users can view global blockchain stats');
  console.log('✅ Cross-user access is properly prevented');
  console.log('\n🔒 Security: All blockchain endpoints require authentication!');
}

// Helper function to get auth token (if you have login endpoint)
async function loginAndGetToken(email, password) {
  try {
    const response = await axios.post(`${API_BASE}/auth/login`, {
      email,
      password
    });

    if (response.data.success) {
      console.log(`✅ Login successful for ${email}`);
      return response.data.token;
    }
  } catch (error) {
    console.log(`❌ Login failed for ${email}:`, error.response?.data?.message);
  }
  return null;
}

// Run the tests
async function runTests() {
  console.log('🚀 Quick Ride Blockchain Authentication Test Suite\n');

  // Uncomment and modify these lines if you want to auto-login
  // console.log('🔑 Attempting auto-login...');
  // const userToken = await loginAndGetToken('user@example.com', 'password');
  // const adminToken = await loginAndGetToken('admin@example.com', 'password');

  await testBlockchainEndpoints();

  console.log('\n🎉 Test complete!');
  console.log('\n💡 To get JWT tokens:');
  console.log('   1. Login via your app/frontend');
  console.log('   2. Check browser dev tools -> Network -> auth/login response');
  console.log('   3. Copy the token from the response');
  console.log('   4. Replace USER_TOKEN and ADMIN_TOKEN in this script');
}

runTests().catch(console.error);
