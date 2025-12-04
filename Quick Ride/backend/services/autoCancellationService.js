// services/autoCancellationService.js - FIXED WITH CONNECTION CHECK
const Ride = require('../models/Ride');
const User = require('../models/User');
const mongoose = require('mongoose');

let isDatabaseConnected = false;

// Listen for database connection events
mongoose.connection.on('connected', () => {
  console.log('✅ Database connected - auto-cancellation service ready');
  isDatabaseConnected = true;
});

mongoose.connection.on('disconnected', () => {
  console.log('⚠️ Database disconnected - pausing auto-cancellation service');
  isDatabaseConnected = false;
});

const runAutoCancellation = async () => {
  try {
    // ✅ CHECK: Only run if database is connected
    if (!isDatabaseConnected) {
      console.log('⏸️ Auto-cancellation skipped: Database not connected');
      return { expiredScheduled: 0, longWaiting: 0 };
    }

    console.log('🔄 Running auto-cancellation service...');
    
    const expiredScheduled = await Ride.autoCancelExpiredScheduledRides();
    const longWaiting = await Ride.autoCancelLongWaitingRides();
    
    console.log(`✅ Auto-cancellation completed: ${expiredScheduled} scheduled rides, ${longWaiting} regular rides`);
    
    return { expiredScheduled, longWaiting };
  } catch (error) {
    console.error('❌ Auto-cancellation service error:', error);
    return { expiredScheduled: 0, longWaiting: 0 };
  }
};

const processAutoCancellationPenalties = async () => {
  try {
    // ✅ CHECK: Only run if database is connected
    if (!isDatabaseConnected) {
      console.log('⏸️ Penalty processing skipped: Database not connected');
      return 0;
    }

    console.log('💰 Processing auto-cancellation penalties...');
    
    const fiveMinutesAgo = new Date(Date.now() - 5 * 60 * 1000);
    
    const autoCancelledRides = await Ride.find({
      'cancellation.cancelledBy': 'auto',
      'cancellation.timestamp': { $gte: fiveMinutesAgo },
      'metadata.cancellationPenaltyProcessed': { $ne: true }
    }).populate('rider', 'wallet');
    
    let processedCount = 0;
    
    for (const ride of autoCancelledRides) {
      try {
        if (ride.isScheduled) {
          const scheduledTime = new Date(ride.scheduledTime);
          const cancellationTime = new Date(ride.cancellation.timestamp);
          const timeUntilRide = scheduledTime - cancellationTime;
          const thirtyMinutes = 30 * 60 * 1000;
          
          if (timeUntilRide < thirtyMinutes) {
            const penaltyAmount = 3.00;
            const rider = await User.findById(ride.rider._id);
            
            if (rider && rider.wallet.balance >= penaltyAmount) {
              await rider.processPayment(
                penaltyAmount,
                `Late scheduled ride auto-cancellation penalty - ${ride.rideId}`,
                'cancellation_fee'
              );
              
              ride.cancellation.penaltyApplied = true;
              ride.cancellation.penaltyAmount = penaltyAmount;
              ride.cancellation.penaltyRecipient = 'platform';
              ride.cancellation.refundAmount = ride.fare.totalFare - penaltyAmount;
              ride.metadata.cancellationPenaltyProcessed = true;
              
              console.log(`✅ Auto-cancellation penalty: M${penaltyAmount} from rider for late scheduled ride ${ride.rideId}`);
            }
          } else {
            ride.cancellation.refundAmount = ride.fare.totalFare;
            ride.metadata.cancellationPenaltyProcessed = true;
          }
        } else {
          ride.cancellation.refundAmount = ride.fare.totalFare;
          ride.metadata.cancellationPenaltyProcessed = true;
        }
        
        await ride.save();
        processedCount++;
        
      } catch (rideError) {
        console.error(`❌ Failed to process penalty for auto-cancelled ride ${ride.rideId}:`, rideError);
      }
    }
    
    console.log(`💰 Auto-cancellation penalties processed: ${processedCount} rides`);
    return processedCount;
    
  } catch (error) {
    console.error('❌ Auto-cancellation penalty processing error:', error);
    return 0;
  }
};

// ✅ FIXED: Wait for database connection before starting intervals
const initializeAutoCancellationService = () => {
  console.log('🔄 Initializing auto-cancellation service...');
  
  // Wait 10 seconds after startup to ensure database is connected
  setTimeout(() => {
    // Run auto-cancellation every 5 minutes
    setInterval(runAutoCancellation, 5 * 60 * 1000);
    
    // Run penalty processing every 10 minutes  
    setInterval(processAutoCancellationPenalties, 10 * 60 * 1000);
    
    // Run initial checks after a delay
    setTimeout(runAutoCancellation, 15 * 1000);
    setTimeout(processAutoCancellationPenalties, 30 * 1000);
    
    console.log('✅ Auto-cancellation service started');
  }, 10 * 1000);
};

module.exports = { 
  runAutoCancellation, 
  processAutoCancellationPenalties,
  initializeAutoCancellationService // ✅ NEW: Export initialization function
};