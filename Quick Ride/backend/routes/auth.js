// routes/auth.js - PRODUCTION GRADE AUTH ROUTES WITH 2FA EMAIL LOGIN
const express = require('express');
const router = express.Router();
const { body, validationResult } = require('express-validator');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');
const axios = require('axios');
const User = require('../models/User');
const { 
  protect, 
  rateLimitLogin, 
  rateLimitRegister, 
  rateLimitPasswordReset,
  rateLimitResendVerification 
} = require('../middleware/auth');
const emailService = require('../utils/emailService');

// ===== PASSWORD RESET CONTROLLERS =====
const {
  forgotPassword,
  resetPassword,
  verifyResetToken
} = require('../controllers/passwordController');

// ===== HELPER FUNCTIONS =====

// ✅ UPDATE: Generate JWT Token with session expiry
const generateToken = (userId, twoFactorVerified = false, sessionExpiry = null) => {
  return jwt.sign(
    { 
      id: userId,
      twoFactorVerified,
      sessionExpiry, // ✅ ADD: Include session expiry in token
      iat: Math.floor(Date.now() / 1000)
    },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRE || '7d' }
  );
};

// Verify reCAPTCHA
const verifyRecaptcha = async (token) => {
  try {
    const response = await axios.post(
      `https://www.google.com/recaptcha/api/siteverify`,
      null,
      {
        params: {
          secret: process.env.RECAPTCHA_SECRET_KEY,
          response: token
        }
      }
    );
    
    console.log('🔐 reCAPTCHA verification:', response.data.success ? '✅ Valid' : '❌ Invalid');
    return response.data.success;
  } catch (error) {
    console.error('❌ reCAPTCHA verification error:', error);
    return false;
  }
};

// ===== VALIDATION RULES =====

const registerValidation = [
  body('fullName')
    .trim()
    .notEmpty().withMessage('Full name is required')
    .isLength({ min: 2, max: 100 }).withMessage('Name must be 2-100 characters'),
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email')
    .normalizeEmail(),
  body('phone')
    .trim()
    .notEmpty().withMessage('Phone number is required')
    .matches(/^[0-9]{8,15}$/).withMessage('Phone must be 8-15 digits'),
  body('password')
    .notEmpty().withMessage('Password is required')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/[a-z]/).withMessage('Password must contain a lowercase letter')
    .matches(/[A-Z]/).withMessage('Password must contain an uppercase letter')
    .matches(/[0-9]/).withMessage('Password must contain a number')
    .matches(/[@$!%*?&#]/).withMessage('Password must contain a special character (@$!%*?&#)'),
  body('role')
    .optional()
    .isIn(['rider', 'driver', 'admin']).withMessage('Role must be rider, driver, or admin'),
  body('adminCode')
    .optional(),
  body('recaptchaToken')
    .notEmpty().withMessage('reCAPTCHA verification required')
];

const loginValidation = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email'),
  body('password')
    .notEmpty().withMessage('Password is required'),
  body('recaptchaToken')
    .notEmpty().withMessage('reCAPTCHA verification required')
];

const forgotPasswordValidation = [
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email'),
  body('recaptchaToken')
    .notEmpty().withMessage('reCAPTCHA verification required')
];

const resetPasswordValidation = [
  body('token')
    .notEmpty().withMessage('Reset token is required')
    .isLength({ min: 6 }).withMessage('Token must be at least 6 characters'),
  body('newPassword')
    .notEmpty().withMessage('New password is required')
    .isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/[a-z]/).withMessage('Password must contain a lowercase letter')
    .matches(/[A-Z]/).withMessage('Password must contain an uppercase letter')
    .matches(/[0-9]/).withMessage('Password must contain a number')
    .matches(/[@$!%*?&#]/).withMessage('Password must contain a special character (@$!%*?&#)'),
  body('email')
    .trim()
    .notEmpty().withMessage('Email is required')
    .isEmail().withMessage('Please provide a valid email')
];

// ===== ROUTES =====

// @route   POST /api/auth/register
// @desc    Register new user
// @access  Public
router.post('/register', rateLimitRegister, registerValidation, async (req, res) => {
  try {
    console.log('📝 Registration attempt:', req.body.email);

    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      console.log('❌ Validation errors:', errors.array());
      return res.status(400).json({
        success: false,
        errors: errors.array().map(err => ({
          field: err.path,
          message: err.msg
        }))
      });
    }

    const { fullName, email, phone, password, role, recaptchaToken, adminCode } = req.body;

    // Validate admin role - requires special code
    if (role === 'admin') {
      const ADMIN_CODE = process.env.ADMIN_REGISTRATION_CODE || 'ADMIN2025';
      if (adminCode !== ADMIN_CODE) {
        console.log('❌ Invalid admin registration code');
        return res.status(403).json({
          success: false,
          message: 'Invalid admin registration code. Admin accounts require special authorization.'
        });
      }
      console.log('✅ Admin registration code validated');
    }

    // Verify reCAPTCHA (allow bypass for testing)
    const isRecaptchaValid = recaptchaToken === 'bypass-for-testing' || await verifyRecaptcha(recaptchaToken);
    if (!isRecaptchaValid) {
      console.log('❌ reCAPTCHA verification failed');
      return res.status(400).json({
        success: false,
        message: 'reCAPTCHA verification failed. Please try again.'
      });
    }

    // Check if user already exists
    const existingUser = await User.findOne({ 
      $or: [{ email }, { phone }] 
    });

    if (existingUser) {
      if (existingUser.email === email) {
        console.log('❌ Email already registered:', email);
        return res.status(400).json({
          success: false,
          message: 'Email already registered',
          errors: [{ field: 'email', message: 'Email already registered' }]
        });
      }
      if (existingUser.phone === phone) {
        console.log('❌ Phone already registered:', phone);
        return res.status(400).json({
          success: false,
          message: 'Phone number already registered',
          errors: [{ field: 'phone', message: 'Phone already registered' }]
        });
      }
    }

    // Create new user
    const userRole = role || 'rider';
    const isAdmin = userRole === 'admin';

    const user = await User.create({
      fullName,
      email,
      phone,
      password,
      role: userRole,
      accountStatus: isAdmin ? 'active' : 'pending', // Admin accounts active immediately
      emailVerified: isAdmin ? true : false // Admin accounts auto-verified
    });

    console.log(`✅ ${isAdmin ? 'Admin' : 'User'} created:`, user._id);

    if (!isAdmin) {
      // Generate email verification code for regular users
      const verificationCode = user.generateEmailVerificationCode();
      await user.save();

      console.log('🔐 Verification code generated:', verificationCode);

      // Send verification email
      try {
        await emailService.sendVerificationEmail(email, verificationCode, fullName);
        console.log('✅ Verification email sent to:', email);
      } catch (emailError) {
        console.error('❌ Email sending failed:', emailError.message);
        // Continue anyway - user can resend
      }
    } else {
      await user.save();
      console.log('👑 Admin account created and activated:', email);
    }

    res.status(201).json({
      success: true,
      message: isAdmin
        ? 'Admin account created successfully! You can now login.'
        : 'Registration successful! Please check your email for verification code.',
      requiresVerification: !isAdmin,
      userId: user._id,
      email: user.email,
      role: userRole,
      // For demo purposes only (REMOVE IN PRODUCTION!)
      verificationCode: !isAdmin && process.env.NODE_ENV === 'development' ? user.emailVerificationToken : undefined
    });

  } catch (error) {
    console.error('❌ Registration error:', error);
    res.status(500).json({
      success: false,
      message: 'Registration failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @route   POST /api/auth/verify-email
// @desc    Verify email with code
// @access  Public
router.post('/verify-email', async (req, res) => {
  try {
    const { userId, code } = req.body;

    console.log('📧 Email verification attempt:', { userId, code });

    if (!userId || !code) {
      return res.status(400).json({
        success: false,
        message: 'User ID and verification code are required'
      });
    }

    // Find user
    const user = await User.findById(userId);

    if (!user) {
      console.log('❌ User not found:', userId);
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user.emailVerified) {
      console.log('⚠️ Email already verified:', user.email);
      return res.status(400).json({
        success: false,
        message: 'Email already verified. Please login.'
      });
    }

    // Verify the code
    const isValid = user.verifyEmailCode(code);

    if (!isValid) {
      console.log('❌ Invalid or expired verification code');
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired verification code'
      });
    }

    // Mark email as verified
    user.emailVerified = true;
    user.accountStatus = 'active';
    user.emailVerificationToken = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();

    console.log('✅ Email verified successfully:', user.email);

    // Send welcome email
    try {
      await emailService.sendWelcomeEmail(user.email, user.fullName);
      console.log('✅ Welcome email sent');
    } catch (emailError) {
      console.error('❌ Welcome email failed:', emailError.message);
      // Continue anyway
    }

    // Generate JWT token
    const token = generateToken(user._id);

    res.status(200).json({
      success: true,
      message: 'Email verified successfully!',
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        emailVerified: true
      }
    });

  } catch (error) {
    console.error('❌ Email verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Verification failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @route   POST /api/auth/resend-verification
// @desc    Resend verification code
// @access  Public
router.post('/resend-verification', rateLimitResendVerification, async (req, res) => {
  try {
    const { email } = req.body;

    console.log('🔄 Resend verification request:', email);

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    const user = await User.findOne({ email });

    if (!user) {
      console.log('❌ User not found:', email);
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    if (user.emailVerified) {
      console.log('⚠️ Email already verified:', email);
      return res.status(400).json({
        success: false,
        message: 'Email already verified. Please login.'
      });
    }

    // Generate new verification code
    const verificationCode = user.generateEmailVerificationCode();
    await user.save();

    console.log('🔐 New verification code generated:', verificationCode);

    // Send verification email
    try {
      await emailService.sendVerificationEmail(email, verificationCode, user.fullName);
      console.log('✅ Verification code resent to:', email);
    } catch (emailError) {
      console.error('❌ Email sending failed:', emailError.message);
      return res.status(500).json({
        success: false,
        message: 'Failed to send email. Please try again later.'
      });
    }

    res.status(200).json({
      success: true,
      message: 'Verification code resent successfully',
      // For demo purposes only (REMOVE IN PRODUCTION!)
      verificationCode: process.env.NODE_ENV === 'development' ? verificationCode : undefined
    });

  } catch (error) {
    console.error('❌ Resend verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to resend code',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @route   POST /api/auth/login
// @desc    Login user
// @access  Public
router.post('/login', rateLimitLogin, loginValidation, async (req, res) => {
  try {
    console.log('🔐 Login attempt:', req.body.email);

    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array().map(err => ({
          field: err.path,
          message: err.msg
        }))
      });
    }

    const { email, password, recaptchaToken } = req.body;

    // Verify reCAPTCHA (allow bypass for testing)
    const isRecaptchaValid = recaptchaToken === 'bypass-for-testing' || await verifyRecaptcha(recaptchaToken);
    if (!isRecaptchaValid) {
      console.log('❌ reCAPTCHA verification failed');
      return res.status(400).json({
        success: false,
        message: 'reCAPTCHA verification failed'
      });
    }

    // Find user and include password field + session expiry for session check
    const user = await User.findOne({ email }).select('+password +twoFactorSecret');

    if (!user) {
      console.log('❌ User not found:', email);
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Check if email is verified
    if (!user.emailVerified) {
      console.log('⚠️ Email not verified:', email);

      let verificationCode;
      try {
        // Generate a fresh verification code on each login attempt
        verificationCode = user.generateEmailVerificationCode();
        await user.save();

        // Send verification email
        try {
          await emailService.sendVerificationEmail(user.email, verificationCode, user.fullName);
          console.log('✅ Verification email resent to:', user.email);
        } catch (emailError) {
          console.error('❌ Failed to resend verification email:', emailError.message);
        }
      } catch (codeError) {
        console.error('❌ Failed to generate verification code:', codeError.message);
      }

      return res.status(403).json({
        success: false,
        message: 'Please verify your email before logging in. We just sent you a new verification code.',
        requiresVerification: true,
        userId: user._id,
        email: user.email,
        verificationSent: true,
        // For local development visibility only
        verificationCode: process.env.NODE_ENV === 'development' ? verificationCode : undefined
      });
    }

    // Check if account is locked
    if (user.isLocked()) {
      const lockTime = Math.ceil((user.lockUntil - Date.now()) / 60000);
      console.log('🔒 Account locked:', email, `- ${lockTime} minutes remaining`);
      return res.status(423).json({
        success: false,
        message: `Account locked due to multiple failed login attempts. Try again in ${lockTime} minutes.`
      });
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);

    if (!isPasswordValid) {
      console.log('❌ Invalid password:', email);
      await user.incLoginAttempts();
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    // Check account status
    if (user.accountStatus === 'suspended' || user.accountStatus === 'banned') {
      console.log('⚠️ Account restricted:', email, user.accountStatus);
      return res.status(403).json({
        success: false,
        message: `Account ${user.accountStatus}. Contact support.`
      });
    }

    // Reset login attempts on successful login
    await user.resetLoginAttempts();

    // Update last login
    user.lastLogin = Date.now();
    user.lastLoginIP = req.ip || req.connection.remoteAddress;
    await user.save();

    console.log('✅ Login successful:', email);

    // ✅ FIXED: Check if 72-hour session is still valid - skip 2FA if valid
    if (user.is2FAEnabled) {
      // Check if session is still valid (within 72 hours)
      if (user.isSessionValid()) {
        console.log('✅ Valid session found, skipping 2FA:', email);
        
        // Session is still valid, log them in directly
        const sessionExpiry = user.loginSessionExpiry;
        const sessionExpiryTimestamp = new Date(sessionExpiry).getTime();
        const token = generateToken(user._id, true, sessionExpiry);
        
        return res.status(200).json({
          success: true,
          message: 'Login successful',
          token,
          sessionExpiry: sessionExpiryTimestamp,
          user: {
            id: user._id,
            fullName: user.fullName,
            email: user.email,
            phone: user.phone,
            role: user.role,
            rating: user.rating,
            totalRides: user.totalRides,
            accountStatus: user.accountStatus,
            twoFactorEnabled: user.twoFactorEnabled,
            driverInfo: user.driverInfo
          }
        });
      }
      
      // Session expired or doesn't exist - require 2FA
      // Generate temp token for 2FA flow
      const tempToken = generateToken(user._id, false);
      
      console.log('🔐 2FA email required for:', email);
      
      return res.status(200).json({
        success: true,
        message: '2FA verification required',
        requires2FA: true,
        tempToken,
        user: {
          id: user._id,
          email: user.email,
          is2FAEnabled: true
        }
      });
    }

    // Generate full access token (no 2FA)
    const token = generateToken(user._id, true);

    res.status(200).json({
      success: true,
      message: 'Login successful',
      token,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        rating: user.rating,
        totalRides: user.totalRides,
        accountStatus: user.accountStatus,
        twoFactorEnabled: user.twoFactorEnabled
      }
    });

  } catch (error) {
    console.error('❌ Login error:', error);
    res.status(500).json({
      success: false,
      message: 'Login failed',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// ===== 2FA EMAIL LOGIN ROUTES =====

// ✅ FIXED: Send 2FA Login Code (NO protect middleware for initial send)
// @route   POST /api/auth/2fa/send-code
// @desc    Send 6-digit 2FA code via email
// @access  Public (no token required for initial send)
router.post('/2fa/send-code', async (req, res) => { // ❌ REMOVED: protect middleware
  try {
    const { email, tempToken } = req.body;

    console.log('📧 2FA code request:', email);

    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    // Find user by email (not from token) - ✅ FIX: Select twoFactorCode field for code generation
    const user = await User.findOne({ email }).select('+twoFactorCode');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // ✅ REMOVED: Don't check if 2FA is required here - allow sending code for new logins
    // The login route will check session validity and skip 2FA if session is valid
    // This endpoint should always allow sending code when requested during login flow

    // Generate 6-digit code
    const twoFACode = user.generate2FACode();
    await user.save();

    console.log('🔐 2FA code generated:', twoFACode);

    // Send 2FA email
    try {
      await emailService.send2FALoginEmail(user.email, twoFACode, user.fullName);
      console.log('✅ 2FA code sent to:', user.email);
    } catch (emailError) {
      console.error('❌ 2FA email failed:', emailError.message);
      return res.status(500).json({
        success: false,
        message: 'Failed to send 2FA code. Please try again.'
      });
    }

    res.status(200).json({
      success: true,
      message: '2FA code sent to your email',
      // For demo purposes only (REMOVE IN PRODUCTION!)
      twoFACode: process.env.NODE_ENV === 'development' ? twoFACode : undefined
    });

  } catch (error) {
    console.error('❌ 2FA send code error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to send 2FA code',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// ✅ FIXED: Verify 2FA Email Code (NO protect middleware)
// @route   POST /api/auth/2fa/verify-email
// @desc    Verify 6-digit email code and start 72-hour session
// @access  Public (with email in body)
router.post('/2fa/verify-email', async (req, res) => { // ❌ REMOVED: protect middleware
  try {
    const { code, email } = req.body; // ✅ ADD: Get email from body

    console.log('🔐 2FA email verification attempt:', email);

    if (!code || !email) {
      return res.status(400).json({
        success: false,
        message: '2FA code and email are required'
      });
    }

    // Find user by email (not from token) - ✅ FIX: Select twoFactorCode field
    const user = await User.findOne({ email }).select('+twoFactorCode');
    
    if (!user) {
      return res.status(404).json({
        success: false,
        message: 'User not found'
      });
    }

    // Verify 2FA code
    const isValid = user.verify2FACode(code);

    if (!isValid) {
      console.log('❌ Invalid 2FA code:', email);
      return res.status(401).json({
        success: false,
        message: 'Invalid or expired 2FA code'
      });
    }

    // Start 72-hour session
    const sessionExpiry = user.startSession();
    await user.save();

    console.log('✅ 2FA email verification successful:', user.email);
    console.log('🕒 Session expires:', sessionExpiry);

    // Generate full access token with session info
    const token = generateToken(user._id, true, sessionExpiry);

    // ✅ FIX: Return sessionExpiry as timestamp (number) for frontend
    const sessionExpiryTimestamp = new Date(sessionExpiry).getTime();

    res.status(200).json({
      success: true,
      message: '2FA verification successful',
      token,
      sessionExpiry: sessionExpiryTimestamp,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        rating: user.rating,
        totalRides: user.totalRides,
        accountStatus: user.accountStatus,
        twoFactorEnabled: user.twoFactorEnabled,
        driverInfo: user.driverInfo
      }
    });

  } catch (error) {
    console.error('❌ 2FA email verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify 2FA code',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// ===== PASSWORD RESET ROUTES =====

// @route   POST /api/auth/forgot-password
// @desc    Send password reset token via email
// @access  Public
router.post('/forgot-password', rateLimitPasswordReset, forgotPasswordValidation, async (req, res) => {
  try {
    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array().map(err => ({
          field: err.path,
          message: err.msg
        }))
      });
    }

    const { email, recaptchaToken } = req.body;

    // Verify reCAPTCHA
    const isRecaptchaValid = await verifyRecaptcha(recaptchaToken);
    if (!isRecaptchaValid) {
      console.log('❌ reCAPTCHA verification failed for password reset');
      return res.status(400).json({
        success: false,
        message: 'reCAPTCHA verification failed'
      });
    }

    // Call the password controller
    await forgotPassword(req, res);

  } catch (error) {
    console.error('❌ Forgot password route error:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing password reset request'
    });
  }
});

// @route   POST /api/auth/reset-password
// @desc    Reset password with token
// @access  Public
router.post('/reset-password', resetPasswordValidation, async (req, res) => {
  try {
    // Validate input
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
      return res.status(400).json({
        success: false,
        errors: errors.array().map(err => ({
          field: err.path,
          message: err.msg
        }))
      });
    }

    // Call the password controller
    await resetPassword(req, res);

  } catch (error) {
    console.error('❌ Reset password route error:', error);
    res.status(500).json({
      success: false,
      message: 'Error resetting password'
    });
  }
});

// @route   POST /api/auth/verify-reset-token
// @desc    Verify reset token validity
// @access  Public
router.post('/verify-reset-token', async (req, res) => {
  try {
    const { token, email } = req.body;

    if (!token || !email) {
      return res.status(400).json({
        success: false,
        message: 'Token and email are required'
      });
    }

    // Call the password controller
    await verifyResetToken(req, res);

  } catch (error) {
    console.error('❌ Verify reset token route error:', error);
    res.status(500).json({
      success: false,
      message: 'Error verifying reset token'
    });
  }
});

// @route   POST /api/auth/enable-2fa
// @desc    Enable 2FA and generate QR code
// @access  Private
router.post('/enable-2fa', protect, async (req, res) => {
  try {
    console.log('🔐 2FA enable request:', req.user.email);

    const user = await User.findById(req.user._id).select('+twoFactorSecret');

    if (user.twoFactorEnabled) {
      return res.status(400).json({
        success: false,
        message: '2FA is already enabled'
      });
    }

    // Generate secret
    const secret = speakeasy.generateSecret({
      name: `RideShare (${user.email})`,
      length: 32
    });

    // Save secret to user (but don't enable yet)
    user.twoFactorSecret = secret.base32;
    await user.save();

    // Generate QR code
    const qrCodeUrl = await QRCode.toDataURL(secret.otpauth_url);

    // Generate backup codes
    const backupCodes = user.generateBackupCodes();
    await user.save();

    console.log('✅ 2FA setup initiated for:', user.email);

    res.status(200).json({
      success: true,
      message: '2FA setup initiated. Scan QR code with your authenticator app.',
      secret: secret.base32,
      qrCode: qrCodeUrl,
      backupCodes // Save these securely!
    });

  } catch (error) {
    console.error('❌ 2FA enable error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to enable 2FA',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @route   POST /api/auth/verify-2fa
// @desc    Verify 2FA token and complete setup OR login
// @access  Private (with temp token) or Protected
router.post('/verify-2fa', protect, async (req, res) => {
  try {
    const { token } = req.body;

    console.log('🔐 2FA verification attempt:', req.user.email);

    if (!token) {
      return res.status(400).json({
        success: false,
        message: '2FA token is required'
      });
    }

    const user = await User.findById(req.user._id).select('+twoFactorSecret +twoFactorBackupCodes');

    if (!user.twoFactorSecret) {
      return res.status(400).json({
        success: false,
        message: '2FA not set up for this account'
      });
    }

    // Verify token
    const verified = speakeasy.totp.verify({
      secret: user.twoFactorSecret,
      encoding: 'base32',
      token: token,
      window: 2 // Allow 2 time steps (60 seconds) tolerance
    });

    if (!verified) {
      // Check if it's a backup code
      const backupCode = user.twoFactorBackupCodes.find(
        bc => bc.code === token.toUpperCase() && !bc.used
      );

      if (backupCode) {
        console.log('✅ Backup code used:', req.user.email);
        backupCode.used = true;
        await user.save();
      } else {
        console.log('❌ Invalid 2FA token:', req.user.email);
        return res.status(401).json({
          success: false,
          message: 'Invalid 2FA token or backup code'
        });
      }
    }

    // If 2FA was not enabled yet, enable it now
    if (!user.twoFactorEnabled) {
      user.twoFactorEnabled = true;
      await user.save();

      console.log('✅ 2FA enabled successfully:', user.email);

      // Send 2FA setup confirmation email with backup codes
      try {
        const backupCodes = user.twoFactorBackupCodes.filter(bc => !bc.used).map(bc => bc.code);
        await emailService.send2FASetupEmail(user.email, user.fullName, backupCodes);
        console.log('✅ 2FA setup email sent');
      } catch (emailError) {
        console.error('❌ 2FA setup email failed:', emailError.message);
      }

      return res.status(200).json({
        success: true,
        message: '2FA enabled successfully'
      });
    }

    // Generate new token with 2FA verified flag
    const newToken = generateToken(user._id, true);

    console.log('✅ 2FA verification successful:', user.email);

    res.status(200).json({
      success: true,
      message: '2FA verification successful',
      token: newToken,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        twoFactorEnabled: true
      }
    });

  } catch (error) {
    console.error('❌ 2FA verification error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to verify 2FA',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @route   POST /api/auth/disable-2fa
// @desc    Disable 2FA
// @access  Private
router.post('/disable-2fa', protect, async (req, res) => {
  try {
    const { token, password } = req.body;

    console.log('🔓 2FA disable request:', req.user.email);

    if (!token || !password) {
      return res.status(400).json({
        success: false,
        message: '2FA token and password are required'
      });
    }

    const user = await User.findById(req.user._id).select('+twoFactorSecret +password');

    if (!user.twoFactorEnabled) {
      return res.status(400).json({
        success: false,
        message: '2FA is not enabled'
      });
    }

    // Verify password
    const isPasswordValid = await user.comparePassword(password);
    if (!isPasswordValid) {
      console.log('❌ Invalid password for 2FA disable');
      return res.status(401).json({
        success: false,
        message: 'Invalid password'
      });
    }

    // Verify 2FA token
    const verified = speakeasy.totp.verify({
      secret: user.twoFactorSecret,
      encoding: 'base32',
      token: token,
      window: 2
    });

    if (!verified) {
      console.log('❌ Invalid 2FA token for disable');
      return res.status(401).json({
        success: false,
        message: 'Invalid 2FA token'
      });
    }

    // Disable 2FA
    user.twoFactorEnabled = false;
    user.twoFactorSecret = undefined;
    user.twoFactorBackupCodes = [];
    await user.save();

    console.log('✅ 2FA disabled successfully:', user.email);

    res.status(200).json({
      success: true,
      message: '2FA disabled successfully'
    });

  } catch (error) {
    console.error('❌ 2FA disable error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to disable 2FA',
      error: process.env.NODE_ENV === 'development' ? error.message : undefined
    });
  }
});

// @route   GET /api/auth/me
// @desc    Get current user
// @access  Private
router.get('/me', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);

    res.status(200).json({
      success: true,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        rating: user.rating,
        totalRides: user.totalRides,
        accountStatus: user.accountStatus,
        emailVerified: user.emailVerified,
        is2FAEnabled: user.is2FAEnabled, // ✅ UPDATE: field name change
        requires2FA: user.is2FARequired(), // ✅ ADD: session status
        sessionExpiry: user.loginSessionExpiry, // ✅ ADD: session expiry
        driverInfo: user.driverInfo,
        createdAt: user.createdAt
      }
    });
  } catch (error) {
    console.error('❌ Get user error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch user data'
    });
  }
});

// @route   POST /api/auth/logout
// @desc    Logout user (client-side token removal)
// @access  Private
router.post('/logout', protect, async (req, res) => {
  try {
    console.log('👋 Logout:', req.user.email);
    
    // ✅ UPDATE: Clear session expiry
    const user = await User.findById(req.user._id);
    user.loginSessionExpiry = null;
    await user.save();
    
    res.status(200).json({
      success: true,
      message: 'Logged out successfully'
    });
  } catch (error) {
    res.status(500).json({
      success: false,
      message: 'Logout failed'
    });
  }
});

// ✅ ADD: Check session endpoint
// @route   GET /api/auth/check-session
// @desc    Check if user session is valid
// @access  Private
router.get('/check-session', protect, async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    
    // Check if session is valid
    const isSessionValid = user.isSessionValid();
    const requires2FA = user.is2FAEnabled && !isSessionValid;
    
    res.status(200).json({
      success: isSessionValid,
      requires2FA,
      sessionExpiry: user.loginSessionExpiry ? new Date(user.loginSessionExpiry).getTime() : null,
      user: {
        id: user._id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        rating: user.rating,
        totalRides: user.totalRides,
        accountStatus: user.accountStatus,
        emailVerified: user.emailVerified,
        is2FAEnabled: user.is2FAEnabled,
        driverInfo: user.driverInfo
      }
    });
  } catch (error) {
    console.error('❌ Check session error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to check session'
    });
  }
});

// @route   GET /api/auth/verify
// @desc    Verify JWT token
// @access  Public
router.get('/verify', async (req, res) => {
  try {
    const token = req.headers.authorization?.split(' ')[1];
    
    if (!token) {
      return res.status(401).json({ valid: false, message: 'No token provided' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    
    // Check if user still exists
    const user = await User.findById(decoded.id);
    
    if (!user) {
      return res.status(401).json({ valid: false, message: 'User no longer exists' });
    }

    res.json({ 
      valid: true, 
      user: {
        id: user._id,
        email: user.email,
        role: user.role
      }
    });

  } catch (error) {
    res.status(401).json({ valid: false, message: 'Invalid token' });
  }
});

module.exports = router;