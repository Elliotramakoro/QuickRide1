# 🤖 Quick Ride Chatbot Setup & Troubleshooting Guide

## 🚀 **Chatbot Features**

Your AI chatbot is now equipped with **dual-mode operation**:

### **Online Mode (AI Service)**
- Full AI-powered responses using your dataset
- Real-time data queries (earnings, ride status, etc.)
- Context-aware conversations
- Advanced natural language processing

### **Offline Mode (Local Knowledge Base)**
- Instant responses for basic questions
- Works without internet/backend connection
- Pre-programmed answers for common queries
- Fallback when AI service is unavailable

---

## 🔧 **How to Ensure Chatbot Works**

### **Method 1: Start Backend Server**

The chatbot needs the backend server running for full AI functionality:

```bash
# In terminal/command prompt
cd backend
npm install
npm run dev
```

**Expected Output:**
```
Server running on port 5000
✅ Chatbot knowledge base loaded
Connected to MongoDB
```

### **Method 2: Use Offline Mode**

The chatbot automatically falls back to offline mode when:
- Backend server is not running
- Network connection issues
- Authentication problems

**Offline mode provides answers for:**
- ✅ "How do I book a ride?"
- ✅ "When is the best time to travel?"
- ✅ "How does payment work?"
- ✅ "How do I go online?" (drivers)
- ✅ "How much can I earn?" (drivers)

---

## 💬 **Sample Conversations**

### **Rider Questions (Working in Offline Mode):**

```
👤 User: "How do I book a ride?"
🤖 Bot: "To book a ride, open the app, set your pickup location, enter destination, and confirm your ride. You can choose between Economy, Premium, or Pool options."
[High confidence] [Offline]

👤 User: "When is the best time to travel?"
🤖 Bot: "The best times to travel in Lesotho are early morning (5:00-7:00 AM) and late evening (8:00-10:00 PM) when traffic is lightest. Avoid rush hours (7:00-9:00 AM and 5:00-7:00 PM)."
[High confidence] [Offline]

👤 User: "How does payment work?"
🤖 Bot: "We accept wallet payments, M-Pesa, and cash. Wallet payments are processed instantly."
[Good confidence] [Offline]
```

### **Driver Questions (Working in Offline Mode):**

```
👤 User: "How do I go online?"
🤖 Bot: "To go online, open the driver app and tap 'Go Online'. Make sure you have an active internet connection and GPS enabled."
[High confidence] [Offline]

👤 User: "How much can I earn?"
🤖 Bot: "Driver earnings depend on rides completed, distance, and surge pricing. Check your dashboard for detailed earnings reports."
[Good confidence] [Offline]
```

---

## 🔍 **Troubleshooting Chatbot Issues**

### **Problem: "Technical difficulties" error**

**Solutions:**
1. **Check if backend server is running:**
   ```bash
   # Open new terminal
   curl http://localhost:5000/api/health
   ```

2. **Check browser console for errors:**
   - Press F12 → Console tab
   - Look for network errors or authentication issues

3. **Verify authentication:**
   - Make sure you're logged in
   - Check if JWT token exists in localStorage

### **Problem: Chatbot shows "Offline" badge**

**This is normal behavior!** The offline badge indicates the chatbot is using local knowledge base, which provides instant responses.

**Benefits of offline mode:**
- ✅ Faster response times
- ✅ Works without internet
- ✅ Reliable basic answers
- ✅ No server dependency

---

## 🛠️ **Advanced Configuration**

### **Customize Local Knowledge Base**

Edit `quick-ride/src/components/shared/Chatbot.js`:

```javascript
const localKnowledgeBase = {
  ride: {
    booking: "Your custom booking instructions...",
    pricing: "Your pricing explanation...",
  },
  traffic: {
    best_time: "Your traffic guidance...",
  }
};
```

### **Add New Response Categories**

```javascript
const localKnowledgeBase = {
  // Add new categories
  safety: {
    emergency: "Emergency contact instructions...",
    reporting: "How to report issues...",
  }
};
```

### **Modify Response Logic**

```javascript
const getLocalResponse = (message) => {
  const msg = message.toLowerCase();

  // Add your custom logic here
  if (msg.includes('your keyword')) {
    return { message: "Your custom response", confidence: 0.9 };
  }

  // Default fallback
  return {
    message: "I can help with rides, payments, and app features!",
    confidence: 0.6
  };
};
```

---

## 📊 **Chatbot Performance Metrics**

### **Response Types:**
- **Online AI**: Full contextual responses with data queries
- **Offline Local**: Instant pre-programmed responses
- **Error Handling**: Graceful fallbacks with helpful suggestions

### **Confidence Levels:**
- **High (0.8-1.0)**: Very confident responses
- **Good (0.6-0.8)**: Solid answers
- **Fair (0.4-0.6)**: Basic guidance
- **Low (<0.4)**: Fallback suggestions

### **Coverage Areas:**
- ✅ Ride booking and management
- ✅ Payment and wallet questions
- ✅ Traffic and timing advice
- ✅ Driver operations and earnings
- ✅ Safety and emergency procedures
- ✅ General app features

---

## 🎯 **Testing Your Chatbot**

### **Test Offline Mode (No Server Required):**

1. **Open your app** (rider or driver dashboard)
2. **Click the chat bubble** (💬) in bottom-right
3. **Ask basic questions:**
   - "How do I book a ride?"
   - "When is best time to travel?"
   - "How does payment work?"

4. **Verify responses show** `[Offline]` badge
5. **Check confidence levels** are displayed

### **Test Online Mode (Server Required):**

1. **Start backend server:** `cd backend && npm run dev`
2. **Refresh app** and log in
3. **Ask complex questions:**
   - "Where is my ride?" (requires user data)
   - "How much did I earn this month?" (requires database query)

4. **Verify responses** come from AI service (no offline badge)
5. **Check real-time data** is included in responses

---

## 🚀 **Future Enhancements**

### **Planned Features:**
- **Multi-language support**
- **Voice input/output**
- **Integration with ride booking**
- **Personalized recommendations**
- **Learning from user feedback**

### **Scalability:**
- **Distributed knowledge base**
- **Machine learning improvements**
- **Advanced context understanding**
- **Integration with external APIs**

---

## 📞 **Support**

If you encounter issues:

1. **Check browser console** for detailed error messages
2. **Verify backend server** is running on port 5000
3. **Test offline mode** functionality
4. **Review authentication** status

**The chatbot is designed to work reliably even when the backend is unavailable, ensuring users always get helpful responses!**

---

*Chatbot Version: 2.0*
*Last Updated: November 14, 2025*
*Offline Mode: Always Available*
*Online Mode: Requires Backend Server*
