// models/User.js - ENHANCED WITH DRIVER PROFILE FEATURES & 3-DAY 2FA EMAIL LOGIN
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const userSchema = new mongoose.Schema({
  fullName: {
    type: String,
    required: [true, 'Full name is required'],
    trim: true,
    minlength: [2, 'Name must be at least 2 characters'],
    maxlength: [100, 'Name cannot exceed 100 characters']
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/, 'Please provide a valid email']
  },
  phone: {
    type: String,
    required: [true, 'Phone number is required'],
    unique: true,
    match: [/^[0-9]{8,15}$/, 'Please provide a valid phone number (8-15 digits)']
  },
  password: {
    type: String,
    required: [true, 'Password is required'],
    minlength: [8, 'Password must be at least 8 characters'],
    select: false
  },
  role: {
    type: String,
    enum: {
      values: ['rider', 'driver', 'admin'],
      message: 'Role must be rider, driver, or admin'
    },
    default: 'rider'
  },

  // ===== PROFILE IMAGE =====
  profileImage: {
    url: String,
    publicId: String,
    uploadedAt: Date
  },

  // ===== ENTERPRISE WALLET SYSTEM =====
  wallet: {
    balance: { 
      type: Number, 
      default: 0,
      min: [0, 'Balance cannot be negative'],
      get: v => Math.round(v * 100) / 100
    },
    currency: { 
      type: String, 
      default: 'M',
      enum: ['M', 'USD', 'ZAR']
    },
    isActive: { type: Boolean, default: true },
    lastTransactionAt: Date
  },
  
  // ===== PAYMENT METHODS =====
  paymentMethods: [{
    methodType: { 
      type: String, 
      enum: ['mpesa', 'card', 'bank'],
      required: true 
    },
    mpesaPhone: String,
    cardLastFour: String,
    bankName: String,
    isDefault: { type: Boolean, default: false },
    isVerified: { type: Boolean, default: false },
    addedAt: { type: Date, default: Date.now }
  }],
  
  // ===== TRANSACTION HISTORY =====
  transactions: [{
    transactionId: { 
      type: String, 
      unique: true,
      sparse: true 
    },
    type: { 
      type: String, 
      enum: [
        'deposit', 'ride_payment', 'ride_earning', 'withdrawal', 
        'refund', 'bonus', 'penalty', 'payout'
      ],
      required: true
    },
    amount: { 
      type: Number, 
      required: true,
      get: v => Math.round(v * 100) / 100
    },
    description: { type: String, required: true },
    status: { 
      type: String, 
      enum: ['pending', 'completed', 'failed', 'cancelled'],
      default: 'completed'
    },
    paymentMethod: String,
    rideId: { 
      type: mongoose.Schema.Types.ObjectId, 
      ref: 'Ride' 
    },
    metadata: mongoose.Schema.Types.Mixed,
    createdAt: { type: Date, default: Date.now }
  }],

  // ===== PROFILE COMPLETION TRACKING =====
  profileComplete: {
    type: Boolean,
    default: false
  },
  profileCompletion: {
    personalInfo: { type: Boolean, default: false },
    contactInfo: { type: Boolean, default: false },
    paymentMethod: { type: Boolean, default: false },
    verified: { type: Boolean, default: false },
    // ✅ ADD: Driver-specific completion tracking
    vehicleInfo: { type: Boolean, default: false },
    documents: { type: Boolean, default: false }
  },
  profileScore: {
    type: Number,
    default: 0,
    min: 0,
    max: 100
  },
  address: {
    type: String,
    trim: true
  },
  createdAt: {
    type: Date,
    default: Date.now
  },

  // ===== 2FA SECURITY =====
  twoFactorSecret: {
    type: String,
    select: false
  },
  twoFactorEnabled: {
    type: Boolean,
    default: false
  },
  twoFactorBackupCodes: [{
    code: String,
    used: { type: Boolean, default: false }
  }],
  
  // ===== 2FA EMAIL LOGIN SYSTEM =====
  twoFactorCode: {
    type: String,
    select: false
  },
  twoFactorExpires: Date,          // Code expiry (10 minutes)
  loginSessionExpiry: Date,        // Session expiry (72 hours)
  last2FASent: Date,               // Last code sent timestamp
  twoFAAttempts: {
    type: Number,
    default: 0
  },
  is2FAEnabled: {
    type: Boolean,
    default: true                   // Enable 2FA for all users by default
  },
  
  // ===== SECURITY TRACKING =====
  loginAttempts: {
    type: Number,
    default: 0
  },
  lockUntil: Date,
  lastLogin: Date,
  lastLoginIP: String,
  passwordChangedAt: Date,
  passwordResetToken: String,
  passwordResetCode: String,
  passwordResetExpires: Date,
  
  // ===== EMAIL VERIFICATION =====
  emailVerified: {
    type: Boolean,
    default: false
  },
  emailVerificationToken: String,
  emailVerificationExpires: Date,
  
  // ===== DRIVER SPECIFIC =====
  driverInfo: {
    // ===== VEHICLE INFORMATION =====
    vehicleType: {
      type: String,
      enum: ['sedan', 'suv', 'van', 'luxury', 'electric', 'motorcycle'],
      default: 'sedan'
    },
    vehicleModel: String,
    vehiclePlate: {
      type: String,
      uppercase: true,
      trim: true
    },
    vehicleYear: {
      type: Number,
      min: 1990,
      max: new Date().getFullYear() + 1
    },
    vehicleColor: String,
    vehicleCapacity: {
      type: Number,
      min: 1,
      max: 20,
      default: 4
    },

    // ===== DOCUMENTS =====
    licenseNumber: String,
    licenseExpiry: Date,
    insuranceNumber: String,
    insuranceExpiry: Date,
    
    // ✅ ADD: Document upload tracking
    documents: {
      license: {
        url: String,
        publicId: String,
        uploadedAt: Date,
        status: {
          type: String,
          enum: ['pending', 'approved', 'rejected', 'expired'],
          default: 'pending'
        }
      },
      insurance: {
        url: String,
        publicId: String,
        uploadedAt: Date,
        status: {
          type: String,
          enum: ['pending', 'approved', 'rejected', 'expired'],
          default: 'pending'
        }
      },
      registration: {
        url: String,
        publicId: String,
        uploadedAt: Date,
        status: {
          type: String,
          enum: ['pending', 'approved', 'rejected', 'expired'],
          default: 'pending'
        }
      }
    },

    // ===== VERIFICATION STATUS =====
    isVerified: {
      type: Boolean,
      default: false
    },
    verificationDate: Date,
    backgroundCheckStatus: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending'
    },

    // ===== DRIVER STATUS =====
    isOnline: {
      type: Boolean,
      default: false
    },
    lastStatusUpdate: Date,
    currentLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point'
      },
      coordinates: {
        type: [Number], // [longitude, latitude]
        default: [0, 0]
      },
      updatedAt: Date
    },

    // ===== PAYMENT SETTINGS =====
    payoutMethod: {
      type: String,
      enum: ['mpesa', 'bank', 'cash'],
      default: 'mpesa'
    },
    payoutPhone: String,
    minPayoutAmount: { 
      type: Number, 
      default: 100,
      min: 50 
    },
    autoPayout: { 
      type: Boolean, 
      default: false 
    },

    // ===== DRIVER PERFORMANCE =====
    acceptanceRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    cancellationRate: {
      type: Number,
      default: 0,
      min: 0,
      max: 100
    },
    averageResponseTime: { // in seconds
      type: Number,
      default: 0
    },

    // ===== REGISTRATION INFO =====
    registrationDate: {
      type: Date,
      default: Date.now
    },
    lastDocumentCheck: Date
  },
  
  // ===== PERFORMANCE TRACKING =====
  rating: {
    type: Number,
    default: 5.0,
    min: 0,
    max: 5
  },
  totalRatings: {
    type: Number,
    default: 0
  },
  totalRides: {
    type: Number,
    default: 0
  },
  completedRides: {
    type: Number,
    default: 0
  },
  cancelledRides: {
    type: Number,
    default: 0
  },
  
  // ===== FINANCIAL STATISTICS =====
  financialStats: {
    totalDeposited: { type: Number, default: 0 },
    totalWithdrawn: { type: Number, default: 0 },
    totalEarned: { type: Number, default: 0 },
    totalSpent: { type: Number, default: 0 },
    lastPayoutDate: Date,
    totalPayouts: { type: Number, default: 0 },
    // ✅ ADD: Driver-specific financial stats
    totalRideEarnings: { type: Number, default: 0 },
    totalTips: { type: Number, default: 0 },
    totalCancellationFees: { type: Number, default: 0 },
    // ✅ ADD: Admin-specific earnings stats
    totalPlatformFees: { type: Number, default: 0 },
    totalAdminEarnings: { type: Number, default: 0 },
    monthlyEarnings: { type: Number, default: 0 },
    lastEarningsUpdate: Date
  },
  
  // ===== ACCOUNT STATUS =====
  isActive: {
    type: Boolean,
    default: true
  },
  accountStatus: {
    type: String,
    enum: ['pending', 'active', 'suspended', 'banned'],
    default: 'pending'
  },
  accountHealth: {
    score: { type: Number, default: 100, min: 0, max: 100 },
    complaints: { type: Number, default: 0 },
    warnings: { type: Number, default: 0 }
  },
  
  // ===== PREFERENCES =====
  preferences: {
    notifications: {
      email: { type: Boolean, default: true },
      sms: { type: Boolean, default: true },
      push: { type: Boolean, default: true },
      paymentAlerts: { type: Boolean, default: true },
      lowBalanceAlerts: { type: Boolean, default: true },
      rideRequests: { type: Boolean, default: true },
      rideUpdates: { type: Boolean, default: true }
    },
    language: { type: String, default: 'en' },
    currency: { type: String, default: 'M' },
    // ✅ ADD: Driver preferences
    autoAcceptRides: { type: Boolean, default: false },
    preferredAreas: [String],
    maxRideDistance: { type: Number, default: 50 }, // in km
    workingHours: {
      start: { type: String, default: '08:00' },
      end: { type: String, default: '18:00' }
    }
  }
}, { 
  timestamps: true,
  toJSON: { 
    virtuals: true,
    getters: true 
  },
  toObject: { 
    virtuals: true,
    getters: true 
  }
});

// ===== INDEXES FOR PERFORMANCE =====
userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ 'driverInfo.vehiclePlate': 1 });
userSchema.index({ 'driverInfo.currentLocation': '2dsphere' });
userSchema.index({ 'driverInfo.isOnline': 1 });
userSchema.index({ emailVerificationExpires: 1 });
userSchema.index({ 'wallet.balance': 1 });
userSchema.index({ 'transactions.createdAt': -1 });
userSchema.index({ 'transactions.rideId': 1 });
userSchema.index({ loginSessionExpiry: 1 }); // ✅ ADD: For 2FA session management
userSchema.index({ twoFactorExpires: 1 });   // ✅ ADD: For 2FA code cleanup

// ===== VIRTUAL FIELDS =====
userSchema.virtual('cancellationRate').get(function() {
  if (this.totalRides === 0) return 0;
  return ((this.cancelledRides / this.totalRides) * 100).toFixed(2);
});

userSchema.virtual('completionRate').get(function() {
  if (this.totalRides === 0) return 0;
  return ((this.completedRides / this.totalRides) * 100).toFixed(2);
});

userSchema.virtual('defaultPaymentMethod').get(function() {
  if (!this.paymentMethods || this.paymentMethods.length === 0) {
    return null;
  }
  return this.paymentMethods.find(method => method.isDefault) || this.paymentMethods[0];
});

userSchema.virtual('canWithdraw').get(function() {
  if (this.role === 'driver') {
    return this.wallet.balance >= (this.driverInfo.minPayoutAmount || 100);
  }
  return this.wallet.balance > 0;
});

// ✅ ADD: Driver-specific virtual fields
userSchema.virtual('isDriverVerified').get(function() {
  return this.driverInfo?.isVerified || false;
});

userSchema.virtual('isDriverOnline').get(function() {
  return this.driverInfo?.isOnline || false;
});

userSchema.virtual('hasActiveDocuments').get(function() {
  if (!this.driverInfo?.documents) return false;
  
  const docs = this.driverInfo.documents;
  const hasLicense = docs.license?.url && docs.license.status === 'approved';
  const hasInsurance = docs.insurance?.url && docs.insurance.status !== 'expired';
  const hasRegistration = docs.registration?.url;
  
  return hasLicense && hasInsurance && hasRegistration;
});

userSchema.virtual('documentsExpired').get(function() {
  if (!this.driverInfo) return false;
  
  const now = new Date();
  const licenseExpired = this.driverInfo.licenseExpiry && new Date(this.driverInfo.licenseExpiry) < now;
  const insuranceExpired = this.driverInfo.insuranceExpiry && new Date(this.driverInfo.insuranceExpiry) < now;
  
  return licenseExpired || insuranceExpired;
});

// ✅ ADD: 2FA Email Login Virtual Fields
userSchema.virtual('requires2FA').get(function() {
  return this.is2FAEnabled && !this.isSessionValid();
});

userSchema.virtual('is2FACodeExpired').get(function() {
  return !this.twoFactorExpires || Date.now() > this.twoFactorExpires;
});

// ===== PRE-SAVE MIDDLEWARE =====
userSchema.pre('save', async function(next) {
  if (!this.isModified('password')) return next();
  
  try {
    const rounds = parseInt(process.env.BCRYPT_ROUNDS) || 12;
    this.password = await bcrypt.hash(this.password, rounds);
    
    if (!this.isNew) {
      this.passwordChangedAt = Date.now() - 1000;
    }
    
    next();
  } catch (error) {
    next(error);
  }
});

// ✅ ENHANCED: Update profile completion score with driver-specific fields
userSchema.pre('save', function(next) {
  let score = 0;
  const maxScore = 100;
  
  // Personal info (25%)
  if (this.fullName && this.fullName.length >= 2) score += 25;
  
  // Contact info (25%)
  if (this.email && this.phone) score += 25;
  
  // Email verification (10%)
  if (this.emailVerified) score += 10;
  
  // Profile image (5%)
  if (this.profileImage?.url) score += 5;
  
  // Address (5%)
  if (this.address && this.address.trim()) score += 5;
  
  // Driver-specific completion (30%)
  if (this.role === 'driver' && this.driverInfo) {
    const driverFields = [
      this.driverInfo.vehicleType,
      this.driverInfo.vehicleModel,
      this.driverInfo.vehiclePlate,
      this.driverInfo.licenseNumber
    ];
    
    const completedDriverFields = driverFields.filter(field => field && field.toString().trim()).length;
    score += (completedDriverFields / driverFields.length) * 30;
    
    // Update driver-specific completion tracking
    this.profileCompletion.vehicleInfo = completedDriverFields >= 3;
    this.profileCompletion.documents = this.hasActiveDocuments;
  }
  
  // ✅ ADD: 2FA completion tracking
  if (this.is2FAEnabled) {
    // Add 2FA to profile security score (optional)
    // You can track this separately if needed
  }
  
  this.profileScore = Math.min(maxScore, Math.round(score));
  this.profileComplete = this.profileScore >= 80;
  
  // Update general completion tracking
  this.profileCompletion.personalInfo = !!(this.fullName && this.fullName.trim());
  this.profileCompletion.contactInfo = !!(this.email && this.phone);
  this.profileCompletion.paymentMethod = !!(this.paymentMethods && this.paymentMethods.length > 0);
  this.profileCompletion.verified = !!this.emailVerified;
  
  next();
});

// ===== 2FA EMAIL LOGIN METHODS =====

// Generate 6-digit code for email 2FA
userSchema.methods.generate2FACode = function() {
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  
  this.twoFactorCode = crypto
    .createHash('sha256')
    .update(code)
    .digest('hex');
  
  this.twoFactorExpires = Date.now() + 10 * 60 * 1000; // 10 minutes
  this.last2FASent = new Date();
  this.twoFAAttempts = 0;
  
  return code;
};

// Verify 2FA code from email
userSchema.methods.verify2FACode = function(code) {
  // Reset attempts if expired
  if (this.twoFactorExpires && Date.now() > this.twoFactorExpires) {
    this.twoFactorCode = undefined;
    this.twoFactorExpires = undefined;
    this.twoFAAttempts = 0;
    return false;
  }
  
  const hashedCode = crypto
    .createHash('sha256')
    .update(code)
    .digest('hex');
  
  const isValid = this.twoFactorCode === hashedCode;
  
  if (!isValid) {
    this.twoFAAttempts += 1;
  } else {
    // Clear code after successful verification
    this.twoFactorCode = undefined;
    this.twoFactorExpires = undefined;
    this.twoFAAttempts = 0;
  }
  
  return isValid;
};

// Start 72-hour session after successful 2FA
userSchema.methods.startSession = function() {
  this.loginSessionExpiry = new Date(Date.now() + 72 * 60 * 60 * 1000); // 72 hours
  this.lastLogin = new Date();
  return this.loginSessionExpiry;
};

// Check if session is still valid
userSchema.methods.isSessionValid = function() {
  return this.loginSessionExpiry && new Date() < this.loginSessionExpiry;
};

// Check if 2FA is required (session expired)
userSchema.methods.is2FARequired = function() {
  return !this.isSessionValid();
};

// ===== ENTERPRISE WALLET METHODS =====

// Add transaction to history
userSchema.methods.addTransaction = function(transactionData) {
  const transactionId = `TX-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
  
  const transaction = {
    transactionId,
    ...transactionData,
    createdAt: new Date()
  };
  
  this.transactions.unshift(transaction);
  
  // Keep only last 100 transactions for performance
  if (this.transactions.length > 100) {
    this.transactions = this.transactions.slice(0, 100);
  }
  
  this.wallet.lastTransactionAt = new Date();
  
  return transaction;
};

// Update wallet balance safely
userSchema.methods.updateWalletBalance = function(amount, type) {
  const oldBalance = this.wallet.balance;
  
  if (type === 'deposit' || type === 'ride_earning' || type === 'refund' || type === 'bonus' || type === 'payout') {
    this.wallet.balance += amount;
    
    // Update financial stats
    if (type === 'deposit') {
      this.financialStats.totalDeposited += amount;
    } else if (type === 'ride_earning') {
      this.financialStats.totalEarned += amount;
      this.financialStats.totalRideEarnings += amount;
    } else if (type === 'payout') {
      this.financialStats.totalWithdrawn += amount;
    }
  } else if (type === 'withdrawal' || type === 'ride_payment' || type === 'penalty') {
    this.wallet.balance -= amount;
    
    if (type === 'withdrawal') {
      this.financialStats.totalWithdrawn += amount;
    } else if (type === 'ride_payment') {
      this.financialStats.totalSpent += amount;
    }
  }
  
  if (this.wallet.balance < 0) {
    this.wallet.balance = oldBalance;
    throw new Error('Insufficient funds');
  }
  
  this.wallet.balance = Math.round(this.wallet.balance * 100) / 100;
  return this.wallet.balance;
};

// Check if user has sufficient balance
userSchema.methods.hasSufficientBalance = function(amount) {
  return this.wallet.balance >= amount;
};

// Process payment for ride
userSchema.methods.processRidePayment = async function(rideId, amount, description = 'Ride payment') {
  if (!this.hasSufficientBalance(amount)) {
    throw new Error('Insufficient wallet balance');
  }
  
  const newBalance = this.updateWalletBalance(amount, 'ride_payment');
  
  const transaction = this.addTransaction({
    type: 'ride_payment',
    amount: -amount,
    description,
    rideId,
    status: 'completed',
    paymentMethod: 'wallet'
  });
  
  await this.save();
  
  return {
    transaction,
    newBalance,
    success: true
  };
};

// Process wallet penalty or fee charge
userSchema.methods.processPenaltyCharge = async function(amount, description = 'Penalty charge', rideId = null) {
  if (!this.hasSufficientBalance(amount)) {
    throw new Error('Insufficient wallet balance for penalty');
  }

  const newBalance = this.updateWalletBalance(amount, 'penalty');

  const transaction = this.addTransaction({
    type: 'penalty',
    amount: -amount,
    description,
    rideId,
    status: 'completed',
    paymentMethod: 'wallet'
  });

  await this.save();

  return {
    transaction,
    newBalance,
    success: true
  };
};

// Process ride earnings (for drivers)
userSchema.methods.processRideEarning = async function(rideId, amount, description = 'Ride earnings') {
  const newBalance = this.updateWalletBalance(amount, 'ride_earning');
  
  const transaction = this.addTransaction({
    type: 'ride_earning',
    amount,
    description,
    rideId,
    status: 'completed'
  });
  
  await this.save();
  
  return {
    transaction,
    newBalance,
    success: true
  };
};

// ✅ ADD: Process payout request
userSchema.methods.processPayout = async function(amount, description = 'Payout request') {
  if (!this.hasSufficientBalance(amount)) {
    throw new Error('Insufficient wallet balance for payout');
  }
  
  if (this.role === 'driver' && amount < this.driverInfo.minPayoutAmount) {
    throw new Error(`Payout amount must be at least M${this.driverInfo.minPayoutAmount}`);
  }
  
  const newBalance = this.updateWalletBalance(amount, 'payout');
  
  const transaction = this.addTransaction({
    type: 'payout',
    amount: -amount,
    description,
    status: 'pending', // Payouts start as pending
    paymentMethod: this.driverInfo?.payoutMethod || 'mpesa'
  });
  
  this.financialStats.totalPayouts += 1;
  this.financialStats.lastPayoutDate = new Date();
  
  await this.save();
  
  return {
    transaction,
    newBalance,
    success: true
  };
};

// Add payment method
userSchema.methods.addPaymentMethod = function(methodData) {
  if (this.paymentMethods.length === 0) {
    methodData.isDefault = true;
  }
  
  this.paymentMethods.push(methodData);
  this.profileCompletion.paymentMethod = true;
  
  return this.paymentMethods[this.paymentMethods.length - 1];
};

// ✅ ADD: Update driver vehicle information
userSchema.methods.updateVehicleInfo = function(vehicleData) {
  if (this.role !== 'driver') {
    throw new Error('Only drivers can update vehicle information');
  }
  
  // Initialize driverInfo if it doesn't exist
  if (!this.driverInfo) {
    this.driverInfo = {};
  }
  
  // Update vehicle fields
  const vehicleFields = [
    'vehicleType', 'vehicleModel', 'vehiclePlate', 'vehicleYear',
    'vehicleColor', 'vehicleCapacity', 'licenseNumber', 'licenseExpiry',
    'insuranceNumber', 'insuranceExpiry'
  ];
  
  vehicleFields.forEach(field => {
    if (vehicleData[field] !== undefined) {
      this.driverInfo[field] = vehicleData[field];
    }
  });
  
  // Update registration date if this is the first time
  if (!this.driverInfo.registrationDate) {
    this.driverInfo.registrationDate = new Date();
  }
  
  return this.driverInfo;
};

// ✅ ADD: Update driver payment settings
userSchema.methods.updatePaymentSettings = function(paymentData) {
  if (this.role !== 'driver') {
    throw new Error('Only drivers can update payment settings');
  }
  
  if (!this.driverInfo) {
    this.driverInfo = {};
  }
  
  const paymentFields = ['payoutMethod', 'payoutPhone', 'minPayoutAmount', 'autoPayout'];
  
  paymentFields.forEach(field => {
    if (paymentData[field] !== undefined) {
      this.driverInfo[field] = paymentData[field];
    }
  });
  
  return this.driverInfo;
};

// ✅ ADD: Auto-verification method for drivers
userSchema.methods.autoVerifyDriver = function() {
  if (this.role !== 'driver' || !this.driverInfo) return false;
  
  const docs = this.driverInfo.documents;
  
  // Check if all required documents are uploaded and approved
  const allDocumentsApproved = 
    docs.license?.status === 'approved' &&
    docs.insurance?.status === 'approved' &&
    docs.registration?.status === 'approved';
  
  // Auto-verify if all documents are approved
  if (allDocumentsApproved && !this.driverInfo.isVerified) {
    this.driverInfo.isVerified = true;
    this.driverInfo.verificationDate = new Date();
    this.driverInfo.backgroundCheckStatus = 'approved';
    console.log(`✅ Auto-verified driver: ${this.email}`);
    return true;
  }
  
  return this.driverInfo.isVerified;
};

// ===== INSTANCE METHODS =====

// Compare password
userSchema.methods.comparePassword = async function(candidatePassword) {
  return await bcrypt.compare(candidatePassword, this.password);
};

// Check if account is locked
userSchema.methods.isLocked = function() {
  return !!(this.lockUntil && this.lockUntil > Date.now());
};

// Increment login attempts
userSchema.methods.incLoginAttempts = async function() {
  const MAX_ATTEMPTS = parseInt(process.env.MAX_LOGIN_ATTEMPTS) || 5;
  const LOCK_TIME = (parseInt(process.env.LOCK_TIME) || 15) * 60 * 1000;
  
  if (this.lockUntil && this.lockUntil < Date.now()) {
    return this.updateOne({
      $set: { loginAttempts: 1 },
      $unset: { lockUntil: 1 }
    });
  }
  
  const updates = { $inc: { loginAttempts: 1 } };
  
  if (this.loginAttempts + 1 >= MAX_ATTEMPTS && !this.isLocked()) {
    updates.$set = { lockUntil: Date.now() + LOCK_TIME };
  }
  
  return this.updateOne(updates);
};

// Reset login attempts
userSchema.methods.resetLoginAttempts = async function() {
  return this.updateOne({
    $set: { loginAttempts: 0 },
    $unset: { lockUntil: 1 }
  });
};

// Generate password reset token
userSchema.methods.createPasswordResetToken = function() {
  const resetToken = crypto.randomBytes(32).toString('hex');
  
  this.passwordResetToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');
  
  this.passwordResetExpires = Date.now() + 60 * 60 * 1000;
  
  return resetToken;
};

// Generate email verification code
userSchema.methods.generateEmailVerificationCode = function() {
  const code = Math.floor(100000 + Math.random() * 900000).toString();
  
  this.emailVerificationToken = crypto
    .createHash('sha256')
    .update(code)
    .digest('hex');
  
  this.emailVerificationExpires = Date.now() + 10 * 60 * 1000;
  
  return code;
};

// Verify email verification code
userSchema.methods.verifyEmailCode = function(code) {
  if (!this.emailVerificationToken || !this.emailVerificationExpires) {
    return false;
  }
  
  if (Date.now() > this.emailVerificationExpires) {
    return false;
  }
  
  const hashedCode = crypto
    .createHash('sha256')
    .update(code)
    .digest('hex');
  
  return hashedCode === this.emailVerificationToken;
};

// Generate 2FA backup codes
userSchema.methods.generateBackupCodes = function() {
  const codes = [];
  for (let i = 0; i < 10; i++) {
    const code = crypto.randomBytes(4).toString('hex').toUpperCase();
    codes.push(code);
    this.twoFactorBackupCodes.push({ code, used: false });
  }
  return codes;
};

// Check if password changed after JWT was issued
userSchema.methods.changedPasswordAfter = function(JWTTimestamp) {
  if (this.passwordChangedAt) {
    const changedTimestamp = parseInt(this.passwordChangedAt.getTime() / 1000, 10);
    return JWTTimestamp < changedTimestamp;
  }
  return false;
};

// ===== STATIC METHODS =====

// Get user wallet summary
userSchema.statics.getWalletSummary = async function(userId) {
  const user = await this.findById(userId).select('wallet transactions financialStats');
  
  if (!user) {
    throw new Error('User not found');
  }
  
  const recentTransactions = user.transactions.slice(0, 10);
  
  return {
    balance: user.wallet.balance,
    currency: user.wallet.currency,
    recentTransactions,
    stats: user.financialStats,
    canWithdraw: user.canWithdraw
  };
};

// Get driver profile with complete information
userSchema.statics.getDriverProfile = async function(userId) {
  const user = await this.findById(userId).select('-password -twoFactorSecret -twoFactorBackupCodes');
  
  if (!user) {
    throw new Error('User not found');
  }
  
  if (user.role !== 'driver') {
    throw new Error('User is not a driver');
  }
  
  return user;
};

// ===== RATING METHODS =====

// Update driver's rating based on all their completed rides
userSchema.methods.updateRating = async function() {
  if (this.role !== 'driver') {
    throw new Error('Only drivers can have ratings');
  }

  try {
    const Ride = mongoose.model('Ride');

    // Get all completed rides for this driver with ratings
    const ratedRides = await Ride.find({
      driver: this._id,
      status: 'completed',
      'riderRating.rating': { $exists: true }
    }).select('riderRating.rating riderRating.categories');

    if (ratedRides.length === 0) {
      this.rating = 5.0; // Default rating
      this.totalRatings = 0;
      return;
    }

    // Calculate overall average rating
    const totalRating = ratedRides.reduce((sum, ride) => sum + ride.riderRating.rating, 0);
    const averageRating = Math.round((totalRating / ratedRides.length) * 10) / 10;

    this.rating = averageRating;
    this.totalRatings = ratedRides.length;

    // Calculate category averages if available
    const categories = { driving: [], cleanliness: [], communication: [], timeliness: [] };
    ratedRides.forEach(ride => {
      if (ride.riderRating.categories) {
        Object.keys(categories).forEach(cat => {
          if (ride.riderRating.categories[cat]) {
            categories[cat].push(ride.riderRating.categories[cat]);
          }
        });
      }
    });

    // Store category averages (you can add these fields to the schema if needed)
    this.categoryRatings = {};
    Object.keys(categories).forEach(cat => {
      if (categories[cat].length > 0) {
        this.categoryRatings[cat] = Math.round(
          (categories[cat].reduce((sum, val) => sum + val, 0) / categories[cat].length) * 10
        ) / 10;
      }
    });

    await this.save();

    console.log(`📊 Updated rating for driver ${this.fullName}: ${averageRating} (${ratedRides.length} ratings)`);

    return {
      rating: this.rating,
      totalRatings: this.totalRatings,
      categoryRatings: this.categoryRatings
    };

  } catch (error) {
    console.error('❌ Rating update error:', error);
    throw error;
  }
};

// Get driver's rating summary
userSchema.methods.getRatingSummary = async function() {
  if (this.role !== 'driver') {
    throw new Error('Only drivers have rating summaries');
  }

  const Ride = mongoose.model('Ride');

  // Get rating distribution
  const rides = await Ride.find({
    driver: this._id,
    status: 'completed',
    'riderRating.rating': { $exists: true }
  }).select('riderRating.rating');

  const ratingCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
  rides.forEach(ride => {
    const rating = Math.floor(ride.riderRating.rating);
    if (rating >= 1 && rating <= 5) {
      ratingCounts[rating]++;
    }
  });

  return {
    overallRating: this.rating,
    totalRatings: this.totalRatings,
    ratingDistribution: ratingCounts,
    ratingBreakdown: {
      excellent: ratingCounts[5],
      good: ratingCounts[4],
      average: ratingCounts[3],
      poor: ratingCounts[2] + ratingCounts[1]
    }
  };
};

// ===== ADMIN EARNINGS METHODS =====

// Add platform fee earnings for admin
userSchema.methods.addPlatformFee = async function(amount, source, rideId = null) {
  if (this.role !== 'admin') {
    throw new Error('Only admin accounts can receive platform fees');
  }

  // Update admin wallet balance
  this.wallet.balance += amount;

  // Update financial statistics
  this.financialStats.totalPlatformFees += amount;
  this.financialStats.totalAdminEarnings += amount;
  this.financialStats.lastEarningsUpdate = new Date();

  // Update monthly earnings
  const currentMonth = new Date().getMonth();
  const lastUpdateMonth = this.financialStats.lastEarningsUpdate ?
    new Date(this.financialStats.lastEarningsUpdate).getMonth() : -1;

  if (currentMonth !== lastUpdateMonth) {
    this.financialStats.monthlyEarnings = amount;
  } else {
    this.financialStats.monthlyEarnings += amount;
  }

  // Add transaction record
  this.addTransaction({
    type: 'platform_fee',
    amount: amount,
    description: `Platform fee from ${source}`,
    rideId,
    status: 'completed'
  });

  await this.save();

  console.log(`💰 Admin earnings: M${amount} added (${source}) - Total: M${this.financialStats.totalAdminEarnings}`);

  return {
    newBalance: this.wallet.balance,
    totalEarnings: this.financialStats.totalAdminEarnings,
    monthlyEarnings: this.financialStats.monthlyEarnings
  };
};

// Get admin earnings summary
userSchema.methods.getAdminEarningsSummary = function() {
  if (this.role !== 'admin') {
    throw new Error('Only admin accounts have earnings summaries');
  }

  return {
    totalEarnings: this.financialStats.totalAdminEarnings,
    monthlyEarnings: this.financialStats.monthlyEarnings,
    platformFees: this.financialStats.totalPlatformFees,
    walletBalance: this.wallet.balance,
    lastUpdate: this.financialStats.lastEarningsUpdate,
    recentTransactions: this.transactions
      .filter(t => t.type === 'platform_fee')
      .slice(0, 10)
  };
};

// ===== STATIC METHODS FOR RIDES =====

// Get upcoming scheduled rides for user
userSchema.statics.getUpcomingScheduledRides = async function(userId, userRole) {
  const Ride = mongoose.model('Ride');
  
  const query = {
    $or: [
      { rider: userId, status: 'scheduled' },
      { driver: userId, status: 'scheduled' }
    ],
    scheduledTime: { $gte: new Date() }
  };

  if (userRole === 'rider') {
    query.rider = userId;
  } else if (userRole === 'driver') {
    query.driver = userId;
  }

  const rides = await Ride.find(query)
    .populate('rider', 'fullName phone rating profileImage')
    .populate('driver', 'fullName phone rating driverInfo profileImage')
    .sort({ scheduledTime: 1 })
    .limit(20);

  return rides;
};

// Get user ride statistics
userSchema.statics.getUserStats = async function(userId, userRole) {
  const Ride = mongoose.model('Ride');
  
  const matchStage = {};
  
  if (userRole === 'rider') {
    matchStage.rider = new mongoose.Types.ObjectId(userId);
  } else if (userRole === 'driver') {
    matchStage.driver = new mongoose.Types.ObjectId(userId);
  }

  const stats = await Ride.aggregate([
    { $match: matchStage },
    {
      $group: {
        _id: null,
        totalRides: { $sum: 1 },
        completedRides: {
          $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
        },
        cancelledRides: {
          $sum: { $cond: [{ $eq: ['$status', 'cancelled'] }, 1, 0] }
        },
        pendingRides: {
          $sum: { $cond: [{ $eq: ['$status', 'pending'] }, 1, 0] }
        },
        scheduledRides: {
          $sum: { $cond: [{ $eq: ['$status', 'scheduled'] }, 1, 0] }
        },
        totalEarned: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$status', 'completed'] }, { $eq: [userRole, 'driver'] }] },
              '$fare.driverEarnings',
              0
            ]
          }
        },
        totalSpent: {
          $sum: {
            $cond: [
              { $and: [{ $eq: ['$status', 'completed'] }, { $eq: [userRole, 'rider'] }] },
              '$fare.totalFare',
              0
            ]
          }
        },
        averageRating: {
          $avg: {
            $cond: [
              { $eq: [userRole, 'driver'] },
              '$riderRating.rating',
              '$driverRating.rating'
            ]
          }
        }
      }
    },
    {
      $project: {
        _id: 0,
        totalRides: 1,
        completedRides: 1,
        cancelledRides: 1,
        pendingRides: 1,
        scheduledRides: 1,
        completionRate: {
          $cond: [
            { $eq: ['$totalRides', 0] },
            0,
            { $multiply: [{ $divide: ['$completedRides', '$totalRides'] }, 100] }
          ]
        },
        cancellationRate: {
          $cond: [
            { $eq: ['$totalRides', 0] },
            0,
            { $multiply: [{ $divide: ['$cancelledRides', '$totalRides'] }, 100] }
          ]
        },
        totalEarned: { $ifNull: ['$totalEarned', 0] },
        totalSpent: { $ifNull: ['$totalSpent', 0] },
        averageRating: { $ifNull: ['$averageRating', 0] }
      }
    }
  ]);

  // Get recent activity (last 30 days)
  const thirtyDaysAgo = new Date();
  thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

  const recentActivity = await Ride.aggregate([
    {
      $match: {
        ...matchStage,
        createdAt: { $gte: thirtyDaysAgo }
      }
    },
    {
      $group: {
        _id: {
          $dateToString: { format: '%Y-%m-%d', date: '$createdAt' }
        },
        rides: { $sum: 1 },
        completed: {
          $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] }
        }
      }
    },
    { $sort: { _id: 1 } },
    { $limit: 30 }
  ]);

  return {
    ...(stats[0] || {
      totalRides: 0,
      completedRides: 0,
      cancelledRides: 0,
      pendingRides: 0,
      scheduledRides: 0,
      completionRate: 0,
      cancellationRate: 0,
      totalEarned: 0,
      totalSpent: 0,
      averageRating: 0
    }),
    recentActivity,
    userRole
  };
};

module.exports = mongoose.model('User', userSchema);