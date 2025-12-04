// middleware/auth.js - PRODUCTION GRADE AUTH MIDDLEWARE
const jwt = require('jsonwebtoken');
const rateLimit = require('express-rate-limit');
const { ipKeyGenerator } = require('express-rate-limit');
const User = require('../models/User');

// ===== AUTHENTICATION MIDDLEWARE =====

/**
 * Protect routes - Verify JWT token
 * Usage: router.get('/protected', protect, (req, res) => {...})
 */
exports.protect = async (req, res, next) => {
  try {
    let token;

    // Check for token in Authorization header
    if (req.headers.authorization?.startsWith('Bearer')) {
      token = req.headers.authorization.split(' ')[1];
    }

    // Check if token exists
    if (!token) {
      return res.status(401).json({
        success: false,
        message: 'Not authorized. Please login to access this resource.'
      });
    }

    try {
      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Get user from database (exclude password)
      const user = await User.findById(decoded.id);

      if (!user) {
        return res.status(401).json({
          success: false,
          message: 'User no longer exists. Please login again.'
        });
      }

      // Check if account is active
      if (user.accountStatus !== 'active') {
        return res.status(403).json({
          success: false,
          message: `Account ${user.accountStatus}. Please contact support.`
        });
      }

      // Check if email is verified (for sensitive operations)
      if (!user.emailVerified && req.path !== '/verify-email' && req.path !== '/resend-verification') {
        return res.status(403).json({
          success: false,
          message: 'Please verify your email to access this resource.',
          requiresVerification: true
        });
      }

      // Check if user changed password after token was issued
      if (user.passwordChangedAt) {
        const changedTimestamp = parseInt(user.passwordChangedAt.getTime() / 1000, 10);
        if (decoded.iat < changedTimestamp) {
          return res.status(401).json({
            success: false,
            message: 'Password recently changed. Please login again.'
          });
        }
      }

      // ✅ FIXED: Only check 2FA session for FULL tokens, not temporary ones
      // Temporary tokens (without twoFactorVerified flag) are for 2FA flow
      if (decoded.twoFactorVerified && user.is2FAEnabled && !user.isSessionValid()) {
        return res.status(401).json({
          success: false,
          message: 'Session expired. Please complete 2FA verification again.',
          requires2FA: true,
          sessionExpired: true
        });
      }

      // Attach user to request object
      req.user = user;
      
      // Continue to next middleware/route
      next();

    } catch (error) {
      if (error.name === 'JsonWebTokenError') {
        return res.status(401).json({
          success: false,
          message: 'Invalid token. Please login again.'
        });
      }
      
      if (error.name === 'TokenExpiredError') {
        return res.status(401).json({
          success: false,
          message: 'Token expired. Please login again.'
        });
      }

      throw error; // Pass to global error handler
    }

  } catch (error) {
    console.error('❌ Authentication error:', error);
    return res.status(500).json({
      success: false,
      message: 'Authentication error. Please try again.'
    });
  }
};

// ===== AUTHORIZATION MIDDLEWARE =====

/**
 * Restrict access to specific roles
 * Usage: router.delete('/admin', protect, restrictTo('admin'), (req, res) => {...})
 */
exports.restrictTo = (...roles) => {
  return (req, res, next) => {
    // Check if user's role is in the allowed roles
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `Access denied. This resource requires ${roles.join(' or ')} role.`
      });
    }
    next();
  };
};

// ===== EMAIL VERIFICATION MIDDLEWARE =====

/**
 * Ensure email is verified before accessing resource
 * Usage: router.post('/book-ride', protect, requireEmailVerified, (req, res) => {...})
 */
exports.requireEmailVerified = (req, res, next) => {
  if (!req.user.emailVerified) {
    return res.status(403).json({
      success: false,
      message: 'Please verify your email address to access this resource.',
      requiresVerification: true,
      userId: req.user._id,
      email: req.user.email
    });
  }
  next();
};

// ===== 2FA VERIFICATION MIDDLEWARE =====

/**
 * ✅ UPDATED: Ensure 2FA session is valid for sensitive operations
 * Now checks 72-hour session instead of JWT flag
 */
exports.require2FA = (req, res, next) => {
  // Check if user has 2FA enabled
  if (req.user.is2FAEnabled) {
    // Check if session is still valid (72 hours)
    if (!req.user.isSessionValid()) {
      return res.status(403).json({
        success: false,
        message: '2FA session expired. Please verify again.',
        requires2FA: true,
        sessionExpired: true
      });
    }
  }
  
  next();
};

// ===== NEW 2FA FLOW MIDDLEWARE =====

/**
 * ✅ NEW: Check if 2FA is required for login
 * Used in auth routes to determine if user needs 2FA
 */
exports.check2FARequired = (req, res, next) => {
  // This will be used when user successfully enters password
  // It checks if they need to complete 2FA
  if (req.user.is2FAEnabled && req.user.is2FARequired()) {
    return res.status(200).json({
      success: true,
      requires2FA: true,
      message: '2FA verification required'
    });
  }
  next();
};

/**
 * ✅ NEW: Validate 2FA code attempts
 * Prevents brute force on 2FA codes
 */
exports.validate2FAAttempts = (req, res, next) => {
  if (req.user.twoFAAttempts >= 5) {
    return res.status(429).json({
      success: false,
      message: 'Too many 2FA attempts. Please request a new code.',
      tooManyAttempts: true
    });
  }
  next();
};

// ===== RATE LIMITING MIDDLEWARE =====

/**
 * Rate limiter for login attempts
 * Limits: 5 attempts per 15 minutes per IP
 */
exports.rateLimitLogin = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // 5 login attempts
  message: 'Too many login attempts from this IP. Please try again in 15 minutes.',
  standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
  legacyHeaders: false, // Disable `X-RateLimit-*` headers
  skipSuccessfulRequests: false, // Count successful requests
  skipFailedRequests: false, // Count failed requests
  handler: (req, res) => {
    console.log('🚫 Rate limit exceeded for login:', req.ip);
    res.status(429).json({
      success: false,
      message: 'Too many login attempts. Please try again in 15 minutes.',
      retryAfter: 15 * 60 // seconds
    });
  }
});

/**
 * Rate limiter for registration
 * Limits: 3 registrations per hour per IP
 */
exports.rateLimitRegister = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 registration attempts
  message: 'Too many accounts created from this IP. Please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    console.log('🚫 Rate limit exceeded for registration:', req.ip);
    res.status(429).json({
      success: false,
      message: 'Too many registration attempts. Please try again in 1 hour.',
      retryAfter: 60 * 60 // seconds
    });
  }
});

/**
 * Rate limiter for email verification resend
 * Limits: 3 resends per 10 minutes per IP
 */
exports.rateLimitResendVerification = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 3, // 3 resend attempts
  message: 'Too many verification resend requests. Please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    console.log('🚫 Rate limit exceeded for resend verification:', req.ip);
    res.status(429).json({
      success: false,
      message: 'Too many resend attempts. Please try again in 10 minutes.',
      retryAfter: 10 * 60
    });
  }
});

/**
 * ✅ UPDATED: Rate limiter for 2FA attempts
 * Limits: 5 attempts per 15 minutes per IP (changed from 10 to 5)
 */
exports.rateLimit2FA = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // ⬅️ CHANGED from 10 to 5
  message: 'Too many 2FA verification attempts. Please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    console.log('🚫 Rate limit exceeded for 2FA:', req.ip);
    res.status(429).json({
      success: false,
      message: 'Too many 2FA attempts. Please try again in 15 minutes.',
      retryAfter: 15 * 60
    });
  }
});

/**
 * ✅ FIXED: Rate limiter for 2FA code requests
 * Limits: 3 code requests per 10 minutes per user
 */
exports.rateLimit2FACodeRequest = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 3, // 3 code requests
  keyGenerator: (req) => {
    // Use user ID if available, otherwise use IP with proper IPv6 handling
    if (req.user?.id) {
      return req.user.id.toString();
    }
    return ipKeyGenerator(req);
  },
  message: 'Too many 2FA code requests. Please wait before requesting another code.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    console.log('🚫 Rate limit exceeded for 2FA code requests:', req.user?.email || req.ip);
    res.status(429).json({
      success: false,
      message: 'Too many code requests. Please try again in 10 minutes.'
    });
  }
});

/**
 * Rate limiter for password reset requests
 * Limits: 3 requests per hour per IP
 */
exports.rateLimitPasswordReset = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 3, // 3 password reset requests
  message: 'Too many password reset requests. Please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  handler: (req, res) => {
    console.log('🚫 Rate limit exceeded for password reset:', req.ip);
    res.status(429).json({
      success: false,
      message: 'Too many password reset requests. Please try again in 1 hour.',
      retryAfter: 60 * 60
    });
  }
});

/**
 * General API rate limiter
 * Limits: 100 requests per 15 minutes per IP
 */
exports.rateLimitAPI = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // 100 requests
  message: 'Too many requests from this IP. Please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: false,
  handler: (req, res) => {
    console.log('🚫 API rate limit exceeded:', req.ip, req.path);
    res.status(429).json({
      success: false,
      message: 'Rate limit exceeded. Please slow down your requests.',
      retryAfter: 15 * 60
    });
  }
});

// ===== ACCOUNT STATUS CHECKS =====

/**
 * Check if account is not suspended or banned
 * Usage: router.get('/rides', protect, checkAccountStatus, (req, res) => {...})
 */
exports.checkAccountStatus = (req, res, next) => {
  const blockedStatuses = ['suspended', 'banned'];
  
  if (blockedStatuses.includes(req.user.accountStatus)) {
    return res.status(403).json({
      success: false,
      message: `Your account is ${req.user.accountStatus}. Please contact support for assistance.`,
      accountStatus: req.user.accountStatus
    });
  }
  
  next();
};

/**
 * Check if account is locked due to failed login attempts
 * This is automatically checked in the protect middleware, but can be used separately
 */
exports.checkAccountLock = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id);
    
    if (user.isLocked()) {
      const lockTime = Math.ceil((user.lockUntil - Date.now()) / 60000);
      return res.status(423).json({
        success: false,
        message: `Account temporarily locked due to multiple failed login attempts. Please try again in ${lockTime} minutes.`,
        lockedUntil: user.lockUntil
      });
    }
    
    next();
  } catch (error) {
    console.error('❌ Account lock check error:', error);
    return res.status(500).json({
      success: false,
      message: 'Error checking account status'
    });
  }
};

// ===== OPTIONAL: API KEY AUTHENTICATION =====

/**
 * Validate API key for external integrations
 * Usage: router.get('/api/external', validateApiKey, (req, res) => {...})
 */
exports.validateApiKey = (req, res, next) => {
  const apiKey = req.headers['x-api-key'];
  
  if (!apiKey) {
    return res.status(401).json({
      success: false,
      message: 'API key required'
    });
  }
  
  // Validate API key (you would store these in database)
  const validApiKeys = process.env.VALID_API_KEYS?.split(',') || [];
  
  if (!validApiKeys.includes(apiKey)) {
    return res.status(401).json({
      success: false,
      message: 'Invalid API key'
    });
  }
  
  next();
};

// ===== LOGGING MIDDLEWARE =====

/**
 * Log all authenticated requests
 * Usage: Add to routes that need audit logging
 */
exports.logAuthenticatedRequest = (req, res, next) => {
  if (req.user) {
    console.log('📝 Authenticated Request:', {
      user: req.user.email,
      role: req.user.role,
      path: req.path,
      method: req.method,
      ip: req.ip,
      timestamp: new Date().toISOString()
    });
  }
  next();
};

// ===== HELPER FUNCTIONS =====

/**
 * Extract token from request
 * @param {Object} req - Express request object
 * @returns {String|null} - JWT token or null
 */
exports.extractToken = (req) => {
  if (req.headers.authorization?.startsWith('Bearer')) {
    return req.headers.authorization.split(' ')[1];
  }
  return null;
};

/**
 * Verify token without attaching user to request
 * Useful for optional authentication
 * @param {String} token - JWT token
 * @returns {Object|null} - Decoded token or null
 */
exports.verifyTokenOnly = (token) => {
  try {
    return jwt.verify(token, process.env.JWT_SECRET);
  } catch (error) {
    return null;
  }
};

// ===== OPTIONAL AUTHENTICATION (User may or may not be logged in) =====

/**
 * Optional authentication - doesn't fail if no token
 * Useful for routes that work differently for logged in vs anonymous users
 * Usage: router.get('/content', optionalAuth, (req, res) => {...})
 */
exports.optionalAuth = async (req, res, next) => {
  try {
    const token = exports.extractToken(req);
    
    if (!token) {
      // No token provided, continue as anonymous user
      req.user = null;
      return next();
    }
    
    try {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      const user = await User.findById(decoded.id);
      
      if (user && user.accountStatus === 'active') {
        req.user = user;
      } else {
        req.user = null;
      }
    } catch (error) {
      // Invalid token, continue as anonymous
      req.user = null;
    }
    
    next();
  } catch (error) {
    console.error('❌ Optional auth error:', error);
    req.user = null;
    next();
  }
};

// ===== EXPORT ALL MIDDLEWARE =====

module.exports = {
  protect: exports.protect,
  restrictTo: exports.restrictTo,
  requireEmailVerified: exports.requireEmailVerified,
  require2FA: exports.require2FA,
  check2FARequired: exports.check2FARequired,
  validate2FAAttempts: exports.validate2FAAttempts,
  rateLimitLogin: exports.rateLimitLogin,
  rateLimitRegister: exports.rateLimitRegister,
  rateLimitResendVerification: exports.rateLimitResendVerification,
  rateLimit2FA: exports.rateLimit2FA,
  rateLimit2FACodeRequest: exports.rateLimit2FACodeRequest,
  rateLimitPasswordReset: exports.rateLimitPasswordReset,
  rateLimitAPI: exports.rateLimitAPI,
  checkAccountStatus: exports.checkAccountStatus,
  checkAccountLock: exports.checkAccountLock,
  validateApiKey: exports.validateApiKey,
  logAuthenticatedRequest: exports.logAuthenticatedRequest,
  extractToken: exports.extractToken,
  verifyTokenOnly: exports.verifyTokenOnly,
  optionalAuth: exports.optionalAuth
};