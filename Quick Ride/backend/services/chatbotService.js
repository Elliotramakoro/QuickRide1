// services/chatbotService.js - AI POWERED CHATBOT FOR QUICK RIDE
const Ride = require('../models/Ride');
const User = require('../models/User');
const fs = require('fs').promises;
const path = require('path');

class ChatbotService {
  constructor() {
    this.knowledgeBase = {};
    this.loadKnowledgeBase();
  }

  async loadKnowledgeBase() {
    try {
      // Load pre-defined knowledge base
      this.knowledgeBase = {
        // Ride-related questions
        ride: {
          booking: "To book a ride, open the app, set your pickup location, enter destination, and confirm your ride. You can choose between Economy, Premium, or Pool options.",
          pricing: "Our pricing is dynamic and based on distance, time, demand, and traffic conditions. You can see the fare estimate before booking.",
          cancellation: "You can cancel a ride within 2 minutes of booking for free. After that, a cancellation fee may apply.",
          tracking: "Track your ride in real-time through the app. You'll see the driver's location and ETA.",
          payment: "We accept wallet payments, M-Pesa, and cash. Wallet payments are processed instantly."
        },

        // Driver-related questions
        driver: {
          earnings: "Driver earnings depend on rides completed, distance, time, and surge pricing. Check your dashboard for daily/weekly earnings.",
          requirements: "Drivers need a valid license, registered vehicle, and clean criminal record. Complete our verification process.",
          online: "Go online in the driver app to start receiving ride requests. You can set your availability schedule.",
          ratings: "Maintain a 4.5+ rating by providing excellent service. Ratings affect your ride matching priority.",
          support: "Contact support through the driver app for technical issues or account questions."
        },

        // Safety and policies
        safety: {
          emergency: "Use the emergency button in the app if you feel unsafe. Your location will be shared with emergency services.",
          reporting: "Report issues through the app's help section. We investigate all safety concerns.",
          verification: "All users undergo background verification. Drivers are checked for criminal records.",
          insurance: "All rides are covered by our comprehensive insurance policy during the trip."
        },

        // Technical support
        technical: {
          login: "Forgot password? Use the reset password link on the login page.",
          updates: "Keep your app updated for the best experience and latest features.",
          location: "Enable location services for accurate pickup and navigation.",
          notifications: "Check your device settings to ensure ride notifications are enabled."
        },

        // General knowledge
        general: {
          lesotho: "Lesotho is a beautiful landlocked country in Southern Africa, known for its mountains and traditional culture.",
          weather: "Lesotho has a temperate climate with warm summers and cold winters. Check local weather for current conditions.",
          currency: "The official currency is the Lesotho Loti (LSL), pegged 1:1 with South African Rand.",
          language: "Official languages are Sesotho and English. Many people speak both fluently."
        }
      };

      console.log('✅ Chatbot knowledge base loaded');
    } catch (error) {
      console.error('❌ Failed to load chatbot knowledge base:', error);
    }
  }

  async processQuery(query, userId, userType = 'rider') {
    try {
      const query_lower = query.toLowerCase().trim();

      // Analyze query intent
      const intent = this.analyzeIntent(query_lower);
      const entities = this.extractEntities(query_lower);

      let response = '';
      let confidence = 0;
      let data = null;

      // Handle different types of queries
      switch (intent) {
        case 'ride_status':
          response = await this.handleRideStatusQuery(userId, userType);
          confidence = 0.9;
          break;

        case 'earnings':
          if (userType === 'driver') {
            response = await this.handleEarningsQuery(userId);
            confidence = 0.95;
          } else {
            response = "As a rider, you can check your ride history and payment details in your dashboard.";
            confidence = 0.8;
          }
          break;

        case 'booking_help':
          response = this.knowledgeBase.ride.booking;
          confidence = 0.9;
          break;

        case 'pricing':
          response = this.knowledgeBase.ride.pricing;
          confidence = 0.85;
          break;

        case 'safety':
          response = this.getSafetyResponse(query_lower);
          confidence = 0.9;
          break;

        case 'technical':
          response = this.getTechnicalResponse(query_lower);
          confidence = 0.8;
          break;

        case 'driver_help':
          if (userType === 'driver') {
            response = this.getDriverResponse(query_lower);
            confidence = 0.9;
          } else {
            response = "Driver-specific questions should be asked by drivers in their app.";
            confidence = 0.7;
          }
          break;

        case 'general':
          response = this.getGeneralResponse(query_lower);
          confidence = response ? 0.8 : 0.3;
          break;

        case 'data_query':
          const result = await this.handleDataQuery(query_lower, userId, userType);
          response = result.response;
          data = result.data;
          confidence = result.confidence;
          break;

        default:
          response = "I'm not sure about that. Could you please rephrase your question or check our help section?";
          confidence = 0.2;
      }

      // If confidence is low, try fallback responses
      if (confidence < 0.5) {
        response = await this.generateFallbackResponse(query_lower, userId, userType);
      }

      return {
        response,
        confidence,
        intent,
        entities,
        data,
        timestamp: new Date()
      };

    } catch (error) {
      console.error('Chatbot query processing error:', error);
      return {
        response: "I'm experiencing technical difficulties. Please try again later or contact support.",
        confidence: 0,
        intent: 'error',
        entities: [],
        timestamp: new Date()
      };
    }
  }

  analyzeIntent(query) {
    // Ride-related queries
    if (query.includes('ride') || query.includes('trip') || query.includes('pickup') || query.includes('destination')) {
      if (query.includes('status') || query.includes('where') || query.includes('location')) {
        return 'ride_status';
      }
      if (query.includes('book') || query.includes('how to') || query.includes('create')) {
        return 'booking_help';
      }
      return 'ride_general';
    }

    // Earnings queries
    if (query.includes('earn') || query.includes('money') || query.includes('income') || query.includes('payment') || query.includes('balance')) {
      return 'earnings';
    }

    // Safety queries
    if (query.includes('safe') || query.includes('emergency') || query.includes('danger') || query.includes('report')) {
      return 'safety';
    }

    // Technical queries
    if (query.includes('login') || query.includes('password') || query.includes('app') || query.includes('update') || query.includes('location')) {
      return 'technical';
    }

    // Driver-specific queries
    if (query.includes('driver') || query.includes('online') || query.includes('rating') || query.includes('vehicle')) {
      return 'driver_help';
    }

    // Pricing queries
    if (query.includes('price') || query.includes('cost') || query.includes('fare') || query.includes('expensive')) {
      return 'pricing';
    }

    // Data queries (statistics, history, etc.)
    if (query.includes('how many') || query.includes('total') || query.includes('average') || query.includes('history') || query.includes('stats')) {
      return 'data_query';
    }

    // General knowledge
    if (query.includes('lesotho') || query.includes('weather') || query.includes('currency') || query.includes('language')) {
      return 'general';
    }

    return 'unknown';
  }

  extractEntities(query) {
    const entities = [];

    // Extract dates
    const datePatterns = [
      /\b(today|tomorrow|yesterday)\b/gi,
      /\b(monday|tuesday|wednesday|thursday|friday|saturday|sunday)\b/gi,
      /\b(january|february|march|april|may|june|july|august|september|october|november|december)\b/gi
    ];

    datePatterns.forEach(pattern => {
      const matches = query.match(pattern);
      if (matches) {
        entities.push(...matches.map(match => ({ type: 'date', value: match.toLowerCase() })));
      }
    });

    // Extract numbers
    const numberMatches = query.match(/\b\d+(\.\d+)?\b/g);
    if (numberMatches) {
      entities.push(...numberMatches.map(match => ({ type: 'number', value: parseFloat(match) })));
    }

    // Extract locations (basic)
    const locationMatches = query.match(/\b(maseru|leribe|maputsoe|quthing|mohale|mafeteng|thaba-tseka|butha-buthe)\b/gi);
    if (locationMatches) {
      entities.push(...locationMatches.map(match => ({ type: 'location', value: match })));
    }

    return entities;
  }

  async handleRideStatusQuery(userId, userType) {
    try {
      let rides;

      if (userType === 'rider') {
        rides = await Ride.find({
          rider: userId,
          status: { $in: ['accepted', 'in_progress'] }
        }).sort({ createdAt: -1 }).limit(1);
      } else {
        rides = await Ride.find({
          driver: userId,
          status: { $in: ['accepted', 'in_progress'] }
        }).sort({ createdAt: -1 }).limit(1);
      }

      if (rides.length === 0) {
        return userType === 'rider'
          ? "You don't have any active rides right now. Would you like help booking a ride?"
          : "You don't have any active rides right now. You can go online to start accepting rides.";
      }

      const ride = rides[0];
      const statusMessages = {
        rider: {
          accepted: `Your ride has been accepted! Driver ${ride.driverInfo?.name || 'is'} on the way. Estimated pickup in ${ride.estimatedPickupTime || 'a few minutes'}.`,
          in_progress: `You're currently on a ride to ${ride.dropoffLocation?.address || 'your destination'}. The trip should take about ${Math.round(ride.estimatedDuration / 60) || '15-20'} minutes.`
        },
        driver: {
          accepted: `You have an accepted ride. Head to ${ride.pickupLocation?.address || 'the pickup location'} to pick up ${ride.riderInfo?.name || 'your passenger'}.`,
          in_progress: `You're currently driving ${ride.riderInfo?.name || 'your passenger'} to ${ride.dropoffLocation?.address || 'the destination'}.`
        }
      };

      return statusMessages[userType][ride.status] || "Your ride is in progress.";

    } catch (error) {
      console.error('Ride status query error:', error);
      return "I couldn't check your ride status right now. Please check your dashboard.";
    }
  }

  async handleEarningsQuery(userId) {
    try {
      const driver = await User.findById(userId);
      if (!driver) return "I couldn't find your account information.";

      const recentRides = await Ride.find({
        driver: userId,
        status: 'completed',
        createdAt: { $gte: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000) } // Last 30 days
      });

      const totalEarnings = recentRides.reduce((sum, ride) => sum + (ride.fare?.driverEarnings || 0), 0);
      const completedRides = recentRides.length;
      const averagePerRide = completedRides > 0 ? totalEarnings / completedRides : 0;

      return `In the last 30 days, you've completed ${completedRides} rides earning a total of M${totalEarnings.toFixed(2)}. Your average earnings per ride is M${averagePerRide.toFixed(2)}. Your current wallet balance is M${(driver.wallet?.balance || 0).toFixed(2)}.`;

    } catch (error) {
      console.error('Earnings query error:', error);
      return "I couldn't retrieve your earnings information. Please check your driver dashboard.";
    }
  }

  getSafetyResponse(query) {
    if (query.includes('emergency')) return this.knowledgeBase.safety.emergency;
    if (query.includes('report')) return this.knowledgeBase.safety.reporting;
    if (query.includes('verification') || query.includes('background')) return this.knowledgeBase.safety.verification;
    if (query.includes('insurance')) return this.knowledgeBase.safety.insurance;

    return this.knowledgeBase.safety.emergency; // Default safety response
  }

  getTechnicalResponse(query) {
    if (query.includes('login') || query.includes('password')) return this.knowledgeBase.technical.login;
    if (query.includes('update') || query.includes('version')) return this.knowledgeBase.technical.updates;
    if (query.includes('location') || query.includes('gps')) return this.knowledgeBase.technical.location;
    if (query.includes('notification')) return this.knowledgeBase.technical.notifications;

    return "For technical issues, try restarting the app or contact our support team.";
  }

  getDriverResponse(query) {
    if (query.includes('earn') || query.includes('money')) return this.knowledgeBase.driver.earnings;
    if (query.includes('requirement') || query.includes('document')) return this.knowledgeBase.driver.requirements;
    if (query.includes('online') || query.includes('available')) return this.knowledgeBase.driver.online;
    if (query.includes('rating') || query.includes('review')) return this.knowledgeBase.driver.ratings;
    if (query.includes('support') || query.includes('help')) return this.knowledgeBase.driver.support;

    return this.knowledgeBase.driver.online; // Default driver response
  }

  getGeneralResponse(query) {
    if (query.includes('lesotho')) return this.knowledgeBase.general.lesotho;
    if (query.includes('weather')) return this.knowledgeBase.general.weather;
    if (query.includes('currency') || query.includes('loti') || query.includes('rand')) return this.knowledgeBase.general.currency;
    if (query.includes('language')) return this.knowledgeBase.general.language;

    return null; // No general knowledge match
  }

  async handleDataQuery(query, userId, userType) {
    try {
      let response = "";
      let data = null;

      if (query.includes('how many rides') || query.includes('total rides')) {
        const totalRides = await Ride.countDocuments({
          [userType]: userId,
          status: 'completed'
        });
        response = `You've completed ${totalRides} rides total.`;
        data = { totalRides };
      }

      else if (query.includes('average') && query.includes('rating')) {
        const user = await User.findById(userId);
        const avgRating = userType === 'driver' ? user.ratings?.driverRating : user.ratings?.userRating;
        response = `Your average rating is ${avgRating?.toFixed(1) || '5.0'} stars.`;
        data = { averageRating: avgRating };
      }

      else if (query.includes('most') && query.includes('destination')) {
        const rides = await Ride.find({
          [userType]: userId,
          status: 'completed'
        }).select('dropoffLocation.address');

        const destinations = {};
        rides.forEach(ride => {
          const dest = ride.dropoffLocation?.address;
          if (dest) destinations[dest] = (destinations[dest] || 0) + 1;
        });

        const mostCommon = Object.entries(destinations).sort((a, b) => b[1] - a[1])[0];
        if (mostCommon) {
          response = `Your most frequent destination is ${mostCommon[0]} (${mostCommon[1]} rides).`;
          data = { mostFrequentDestination: mostCommon[0], count: mostCommon[1] };
        }
      }

      return {
        response: response || "I don't have specific data for that query. Try asking about your rides, ratings, or earnings.",
        data,
        confidence: response ? 0.8 : 0.3
      };

    } catch (error) {
      console.error('Data query error:', error);
      return {
        response: "I couldn't retrieve that information. Please try again or check your dashboard.",
        data: null,
        confidence: 0.1
      };
    }
  }

  async generateFallbackResponse(query, userId, userType) {
    // Try to find keywords in our knowledge base
    const keywords = query.split(' ').filter(word => word.length > 2);

    for (const category of Object.values(this.knowledgeBase)) {
      for (const [key, value] of Object.entries(category)) {
        const matches = keywords.filter(keyword =>
          key.includes(keyword) || value.toLowerCase().includes(keyword.toLowerCase())
        );
        if (matches.length > 0) {
          return value;
        }
      }
    }

    // If no matches found, provide helpful fallback
    const fallbacks = [
      "I'm still learning! For detailed information, please check your dashboard or contact support.",
      "That's an interesting question. I recommend checking our help section or contacting customer support.",
      "I don't have information about that specific topic. Is there something about rides, payments, or safety I can help with?",
      "I'm here to help with ride-related questions. For other topics, you might want to check external sources."
    ];

    return fallbacks[Math.floor(Math.random() * fallbacks.length)];
  }

  // Method to add new knowledge (for admin use)
  addKnowledge(category, key, value) {
    if (!this.knowledgeBase[category]) {
      this.knowledgeBase[category] = {};
    }
    this.knowledgeBase[category][key] = value;
    console.log(`✅ Added knowledge: ${category}.${key}`);
  }

  // Get available help topics
  getHelpTopics(userType = 'rider') {
    const topics = {
      rider: [
        'Booking rides', 'Ride tracking', 'Payment methods', 'Safety features',
        'Ride history', 'Pricing information', 'App features'
      ],
      driver: [
        'Going online', 'Accepting rides', 'Earnings tracking', 'Vehicle requirements',
        'Driver ratings', 'Payment withdrawals', 'Support resources'
      ]
    };

    return topics[userType] || topics.rider;
  }
}

// Export singleton instance
const chatbotService = new ChatbotService();
module.exports = chatbotService;
