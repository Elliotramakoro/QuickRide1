// src/pages/RiderDashboard.js - FIXED: REMOVED AUTO-CANCELLATION LOGIC + SESSION MANAGEMENT
import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Car, User, LogOut, Shield, MapPin, CreditCard, Clock,
  Settings, Star, Menu, X, AlertCircle, Check, Navigation,
  DollarSign, Calendar, Search, Home, Briefcase, Heart,
  PlayCircle, Loader, MapPin as MapPinIcon, Navigation as NavigationIcon,
  AlertTriangle, Edit3, Trash2, TrafficCone
} from 'lucide-react';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

// Components
import RideBooking from '../components/rides/RideBooking';
import ActiveRide from '../components/rides/ActiveRide';
import RideHistory from '../components/rides/RideHistory';
import PaymentMethods from '../components/payments/PaymentMethods';
import UserProfile from '../components/user/UserProfile';
import MapComponent from '../components/map/MapComponent';
import ScheduledRides from '../components/rides/ScheduledRides';
import TrafficIntelligenceDashboard from '../components/user/TrafficIntelligenceDashboard';
import Chatbot from '../components/shared/Chatbot';

// ✅ ADD: API utilities for session management
import { authAPI, tokenUtils, sessionManager } from '../config/api'; 

const RiderDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('home');
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState(null);
  const [sessionWarning, setSessionWarning] = useState(false);
  
  // ACTIVE RIDE STATE - Connected to backend
  const [activeRide, setActiveRide] = useState(null);
  const [checkingActiveRide, setCheckingActiveRide] = useState(false);
  const [manualTabSwitch, setManualTabSwitch] = useState(false);
  
  // SCHEDULED RIDES STATE
  const [scheduledRides, setScheduledRides] = useState([]);
  
  const [locations, setLocations] = useState({
    pickup: null,
    destination: null
  });
  
  const [rideDetails, setRideDetails] = useState({
    distance: 0,
    duration: 0,
    estimatedPrice: 0,
    pickupTime: 'now',
    scheduledTime: ''
  });

  // ✅ ADD: Get token helper function
  const getToken = () => {
    return localStorage.getItem('token');
  };

  useEffect(() => {
    initializeUser();
    getCurrentLocation();
    fetchScheduledRidesCount();
    
    // ✅ ADD: Initialize session monitoring
    initializeSessionMonitoring();
    
    return () => {
      // Cleanup intervals
      clearAllIntervals();
    };
  }, []);

  // ✅ ADD: Session monitoring setup
  const initializeSessionMonitoring = () => {
    // Monitor session every 5 minutes
    const sessionInterval = setInterval(checkSessionStatus, 5 * 60000);
    
    // Check for session warnings every 2 minutes
    const warningInterval = setInterval(checkExpiryWarning, 2 * 60000);
    
    // Auto-refresh session when needed every 5 minutes
    const refreshInterval = setInterval(refreshSessionIfNeeded, 5 * 60000);
    
    // Store interval IDs for cleanup
    window.riderDashboardIntervals = [sessionInterval, warningInterval, refreshInterval];
  };

  // ✅ ADD: Clear all intervals on unmount
  const clearAllIntervals = () => {
    if (window.riderDashboardIntervals) {
      window.riderDashboardIntervals.forEach(interval => clearInterval(interval));
    }
  };

  // ✅ ADD: Session status checking
  const checkSessionStatus = async () => {
    try {
      // First check local session validity before making API call
      if (!tokenUtils.isSessionValid()) {
        console.log('❌ Local session expired');
        handleSessionExpiry();
        return;
      }

      const response = await authAPI.checkSession();
      console.log('🔐 Session check:', response.data);
      
      if (!response.data.success || response.data.requires2FA) {
        // Session expired or invalid, redirect to login
        console.log('❌ Session expired, redirecting to login');
        handleSessionExpiry();
        return;
      }
      
      // Update sessionExpiry if provided
      if (response.data.sessionExpiry) {
        localStorage.setItem('sessionExpiry', response.data.sessionExpiry.toString());
      }
      
      // Update user data if needed
      if (response.data.user && !user) {
        setUser(response.data.user);
      }
      
    } catch (error) {
      console.error('Session check failed:', error);
      // Only logout on 401/403 errors, not on network errors
      if (error.response?.status === 401 || error.response?.status === 403) {
        handleSessionExpiry();
      }
    }
  };

  // ✅ ADD: Session expiry handler
  const handleSessionExpiry = () => {
    toast.error('Your session has expired. Please login again.');
    handleLogout();
  };

  // ✅ ADD: Check for session expiry warnings
  const checkExpiryWarning = () => {
    const remaining = tokenUtils.getRemainingSessionTime();
    console.log('⏰ Session time remaining:', Math.round(remaining / 60000), 'minutes');
    
    if (remaining > 0 && remaining < (60 * 60 * 1000)) { // 1 hour left
      if (!sessionWarning) {
        setSessionWarning(true);
        const hoursLeft = Math.round(remaining / (60 * 60 * 1000));
        const minutesLeft = Math.round((remaining % (60 * 60 * 1000)) / 60000);
        
        toast.warn(
          `Session expires in ${hoursLeft > 0 ? `${hoursLeft}h ${minutesLeft}m` : `${minutesLeft}m`}. Save your work!`,
          { autoClose: 10000 }
        );
      }
    } else {
      setSessionWarning(false);
    }
    
    // Auto-logout when session expires
    if (remaining <= 0) {
      handleSessionExpiry();
    }
  };

  // ✅ ADD: Auto-refresh session
  const refreshSessionIfNeeded = async () => {
    try {
      if (sessionManager.shouldRefreshSession()) {
        console.log('🔄 Refreshing session...');
        const refreshed = await sessionManager.refreshSessionIfNeeded();
        if (refreshed) {
          console.log('✅ Session refreshed successfully');
        }
      }
    } catch (error) {
      console.error('Session refresh failed:', error);
    }
  };

  // ✅ ADD: Periodic active ride checking
  useEffect(() => {
    if (activeRide) {
      // Check every 30 seconds if we have an active ride
      const interval = setInterval(() => {
        checkActiveRide();
      }, 30000); // 30 seconds
      
      return () => clearInterval(interval);
    }
  }, [activeRide]);

  // ✅ REMOVED: Auto-cancellation interval - backend service handles this

  // ✅ ADD: Refresh when tab becomes visible
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (!document.hidden && activeRide) {
        checkActiveRide();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [activeRide]);

  // ✅ FIXED: Get user data from backend with session validation
  const initializeUser = async () => {
    try {
      // ✅ FIXED: Check local token first (faster, no API call)
      if (!tokenUtils.hasValidToken()) {
        console.log('❌ No valid token');
        navigate('/login', { 
          state: { message: 'Please login to continue.' }
        });
        return;
      }

      // Check local session validity
      if (!tokenUtils.isSessionValid()) {
        console.log('❌ Session expired locally');
        navigate('/login', { 
          state: { message: 'Session expired. Please login again.' }
        });
        return;
      }

      // ✅ FIXED: Use /auth/me for initial load
      try {
        const response = await authAPI.verifyToken();
        console.log('🔐 Token verification response:', response.data);
        
        if (response.data.valid && response.data.user.role === 'rider') {
          // Get user from localStorage (faster)
          const storedUser = tokenUtils.getCurrentUser();
          if (storedUser) {
            setUser(storedUser);
          }
          
          // Also fetch full user data from /auth/me
          try {
            const userResponse = await axios.get('/api/auth/me', {
              headers: { Authorization: `Bearer ${getToken()}` }
            });
            if (userResponse.data.success) {
              setUser(userResponse.data.user);
              localStorage.setItem('user', JSON.stringify(userResponse.data.user));
            }
          } catch (userError) {
            console.error('Error fetching user data:', userError);
            // Continue with stored user
          }
          
          checkActiveRide();
          console.log('✅ Rider dashboard initialized successfully');
        } else {
          throw new Error('Invalid rider session');
        }
      } catch (apiError) {
        // If verifyToken fails, try checkSession as fallback
        console.log('⚠️ verifyToken failed, trying checkSession...');
        const sessionResponse = await authAPI.checkSession();
        
        if (sessionResponse.data.success && sessionResponse.data.user.role === 'rider') {
          setUser(sessionResponse.data.user);
          if (sessionResponse.data.sessionExpiry) {
            localStorage.setItem('sessionExpiry', sessionResponse.data.sessionExpiry.toString());
          }
          checkActiveRide();
        } else {
          throw new Error('Invalid rider session');
        }
      }
    } catch (error) {
      console.error('Auth error:', error);
      // Only show error if it's not a navigation
      if (error.message !== 'Navigation cancelled') {
        toast.error('Authentication failed. Please login again.');
        handleLogout();
      }
    } finally {
      setLoading(false);
    }
  };

  // ✅ ADD: Helper function to determine if ride should be displayed as active
  const shouldDisplayAsActiveRide = (ride) => {
    // If ride is completed or cancelled, definitely not active
    if (ride.status === 'completed' || ride.status === 'cancelled') {
      return false;
    }
    
    // If ride is scheduled, don't show as active ride
    if (ride.isScheduled || ride.status === 'scheduled') {
      return false;
    }
    
    // Check for stale pending rides (older than 30 minutes)
    if (ride.status === 'pending') {
      const rideTime = new Date(ride.requestedAt || ride.createdAt);
      const now = new Date();
      const minutesElapsed = (now - rideTime) / (1000 * 60);
      
      // If pending for more than 30 minutes, consider it stale
      if (minutesElapsed > 30) {
        console.log(`🕐 Stale pending ride detected: ${minutesElapsed.toFixed(0)} minutes old`);
        return false;
      }
    }
    
    return true;
  };

  // ✅ ADD: Helper to determine if we should auto-switch tabs
  const isRideTrulyActive = (ride) => {
    // Only auto-switch for rides that are actually in progress
    const activeStatuses = ['accepted', 'arriving', 'arrived', 'started'];
    return activeStatuses.includes(ride.status);
  };

  // ✅ FIXED: Enhanced active ride checking with stale ride detection
  const checkActiveRide = async () => {
    try {
      setCheckingActiveRide(true);
      const token = getToken();
      if (!token) return;
      
      const response = await axios.get('/api/rides/my-rides', {
        headers: { Authorization: `Bearer ${token}` },
        params: { 
          status: ['pending', 'accepted', 'arriving', 'arrived', 'started'],
          limit: 1 
        }
      });

      if (response.data.success && response.data.rides.length > 0) {
        const ride = response.data.rides[0];
        
        // ✅ ENHANCED: Check if ride should still be considered "active"
        const shouldShowAsActive = shouldDisplayAsActiveRide(ride);
        
        if (shouldShowAsActive) {
          setActiveRide(ride);
          console.log('🚗 Active ride found:', ride.rideId, ride.status);
          
          // Only auto-switch if it's a REAL active ride (not stale) AND user hasn't manually switched tabs
          if (isRideTrulyActive(ride) && !manualTabSwitch) {
            setActiveTab('active-ride');
          }
        } else {
          // Ride is stale - backend auto-cancellation service will handle this
          setActiveRide(null);
          console.log('🕐 Stale ride detected, clearing from active state');
          if (activeTab === 'active-ride') {
            setActiveTab('home');
          }
        }
      } else {
        setActiveRide(null);
      }
    } catch (error) {
      console.error('Error checking active rides:', error);
      setActiveRide(null);
    } finally {
      setCheckingActiveRide(false);
    }
  };

  // ✅ REMOVED: Auto-cancel stale pending rides function - backend handles this

  // ✅ FIXED: Fetch scheduled rides count with proper error handling
  const fetchScheduledRidesCount = async () => {
    try {
      const token = getToken();
      if (!token) return;
      
      const response = await axios.get('/api/rides/scheduled/upcoming', {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (response.data.success) {
        setScheduledRides(response.data.rides);
      }
    } catch (error) {
      console.error('Error fetching scheduled rides:', error);
      // Fallback: Try to get scheduled rides from general endpoint
      try {
        const token = getToken(); // ✅ FIXED: Define token here
        if (!token) return;
        
        const generalResponse = await axios.get('/api/rides/my-rides', {
          headers: { Authorization: `Bearer ${token}` }
        });
        if (generalResponse.data.success) {
          const scheduledRides = generalResponse.data.rides.filter(ride => 
            ride.isScheduled || ride.status === 'scheduled'
          );
          setScheduledRides(scheduledRides);
        }
      } catch (fallbackError) {
        console.error('Fallback scheduled rides fetch failed:', fallbackError);
        setScheduledRides([]);
      }
    }
  };

  // ✅ ADD: Refresh scheduled rides when tab is activated
  useEffect(() => {
    if (activeTab === 'scheduled') {
      fetchScheduledRidesCount();
    }
  }, [activeTab]);

  // ✅ ADD: Manual tab switching with control
  const handleTabChange = (tabId) => {
    setManualTabSwitch(true);
    setActiveTab(tabId);
    setSidebarOpen(false);
  };

  const getCurrentLocation = () => {
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy
          };
          setUserLocation(location);
          setLocations(prev => ({
            ...prev,
            pickup: location
          }));
        },
        (error) => {
          console.error('Location error:', error);
          toast.warning('Enable GPS for better accuracy');
        },
        { enableHighAccuracy: true, timeout: 10000 }
      );
    }
  };

  const handleLocationSelect = (type, location) => {
    setLocations(prev => ({
      ...prev,
      [type]: location
    }));

    if (type === 'pickup') {
      toast.success('Pickup location set!');
    } else if (type === 'destination') {
      toast.success('Destination set! Calculating route...');
      
      if (locations.pickup && location) {
        setTimeout(() => {
          calculateRoute(locations.pickup, location);
        }, 100);
      }
    }
  };

  const calculateRoute = (start, end) => {
    const distance = calculateDistance(start.lat, start.lng, end.lat, end.lng);
    const duration = Math.ceil(distance * 3);
    const baseFare = 2.5;
    const perKmRate = 1.2;
    const estimatedPrice = (baseFare + (distance * perKmRate)).toFixed(2);

    setRideDetails({
      distance: parseFloat(distance.toFixed(2)),
      duration,
      estimatedPrice: parseFloat(estimatedPrice),
      pickupTime: 'now',
      scheduledTime: ''
    });
  };

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = (lat2 - lat1) * Math.PI / 180;
    const dLon = (lon2 - lon1) * Math.PI / 180;
    const a = 
      Math.sin(dLat/2) * Math.sin(dLat/2) +
      Math.cos(lat1 * Math.PI / 180) * Math.cos(lat2 * Math.PI / 180) * 
      Math.sin(dLon/2) * Math.sin(dLon/2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
    return R * c;
  };

  // REAL: Book ride with your backend
  const handleBookRide = async (rideData) => {
    try {
      setLoading(true);
      const token = getToken();
      if (!token) {
        navigate('/login');
        return;
      }
      
      console.log('🚗 Booking ride with backend:', rideData);
      
      const response = await axios.post('/api/rides/request', rideData, {
        headers: { 
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        }
      });

      if (response.data.success) {
        const newRide = response.data.ride;
        toast.success(response.data.message || 'Ride booked successfully!');
        
        // ✅ ENHANCED: Check if it's a scheduled ride
        if (newRide.isScheduled) {
          setActiveTab('scheduled');
          fetchScheduledRidesCount(); // Refresh scheduled rides list
        } else {
          setActiveRide(newRide);
          setActiveTab('active-ride');
        }
        
        setLocations({
          pickup: locations.pickup,
          destination: null
        });
        setRideDetails({
          distance: 0,
          duration: 0,
          estimatedPrice: 0,
          pickupTime: 'now',
          scheduledTime: ''
        });
        console.log('✅ Ride booked successfully:', newRide.rideId);
      }
      
    } catch (error) {
      console.error('❌ Booking error:', error);
      const errorData = error.response?.data;
      const errorMessage = errorData?.message || 'Failed to book ride. Please try again.';
      toast.error(errorMessage);
      
      if (errorData?.requiresProfileCompletion) {
        setActiveTab('profile');
        toast.info('Please complete your profile to book rides');
      }
    } finally {
      setLoading(false);
    }
  };

  const handleUseCurrentLocation = () => {
    if (userLocation) {
      setLocations(prev => ({
        ...prev,
        pickup: userLocation
      }));
      toast.success('Using your current location!');
    }
  };

  const handleClearRoute = () => {
    setLocations({
      pickup: null,
      destination: null
    });
    setRideDetails({
      distance: 0,
      duration: 0,
      estimatedPrice: 0,
      pickupTime: 'now',
      scheduledTime: ''
    });
  };

  // ✅ ENHANCED: Handle ride updates from ActiveRide component
  const handleRideUpdate = (updatedRide) => {
    setActiveRide(updatedRide);
    if (updatedRide.status === 'completed' || updatedRide.status === 'cancelled') {
      setActiveRide(null);
      setActiveTab('home');
      toast.info(`Ride ${updatedRide.status}`);
    }
  };

  // ✅ ENHANCED: Handle ride cancellation with scheduled rides refresh
  const handleRideCancel = () => {
    setActiveRide(null);
    setActiveTab('home');
    fetchScheduledRidesCount(); // Refresh in case any scheduled rides exist
  };

  // ✅ ADD: Handle scheduled ride updates
  const handleScheduledRideUpdate = () => {
    fetchScheduledRidesCount(); // Refresh scheduled rides count
  };

  // ✅ ADD: Manual override to clear stale ride
  const handleClearStaleRide = () => {
    setActiveRide(null);
    setActiveTab('home');
    toast.info('Stale ride cleared manually');
  };

  // ✅ ENHANCED: Comprehensive logout handling
  const handleLogout = async () => {
    try {
      // Clear all intervals first
      clearAllIntervals();
      
      // Call logout API
      await authAPI.logout();
      console.log('✅ Logout API called successfully');
    } catch (error) {
      console.error('Logout API error:', error);
    } finally {
      // Clear local storage and redirect
      tokenUtils.clearAuth();
      navigate('/login', { 
        state: { message: 'You have been logged out successfully.' }
      });
    }
  };

  if (loading && !user) {
    return (
      <div className="d-flex justify-content-center align-items-center min-vh-100 bg-light">
        <div className="text-center">
          <div className="spinner-border text-primary mb-3">
            <span className="visually-hidden">Loading...</span>
          </div>
          <h5>Loading your dashboard...</h5>
        </div>
      </div>
    );
  }

  // Menu items - INCLUDING active-ride tab AND scheduled rides
  const menuItems = [
    { id: 'home', icon: Car, label: 'Book Ride', badge: null },
    ...(activeRide ? [{ id: 'active-ride', icon: PlayCircle, label: 'Active Ride', badge: 'Live' }] : []),
    { id: 'traffic', icon: TrafficCone, label: 'Traffic Intelligence', badge: 'AI' },
    { id: 'scheduled', icon: Calendar, label: 'Scheduled Rides', badge: scheduledRides.length || null },
    { id: 'history', icon: Clock, label: 'Ride History', badge: user?.totalRides || 0 },
    { id: 'payments', icon: CreditCard, label: 'Payments', badge: null },
    { id: 'profile', icon: User, label: 'Profile', badge: null },
  ];

  return (
    <div className="d-flex flex-column min-vh-100 bg-light">
      <ToastContainer 
        position="top-right" 
        autoClose={5000} 
        pauseOnFocusLoss
        draggable
        pauseOnHover
      />
      
      {/* ✅ ADD: Session Warning Banner */}
      {sessionWarning && (
        <div className="alert alert-warning alert-dismissible fade show mb-0 rounded-0 text-center" role="alert">
          <i className="fas fa-exclamation-triangle me-2"></i>
          <strong>Session Expiring Soon:</strong> Your session will expire in {tokenUtils.formatRemainingTime()}. 
          <button 
            type="button" 
            className="btn-close ms-2" 
            onClick={() => setSessionWarning(false)}
          ></button>
        </div>
      )}
      
      {/* Navigation Header */}
      <nav className="navbar navbar-expand-lg navbar-dark bg-primary shadow-sm">
        <div className="container-fluid">
          <button 
            className="btn btn-link text-white d-lg-none me-2 p-0"
            onClick={() => setSidebarOpen(!sidebarOpen)}
          >
            {sidebarOpen ? <X size={24} /> : <Menu size={24} />}
          </button>

          <div className="navbar-brand d-flex align-items-center">
            <Car size={28} className="me-2" />
            <span className="fw-bold">QuickRide</span>
            <small className="ms-2 opacity-75">Lesotho</small>
          </div>

          <div className="d-flex align-items-center ms-auto">
            {activeRide && (
              <>
                <div className="badge bg-warning text-dark me-2">
                  🚗 Ride in Progress
                </div>
                {/* ✅ ADD: Manual clear button for stale rides */}
                {activeRide.status === 'pending' && (
                  <button 
                    className="btn btn-warning btn-sm me-2"
                    onClick={handleClearStaleRide}
                    title="Clear stale ride"
                  >
                    <X size={14} />
                  </button>
                )}
              </>
            )}
            
            <div className="d-none d-md-flex align-items-center me-3 text-white">
              <User size={18} className="me-2" />
              <span className="fw-semibold">{user?.fullName}</span>
              {user?.twoFactorEnabled && (
                <Shield size={14} className="ms-2 text-success" title="2FA Enabled" />
              )}
              {/* ✅ ADD: Session Time Display */}
              <small className="ms-3 opacity-75 d-none d-lg-block">
                <i className="fas fa-clock me-1"></i>
                {tokenUtils.formatRemainingTime()}
              </small>
            </div>
            <button 
              className="btn btn-outline-light btn-sm"
              onClick={handleLogout}
            >
              <LogOut size={16} className="me-1" />
              <span className="d-none d-sm-inline">Logout</span>
            </button>
          </div>
        </div>
      </nav>

      <div className="container-fluid flex-grow-1 p-0">
        <div className="row h-100 m-0">
          {/* Sidebar */}
          <div className={`col-lg-3 col-xl-2 bg-white border-end p-0 ${sidebarOpen ? 'd-block' : 'd-none d-lg-block'}`}>
            <div className="sticky-top" style={{top: '0', zIndex: 100}}>
              <div className="list-group list-group-flush rounded-0">
                {menuItems.map((item) => (
                  <button
                    key={item.id}
                    className={`list-group-item list-group-item-action border-0 d-flex align-items-center py-3 ${
                      activeTab === item.id ? 'active text-white' : ''
                    }`}
                    onClick={() => handleTabChange(item.id)}
                  >
                    <item.icon size={20} className="me-3" />
                    <span className="fw-medium">{item.label}</span>
                    {item.badge && (
                      <span className="badge bg-secondary rounded-pill ms-auto">
                        {item.badge}
                      </span>
                    )}
                  </button>
                ))}
              </div>

              {/* User Stats */}
              <div className="card border-0 shadow-sm m-3">
                <div className="card-body">
                  <h6 className="card-title text-muted mb-3">Your Stats</h6>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <small className="text-muted">Total Rides</small>
                    <strong className="text-primary">{user?.totalRides || 0}</strong>
                  </div>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <small className="text-muted">Rating</small>
                    <strong className="d-flex align-items-center">
                      {user?.rating?.toFixed(1) || '5.0'}
                      <Star size={12} className="ms-1 text-warning" fill="currentColor" />
                    </strong>
                  </div>
                  <div className="d-flex justify-content-between align-items-center">
                    <small className="text-muted">Status</small>
                    <span className="badge bg-success">Active</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Main Content */}
          <div className="col-lg-9 col-xl-10 p-0">
            {activeTab === 'home' && (
              <div className="h-100 d-flex flex-column">
                <div className="bg-white border-bottom p-3">
                  <h2 className="h4 mb-1 fw-bold">Book a Ride</h2>
                  <p className="text-muted mb-0">Get where you need to go, safely and affordably</p>
                </div>

                <div className="flex-grow-1 d-flex flex-column flex-xl-row">
                  {/* Map Section */}
                  <div className="flex-grow-1 position-relative">
                    <MapComponent
                      userLocation={userLocation}
                      pickupLocation={locations.pickup}
                      destinationLocation={locations.destination}
                      onLocationSelect={handleLocationSelect}
                    />
                  </div>
                  
                  {/* Booking Panel */}
                  <div className="col-xl-4 bg-white border-start">
                    <div className="p-3">
                      <RideBooking
                        userLocation={userLocation}
                        pickupLocation={locations.pickup}
                        destinationLocation={locations.destination}
                        rideDetails={rideDetails}
                        onUseCurrentLocation={handleUseCurrentLocation}
                        onClearRoute={handleClearRoute}
                        onBookRide={handleBookRide}
                        onLocationSelect={handleLocationSelect}
                        onRideDetailsChange={setRideDetails}
                        loading={loading}
                        user={user}
                      />
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* ACTIVE RIDE TAB */}
            {activeTab === 'active-ride' && activeRide && (
              <ActiveRide
                ride={activeRide}
                onRideUpdate={handleRideUpdate}
                onCancelRide={handleRideCancel}
              />
            )}

            {/* TRAFFIC INTELLIGENCE TAB */}
            {activeTab === 'traffic' && (
              <div className="p-4">
                <TrafficIntelligenceDashboard
                  userLocation={userLocation}
                  userPreferences={{}}
                />
              </div>
            )}

            {/* ✅ REAL SCHEDULED RIDES TAB - Using actual component */}
            {activeTab === 'scheduled' && (
              <ScheduledRides onRideUpdate={handleScheduledRideUpdate} />
            )}

            {activeTab === 'history' && <RideHistory />}
            {activeTab === 'payments' && <PaymentMethods />}
            {activeTab === 'profile' && <UserProfile user={user} />}
          </div>
        </div>
      </div>

      {/* AI Chatbot */}
      <Chatbot user={user} userType="rider" />
    </div>
  );
};

export default RiderDashboard;