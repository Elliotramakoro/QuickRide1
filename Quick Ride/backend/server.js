// server.js - UPDATED WITH DRIVER ROUTES, RATE LIMITING, CRITICAL FIXES & M-PESA INTEGRATION
require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const rateLimit = require('express-rate-limit');
const path = require('path'); // ✅ ADDED PATH MODULE

const app = express();

// ✅ CRITICAL FIX: Add trust proxy for rate limiting
app.set('trust proxy', 1); // Trust first proxy

// ===== GLOBAL RATE LIMITER =====
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests per window per IP
  message: 'Too many requests from this IP, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

// ===== MIDDLEWARE =====
app.use(express.json());

// ✅ FIXED: Allow multiple frontend origins for development (driver + rider on different ports)
const allowedOrigins = process.env.FRONTEND_URL 
  ? process.env.FRONTEND_URL.split(',').map(url => url.trim())
  : ['http://localhost:3000', 'http://localhost:3001']; // Default: allow both driver and rider ports

app.use(cors({
  origin: (origin, callback) => {
    // Allow requests with no origin (like mobile apps, Postman, etc.)
    if (!origin) return callback(null, true);
    
    // Check if origin is in allowed list
    if (allowedOrigins.includes(origin)) {
      callback(null, true);
    } else {
      // In development, allow any localhost port
      if (process.env.NODE_ENV === 'development' && origin.startsWith('http://localhost:')) {
        callback(null, true);
      } else {
        callback(new Error('Not allowed by CORS'));
      }
    }
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Requested-With']
}));

// ✅ ADD: Serve uploaded files statically
app.use('/uploads', express.static(path.join(__dirname, 'uploads')));

// Apply rate limiter to all API routes
app.use('/api/', apiLimiter);

// ===== IMPROVED MONGODB CONNECTION =====
const connectDB = async () => {
  try {
    const conn = await mongoose.connect(process.env.MONGODB_URI, {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      retryWrites: true,
      w: 'majority',
      serverSelectionTimeoutMS: 10000, // 10 second timeout
      socketTimeoutMS: 45000, // 45 second socket timeout
      maxPoolSize: 10,
      minPoolSize: 1,
    });

    console.log('✅ MongoDB Connected Successfully');
    console.log('📍 Database:', mongoose.connection.name);
    
    // Handle connection events
    mongoose.connection.on('error', err => {
      console.error('❌ MongoDB connection error:', err.message);
    });

    mongoose.connection.on('disconnected', () => {
      console.log('⚠️ MongoDB disconnected - attempting to reconnect...');
    });

    mongoose.connection.on('reconnected', () => {
      console.log('✅ MongoDB reconnected');
    });

  } catch (error) {
    console.error('❌ MongoDB Connection Failed:', error.message);
    
    // Provide specific error messages
    if (error.name === 'MongoServerSelectionError') {
      console.log('🌐 Network/DNS Issue - Check:');
      console.log('   • Internet connection');
      console.log('   • MongoDB Atlas IP whitelist');
      console.log('   • DNS resolution');
    }
    
    process.exit(1);
  }
};

connectDB();

// ===== ROUTES =====
app.use('/api/auth', require('./routes/auth'));
app.use('/api/users', require('./routes/users'));
app.use('/api/rides', require('./routes/rides'));
app.use('/api/payments', require('./routes/payments'));
app.use('/api/drivers', require('./routes/drivers'));
app.use('/api/ai', require('./routes/ai')); // ✅ AI Analytics Routes
app.use('/api/blockchain', require('./routes/blockchain')); // ✅ BLOCKCHAIN Routes
app.use('/api/ratings', require('./routes/ratings')); // ✅ RATING & COMPLAINT Routes
require('./services/autoCancellationService');

// ===== ENHANCED HEALTH CHECK =====
app.get('/api/health', (req, res) => {
  const dbStatus = mongoose.connection.readyState;
  const statusMap = {
    0: 'disconnected',
    1: 'connected', 
    2: 'connecting',
    3: 'disconnecting'
  };
  
  // Check M-Pesa configuration
  const mpesaConfig = {
    consumerKey: process.env.MPESA_CONSUMER_KEY ? '✅ Configured' : '❌ Missing',
    shortcode: process.env.MPESA_SHORTCODE ? '✅ Configured' : '❌ Missing',
    environment: process.env.NODE_ENV === 'production' ? 'Production' : 'Sandbox'
  };
  
  res.json({ 
    status: dbStatus === 1 ? 'OK' : 'WARNING',
    message: dbStatus === 1 ? 'Server is running' : 'Database issues detected',
    database: statusMap[dbStatus] || 'unknown',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV || 'development',
    services: {
      mpesa: mpesaConfig,
      autoCancellation: '✅ Active',
      email: process.env.EMAIL_SERVICE ? '✅ Configured' : '❌ Missing',
      drivers: '✅ Available', // ✅ ADDED DRIVER SERVICE STATUS
      fileUploads: '✅ Static File Serving Active' // ✅ ADDED FILE UPLOAD STATUS
    }
  });
});

// Root endpoint
app.get('/', (req, res) => {
  res.json({
    message: 'RideShare API Server',
    version: '1.0.0',
    features: {
      authentication: '✅ JWT & Email Verification',
      rides: '✅ Real-time & Scheduled Rides',
      payments: '✅ Wallet & M-Pesa Integration',
      security: '✅ Rate Limiting & Input Validation',
      automation: '✅ Auto-cancellation Service',
      drivers: '✅ Driver Management & Profiles', // ✅ ADDED DRIVER FEATURE
      fileUploads: '✅ Profile Images & Static File Serving' // ✅ ADDED FILE UPLOAD FEATURE
    },
    endpoints: {
      health: '/api/health',
      auth: '/api/auth',
      users: '/api/users',
      rides: '/api/rides',
      payments: '/api/payments',
      drivers: '/api/drivers', // ✅ ADDED DRIVER ENDPOINT
      uploads: '/uploads' // ✅ ADDED UPLOADS ENDPOINT
    },
    payment_methods: ['wallet', 'mpesa', 'cash']
  });
});

// ===== M-PESA SPECIFIC ROUTES =====

// ✅ ADD: M-Pesa callback test endpoint (for development)
if (process.env.NODE_ENV === 'development') {
  app.get('/api/payments/mpesa/test-callback', (req, res) => {
    res.json({
      message: 'M-Pesa callback test endpoint',
      instructions: 'Use this to test M-Pesa callback handling',
      callback_url: `${process.env.API_URL || 'http://localhost:5000'}/api/payments/mpesa-callback`
    });
  });

  // ✅ ADD: M-Pesa simulation endpoint (for testing without real payments)
  app.post('/api/payments/mpesa/simulate', async (req, res) => {
    try {
      const { amount, phone, transactionRef, type = 'deposit' } = req.body;
      
      // Simulate M-Pesa callback data
      const simulatedCallback = {
        Body: {
          stkCallback: {
            MerchantRequestID: `sim-${Date.now()}`,
            CheckoutRequestID: `sim-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
            ResultCode: 0,
            ResultDesc: "The service request is processed successfully.",
            CallbackMetadata: {
              Item: [
                { Name: "Amount", Value: amount },
                { Name: "MpesaReceiptNumber", Value: `SIM${Date.now()}` },
                { Name: "TransactionDate", Value: new Date().toISOString().replace(/[-:T.Z]/g, '').slice(0, 14) },
                { Name: "PhoneNumber", Value: phone }
              ]
            }
          }
        }
      };

      // Forward to actual callback handler
      const callbackResponse = await fetch(`http://localhost:${process.env.PORT || 5000}/api/payments/mpesa-callback`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(simulatedCallback)
      });

      const result = await callbackResponse.json();

      res.json({
        success: true,
        message: 'M-Pesa payment simulation completed',
        simulation: simulatedCallback,
        callback_result: result
      });

    } catch (error) {
      console.error('❌ M-Pesa simulation error:', error);
      res.status(500).json({
        success: false,
        message: 'Simulation failed',
        error: error.message
      });
    }
  });
}

// ===== 404 HANDLER =====
app.use((req, res) => {
  res.status(404).json({
    success: false,
    message: 'Endpoint not found',
    path: req.path,
    available_endpoints: [
      '/api/health',
      '/api/auth',
      '/api/users', 
      '/api/rides',
      '/api/payments',
      '/api/drivers', // ✅ ADDED DRIVER ENDPOINTS
      '/uploads', // ✅ ADDED UPLOADS ENDPOINT
      '/api/payments/mpesa/deposit',
      '/api/payments/mpesa/pay-ride',
      '/api/payments/mpesa-callback'
    ]
  });
});

// ===== ERROR HANDLER =====
app.use((err, req, res, next) => {
  console.error('❌ Error:', err.stack);
  
  // Mongoose validation error
  if (err.name === 'ValidationError') {
    return res.status(400).json({
      success: false,
      message: 'Validation Error',
      errors: Object.values(err.errors).map(e => ({
        field: e.path,
        message: e.message
      }))
    });
  }

  // Mongoose duplicate key error
  if (err.code === 11000) {
    const field = Object.keys(err.keyPattern)[0];
    return res.status(400).json({
      success: false,
      message: `${field} already exists`
    });
  }

  // Mongoose connection errors
  if (err.name === 'MongoServerSelectionError' || err.name === 'MongoNetworkError') {
    return res.status(503).json({
      success: false,
      message: 'Database service temporarily unavailable',
      error: process.env.NODE_ENV === 'development' ? err.message : undefined
    });
  }

  // JWT errors
  if (err.name === 'JsonWebTokenError') {
    return res.status(401).json({
      success: false,
      message: 'Invalid token'
    });
  }

  if (err.name === 'TokenExpiredError') {
    return res.status(401).json({
      success: false,
      message: 'Token expired'
    });
  }

  // M-Pesa API errors
  if (err.message?.includes('M-Pesa') || err.message?.includes('STK Push')) {
    return res.status(400).json({
      success: false,
      message: err.message,
      code: 'MPESA_ERROR'
    });
  }

  // Rate limit errors
  if (err.status === 429) {
    return res.status(429).json({
      success: false,
      message: err.message
    });
  }

  // Payment-related errors
  if (err.message?.includes('payment') || err.message?.includes('balance') || err.message?.includes('wallet')) {
    return res.status(400).json({
      success: false,
      message: err.message,
      code: 'PAYMENT_ERROR'
    });
  }

  // Driver-related errors
  if (err.message?.includes('driver') || err.message?.includes('vehicle') || err.message?.includes('license')) {
    return res.status(400).json({
      success: false,
      message: err.message,
      code: 'DRIVER_ERROR'
    });
  }

  // File upload errors
  if (err.message?.includes('upload') || err.message?.includes('file') || err.message?.includes('image')) {
    return res.status(400).json({
      success: false,
      message: err.message,
      code: 'FILE_UPLOAD_ERROR'
    });
  }

  // Default error
  res.status(err.status || 500).json({ 
    success: false, 
    message: err.message || 'Internal server error',
    error: process.env.NODE_ENV === 'development' ? err.message : undefined,
    code: 'INTERNAL_ERROR'
  });
});

// ===== START SERVER =====
const PORT = process.env.PORT || 5000;
const server = app.listen(PORT, () => {
  console.log('\n🚀 ===================================');
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`🌍 Environment: ${process.env.NODE_ENV || 'development'}`);
  console.log(`🔗 API URL: http://localhost:${PORT}`);
  
  // Display M-Pesa status
  if (process.env.MPESA_CONSUMER_KEY && process.env.MPESA_SHORTCODE) {
    console.log(`💰 M-Pesa: ✅ ${process.env.NODE_ENV === 'production' ? 'Production' : 'Sandbox'} Mode`);
  } else {
    console.log(`💰 M-Pesa: ❌ Not Configured`);
  }
  
  console.log(`📁 File Uploads: ✅ Static File Serving Active`);
  console.log('🚀 ===================================\n');
  
  // Display important endpoints
  console.log('📋 Available Endpoints:');
  console.log('   • Health Check: /api/health');
  console.log('   • Authentication: /api/auth');
  console.log('   • Users: /api/users');
  console.log('   • Rides: /api/rides');
  console.log('   • Payments: /api/payments');
  console.log('   • Drivers: /api/drivers'); // ✅ ADDED DRIVER ENDPOINT
  console.log('   • File Uploads: /uploads'); // ✅ ADDED UPLOADS ENDPOINT
  console.log('   • M-Pesa Callback: /api/payments/mpesa-callback');
  
  if (process.env.NODE_ENV === 'development') {
    console.log('\n🧪 Development Endpoints:');
    console.log('   • M-Pesa Test: /api/payments/mpesa/test-callback');
    console.log('   • M-Pesa Simulate: /api/payments/mpesa/simulate');
  }
});

// Handle graceful shutdown
process.on('SIGTERM', () => {
  console.log('👋 SIGTERM received. Shutting down gracefully...');
  server.close(() => {
    console.log('✅ Server closed');
    mongoose.connection.close(false, () => {
      console.log('✅ MongoDB connection closed');
      process.exit(0);
    });
  });
});

process.on('SIGINT', () => {
  console.log('\n👋 SIGINT received. Shutting down gracefully...');
  server.close(() => {
    console.log('✅ Server closed');
    mongoose.connection.close(false, () => {
      console.log('✅ MongoDB connection closed');
      process.exit(0);
    });
  });
});

module.exports = app;