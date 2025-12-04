// controllers/passwordController.js - PRODUCTION GRADE PASSWORD RESET WITH 6-DIGIT CODE & LINK
const crypto = require('crypto');
const User = require('../models/User');
const EmailService = require('../utils/emailService');
const { rateLimitPasswordReset } = require('../middleware/auth');

/**
 * @desc    Forgot password - Send 6-digit reset code AND reset link via email
 * @route   POST /api/auth/forgot-password
 * @access  Public
 */
exports.forgotPassword = async (req, res) => {
  try {
    const { email, recaptchaToken } = req.body;

    // Validate input
    if (!email) {
      return res.status(400).json({
        success: false,
        message: 'Email is required'
      });
    }

    // Validate reCAPTCHA
    if (!recaptchaToken) {
      return res.status(400).json({
        success: false,
        message: 'Please complete the reCAPTCHA verification'
      });
    }

    // Find user by email
    const user = await User.findOne({ email: email.toLowerCase() });

    // Don't reveal if user exists or not (security best practice)
    if (!user) {
      return res.status(200).json({
        success: true,
        message: 'If an account with that email exists, a password reset code has been sent.'
      });
    }

    // Check if account is active
    if (user.accountStatus !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Account is not active. Please contact support.'
      });
    }

    // Generate 6-digit reset code
    const resetCode = Math.floor(100000 + Math.random() * 900000).toString();
    
    // Generate reset token for the link
    const resetToken = crypto.randomBytes(32).toString('hex');
    
    // Hash and store both the code and token
    user.passwordResetToken = crypto
      .createHash('sha256')
      .update(resetToken)
      .digest('hex');
    
    user.passwordResetCode = crypto
      .createHash('sha256')
      .update(resetCode)
      .digest('hex');
    
    user.passwordResetExpires = Date.now() + 60 * 60 * 1000; // 1 hour expiry
    
    await user.save({ validateBeforeSave: false });

    try {
      // Create reset link with token
      const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}&email=${encodeURIComponent(user.email)}`;

      // Send password reset email with BOTH 6-digit code AND reset link
      await EmailService.sendPasswordResetEmail(
        user.email,
        resetCode,
        resetLink,
        user.fullName
      );

      // Log the reset request (security audit)
      console.log(`🔐 Password reset code sent to: ${user.email} from IP: ${req.ip}`);

      res.status(200).json({
        success: true,
        message: 'Password reset code and link sent to your email',
        // In production, you might want to return a masked email
        emailMasked: user.email.replace(/(.{2})(.*)(?=@)/, (_, a, b) => a + '*'.repeat(b.length)),
        // For demo purposes only (REMOVE IN PRODUCTION!)
        resetCode: process.env.NODE_ENV === 'development' ? resetCode : undefined,
        resetLink: process.env.NODE_ENV === 'development' ? resetLink : undefined
      });

    } catch (emailError) {
      // If email fails, remove the reset tokens
      user.passwordResetToken = undefined;
      user.passwordResetCode = undefined;
      user.passwordResetExpires = undefined;
      await user.save({ validateBeforeSave: false });

      console.error('❌ Password reset email error:', emailError);
      
      return res.status(500).json({
        success: false,
        message: 'Error sending password reset email. Please try again.'
      });
    }

  } catch (error) {
    console.error('❌ Forgot password error:', error);
    res.status(500).json({
      success: false,
      message: 'Error processing password reset request'
    });
  }
};

/**
 * @desc    Reset password with either token OR 6-digit code
 * @route   POST /api/auth/reset-password
 * @access  Public
 */
exports.resetPassword = async (req, res) => {
  try {
    const { token, code, newPassword, email } = req.body;

    // DEBUG: Log incoming request
    console.log('🔍 Reset password request received:', {
      email,
      token: token ? '***' : 'not provided',
      code: code ? '***' : 'not provided',
      newPassword: newPassword ? '***' : 'not provided'
    });

    // Validate input - require either token OR code
    if ((!token && !code) || !newPassword || !email) {
      console.log('❌ Missing required fields:', { token, code, newPassword, email });
      return res.status(400).json({
        success: false,
        message: 'Either reset token or code, email, and new password are required'
      });
    }

    // Validate password strength
    if (newPassword.length < 8) {
      return res.status(400).json({
        success: false,
        message: 'Password must be at least 8 characters long'
      });
    }

    let user;
    let hashedVerification;

    // ✅ FIXED: Determine which method to use based on what was provided AND its format
    if (token && /^\d{6}$/.test(token)) {
      // If token is a 6-digit code, treat it as a code
      console.log('🔄 Using 6-digit code verification method (from token field)');
      hashedVerification = crypto
        .createHash('sha256')
        .update(token)
        .digest('hex');

      user = await User.findOne({
        email: email.toLowerCase(),
        passwordResetCode: hashedVerification,
        passwordResetExpires: { $gt: Date.now() }
      });
    } else if (token && token.length === 64) {
      // If token is a 64-character hex string, treat it as a reset token
      console.log('🔄 Using reset token verification method');
      hashedVerification = crypto
        .createHash('sha256')
        .update(token)
        .digest('hex');

      user = await User.findOne({
        email: email.toLowerCase(),
        passwordResetToken: hashedVerification,
        passwordResetExpires: { $gt: Date.now() }
      });
    } else if (code) {
      console.log('🔄 Using code verification method');
      if (!/^\d{6}$/.test(code)) {
        console.log('❌ Invalid code format:', code);
        return res.status(400).json({
          success: false,
          message: 'Reset code must be 6 digits'
        });
      }

      hashedVerification = crypto
        .createHash('sha256')
        .update(code)
        .digest('hex');

      user = await User.findOne({
        email: email.toLowerCase(),
        passwordResetCode: hashedVerification,
        passwordResetExpires: { $gt: Date.now() }
      });
    } else {
      console.log('❌ Invalid token/code format');
      return res.status(400).json({
        success: false,
        message: 'Invalid reset token or code format'
      });
    }

    console.log('🔍 User found:', user ? 'Yes' : 'No');
    if (user) {
      console.log('🔍 User reset code expiry:', new Date(user.passwordResetExpires));
      console.log('🔍 Current time:', new Date());
      console.log('🔍 Is expired?', user.passwordResetExpires < Date.now());
      console.log('🔍 Time remaining (minutes):', (user.passwordResetExpires - Date.now()) / (60 * 1000));
    }

    if (!user) {
      console.log('❌ No valid user found for reset');
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token/code'
      });
    }

    // Check if account is active
    if (user.accountStatus !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Account is not active. Please contact support.'
      });
    }

    // Update password
    user.password = newPassword;
    user.passwordResetToken = undefined;
    user.passwordResetCode = undefined;
    user.passwordResetExpires = undefined;
    user.passwordChangedAt = Date.now() - 1000; // Ensure token invalidation

    // Reset login attempts if account was locked
    if (user.loginAttempts > 0) {
      user.loginAttempts = 0;
      user.lockUntil = undefined;
    }

    await user.save();

    // Send confirmation email
    try {
      await EmailService.sendEmail(
        user.email,
        'Password Reset Successful - RideShare',
        `
        <!DOCTYPE html>
        <html>
        <head>
          <meta charset="UTF-8">
          <style>
            body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
            .container { max-width: 600px; margin: 0 auto; background: #ffffff; }
            .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 40px 20px; text-align: center; }
            .content { padding: 40px 30px; background: #f8fafc; }
            .security-note { background: #fef3c7; border: 1px solid #f59e0b; padding: 20px; border-radius: 8px; margin: 20px 0; }
            .footer { text-align: center; padding: 30px; color: #64748b; font-size: 14px; background: #f1f5f9; }
          </style>
        </head>
        <body>
          <div class="container">
            <div class="header">
              <h1 style="margin: 0; font-size: 28px;">✅ Password Reset Successful</h1>
            </div>
            <div class="content">
              <h2 style="color: #1e293b; margin-bottom: 20px;">Hello ${user.fullName},</h2>
              <p style="color: #475569; font-size: 16px;">Your RideShare password has been successfully reset.</p>
              
              <div class="security-note">
                <strong style="color: #92400e;">🔒 Security Notice</strong>
                <p style="margin: 10px 0 0 0; color: #92400e;">
                  If you did not request this password reset, please contact our support team immediately at 
                  <a href="mailto:support@rideshare.com" style="color: #dc2626;">support@rideshare.com</a>
                </p>
              </div>
              
              <p style="color: #475569; font-size: 16px;">
                You can now login with your new password. For security reasons, we recommend using a unique password 
                that you don't use for other services.
              </p>
              
              <div style="text-align: center; margin-top: 30px;">
                <a href="${process.env.FRONTEND_URL}/login" style="background: #10b981; color: white; padding: 16px 40px; text-decoration: none; border-radius: 8px; display: inline-block; font-weight: 600;">
                  Login to RideShare
                </a>
              </div>
            </div>
            <div class="footer">
              <p style="margin: 0 0 10px 0;">© 2024 RideShare. All rights reserved.</p>
            </div>
          </div>
        </body>
        </html>
        `
      );
    } catch (emailError) {
      console.error('❌ Password reset confirmation email failed:', emailError);
      // Don't fail the request if confirmation email fails
    }

    // Log the password reset (security audit)
    console.log(`🔐 Password reset successful for: ${user.email} from IP: ${req.ip}`);

    res.status(200).json({
      success: true,
      message: 'Password reset successful. You can now login with your new password.'
    });

  } catch (error) {
    console.error('❌ Reset password error:', error);
    
    if (error.name === 'ValidationError') {
      return res.status(400).json({
        success: false,
        message: 'Invalid password format'
      });
    }

    res.status(500).json({
      success: false,
      message: 'Error resetting password'
    });
  }
};

/**
 * @desc    Verify reset token OR code validity
 * @route   POST /api/auth/verify-reset
 * @access  Public
 */
exports.verifyReset = async (req, res) => {
  try {
    const { token, code, email } = req.body;

    if ((!token && !code) || !email) {
      return res.status(400).json({
        success: false,
        message: 'Either reset token or code, and email are required'
      });
    }

    let user;
    let hashedVerification;

    // ✅ FIXED: Apply the same logic as resetPassword
    if (token && /^\d{6}$/.test(token)) {
      // If token is a 6-digit code, treat it as a code
      hashedVerification = crypto
        .createHash('sha256')
        .update(token)
        .digest('hex');

      user = await User.findOne({
        email: email.toLowerCase(),
        passwordResetCode: hashedVerification,
        passwordResetExpires: { $gt: Date.now() }
      });
    } else if (token && token.length === 64) {
      // If token is a 64-character hex string, treat it as a reset token
      hashedVerification = crypto
        .createHash('sha256')
        .update(token)
        .digest('hex');

      user = await User.findOne({
        email: email.toLowerCase(),
        passwordResetToken: hashedVerification,
        passwordResetExpires: { $gt: Date.now() }
      });
    } else if (code) {
      if (!/^\d{6}$/.test(code)) {
        return res.status(400).json({
          success: false,
          message: 'Reset code must be 6 digits',
          valid: false
        });
      }

      hashedVerification = crypto
        .createHash('sha256')
        .update(code)
        .digest('hex');

      user = await User.findOne({
        email: email.toLowerCase(),
        passwordResetCode: hashedVerification,
        passwordResetExpires: { $gt: Date.now() }
      });
    }

    if (!user) {
      return res.status(400).json({
        success: false,
        message: 'Invalid or expired reset token/code',
        valid: false
      });
    }

    // Check if account is active
    if (user.accountStatus !== 'active') {
      return res.status(403).json({
        success: false,
        message: 'Account is not active',
        valid: false
      });
    }

    res.status(200).json({
      success: true,
      message: 'Reset token/code is valid',
      valid: true,
      email: user.email,
      method: token ? 'token' : 'code'
    });

  } catch (error) {
    console.error('❌ Verify reset error:', error);
    res.status(500).json({
      success: false,
      message: 'Error verifying reset token/code',
      valid: false
    });
  }
};

/**
 * @desc    Clean up expired reset tokens (cron job)
 * @access  Private (Admin)
 */
exports.cleanExpiredResetTokens = async () => {
  try {
    const result = await User.updateMany(
      {
        passwordResetExpires: { $lt: Date.now() }
      },
      {
        $unset: {
          passwordResetToken: 1,
          passwordResetCode: 1,
          passwordResetExpires: 1
        }
      }
    );

    console.log(`🧹 Cleaned up ${result.modifiedCount} expired password reset tokens`);
    return result.modifiedCount;
  } catch (error) {
    console.error('❌ Error cleaning expired reset tokens:', error);
    throw error;
  }
};