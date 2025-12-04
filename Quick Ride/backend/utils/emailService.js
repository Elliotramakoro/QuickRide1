// backend/utils/emailService.js - PRODUCTION GRADE EMAIL SERVICE
const nodemailer = require('nodemailer');
const sgMail = require('@sendgrid/mail');

class EmailService {
  constructor() {
    this.service = process.env.EMAIL_SERVICE || 'gmail';
    this.from = process.env.EMAIL_FROM || 'RideShare <noreply@rideshare.com>';
    this.isInitialized = false;
    
    this.init();
  }

  async init() {
    try {
      if (this.service === 'gmail') {
        await this.initGmail();
      } else if (this.service === 'sendgrid') {
        await this.initSendGrid();
      } else {
        console.log('📧 Email service: Development mode (emails logged to console)');
      }
      this.isInitialized = true;
    } catch (error) {
      console.error('❌ Email service initialization failed:', error);
      console.log('📧 Email service: Fallback to development mode');
    }
  }

  // Initialize Gmail Transport
  async initGmail() {
    if (!process.env.EMAIL_USER || !process.env.EMAIL_PASSWORD) {
      throw new Error('Gmail credentials not configured');
    }

    this.transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASSWORD
      },
      pool: true, // Use connection pooling
      maxConnections: 5,
      maxMessages: 100
    });

    // Verify connection
    await this.transporter.verify();
    console.log('✅ Email service ready (Gmail)');
  }

  // Initialize SendGrid
  async initSendGrid() {
    if (!process.env.SENDGRID_API_KEY) {
      throw new Error('SendGrid API key not configured');
    }
    
    sgMail.setApiKey(process.env.SENDGRID_API_KEY);
    console.log('✅ Email service ready (SendGrid)');
  }

  // Send Verification Email
  async sendVerificationEmail(email, code, fullName) {
    const subject = 'Verify Your RideShare Account';
    const html = this.getVerificationEmailTemplate(code, fullName);
    
    return await this.sendEmail(email, subject, html);
  }

  // Send Welcome Email
  async sendWelcomeEmail(email, fullName) {
    const subject = 'Welcome to RideShare! 🚗';
    const html = this.getWelcomeEmailTemplate(fullName);
    
    return await this.sendEmail(email, subject, html);
  }

  // Send Password Reset Email - UPDATED to accept both code and link
  async sendPasswordResetEmail(email, resetCode, resetToken, fullName) {
    const subject = 'Reset Your RideShare Password';
    const resetLink = `${process.env.FRONTEND_URL}/reset-password?token=${resetToken}`;
    const html = this.getPasswordResetTemplate(fullName, resetCode, resetLink);
    
    return await this.sendEmail(email, subject, html);
  }

  // Send 2FA Setup Email
  async send2FASetupEmail(email, fullName, backupCodes) {
    const subject = 'Your RideShare 2FA Backup Codes';
    const html = this.get2FASetupTemplate(fullName, backupCodes);
    
    return await this.sendEmail(email, subject, html);
  }

  // ✅ ADD: Send 2FA Login Code Email
  async send2FALoginEmail(email, code, fullName) {
    const subject = 'Your RideShare Login Code';
    const html = this.get2FALoginTemplate(code, fullName);
    
    return await this.sendEmail(email, subject, html);
  }

  // ✅ ADD: Send 2FA Session Expiry Warning Email
  async send2FAExpiryWarningEmail(email, fullName, expiryTime) {
    const subject = 'Your RideShare Session Expires Soon';
    const html = this.get2FAExpiryWarningTemplate(fullName, expiryTime);
    
    return await this.sendEmail(email, subject, html);
  }

  // Send Ride Confirmation Email
  async sendRideConfirmationEmail(email, fullName, rideDetails) {
    const subject = `Ride Confirmed - ${rideDetails.rideId}`;
    const html = this.getRideConfirmationTemplate(fullName, rideDetails);
    
    return await this.sendEmail(email, subject, html);
  }

  // Send Ride Receipt Email
  async sendRideReceiptEmail(email, fullName, receiptData) {
    const subject = `Ride Receipt - ${receiptData.rideId}`;
    const html = this.getRideReceiptTemplate(fullName, receiptData);
    
    return await this.sendEmail(email, subject, html);
  }

  // Generic Send Email Method
  async sendEmail(to, subject, html, text = '') {
    try {
      // If service not initialized, use development mode
      if (!this.isInitialized) {
        return this.sendDevEmail(to, subject, html);
      }

      if (this.service === 'gmail' && this.transporter) {
        const info = await this.transporter.sendMail({
          from: this.from,
          to,
          subject,
          html,
          text: text || this.htmlToText(html),
          headers: {
            'X-Priority': '1',
            'X-MSMail-Priority': 'High',
            'Importance': 'high'
          }
        });
        
        console.log('✅ Email sent:', info.messageId);
        return { 
          success: true, 
          messageId: info.messageId,
          service: 'gmail'
        };
      } 
      else if (this.service === 'sendgrid') {
        const msg = {
          to,
          from: this.from,
          subject,
          html,
          text: text || this.htmlToText(html),
          mail_settings: {
            sandbox_mode: {
              enable: process.env.NODE_ENV === 'development'
            }
          }
        };
        
        await sgMail.send(msg);
        console.log('✅ Email sent via SendGrid to:', to);
        return { 
          success: true,
          service: 'sendgrid'
        };
      }
      else {
        return this.sendDevEmail(to, subject, html);
      }
    } catch (error) {
      console.error('❌ Email sending error:', error);
      
      // Fallback to development mode
      console.log('🔄 Falling back to development mode for email');
      return this.sendDevEmail(to, subject, html);
    }
  }

  // Development mode email (log to console)
  sendDevEmail(to, subject, html) {
    console.log('📧 EMAIL (Dev Mode):');
    console.log('To:', to);
    console.log('Subject:', subject);
    console.log('Content Preview:', html.substring(0, 200) + '...');
    
    return { 
      success: true, 
      dev: true,
      message: 'Email logged to console (development mode)'
    };
  }

  // Convert HTML to plain text for email clients
  htmlToText(html) {
    return html
      .replace(/<[^>]*>/g, '')
      .replace(/\s+/g, ' ')
      .trim();
  }

  // ===== ENHANCED EMAIL TEMPLATES =====

  getVerificationEmailTemplate(code, fullName) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; }
          .header { background: linear-gradient(135deg, #667eea 0%, #764ba2 100%); color: white; padding: 40px 20px; text-align: center; }
          .content { padding: 40px 30px; background: #f8fafc; }
          .code-box { background: white; border: 2px dashed #667eea; padding: 30px; text-align: center; margin: 30px 0; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05); }
          .code { font-size: 42px; font-weight: bold; letter-spacing: 10px; color: #667eea; font-family: 'Courier New', monospace; margin: 20px 0; }
          .footer { text-align: center; padding: 30px; color: #64748b; font-size: 14px; background: #f1f5f9; }
          .button { background: #667eea; color: white; padding: 16px 40px; text-decoration: none; border-radius: 8px; display: inline-block; margin: 20px 0; font-weight: 600; font-size: 16px; }
          .security-note { background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 8px; margin: 20px 0; font-size: 14px; }
          @media (max-width: 600px) {
            .code { font-size: 32px; letter-spacing: 6px; }
            .content { padding: 20px 15px; }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 28px;">🚗 RideShare</h1>
            <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Verify Your Email Address</p>
          </div>
          <div class="content">
            <h2 style="color: #1e293b; margin-bottom: 20px;">Hello ${fullName}!</h2>
            <p style="color: #475569; font-size: 16px;">Thank you for registering with RideShare. To complete your registration, please verify your email address using the code below:</p>
            
            <div class="code-box">
              <p style="margin: 0; font-size: 14px; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Your Verification Code</p>
              <div class="code">${code}</div>
              <p style="margin: 10px 0 0 0; font-size: 13px; color: #94a3b8;">Valid for 10 minutes</p>
            </div>
            
            <div class="security-note">
              <strong>🔒 Security Notice:</strong> Never share this code with anyone. RideShare will never ask for your verification code.
            </div>
            
            <p style="color: #475569; font-size: 16px;">If you didn't create a RideShare account, please ignore this email.</p>
            
            <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0;">
              <p style="margin: 0; color: #64748b; font-size: 14px;">
                <strong>Need help?</strong><br>
                Contact our support team at <a href="mailto:support@rideshare.com" style="color: #667eea;">support@rideshare.com</a>
              </p>
            </div>
          </div>
          <div class="footer">
            <p style="margin: 0 0 10px 0;">© 2024 RideShare. All rights reserved.</p>
            <p style="margin: 0; font-size: 12px; opacity: 0.7;">This is an automated email, please do not reply.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  getWelcomeEmailTemplate(fullName) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; }
          .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 50px 20px; text-align: center; }
          .content { padding: 40px 30px; background: #f8fafc; }
          .feature-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; margin: 30px 0; }
          .feature { background: white; padding: 20px; border-radius: 10px; text-align: center; box-shadow: 0 2px 4px rgba(0, 0, 0, 0.05); }
          .footer { text-align: center; padding: 30px; color: #64748b; font-size: 14px; background: #f1f5f9; }
          .button { background: #10b981; color: white; padding: 16px 40px; text-decoration: none; border-radius: 8px; display: inline-block; margin: 20px 0; font-weight: 600; font-size: 16px; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 36px;">🎉 Welcome to RideShare!</h1>
            <p style="margin: 10px 0 0 0; font-size: 18px; opacity: 0.9;">Your journey starts here</p>
          </div>
          <div class="content">
            <h2 style="color: #1e293b; margin-bottom: 10px;">Hello ${fullName}!</h2>
            <p style="color: #475569; font-size: 16px; margin-bottom: 30px;">Congratulations! Your email has been verified and your account is now active.</p>
            
            <h3 style="color: #1e293b; margin-bottom: 20px;">🚀 Get Started</h3>
            <div class="feature-grid">
              <div class="feature">
                <div style="font-size: 24px; margin-bottom: 10px;">🚗</div>
                <h4 style="margin: 0 0 10px 0; color: #1e293b;">Book Your First Ride</h4>
                <p style="margin: 0; color: #64748b; font-size: 14px;">Get 20% off your first 5 rides</p>
              </div>
              <div class="feature">
                <div style="font-size: 24px; margin-bottom: 10px;">💳</div>
                <h4 style="margin: 0 0 10px 0; color: #1e293b;">Set Up Payment</h4>
                <p style="margin: 0; color: #64748b; font-size: 14px;">Add your preferred payment method</p>
              </div>
              <div class="feature">
                <div style="font-size: 24px; margin-bottom: 10px;">⭐</div>
                <h4 style="margin: 0 0 10px 0; color: #1e293b;">Save Favorites</h4>
                <p style="margin: 0; color: #64748b; font-size: 14px;">Add Home & Work locations</p>
              </div>
              <div class="feature">
                <div style="font-size: 24px; margin-bottom: 10px;">🛡️</div>
                <h4 style="margin: 0 0 10px 0; color: #1e293b;">Enable 2FA</h4>
                <p style="margin: 0; color: #64748b; font-size: 14px;">Secure your account</p>
              </div>
            </div>
            
            <div style="text-align: center; margin-top: 30px;">
              <a href="${process.env.FRONTEND_URL}/dashboard" class="button">Go to Dashboard</a>
            </div>
            
            <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0;">
              <p style="margin: 0; color: #64748b; font-size: 14px;">
                <strong>Need assistance?</strong> Our support team is here to help 24/7 at 
                <a href="mailto:support@rideshare.com" style="color: #10b981;">support@rideshare.com</a>
              </p>
            </div>
          </div>
          <div class="footer">
            <p style="margin: 0 0 10px 0;">© 2024 RideShare. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  // ✅ UPDATED: Enhanced Password Reset Template with both Code and Link
  getPasswordResetTemplate(fullName, resetCode, resetLink) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; }
          .header { background: linear-gradient(135deg, #ef4444 0%, #dc2626 100%); color: white; padding: 40px 20px; text-align: center; }
          .content { padding: 40px 30px; background: #f8fafc; }
          .option-box { background: white; border: 2px solid #e5e7eb; padding: 25px; margin: 20px 0; border-radius: 12px; }
          .code-box { border-left: 4px solid #ef4444; }
          .link-box { border-left: 4px solid #3b82f6; }
          .code { font-size: 42px; font-weight: bold; letter-spacing: 10px; color: #ef4444; font-family: 'Courier New', monospace; margin: 20px 0; text-align: center; }
          .button { background: #3b82f6; color: white; padding: 16px 40px; text-decoration: none; border-radius: 8px; display: inline-block; margin: 15px 0; font-weight: 600; font-size: 16px; }
          .warning { background: #fef3c7; border: 1px solid #f59e0b; padding: 20px; border-radius: 8px; margin: 20px 0; }
          .footer { text-align: center; padding: 30px; color: #64748b; font-size: 14px; background: #f1f5f9; }
          @media (max-width: 600px) {
            .code { font-size: 32px; letter-spacing: 6px; }
            .content { padding: 20px 15px; }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 28px;">🔒 Password Reset Request</h1>
          </div>
          <div class="content">
            <h2 style="color: #1e293b; margin-bottom: 20px;">Hello ${fullName},</h2>
            <p style="color: #475569; font-size: 16px;">We received a request to reset your RideShare password. Choose one of the methods below to reset your password:</p>
            
            <!-- Option 1: 6-Digit Code -->
            <div class="option-box code-box">
              <h3 style="color: #ef4444; margin-bottom: 15px;">📱 Method 1: Use 6-Digit Code</h3>
              <p style="color: #64748b; margin-bottom: 15px;">Enter this code in the password reset form:</p>
              <div class="code">${resetCode}</div>
              <p style="margin: 10px 0 0 0; font-size: 13px; color: #94a3b8; text-align: center;">Valid for 1 hour</p>
            </div>
            
            <!-- Option 2: Reset Link -->
            <div class="option-box link-box">
              <h3 style="color: #3b82f6; margin-bottom: 15px;">🔗 Method 2: Use Reset Link</h3>
              <p style="color: #64748b; margin-bottom: 15px;">Click the button below to reset your password instantly:</p>
              <div style="text-align: center;">
                <a href="${resetLink}" class="button">Reset Password Now</a>
              </div>
              <p style="color: #64748b; font-size: 14px; margin-top: 10px; text-align: center;">
                Or copy this link: <br>
                <span style="word-break: break-all; color: #3b82f6;">${resetLink}</span>
              </p>
            </div>
            
            <div class="warning">
              <strong style="color: #92400e;">⚠️ Security Notice</strong>
              <p style="margin: 10px 0 0 0; color: #92400e;">
                Never share this code or link with anyone. RideShare will never ask for your reset credentials.
                If you didn't request this reset, please ignore this email and ensure your account is secure.
              </p>
            </div>
          </div>
          <div class="footer">
            <p style="margin: 0 0 10px 0;">© 2024 RideShare. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  get2FASetupTemplate(fullName, backupCodes) {
    const codesHtml = backupCodes.map(code => `
      <div style="background: #1f2937; color: #fff; padding: 12px; margin: 8px 0; border-radius: 6px; font-family: 'Courier New', monospace; font-size: 16px; text-align: center;">
        ${code}
      </div>
    `).join('');
    
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; }
          .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 40px 20px; text-align: center; }
          .content { padding: 40px 30px; background: #f8fafc; }
          .codes-container { background: white; border: 2px solid #10b981; padding: 30px; margin: 30px 0; border-radius: 12px; }
          .warning { background: #fef3c7; border: 1px solid #f59e0b; padding: 20px; border-radius: 8px; margin: 30px 0; }
          .footer { text-align: center; padding: 30px; color: #64748b; font-size: 14px; background: #f1f5f9; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 28px;">🛡️ 2FA Backup Codes</h1>
          </div>
          <div class="content">
            <h2 style="color: #1e293b; margin-bottom: 20px;">Hello ${fullName},</h2>
            <p style="color: #475569; font-size: 16px;">Two-Factor Authentication has been enabled on your RideShare account. Here are your backup codes:</p>
            
            <div class="codes-container">
              <h3 style="color: #1e293b; margin-bottom: 20px; text-align: center;">Your Backup Codes</h3>
              ${codesHtml}
            </div>
            
            <div class="warning">
              <strong style="color: #92400e; display: block; margin-bottom: 10px;">⚠️ Important Security Information</strong>
              <p style="margin: 0; color: #92400e; font-size: 14px;">
                Store these codes in a secure location. Each code can only be used once. 
                Use them to access your account if you lose your authenticator device.
                <strong>Do not share these codes with anyone.</strong>
              </p>
            </div>
            
            <div style="background: #d1fae5; padding: 20px; border-radius: 8px; margin: 30px 0;">
              <h4 style="color: #065f46; margin-bottom: 10px;">📋 How to Use Backup Codes</h4>
              <ul style="color: #065f46; margin: 0; padding-left: 20px;">
                <li>Each code can only be used <strong>once</strong></li>
                <li>Enter a backup code instead of your 2FA code when prompted</li>
                <li>Keep them secure - treat them like passwords</li>
                <li>Generate new codes if you run out or suspect compromise</li>
              </ul>
            </div>
            
            <p style="color: #475569; font-size: 16px; text-align: center;">
              Your account is now more secure! 🎉
            </p>
          </div>
          <div class="footer">
            <p style="margin: 0 0 10px 0;">© 2024 RideShare. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  // ✅ ADD: 2FA Login Code Email Template
  get2FALoginTemplate(code, fullName) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <meta name="viewport" content="width=device-width, initial-scale=1.0">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; }
          .header { background: linear-gradient(135deg, #8b5cf6 0%, #7c3aed 100%); color: white; padding: 40px 20px; text-align: center; }
          .content { padding: 40px 30px; background: #f8fafc; }
          .code-box { background: white; border: 2px dashed #8b5cf6; padding: 30px; text-align: center; margin: 30px 0; border-radius: 12px; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05); }
          .code { font-size: 42px; font-weight: bold; letter-spacing: 10px; color: #8b5cf6; font-family: 'Courier New', monospace; margin: 20px 0; }
          .footer { text-align: center; padding: 30px; color: #64748b; font-size: 14px; background: #f1f5f9; }
          .security-note { background: #fff3cd; border: 1px solid #ffc107; padding: 15px; border-radius: 8px; margin: 20px 0; font-size: 14px; }
          .session-info { background: #dbeafe; border: 1px solid #3b82f6; padding: 15px; border-radius: 8px; margin: 20px 0; font-size: 14px; }
          @media (max-width: 600px) {
            .code { font-size: 32px; letter-spacing: 6px; }
            .content { padding: 20px 15px; }
          }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 28px;">🔐 RideShare Login</h1>
            <p style="margin: 10px 0 0 0; font-size: 16px; opacity: 0.9;">Your 6-Digit Verification Code</p>
          </div>
          <div class="content">
            <h2 style="color: #1e293b; margin-bottom: 20px;">Hello ${fullName}!</h2>
            <p style="color: #475569; font-size: 16px;">We received a login attempt for your RideShare account. Use the code below to complete your login:</p>
            
            <div class="code-box">
              <p style="margin: 0; font-size: 14px; color: #64748b; text-transform: uppercase; letter-spacing: 1px;">Your Login Code</p>
              <div class="code">${code}</div>
              <p style="margin: 10px 0 0 0; font-size: 13px; color: #94a3b8;">Valid for 10 minutes</p>
            </div>
            
            <div class="session-info">
              <strong>🕒 Session Information:</strong><br>
              Once verified, you'll stay logged in for <strong>72 hours</strong> on this device.
            </div>
            
            <div class="security-note">
              <strong>🔒 Security Notice:</strong> Never share this code with anyone. RideShare will never ask for your verification code.
              If you didn't attempt to login, please secure your account immediately.
            </div>
            
            <p style="color: #475569; font-size: 16px;">
              <strong>Not you?</strong> If you didn't request this login, please ignore this email and consider changing your password.
            </p>
            
            <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #e2e8f0;">
              <p style="margin: 0; color: #64748b; font-size: 14px;">
                <strong>Need help?</strong><br>
                Contact our support team at <a href="mailto:support@rideshare.com" style="color: #8b5cf6;">support@rideshare.com</a>
              </p>
            </div>
          </div>
          <div class="footer">
            <p style="margin: 0 0 10px 0;">© 2024 RideShare. All rights reserved.</p>
            <p style="margin: 0; font-size: 12px; opacity: 0.7;">This is an automated email, please do not reply.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  // ✅ ADD: 2FA Session Expiry Warning Email Template
  get2FAExpiryWarningTemplate(fullName, expiryTime) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; }
          .header { background: linear-gradient(135deg, #f59e0b 0%, #d97706 100%); color: white; padding: 40px 20px; text-align: center; }
          .content { padding: 40px 30px; background: #f8fafc; }
          .warning-box { background: #fffbeb; border: 2px solid #f59e0b; padding: 25px; border-radius: 12px; margin: 30px 0; }
          .footer { text-align: center; padding: 30px; color: #64748b; font-size: 14px; background: #f1f5f9; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 28px;">⚠️ Session Expiry Notice</h1>
          </div>
          <div class="content">
            <h2 style="color: #1e293b; margin-bottom: 20px;">Hello ${fullName}!</h2>
            <p style="color: #475569; font-size: 16px;">This is a friendly reminder that your RideShare login session will expire soon.</p>
            
            <div class="warning-box">
              <h3 style="color: #92400e; margin-bottom: 15px;">🕒 Session Expires: ${expiryTime}</h3>
              <p style="color: #92400e; margin: 0;">
                Your current login session will expire in approximately 1 hour. 
                After expiry, you'll need to complete 2FA verification again to access your account.
              </p>
            </div>
            
            <p style="color: #475569; font-size: 16px;">
              <strong>What to expect:</strong><br>
              • You'll receive a new 6-digit code via email<br>
              • Enter the code to start a new 72-hour session<br>
              • This helps keep your account secure
            </p>
            
            <p style="color: #475569; font-size: 16px; text-align: center; margin-top: 30px;">
              Safe travels! 🚗<br>
              <strong>The RideShare Team</strong>
            </p>
          </div>
          <div class="footer">
            <p style="margin: 0 0 10px 0;">© 2024 RideShare. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  getRideConfirmationTemplate(fullName, rideDetails) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; }
          .header { background: linear-gradient(135deg, #3b82f6 0%, #1d4ed8 100%); color: white; padding: 40px 20px; text-align: center; }
          .content { padding: 40px 30px; background: #f8fafc; }
          .details-box { background: white; padding: 30px; border-radius: 12px; margin: 30px 0; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05); }
          .detail-row { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #e2e8f0; }
          .footer { text-align: center; padding: 30px; color: #64748b; font-size: 14px; background: #f1f5f9; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 28px;">🚗 Ride Confirmed!</h1>
          </div>
          <div class="content">
            <h2 style="color: #1e293b; margin-bottom: 10px;">Hi ${fullName}!</h2>
            <p style="color: #475569; font-size: 16px;">Your ride has been confirmed. Here are the details:</p>
            
            <div class="details-box">
              <div class="detail-row">
                <strong style="color: #374151;">Ride ID:</strong>
                <span style="color: #6b7280; font-family: 'Courier New', monospace;">${rideDetails.rideId}</span>
              </div>
              <div class="detail-row">
                <strong style="color: #374151;">Pickup:</strong>
                <span style="color: #1f2937;">${rideDetails.pickup}</span>
              </div>
              <div class="detail-row">
                <strong style="color: #374151;">Dropoff:</strong>
                <span style="color: #1f2937;">${rideDetails.dropoff}</span>
              </div>
              <div class="detail-row">
                <strong style="color: #374151;">Estimated Fare:</strong>
                <span style="color: #059669; font-weight: 600;">M ${rideDetails.fare}</span>
              </div>
              <div class="detail-row">
                <strong style="color: #374151;">Distance:</strong>
                <span style="color: #6b7280;">${rideDetails.distance} km</span>
              </div>
              <div class="detail-row" style="border-bottom: none;">
                <strong style="color: #374151;">Est. Duration:</strong>
                <span style="color: #6b7280;">${rideDetails.duration} mins</span>
              </div>
            </div>
            
            <p style="color: #475569; font-size: 16px; text-align: center;">
              We're finding a driver for you. You'll receive another notification once a driver accepts your ride.
            </p>
            
            <p style="color: #475569; font-size: 16px; text-align: center; margin-top: 30px;">
              Safe travels!<br>
              <strong>The RideShare Team</strong>
            </p>
          </div>
          <div class="footer">
            <p style="margin: 0 0 10px 0;">© 2024 RideShare. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  getRideReceiptTemplate(fullName, receiptData) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="UTF-8">
        <style>
          body { font-family: 'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; line-height: 1.6; color: #333; margin: 0; padding: 0; }
          .container { max-width: 600px; margin: 0 auto; background: #ffffff; }
          .header { background: linear-gradient(135deg, #10b981 0%, #059669 100%); color: white; padding: 40px 20px; text-align: center; }
          .content { padding: 40px 30px; background: #f8fafc; }
          .receipt-box { background: white; padding: 30px; border-radius: 12px; margin: 30px 0; box-shadow: 0 4px 6px rgba(0, 0, 0, 0.05); }
          .receipt-row { display: flex; justify-content: space-between; padding: 12px 0; border-bottom: 1px solid #e2e8f0; }
          .total-row { display: flex; justify-content: space-between; padding: 20px 0; font-size: 18px; font-weight: bold; border-top: 2px solid #1f2937; margin-top: 10px; }
          .footer { text-align: center; padding: 30px; color: #64748b; font-size: 14px; background: #f1f5f9; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1 style="margin: 0; font-size: 28px;">✅ Ride Completed!</h1>
          </div>
          <div class="content">
            <h2 style="color: #1e293b; margin-bottom: 10px;">Thank you, ${fullName}!</h2>
            <p style="color: #475569; font-size: 16px;">Your ride has been completed. Here's your receipt:</p>
            
            <div class="receipt-box">
              <h3 style="color: #1e293b; margin-bottom: 20px; text-align: center;">Receipt #${receiptData.rideId}</h3>
              <p style="color: #6b7280; margin-bottom: 20px;"><strong>Date:</strong> ${new Date(receiptData.completedAt).toLocaleString()}</p>
              
              <div style="margin: 20px 0; padding: 20px; background: #f8fafc; border-radius: 8px;">
                <p style="margin: 0 0 10px 0; color: #374151;"><strong>Route:</strong></p>
                <p style="margin: 5px 0; color: #1f2937;">📍 From: ${receiptData.pickup}</p>
                <p style="margin: 5px 0; color: #1f2937;">📍 To: ${receiptData.dropoff}</p>
              </div>
              
              <div class="receipt-row">
                <span style="color: #374151;">Base Fare</span>
                <span style="color: #1f2937;">M ${receiptData.fare.baseFare.toFixed(2)}</span>
              </div>
              <div class="receipt-row">
                <span style="color: #374151;">Distance (${receiptData.distance} km)</span>
                <span style="color: #1f2937;">M ${receiptData.fare.distanceCharge.toFixed(2)}</span>
              </div>
              <div class="receipt-row">
                <span style="color: #374151;">Time (${receiptData.duration} mins)</span>
                <span style="color: #1f2937;">M ${receiptData.fare.timeCharge.toFixed(2)}</span>
              </div>
              ${receiptData.fare.tip > 0 ? `
              <div class="receipt-row">
                <span style="color: #374151;">Tip</span>
                <span style="color: #059669;">M ${receiptData.fare.tip.toFixed(2)}</span>
              </div>
              ` : ''}
              <div class="total-row">
                <span style="color: #1f2937;">Total</span>
                <span style="color: #059669;">M ${receiptData.fare.total.toFixed(2)}</span>
              </div>
              
              <div style="margin-top: 25px; padding-top: 20px; border-top: 1px solid #e2e8f0;">
                <p style="margin: 5px 0; color: #374151;"><strong>Driver:</strong> ${receiptData.driverName} ⭐ ${receiptData.driverRating}</p>
                <p style="margin: 5px 0; color: #374151;"><strong>Payment Method:</strong> ${receiptData.paymentMethod}</p>
                ${receiptData.blockchainTxHash ? `
                <p style="margin: 5px 0; color: #374151;"><strong>Blockchain Verified:</strong> ✅</p>
                <p style="font-size: 11px; word-break: break-all; color: #6b7280; margin: 5px 0;">Tx: ${receiptData.blockchainTxHash}</p>
                ` : ''}
              </div>
            </div>
            
            <p style="color: #475569; font-size: 16px; text-align: center;">
              We hope you had a great ride! Please take a moment to rate your driver.
            </p>
            
            <p style="color: #475569; font-size: 16px; text-align: center; margin-top: 30px;">
              Best regards,<br>
              <strong>The RideShare Team</strong>
            </p>
          </div>
          <div class="footer">
            <p style="margin: 0 0 10px 0;">© 2024 RideShare. All rights reserved.</p>
          </div>
        </div>
      </body>
      </html>
    `;
  }
}

// Export singleton instance
module.exports = new EmailService();