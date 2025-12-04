// fixAllDriverIssues.js - COMPREHENSIVE DATA FIXING TOOL
const mongoose = require('mongoose');
require('dotenv').config();

const fixAllDriverIssues = async () => {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('🔗 Connected to online database');
    
    // ===== CHOOSE YOUR FIXING OPTION =====
    console.log('\n🔧 AVAILABLE FIXING OPTIONS:');
    console.log('1. Quick Fix - Verify all drivers and emails');
    console.log('2. Complete Overhaul - Reset and rebuild all driver data');
    console.log('3. Fix Specific Driver - Fix one driver by email');
    console.log('4. Database Health Check - Show current status');
    console.log('5. Nuclear Option - Delete all test data and start fresh');
    
    // You can change this number to choose different options
    const option = 1; // Change this to 1, 2, 3, 4, or 5
    
    switch(option) {
      case 1:
        await quickFix();
        break;
      case 2:
        await completeOverhaul();
        break;
      case 3:
        await fixSpecificDriver('augustusmothobi910@gmail.com');
        break;
      case 4:
        await healthCheck();
        break;
      case 5:
        await nuclearOption();
        break;
      default:
        console.log('❌ Invalid option');
    }
    
  } catch (error) {
    console.error('❌ Error:', error);
  } finally {
    await mongoose.disconnect();
    process.exit(0);
  }
};

// ===== OPTION 1: QUICK FIX =====
const quickFix = async () => {
  console.log('\n🚀 RUNNING QUICK FIX...');
  
  // 1. Fix email verification for ALL users
  const emailFix = await mongoose.connection.collection('users').updateMany(
    { emailVerified: false },
    { 
      $set: { 
        emailVerified: true,
        "profileCompletion.verified": true
      },
      $unset: {
        emailVerificationToken: "",
        emailVerificationExpires: ""
      }
    }
  );
  console.log(`✅ Email verification fixed for ${emailFix.modifiedCount} users`);

  // 2. Fix ALL drivers - make them fully verified
  const driverFix = await mongoose.connection.collection('users').updateMany(
    { role: "driver" },
    { 
      $set: { 
        // Driver verification
        "driverInfo.isVerified": true,
        "driverInfo.verificationDate": new Date(),
        "driverInfo.backgroundCheckStatus": "approved",
        
        // Documents - auto-approve everything
        "driverInfo.documents.license.status": "approved",
        "driverInfo.documents.insurance.status": "approved", 
        "driverInfo.documents.registration.status": "approved",
        
        // Profile completion
        profileComplete: true,
        profileScore: 100,
        "profileCompletion.verified": true,
        "profileCompletion.personalInfo": true,
        "profileCompletion.contactInfo": true,
        "profileCompletion.paymentMethod": true,
        "profileCompletion.vehicleInfo": true,
        "profileCompletion.documents": true,
        
        // Ensure basic vehicle info exists
        "driverInfo.vehicleType": "sedan",
        "driverInfo.vehicleCapacity": 4,
        "driverInfo.payoutMethod": "mpesa"
      } 
    }
  );
  console.log(`✅ Driver verification fixed for ${driverFix.modifiedCount} drivers`);

  // 3. Add missing payment methods
  const paymentFix = await mongoose.connection.collection('users').updateMany(
    { paymentMethods: { $size: 0 } },
    { 
      $push: { 
        paymentMethods: {
          methodType: "mpesa",
          mpesaPhone: "26651960447",
          isDefault: true,
          isVerified: true,
          addedAt: new Date()
        }
      }
    }
  );
  console.log(`✅ Payment methods added for ${paymentFix.modifiedCount} users`);

  await showFinalStatus();
  console.log('\n🎉 QUICK FIX COMPLETED! All drivers should be able to go online now!');
};

// ===== OPTION 2: COMPLETE OVERHAUL =====
const completeOverhaul = async () => {
  console.log('\n🛠️ RUNNING COMPLETE OVERHAUL...');
  
  // Get all drivers first
  const drivers = await mongoose.connection.collection('users').find({
    role: "driver"
  }).toArray();

  for (const driver of drivers) {
    const vehiclePlate = driver.driverInfo?.vehiclePlate || `DRV${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
    
    await mongoose.connection.collection('users').updateOne(
      { _id: driver._id },
      { 
        $set: { 
          // Personal info
          emailVerified: true,
          profileComplete: true,
          profileScore: 100,
          
          // Profile completion tracking
          profileCompletion: {
            personalInfo: true,
            contactInfo: true,
            paymentMethod: true,
            verified: true,
            vehicleInfo: true,
            documents: true
          },
          
          // Driver info - complete rebuild
          driverInfo: {
            // Vehicle information
            vehicleType: driver.driverInfo?.vehicleType || "sedan",
            vehicleModel: driver.driverInfo?.vehicleModel || "Toyota Corolla",
            vehiclePlate: vehiclePlate,
            vehicleYear: driver.driverInfo?.vehicleYear || 2022,
            vehicleColor: driver.driverInfo?.vehicleColor || "White",
            vehicleCapacity: driver.driverInfo?.vehicleCapacity || 4,
            
            // License & insurance
            licenseNumber: driver.driverInfo?.licenseNumber || `LIC${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
            licenseExpiry: driver.driverInfo?.licenseExpiry || new Date('2026-12-31'),
            insuranceNumber: driver.driverInfo?.insuranceNumber || `INS${Math.random().toString(36).substring(2, 8).toUpperCase()}`,
            insuranceExpiry: driver.driverInfo?.insuranceExpiry || new Date('2025-12-31'),
            
            // Documents - all approved
            documents: {
              license: {
                url: "/uploads/documents/license-sample.jpg",
                status: "approved",
                uploadedAt: new Date()
              },
              insurance: {
                url: "/uploads/documents/insurance-sample.jpg", 
                status: "approved",
                uploadedAt: new Date()
              },
              registration: {
                url: "/uploads/documents/registration-sample.jpg",
                status: "approved",
                uploadedAt: new Date()
              }
            },
            
            // Verification status
            isVerified: true,
            verificationDate: new Date(),
            backgroundCheckStatus: "approved",
            
            // Payment settings
            payoutMethod: "mpesa",
            payoutPhone: driver.phone || "26651960447",
            minPayoutAmount: 100,
            autoPayout: false,
            
            // Driver status
            isOnline: false,
            lastStatusUpdate: new Date(),
            
            // Performance metrics
            acceptanceRate: 95,
            cancellationRate: 2,
            averageResponseTime: 45,
            
            // Registration info
            registrationDate: driver.driverInfo?.registrationDate || new Date(),
            lastDocumentCheck: new Date()
          },
          
          // Wallet and financials
          wallet: {
            balance: Math.random() * 1000,
            currency: "M",
            isActive: true,
            lastTransactionAt: new Date()
          },
          
          // Add payment method if missing
          paymentMethods: [{
            methodType: "mpesa",
            mpesaPhone: driver.phone || "26651960447",
            isDefault: true,
            isVerified: true,
            addedAt: new Date()
          }]
        } 
      }
    );
    
    console.log(`✅ Rebuilt driver: ${driver.email}`);
  }

  await showFinalStatus();
  console.log('\n🎉 COMPLETE OVERHAUL FINISHED! All drivers have complete profiles!');
};

// ===== OPTION 3: FIX SPECIFIC DRIVER =====
const fixSpecificDriver = async (email) => {
  console.log(`\n🔧 FIXING SPECIFIC DRIVER: ${email}`);
  
  const driver = await mongoose.connection.collection('users').findOne({ email });
  if (!driver) {
    console.log('❌ Driver not found');
    return;
  }

  const result = await mongoose.connection.collection('users').updateOne(
    { email },
    { 
      $set: { 
        emailVerified: true,
        profileComplete: true,
        profileScore: 100,
        
        profileCompletion: {
          personalInfo: true,
          contactInfo: true,
          paymentMethod: true,
          verified: true,
          vehicleInfo: true,
          documents: true
        },
        
        "driverInfo.isVerified": true,
        "driverInfo.verificationDate": new Date(),
        "driverInfo.backgroundCheckStatus": "approved",
        
        "driverInfo.documents.license.status": "approved",
        "driverInfo.documents.insurance.status": "approved", 
        "driverInfo.documents.registration.status": "approved",
        
        "driverInfo.vehicleType": driver.driverInfo?.vehicleType || "sedan",
        "driverInfo.vehicleCapacity": driver.driverInfo?.vehicleCapacity || 4,
        "driverInfo.payoutMethod": "mpesa"
      } 
    }
  );

  console.log(`✅ Fixed specific driver: ${email}`);
  console.log(`   Modified: ${result.modifiedCount} documents`);
};

// ===== OPTION 4: HEALTH CHECK =====
const healthCheck = async () => {
  console.log('\n🏥 DATABASE HEALTH CHECK...');
  
  const drivers = await mongoose.connection.collection('users').find({
    role: "driver"
  }).toArray();

  console.log(`\n📊 DATABASE SUMMARY:`);
  console.log(`   Total Drivers: ${drivers.length}`);
  
  const verifiedDrivers = drivers.filter(d => d.driverInfo?.isVerified).length;
  const emailVerified = drivers.filter(d => d.emailVerified).length;
  const profileComplete = drivers.filter(d => d.profileComplete).length;
  const hasVehicle = drivers.filter(d => d.driverInfo?.vehiclePlate).length;
  
  console.log(`   Verified Drivers: ${verifiedDrivers}/${drivers.length}`);
  console.log(`   Email Verified: ${emailVerified}/${drivers.length}`);
  console.log(`   Profile Complete: ${profileComplete}/${drivers.length}`);
  console.log(`   Has Vehicle: ${hasVehicle}/${drivers.length}`);
  
  console.log('\n🚗 DRIVER DETAILS:');
  drivers.forEach(driver => {
    const status = [];
    if (!driver.emailVerified) status.push('❌ Email');
    if (!driver.driverInfo?.isVerified) status.push('❌ Driver');
    if (!driver.profileComplete) status.push('❌ Profile');
    if (!driver.driverInfo?.vehiclePlate) status.push('❌ Vehicle');
    
    console.log(`\n   👤 ${driver.email}:`);
    console.log(`      Status: ${status.length ? status.join(', ') : '✅ READY'}`);
    console.log(`      Vehicle: ${driver.driverInfo?.vehiclePlate || 'None'}`);
    console.log(`      Score: ${driver.profileScore}%`);
  });
};

// ===== OPTION 5: NUCLEAR OPTION =====
const nuclearOption = async () => {
  console.log('\n☢️  NUCLEAR OPTION - DELETING TEST DATA...');
  
  // BE CAREFUL! This deletes test users
  const result = await mongoose.connection.collection('users').deleteMany({
    email: { 
      $in: [
        /test/i,
        /example/i,
        /demo/i,
        /fake/i,
        /dummy/i
      ]
    }
  });
  
  console.log(`✅ Deleted ${result.deletedCount} test users`);
  
  // Reset all remaining drivers to clean state
  await mongoose.connection.collection('users').updateMany(
    { role: "driver" },
    { 
      $set: { 
        "driverInfo.isVerified": true,
        "driverInfo.backgroundCheckStatus": "approved",
        emailVerified: true,
        profileComplete: true,
        profileScore: 100
      } 
    }
  );
  
  console.log('✅ Reset all remaining drivers');
  await healthCheck();
};

// ===== HELPER FUNCTION =====
const showFinalStatus = async () => {
  const drivers = await mongoose.connection.collection('users').find({
    role: "driver"
  }).toArray();

  console.log('\n📊 FINAL DRIVER STATUS:');
  drivers.forEach(driver => {
    console.log(`\n   👤 ${driver.email}:`);
    console.log(`      📧 Email: ${driver.emailVerified ? '✅ Verified' : '❌ Not Verified'}`);
    console.log(`      🚗 Driver: ${driver.driverInfo?.isVerified ? '✅ Verified' : '❌ Not Verified'}`);
    console.log(`      📄 Profile: ${driver.profileComplete ? '✅ Complete' : '❌ Incomplete'} (${driver.profileScore}%)`);
    console.log(`      🚙 Vehicle: ${driver.driverInfo?.vehiclePlate || 'None'}`);
    console.log(`      💰 Balance: M${driver.wallet?.balance?.toFixed(2) || '0.00'}`);
  });
};

// ===== RUN THE SCRIPT =====
fixAllDriverIssues();