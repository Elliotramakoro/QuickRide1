// models/Ride.js - ENHANCED WITH CANCELLATION PENALTY SYSTEM
const mongoose = require('mongoose');

const rideSchema = new mongoose.Schema({
  // ===== BASIC INFO =====
  rideId: {
    type: String,
    unique: true,
    required: true
  },
  
  // ===== PARTICIPANTS =====
  rider: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: [true, 'Rider is required']
  },
  driver: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  
  // ===== RIDE TYPE =====
  rideType: {
    type: String,
    enum: ['standard', 'xl', 'premium'],
    default: 'standard'
  },
  
  // ===== LOCATIONS =====
  pickup: {
    address: {
      type: String,
      required: [true, 'Pickup address is required']
    },
    coordinates: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true }
    },
    timestamp: Date
  },
  
  dropoff: {
    address: {
      type: String,
      required: [true, 'Dropoff address is required']
    },
    coordinates: {
      lat: { type: Number, required: true },
      lng: { type: Number, required: true }
    },
    timestamp: Date
  },
  
  // ===== RIDE DETAILS =====
  distance: {
    type: Number, // in kilometers
    required: true
  },
  estimatedDuration: {
    type: Number, // in minutes
    required: true
  },
  actualDuration: {
    type: Number, // in minutes
    default: null
  },
  
  // ===== PRICING =====
  fare: {
    baseFare: { type: Number, required: true },
    distanceCharge: { type: Number, required: true },
    timeCharge: { type: Number, required: true },
    surgePricing: { type: Number, default: 1.0 },
    platformFee: { type: Number, default: 0 },
    totalFare: { type: Number, required: true },
    driverEarnings: { type: Number, required: true },
    tip: { type: Number, default: 0 },
    
    // ===== CUSTOM OFFER FIELDS =====
    riderOfferedPrice: { type: Number, default: null },
    useSystemPricing: { type: Boolean, default: true },
    originalEstimate: { type: Number, default: 0 },
    
    // ✅ ADD REROUTE PENALTY FIELD
    reroutePenalty: { type: Number, default: 0 }
  },

  // ===== CUSTOM OFFER METADATA =====
  customOffer: {
    offeredByRider: { type: Boolean, default: false },
    riderPrice: { type: Number, default: null },
    acceptedByDriver: { type: Boolean, default: false },
    negotiationStatus: {
      type: String,
      enum: ['none', 'pending', 'accepted', 'rejected', 'counter_offer'],
      default: 'none'
    }
  },
  
  // ===== STATUS TRACKING =====
  status: {
    type: String,
    enum: [
      'scheduled',    // Ride scheduled for future
      'pending',      // Ride requested, looking for driver
      'accepted',     // Driver accepted
      'arriving',     // Driver heading to pickup
      'arrived',      // Driver at pickup location
      'started',      // Ride in progress
      'completed',    // Ride finished
      'cancelled',    // Ride cancelled
      'no_driver',    // No driver found
      'expired'       // ✅ ADD: Scheduled ride expired without driver
    ],
    default: 'pending'
  },
  
  // ===== TIMESTAMPS =====
  requestedAt: {
    type: Date,
    default: Date.now
  },
  acceptedAt: Date,
  arrivedAt: Date,
  startedAt: Date,
  completedAt: Date,
  cancelledAt: Date,
  expiredAt: Date, // ✅ ADD: When scheduled ride expires
  
  // ===== SCHEDULED RIDES =====
  isScheduled: {
    type: Boolean,
    default: false
  },
  scheduledTime: Date,
  
  // ===== PAYMENT =====
  paymentMethod: {
    type: String,
    enum: ['card', 'cash', 'wallet', 'mpesa'],
    default: 'wallet'
  },
  paymentStatus: {
    type: String,
    enum: ['pending', 'completed', 'failed', 'refunded', 'partially_refunded'],
    default: 'pending'
  },
  paymentId: String,
  paymentDate: Date,

  // ===== RATING & FEEDBACK SYSTEM =====
  riderRating: {
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: false
    },
    comment: {
      type: String,
      maxlength: 500,
      trim: true
    },
    ratedAt: Date,
    isAnonymous: {
      type: Boolean,
      default: false
    },
    // Rating categories for detailed feedback
    categories: {
      driving: { type: Number, min: 1, max: 5 },
      cleanliness: { type: Number, min: 1, max: 5 },
      communication: { type: Number, min: 1, max: 5 },
      timeliness: { type: Number, min: 1, max: 5 }
    }
  },

  driverRating: {
    rating: {
      type: Number,
      min: 1,
      max: 5,
      required: false
    },
    comment: {
      type: String,
      maxlength: 500,
      trim: true
    },
    ratedAt: Date,
    isAnonymous: {
      type: Boolean,
      default: false
    }
  },

  // ===== COMPLAINTS & RECOMMENDATIONS =====
  complaints: [{
    submittedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true
    },
    type: {
      type: String,
      enum: ['driver_behavior', 'vehicle_condition', 'route_issue', 'billing', 'safety', 'other'],
      required: true
    },
    severity: {
      type: String,
      enum: ['low', 'medium', 'high', 'critical'],
      default: 'medium'
    },
    description: {
      type: String,
      maxlength: 1000,
      required: true,
      trim: true
    },
    recommendation: {
      type: String,
      maxlength: 500,
      trim: true
    },
    submittedAt: {
      type: Date,
      default: Date.now
    },
    status: {
      type: String,
      enum: ['pending', 'under_review', 'resolved', 'dismissed'],
      default: 'pending'
    },
    adminResponse: {
      type: String,
      maxlength: 1000,
      trim: true
    },
    respondedAt: Date,
    isPublic: {
      type: Boolean,
      default: false // Whether complaint is visible to other users
    }
  }],
  
  // ===== CANCELLATION PENALTIES =====
  cancellation: {
    cancelledBy: {
      type: String,
      enum: ['rider', 'driver', 'system', 'auto']
    },
    reason: String,
    timestamp: Date,
    penaltyApplied: { type: Boolean, default: false },
    penaltyAmount: { type: Number, default: 0 },
    penaltyRecipient: { 
      type: String, 
      enum: ['platform', 'driver', 'none'],
      default: 'none'
    },
    refundAmount: { type: Number, default: 0 } // Amount refunded to rider
  },
  
  // ===== SPECIAL REQUESTS =====
  specialRequests: {
    type: String,
    maxlength: 500
  },
  
  // ===== ROUTE TRACKING =====
  route: [{
    lat: Number,
    lng: Number,
    timestamp: Date
  }],
  
  // ===== REROUTE HISTORY =====
  rerouteHistory: [{
    previousPickup: {
      address: String,
      coordinates: {
        lat: Number,
        lng: Number
      }
    },
    previousDropoff: {
      address: String,
      coordinates: {
        lat: Number,
        lng: Number
      }
    },
    reroutedAt: Date,
    reroutedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    penaltyApplied: { type: Boolean, default: false },
    penaltyAmount: { type: Number, default: 0 }
  }],
  
  // ===== METADATA =====
  metadata: {
    riderIp: String,
    driverIp: String,
    appVersion: String,
    deviceType: String,
    lastUpdated: Date,
    rerouteCount: { type: Number, default: 0 },
    addressSource: { type: String, enum: ['provided', 'geocoded'], default: 'provided' },
    autoCancellationReason: String,
    walletBalanceAtBooking: Number, // Rider's balance when booking
    cancellationPenaltyProcessed: { type: Boolean, default: false }
  }
  
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// ===== INDEXES FOR PERFORMANCE =====
rideSchema.index({ rider: 1, status: 1 });
rideSchema.index({ driver: 1, status: 1 });
rideSchema.index({ status: 1, requestedAt: -1 });
rideSchema.index({ 'pickup.coordinates': '2dsphere' });
rideSchema.index({ 'dropoff.coordinates': '2dsphere' });
rideSchema.index({ isScheduled: 1, scheduledTime: 1 });
rideSchema.index({ status: 'scheduled', scheduledTime: 1 });
rideSchema.index({ status: 'pending', requestedAt: 1 });

// ===== VIRTUAL FIELDS =====
rideSchema.virtual('totalAmount').get(function() {
  return this.fare.totalFare + this.fare.tip;
});

rideSchema.virtual('isActive').get(function() {
  return ['pending', 'accepted', 'arriving', 'arrived', 'started'].includes(this.status);
});

rideSchema.virtual('isUpcoming').get(function() {
  return this.isScheduled && this.status === 'scheduled' && this.scheduledTime > new Date();
});

rideSchema.virtual('minutesUntilRide').get(function() {
  if (!this.isScheduled || !this.scheduledTime) return null;
  const now = new Date();
  const scheduled = new Date(this.scheduledTime);
  return Math.max(0, Math.floor((scheduled - now) / (1000 * 60)));
});

rideSchema.virtual('minutesWaiting').get(function() {
  if (this.status !== 'pending') return 0;
  const now = new Date();
  const requested = new Date(this.requestedAt);
  return Math.floor((now - requested) / (1000 * 60));
});

// ===== PRE-SAVE MIDDLEWARE =====
rideSchema.pre('save', async function(next) {
  // Generate unique ride ID if not exists
  if (!this.rideId) {
    this.rideId = `RIDE-${Date.now()}-${Math.random().toString(36).substr(2, 9).toUpperCase()}`;
  }
  
  // Set status to 'scheduled' for scheduled rides
  if (this.isScheduled && !this.status) {
    this.status = 'scheduled';
  }
  
  // Calculate driver earnings (80% of total fare)
  if (this.fare.totalFare) {
    const platformFeePercentage = 0.20;
    this.fare.platformFee = this.fare.totalFare * platformFeePercentage;
    this.fare.driverEarnings = this.fare.totalFare - this.fare.platformFee;
  }
  
  next();
});

// ===== STATIC METHODS =====

// Get ride statistics for a user
rideSchema.statics.getUserStats = async function(userId, role = 'rider') {
  const field = role === 'rider' ? 'rider' : 'driver';
  
  const stats = await this.aggregate([
    { $match: { [field]: mongoose.Types.ObjectId(userId) } },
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
        scheduledRides: {
          $sum: { $cond: [{ $eq: ['$status', 'scheduled'] }, 1, 0] }
        },
        expiredRides: {
          $sum: { $cond: [{ $eq: ['$status', 'expired'] }, 1, 0] }
        },
        totalEarnings: { $sum: '$fare.totalFare' },
        totalPenaltiesCollected: {
          $sum: {
            $cond: [
              { 
                $and: [
                  { $eq: ['$status', 'cancelled'] },
                  { $eq: ['$cancellation.penaltyRecipient', 'driver'] }
                ]
              },
              '$cancellation.penaltyAmount',
              0
            ]
          }
        },
        averageRating: { 
          $avg: role === 'rider' ? '$riderRating.rating' : '$driverRating.rating' 
        }
      }
    }
  ]);
  
  return stats[0] || {
    totalRides: 0,
    completedRides: 0,
    cancelledRides: 0,
    scheduledRides: 0,
    expiredRides: 0,
    totalEarnings: 0,
    totalPenaltiesCollected: 0,
    averageRating: 5.0
  };
};

// Get upcoming scheduled rides
rideSchema.statics.getUpcomingScheduledRides = async function(userId, role = 'rider') {
  const field = role === 'rider' ? 'rider' : 'driver';
  
  return this.find({
    [field]: userId,
    isScheduled: true,
    status: 'scheduled',
    scheduledTime: { $gt: new Date() }
  })
  .populate('rider', 'fullName phone rating wallet')
  .populate('driver', 'fullName phone rating driverInfo wallet')
  .sort({ scheduledTime: 1 });
};

// ✅ ENHANCED: Auto-cancel expired scheduled rides with penalty consideration
rideSchema.statics.autoCancelExpiredScheduledRides = async function() {
  const thirtyMinutesFromNow = new Date(Date.now() + 30 * 60 * 1000);
  
  const expiredRides = await this.find({
    isScheduled: true,
    status: 'scheduled',
    scheduledTime: { $lte: thirtyMinutesFromNow },
    driver: null
  }).populate('rider', 'wallet');
  
  for (const ride of expiredRides) {
    ride.status = 'expired';
    ride.expiredAt = new Date();
    
    // Check if this should incur a penalty (rider cancelled late)
    const now = new Date();
    const scheduledTime = new Date(ride.scheduledTime);
    const timeUntilRide = scheduledTime - now;
    const thirtyMinutes = 30 * 60 * 1000;
    
    if (timeUntilRide < thirtyMinutes) {
      // Late cancellation - will be processed by penalty service
      ride.cancellation = {
        cancelledBy: 'auto',
        reason: 'Late scheduled ride auto-cancellation (within 30 minutes)',
        timestamp: new Date(),
        penaltyApplied: false, // Will be processed separately
        penaltyAmount: 0,
        penaltyRecipient: 'none',
        refundAmount: ride.fare.totalFare
      };
      ride.metadata.autoCancellationReason = 'Scheduled ride expired within 30 minutes of scheduled time';
    } else {
      // Early cancellation - no penalty
      ride.cancellation = {
        cancelledBy: 'auto',
        reason: 'Scheduled ride auto-cancellation (no driver accepted)',
        timestamp: new Date(),
        penaltyApplied: false,
        penaltyAmount: 0,
        penaltyRecipient: 'none',
        refundAmount: ride.fare.totalFare
      };
      ride.metadata.autoCancellationReason = 'Scheduled ride expired without driver acceptance';
    }
    
    await ride.save();
    console.log(`✅ Auto-cancelled expired scheduled ride: ${ride.rideId}`);
  }
  
  return expiredRides.length;
};

// ✅ ENHANCED: Auto-cancel regular rides waiting too long
rideSchema.statics.autoCancelLongWaitingRides = async function() {
  const thirtyMinutesAgo = new Date(Date.now() - 30 * 60 * 1000);
  
  const longWaitingRides = await this.find({
    isScheduled: false,
    status: 'pending',
    requestedAt: { $lte: thirtyMinutesAgo },
    driver: null
  }).populate('rider', 'wallet');
  
  for (const ride of longWaitingRides) {
    ride.status = 'no_driver';
    ride.cancellation = {
      cancelledBy: 'auto',
      reason: 'No driver accepted the ride after 30 minutes of waiting',
      timestamp: new Date(),
      penaltyApplied: false,
      penaltyAmount: 0,
      penaltyRecipient: 'none',
      refundAmount: ride.fare.totalFare
    };
    ride.metadata.autoCancellationReason = 'Ride expired without driver acceptance';
    
    await ride.save();
    console.log(`✅ Auto-cancelled long waiting ride: ${ride.rideId}`);
  }
  
  return longWaitingRides.length;
};

// ===== INSTANCE METHODS =====

// Calculate fare based on distance and time
rideSchema.methods.calculateFare = function() {
  const BASE_FARE = 3.00;
  const PER_KM_RATE = 1.00;
  const PER_MINUTE_RATE = 0.10;
  
  const distanceCharge = this.distance * PER_KM_RATE;
  const timeCharge = this.estimatedDuration * PER_MINUTE_RATE;
  
  this.fare.baseFare = BASE_FARE;
  this.fare.distanceCharge = distanceCharge;
  this.fare.timeCharge = timeCharge;
  this.fare.originalEstimate = BASE_FARE + distanceCharge + timeCharge;
  this.fare.totalFare = this.fare.originalEstimate * this.fare.surgePricing;
  
  return this.fare.totalFare;
};

// ✅ ENHANCED: Comprehensive cancellation penalty system
rideSchema.methods.canBeCancelled = function(by = 'rider') {
  const now = new Date();
  
  // Check if ride is in a cancellable state
  const cancellableStatuses = ['pending', 'accepted', 'arriving', 'scheduled'];
  if (!cancellableStatuses.includes(this.status)) {
    return { 
      allowed: false, 
      reason: 'Ride cannot be cancelled at this stage',
      penalty: false,
      amount: 0,
      recipient: 'none'
    };
  }

  // ===== CANCELLATION PENALTY MATRIX =====
  
  // 1. SCHEDULED RIDES WITH DRIVER ASSIGNED (HIGHEST PENALTY)
  if (this.isScheduled && this.driver && this.status === 'accepted') {
    return { 
      allowed: true, 
      penalty: true, 
      amount: 8.00, 
      recipient: 'driver',
      reason: 'Driver compensation for scheduled ride cancellation'
    };
  }
  
  // 2. SCHEDULED RIDES - LATE CANCELLATION (WITHIN 30 MINUTES)
  if (this.isScheduled && this.status === 'scheduled') {
    const timeUntilRide = new Date(this.scheduledTime) - now;
    const thirtyMinutes = 30 * 60 * 1000;
    
    if (timeUntilRide < thirtyMinutes) {
      // If driver assigned but not yet accepted (rare case)
      if (this.driver) {
        return { 
          allowed: true, 
          penalty: true, 
          amount: 5.00, 
          recipient: 'driver',
          reason: 'Late cancellation of scheduled ride with driver assigned'
        };
      } else {
        // No driver assigned - penalty goes to platform
        return { 
          allowed: true, 
          penalty: true, 
          amount: 3.00, 
          recipient: 'platform',
          reason: 'Late cancellation of scheduled ride'
        };
      }
    }
    
    // Scheduled ride cancelled well in advance - no penalty
    return { 
      allowed: true, 
      penalty: false, 
      amount: 0, 
      recipient: 'none',
      reason: 'Scheduled ride cancelled well in advance'
    };
  }
  
  // 3. REGULAR RIDES WITH DRIVER ASSIGNED
  if (!this.isScheduled && this.driver && this.status === 'accepted') {
    return { 
      allowed: true, 
      penalty: true, 
      amount: 5.00, 
      recipient: 'driver',
      reason: 'Driver compensation for accepted ride cancellation'
    };
  }
  
  // 4. REGULAR RIDES - DRIVER ARRIVED AT PICKUP
  if (this.status === 'arrived' && by === 'rider') {
    return { 
      allowed: true, 
      penalty: true, 
      amount: 5.00, 
      recipient: 'driver',
      reason: 'Driver arrived at pickup location'
    };
  }
  
  // 5. REGULAR PENDING RIDES (NO DRIVER) - SMALL PENALTY TO PLATFORM
  if (!this.isScheduled && this.status === 'pending' && !this.driver) {
    const timeWaiting = now - new Date(this.requestedAt);
    const fiveMinutes = 5 * 60 * 1000;
    
    if (timeWaiting > fiveMinutes) {
      return { 
        allowed: true, 
        penalty: true, 
        amount: 2.00, 
        recipient: 'platform',
        reason: 'Cancellation after 5 minutes of driver search'
      };
    }
  }
  
  // 6. NO PENALTY CASES
  return { 
    allowed: true, 
    penalty: false, 
    amount: 0, 
    recipient: 'none',
    reason: 'No penalty - early cancellation'
  };
};

// ✅ NEW: Process cancellation penalty payment
rideSchema.methods.processCancellationPenalty = async function(cancellationInfo) {
  try {
    const User = mongoose.model('User');
    
    if (!cancellationInfo.penalty || cancellationInfo.amount === 0) {
      console.log(`ℹ️ No penalty to process for ride ${this.rideId}`);
      return { success: true, processed: false, amount: 0 };
    }

    // Get rider (who pays the penalty)
    const rider = await User.findById(this.rider);
    if (!rider) {
      throw new Error('Rider not found for penalty processing');
    }

    const penaltyAmount = cancellationInfo.amount;
    
    // Check if rider has sufficient balance for penalty
    if (rider.wallet.balance < penaltyAmount) {
      throw new Error(`Rider has insufficient balance for penalty. Needed: M${penaltyAmount}, Available: M${rider.wallet.balance}`);
    }

    let recipient = null;
    
    // Process penalty based on recipient
    if (cancellationInfo.recipient === 'driver' && this.driver) {
      // Penalty goes to driver
      recipient = await User.findById(this.driver);
      if (!recipient) {
        throw new Error('Driver recipient not found');
      }
      
      // Deduct from rider
      await rider.processPenaltyCharge(
        penaltyAmount,
        `Cancellation penalty - ${this.rideId}`,
        this._id
      );
      
      // Add to driver
      await recipient.processRideEarning(
        this._id,
        penaltyAmount,
        `Cancellation compensation - ${this.rideId}`
      );
      
      console.log(`✅ Cancellation penalty processed: M${penaltyAmount} from rider to driver for ride ${this.rideId}`);
      
    } else if (cancellationInfo.recipient === 'platform') {
      // Penalty goes to platform (simulated - just deduct from rider)
      await rider.processPenaltyCharge(
        penaltyAmount,
        `Platform cancellation fee - ${this.rideId}`,
        this._id
      );
      
      console.log(`✅ Platform cancellation fee processed: M${penaltyAmount} from rider for ride ${this.rideId}`);
    }

    // Update ride cancellation details
    this.cancellation.penaltyApplied = true;
    this.cancellation.penaltyAmount = penaltyAmount;
    this.cancellation.penaltyRecipient = cancellationInfo.recipient;
    this.cancellation.refundAmount = this.fare.totalFare - penaltyAmount;
    this.metadata.cancellationPenaltyProcessed = true;
    
    await this.save();
    
    return { 
      success: true, 
      processed: true, 
      amount: penaltyAmount,
      recipient: cancellationInfo.recipient,
      riderBalance: rider.wallet.balance
    };
    
  } catch (error) {
    console.error(`❌ Cancellation penalty processing failed for ride ${this.rideId}:`, error);
    
    // Mark penalty as failed but still allow cancellation
    this.cancellation.penaltyApplied = false;
    this.cancellation.penaltyAmount = 0;
    this.cancellation.penaltyRecipient = 'none';
    this.cancellation.refundAmount = this.fare.totalFare;
    this.metadata.cancellationPenaltyProcessed = false;
    
    await this.save();
    
    throw error;
  }
};

// ✅ NEW: Process full refund (no penalty cases)
rideSchema.methods.processFullRefund = async function() {
  try {
    const User = mongoose.model('User');
    const rider = await User.findById(this.rider);
    
    if (!rider) {
      throw new Error('Rider not found for refund processing');
    }

    // Only process refund if payment was completed
    if (this.paymentStatus === 'completed' && this.fare.totalFare > 0) {
      await rider.updateWalletBalance(this.fare.totalFare, 'refund');
      
      rider.addTransaction({
        type: 'refund',
        amount: this.fare.totalFare,
        description: `Ride cancellation refund - ${this.rideId}`,
        rideId: this._id,
        status: 'completed'
      });
      
      await rider.save();
      
      console.log(`✅ Full refund processed: M${this.fare.totalFare} to rider for ride ${this.rideId}`);
    }

    this.cancellation.refundAmount = this.fare.totalFare;
    await this.save();
    
    return { 
      success: true, 
      refundAmount: this.fare.totalFare,
      riderBalance: rider.wallet.balance
    };
    
  } catch (error) {
    console.error(`❌ Refund processing failed for ride ${this.rideId}:`, error);
    throw error;
  }
};

// Update ride status with timestamp
rideSchema.methods.updateStatus = async function(newStatus) {
  this.status = newStatus;

  const timestampMap = {
    accepted: 'acceptedAt',
    arrived: 'arrivedAt',
    started: 'startedAt',
    completed: 'completedAt',
    cancelled: 'cancelledAt',
    expired: 'expiredAt'
  };

  if (timestampMap[newStatus]) {
    this[timestampMap[newStatus]] = Date.now();
  }

  // ✅ ADD: Collect platform fees when ride is completed
  if (newStatus === 'completed' && this.status !== 'completed') {
    await this.collectPlatformFees();
  }

  await this.save();
  return this;
};

// ✅ NEW: Collect platform fees for completed rides
rideSchema.methods.collectPlatformFees = async function() {
  try {
    const User = mongoose.model('User');

    // Find admin user (assuming there's only one admin for simplicity)
    const admin = await User.findOne({ role: 'admin', accountStatus: 'active' });

    if (!admin) {
      console.log('⚠️ No active admin found for platform fee collection');
      return;
    }

    // Calculate platform fee (20% of total fare)
    const platformFee = this.fare.totalFare * 0.20;

    if (platformFee > 0) {
      // Add platform fee to admin account
      await admin.addPlatformFee(
        platformFee,
        `Ride ${this.rideId} completion`,
        this._id
      );

      console.log(`💰 Platform fee collected: M${platformFee.toFixed(2)} from ride ${this.rideId}`);

      // Update ride to mark fees collected
      this.fare.platformFee = platformFee;
      await this.save();
    }

  } catch (error) {
    console.error('❌ Platform fee collection error:', error);
    // Don't throw error - ride completion should still succeed
  }
};

// Calculate reroute penalty
rideSchema.methods.calculateReroutePenalty = function() {
  const REROUTE_PENALTY_PERCENTAGE = 0.05;
  return this.fare.originalEstimate * REROUTE_PENALTY_PERCENTAGE;
};

// Check if ride is about to expire
rideSchema.methods.isAboutToExpire = function() {
  if (this.isScheduled && this.status === 'scheduled') {
    const timeUntilRide = this.scheduledTime - new Date();
    return timeUntilRide <= (45 * 60 * 1000); // 45 minutes before scheduled time
  }
  
  if (this.status === 'pending' && !this.isScheduled) {
    const timeWaiting = Date.now() - new Date(this.requestedAt).getTime();
    return timeWaiting > (8 * 60 * 1000); // After 8 minutes of waiting
  }
  
  return false;
};

// ✅ NEW: Add payment transaction record
rideSchema.methods.addPaymentTransaction = function(transactionData) {
  if (!this.paymentTransactions) {
    this.paymentTransactions = [];
  }
  
  this.paymentTransactions.push({
    ...transactionData,
    transactionId: `TXN-${Date.now()}-${Math.random().toString(36).substr(2, 9)}`,
    timestamp: new Date()
  });
};

module.exports = mongoose.model('Ride', rideSchema);