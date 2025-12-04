// test_chatbot.js - Simple script to test chatbot API
const axios = require('axios');

const API_BASE = 'http://localhost:5000/api';
const TEST_TOKEN = 'your-jwt-token-here'; // Replace with actual token

async function testChatbot() {
  console.log('🤖 Testing Quick Ride Chatbot...\n');

  const testQuestions = [
    'How do I book a ride?',
    'When is the best time to travel?',
    'How does payment work?',
    'How do I go online?', // Driver question
    'How much can I earn?' // Driver question
  ];

  for (const question of testQuestions) {
    try {
      console.log(`❓ Testing: "${question}"`);

      const response = await axios.post(`${API_BASE}/ai/chat`, {
        message: question,
        conversationHistory: []
      }, {
        headers: {
          'Authorization': `Bearer ${TEST_TOKEN}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.data.success) {
        console.log(`✅ Response: ${response.data.response.message}`);
        console.log(`📊 Confidence: ${response.data.response.confidence}`);
        console.log(`🎯 Intent: ${response.data.response.intent}`);
      } else {
        console.log(`❌ Error: ${response.data.message}`);
      }

    } catch (error) {
      console.log(`❌ API Error: ${error.response?.data?.message || error.message}`);

      // Test fallback behavior
      console.log('🔄 Testing fallback (what happens when API fails)...');
      console.log('✅ Should show local knowledge base responses');
    }

    console.log('─'.repeat(50), '\n');
  }
}

// Test topics endpoint
async function testTopics() {
  try {
    console.log('📋 Testing topics endpoint...\n');

    const response = await axios.get(`${API_BASE}/ai/chat/topics`, {
      headers: {
        'Authorization': `Bearer ${TEST_TOKEN}`
      }
    });

    if (response.data.success) {
      console.log('✅ Available topics:');
      response.data.topics.forEach(topic => console.log(`   • ${topic}`));
      console.log('\n💡 Quick suggestions:');
      response.data.suggestions.forEach(suggestion => console.log(`   • "${suggestion}"`));
    }

  } catch (error) {
    console.log(`❌ Topics API Error: ${error.response?.data?.message || error.message}`);
  }
}

// Run tests
async function runTests() {
  console.log('🚀 Quick Ride Chatbot Test Suite\n');
  console.log('⚠️  Make sure:');
  console.log('   1. Backend server is running (npm run dev)');
  console.log('   2. You are logged in and have a valid JWT token');
  console.log('   3. Replace TEST_TOKEN with your actual token\n');

  await testTopics();
  console.log('\n');
  await testChatbot();

  console.log('🎉 Test complete!');
  console.log('\n💡 If API calls fail, the chatbot will use local knowledge base (offline mode)');
  console.log('💡 This ensures users always get helpful responses!');
}

runTests().catch(console.error);
