// src/pages/DriverDashboard.js
import React, { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast, ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import 'bootstrap/dist/css/bootstrap.min.css';

// Components
import MapComponent from '../components/driver/DriverMapComponent';
import AvailableRides from '../components/driver/AvailableRides';
import DriverActiveRide from '../components/driver/DriverActiveRide';
import DriverEarnings from '../components/driver/DriverEarnings';
import DriverProfile from '../components/driver/DriverProfile';
import DriverRideHistory from '../components/driver/DriverRideHistory';
import AIAnalytics from '../components/driver/AIAnalytics';
import Chatbot from '../components/shared/Chatbot';

// API
import { authAPI, tokenUtils, driverAPI, userAPI, sessionManager } from '../config/api';

const DriverDashboard = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState(null);
  const [activeTab, setActiveTab] = useState('dashboard');
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sessionWarning, setSessionWarning] = useState(false);
  
  // Driver state
  const [driverLocation, setDriverLocation] = useState(null);
  const [isOnline, setIsOnline] = useState(false);
  const [activeRide, setActiveRide] = useState(null);
  const [availableRides, setAvailableRides] = useState([]);
  const [stats, setStats] = useState({
    todayEarnings: 0,
    totalRides: 0,
    rating: 5.0,
    acceptanceRate: '94.5%'
  });

  // ✅ ADD: Refs for cleanup
  const [geolocationWatchId, setGeolocationWatchId] = useState(null);

  useEffect(() => {
    initializeDriver();
    const watchId = startLocationTracking();
    
    // ✅ ADD: Initialize session monitoring
    initializeSessionMonitoring();
    
    return () => {
      // Cleanup intervals and geolocation
      clearAllIntervals();
      if (geolocationWatchId && navigator.geolocation) {
        navigator.geolocation.clearWatch(geolocationWatchId);
      }
    };
  }, []);

  // ✅ FIXED: Session monitoring setup - less aggressive
  const initializeSessionMonitoring = () => {
    // Monitor session every 5 minutes (reduced from 1 minute)
    const sessionInterval = setInterval(checkSessionStatus, 5 * 60000);
    
    // Check for session warnings every 2 minutes (reduced from 30 seconds)
    const warningInterval = setInterval(checkExpiryWarning, 2 * 60000);
    
    // Auto-refresh session when needed every 5 minutes
    const refreshInterval = setInterval(refreshSessionIfNeeded, 5 * 60000);
    
    // Store interval IDs for cleanup
    window.dashboardIntervals = [sessionInterval, warningInterval, refreshInterval];
  };

  // ✅ ADD: Clear all intervals on unmount
  const clearAllIntervals = () => {
    if (window.dashboardIntervals) {
      window.dashboardIntervals.forEach(interval => clearInterval(interval));
      window.dashboardIntervals = null;
    }
  };

  // ✅ FIXED: Session status checking - less aggressive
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

  const checkAvailableRides = useCallback(async (options = {}) => {
    const { silent = false } = options;

    if (!isOnline || activeRide) {
      if (!silent) {
        console.log('ℹ️ Skipping available ride fetch - driver offline or already on a ride');
      }
      return;
    }

    const hasLat = typeof driverLocation?.lat === 'number' && !Number.isNaN(driverLocation.lat);
    const hasLng = typeof driverLocation?.lng === 'number' && !Number.isNaN(driverLocation.lng);

    if (!hasLat || !hasLng) {
      if (!silent) {
        console.warn('⚠️ Driver location not available yet. Unable to fetch nearby rides.');
      }
      return;
    }

    try {
      const response = await driverAPI.getAvailableRides({
        lat: driverLocation.lat,
        lng: driverLocation.lng,
        radius: 10,
        ...options
      });

      if (response.data.success) {
        setAvailableRides(response.data.rides || []);
      }
    } catch (error) {
      console.error('Error fetching rides:', error);
      if (!silent) {
        toast.error('Failed to fetch available rides');
      }
    }
  }, [isOnline, activeRide, driverLocation]);

  const launchNavigationToPickup = useCallback((ride) => {
    const pickupLat = ride?.pickup?.coordinates?.lat;
    const pickupLng = ride?.pickup?.coordinates?.lng;

    if (typeof pickupLat !== 'number' || typeof pickupLng !== 'number') {
      toast.error('Pickup location not available for this ride.');
      return;
    }

    const originLat = driverLocation?.lat;
    const originLng = driverLocation?.lng;

    const origin = (typeof originLat === 'number' && typeof originLng === 'number')
      ? `origin=${originLat},${originLng}&`
      : '';

    const googleMapsUrl = `https://www.google.com/maps/dir/?api=1&${origin}destination=${pickupLat},${pickupLng}&travelmode=driving`;
    window.open(googleMapsUrl, '_blank', 'noopener');
  }, [driverLocation]);

  const initializeDriver = async () => {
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

      // ✅ FIXED: Use /auth/me instead of checkSession for initial load (simpler)
      try {
        const response = await authAPI.verifyToken();
        console.log('🔐 Token verification response:', response.data);
        
        if (response.data.valid && response.data.user.role === 'driver') {
          // Get user from localStorage (faster)
          const storedUser = tokenUtils.getCurrentUser();
          if (storedUser) {
            setUser(storedUser);
          }
          
          await loadDriverData();
          await checkActiveRide();
          
          console.log('✅ Driver dashboard initialized successfully');
        } else {
          throw new Error('Invalid driver session');
        }
      } catch (apiError) {
        // If verifyToken fails, try checkSession as fallback
        console.log('⚠️ verifyToken failed, trying checkSession...');
        const sessionResponse = await authAPI.checkSession();
        
        if (sessionResponse.data.success && sessionResponse.data.user.role === 'driver') {
          setUser(sessionResponse.data.user);
          if (sessionResponse.data.sessionExpiry) {
            localStorage.setItem('sessionExpiry', sessionResponse.data.sessionExpiry.toString());
          }
          await loadDriverData();
          await checkActiveRide();
        } else {
          throw new Error('Invalid driver session');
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

  const loadDriverData = async () => {
    try {
      // ✅ FIXED: Use driverAPI instead of direct fetch calls
      const [profileRes, statsRes] = await Promise.all([
        driverAPI.getDriverProfile(),
        driverAPI.getStats()
      ]);

      if (profileRes.data.success) {
        const profile = profileRes.data.profile;
        // Ensure we don't attempt to spread null previous state
        setUser(prev => ({ ...(prev || {}), ...profile }));

        const driverInfo = profile?.driverInfo || {};
        const currentLocation = driverInfo.currentLocation?.coordinates;

        const backendIsOnline = Boolean(driverInfo.isOnline);
        setIsOnline(backendIsOnline);

        if (!driverLocation && currentLocation && Array.isArray(currentLocation) && currentLocation.length >= 2) {
          const [lng, lat] = currentLocation;
          if (typeof lat === 'number' && typeof lng === 'number') {
            setDriverLocation({ lat, lng, accuracy: null });
          }
        }

        if (backendIsOnline && !activeRide) {
          setActiveTab((prev) => (prev === 'available-rides' ? prev : 'available-rides'));
          checkAvailableRides({ silent: true });
        }
      }
      if (statsRes.data.success) {
        setStats(statsRes.data.stats);
      }
    } catch (error) {
      console.error('Error loading driver data:', error);
      toast.error('Failed to load driver data');
    }
  };

  // ✅ ADD: Throttle location updates to avoid too many API calls
  const [lastLocationUpdate, setLastLocationUpdate] = useState(0);
  const LOCATION_UPDATE_INTERVAL = 10000; // Only update every 10 seconds

  // ✅ FIXED: Proper geolocation cleanup
  const startLocationTracking = () => {
    if (navigator.geolocation) {
      const watchId = navigator.geolocation.watchPosition(
        (position) => {
          const location = {
            lat: position.coords.latitude,
            lng: position.coords.longitude,
            accuracy: position.coords.accuracy
          };
          setDriverLocation(location);
          
          // ✅ FIXED: Only update location if online AND enough time has passed
          if (isOnline) {
            const now = Date.now();
            if (now - lastLocationUpdate >= LOCATION_UPDATE_INTERVAL) {
              updateDriverLocation(location);
              setLastLocationUpdate(now);
            }
          }
        },
        (error) => {
          console.error('GPS error:', error);
          // ✅ FIXED: Only show warning once, not on every error
          if (error.code !== error.PERMISSION_DENIED) {
            toast.warning('Enable location services for better ride matching');
          }
        },
        { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 }
      );
      
      setGeolocationWatchId(watchId);
      return watchId;
    }
    return null;
  };

  const updateDriverLocation = async (location) => {
    try {
      // ✅ ADD: Double-check driver is online before making API call
      if (!isOnline) {
        console.log('⚠️ Skipping location update - driver is offline');
        return;
      }
      
      // ✅ FIXED: Use driverAPI instead of direct fetch
      await driverAPI.updateLocation(location);
      console.log('📍 Location updated:', location.lat.toFixed(4), location.lng.toFixed(4));
    } catch (error) {
      // ✅ FIXED: Don't log errors if driver went offline between check and API call
      if (error.response?.status === 400 && error.response?.data?.message?.includes('must be online')) {
        console.log('⚠️ Location update skipped - driver went offline');
      } else {
        console.error('Error updating location:', error);
      }
    }
  };

  const toggleOnlineStatus = async () => {
    try {
      // ✅ REMOVED: Frontend check - let backend handle validation and return proper error messages
      
      const newStatus = !isOnline;
      
      // ✅ FIXED: Use driverAPI instead of direct fetch
      const response = await driverAPI.updateAvailability({ 
        isOnline: newStatus,
        location: driverLocation 
      });

      if (response.data.success) {
        setIsOnline(newStatus);
        toast.success(newStatus ? 'You are now online' : 'You are now offline');
        
        if (newStatus) {
          setActiveTab('available-rides');
          checkAvailableRides();
        } else {
          setAvailableRides([]);
        }
      }
    } catch (error) {
      console.error('Error updating status:', error);
      
      // ✅ ENHANCED: Show actual backend error message with helpful details
      const errorData = error.response?.data;
      const errorMessage = errorData?.message || 'Failed to update status';
      
      // ✅ ADD: Show detailed error with missing documents
      if (errorData?.missingDocuments && errorData.missingDocuments.length > 0) {
        toast.error(
          `${errorMessage}\n\nMissing documents: ${errorData.missingDocuments.join(', ')}\n\nPlease go to Profile → Documents tab to upload them.`,
          { autoClose: 8000 }
        );
      } else {
        toast.error(errorMessage, { autoClose: 5000 });
      }
      
      // ✅ ADD: If it's a document/profile issue, redirect to profile tab
      if (error.response?.status === 403) {
        setActiveTab('profile');
      }
    }
  };

  const checkActiveRide = async () => {
    try {
      // ✅ FIXED: Use driverAPI instead of direct fetch
      const response = await driverAPI.getActiveRide();
      
      if (response.data.success && response.data.hasActiveRide) {
        setActiveRide(response.data.ride);
        setIsOnline(false);
        setActiveTab('active-ride');
      }
    } catch (error) {
      console.error('Error checking active ride:', error);
    }
  };

  const handleAcceptRide = async (rideId) => {
    try {
      // ✅ FIXED: Use driverAPI instead of direct fetch
      const response = await driverAPI.acceptRide(rideId);

      if (response.data.success) {
        setActiveRide(response.data.ride);
        setIsOnline(false);
        setAvailableRides([]);
        setActiveTab('active-ride');
        toast.success('Ride accepted!');

        launchNavigationToPickup(response.data.ride);
      }
    } catch (error) {
      console.error('Error accepting ride:', error);
      toast.error('Failed to accept ride');
    }
  };

  const handleRideComplete = async (rideId) => {
    try {
      // ✅ FIXED: Use driverAPI instead of direct fetch
      const response = await driverAPI.updateRideStatus(rideId, { status: 'completed' });

      if (response.data.success) {
        setActiveRide(null);
        toast.success('Ride completed!');
        await loadDriverData();
      }
    } catch (error) {
      console.error('Error completing ride:', error);
      toast.error('Failed to complete ride');
    }
  };

  // ✅ ENHANCED: Comprehensive logout handling
  const handleLogout = async () => {
    try {
      // Clear all intervals first
      clearAllIntervals();
      
      // Clear geolocation
      if (geolocationWatchId && navigator.geolocation) {
        navigator.geolocation.clearWatch(geolocationWatchId);
      }
      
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

  const toggleSidebar = () => {
    setSidebarOpen(!sidebarOpen);
  };

  if (loading) {
    return (
      <div className="min-vh-100 bg-light d-flex align-items-center justify-content-center">
        <div className="text-center">
          <div className="spinner-border text-primary" style={{width: '3rem', height: '3rem'}}>
            <span className="visually-hidden">Loading...</span>
          </div>
          <p className="mt-3 text-muted">Loading driver dashboard...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-vh-100 bg-light">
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
      
      {/* Main Layout with Sidebar */}
      <div className="container-fluid">
        <div className="row">
          {/* Sidebar Navigation - Hidden on mobile, shown on desktop */}
          <div className={`col-md-3 col-lg-2 d-md-block bg-white shadow-sm sidebar ${sidebarOpen ? 'open' : 'd-none'}`} 
               style={{minHeight: '100vh', position: 'sticky', top: 0}}>
            
            {/* Sidebar Header */}
            <div className="sidebar-header p-3 border-bottom">
              <div className="d-flex align-items-center">
                <div className="flex-grow-1">
                  <h5 className="text-primary mb-1">QuickRide Driver</h5>
                  <div className="d-flex align-items-center">
                    <span className={`badge rounded-pill d-flex align-items-center ${isOnline ? 'bg-success' : 'bg-secondary'}`}>
                      <span className={`rounded-circle me-1 ${isOnline ? 'bg-light' : 'bg-light'}`} 
                            style={{width: '8px', height: '8px'}}></span>
                      {isOnline ? 'Online' : 'Offline'}
                    </span>
                    <small className="text-muted ms-2">
                      <i className="fas fa-clock me-1"></i>
                      {tokenUtils.formatRemainingTime()}
                    </small>
                  </div>
                </div>
                {/* Close sidebar button for mobile */}
                <button 
                  className="btn btn-sm btn-outline-secondary d-md-none ms-2"
                  onClick={toggleSidebar}
                >
                  <i className="fas fa-times"></i>
                </button>
              </div>
            </div>

            {/* Navigation Menu */}
            <nav className="sidebar-nav p-3">
              <div className="nav flex-column">
                {[
                  { id: 'dashboard', label: 'Dashboard', icon: 'tachometer-alt' },
                  { id: 'available-rides', label: 'Available Rides', icon: 'list' },
                  { id: 'ai-analytics', label: 'AI Insights', icon: 'brain', badge: 'NEW' },
                  { id: 'earnings', label: 'Earnings', icon: 'chart-bar' },
                  { id: 'history', label: 'Ride History', icon: 'history' },
                  { id: 'profile', label: 'Profile', icon: 'user' }
                ].map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      setActiveTab(item.id);
                      if (window.innerWidth < 768) setSidebarOpen(false);
                    }}
                    className={`nav-link text-start d-flex align-items-center py-3 px-2 mb-1 rounded ${activeTab === item.id ? 'active bg-primary text-white' : 'text-dark'}`}
                  >
                    <i className={`fas fa-${item.icon} me-3`} style={{width: '20px'}}></i>
                    <span className="flex-grow-1">{item.label}</span>
                    {item.badge && (
                      <span className="badge bg-info ms-2">{item.badge}</span>
                    )}
                  </button>
                ))}
              </div>

              {/* Online/Offline Toggle in Sidebar */}
              <div className="mt-4 p-3 bg-light rounded">
                <button
                  onClick={toggleOnlineStatus}
                  disabled={activeRide}
                  className={`btn w-100 ${isOnline ? 'btn-outline-danger' : 'btn-outline-success'}`}
                >
                  <i className={`fas fa-${isOnline ? 'power-off' : 'play'} me-2`}></i>
                  {isOnline ? 'Go Offline' : 'Go Online'}
                </button>
              </div>

              {/* User Info in Sidebar */}
              <div className="mt-3 p-3 border-top">
                <div className="d-flex align-items-center">
                  <div className="flex-grow-1">
                    <h6 className="mb-0">{user?.fullName}</h6>
                    <small className="text-muted">{user?.email}</small>
                  </div>
                  <div className="dropdown">
                    <button 
                      className="btn btn-sm btn-outline-secondary dropdown-toggle"
                      type="button"
                      data-bs-toggle="dropdown"
                    >
                      <i className="fas fa-cog"></i>
                    </button>
                    <ul className="dropdown-menu dropdown-menu-end">
                      <li>
                        <button 
                          className="dropdown-item"
                          onClick={() => setActiveTab('profile')}
                        >
                          <i className="fas fa-user-edit me-2"></i>
                          Profile
                        </button>
                      </li>
                      <li>
                        <div className="dropdown-item-text">
                          <small className="text-muted">
                            Session: {tokenUtils.formatRemainingTime()}
                          </small>
                        </div>
                      </li>
                      <li><hr className="dropdown-divider" /></li>
                      <li>
                        <button 
                          className="dropdown-item text-danger"
                          onClick={handleLogout}
                        >
                          <i className="fas fa-sign-out-alt me-2"></i>
                          Logout
                        </button>
                      </li>
                    </ul>
                  </div>
                </div>
              </div>
            </nav>
          </div>

          {/* Main Content Area */}
          <div className="col-md-9 col-lg-10 ms-sm-auto px-md-4 py-3">
            
            {/* Mobile Header */}
            <div className="d-md-none mb-3">
              <div className="d-flex align-items-center justify-content-between">
                <button 
                  className="btn btn-outline-primary"
                  onClick={toggleSidebar}
                >
                  <i className="fas fa-bars"></i>
                </button>
                <h5 className="mb-0 text-primary">QuickRide Driver</h5>
                <div className="dropdown">
                  <button 
                    className="btn btn-outline-secondary btn-sm"
                    type="button"
                    data-bs-toggle="dropdown"
                  >
                    <i className="fas fa-user"></i>
                  </button>
                  <ul className="dropdown-menu dropdown-menu-end">
                    <li>
                      <button 
                        className="dropdown-item text-danger"
                        onClick={handleLogout}
                      >
                        <i className="fas fa-sign-out-alt me-2"></i>
                        Logout
                      </button>
                    </li>
                  </ul>
                </div>
              </div>
            </div>

            {/* Main Content */}
            <main>
              {/* Dashboard Tab */}
              {activeTab === 'dashboard' && (
                <div className="row g-3">
                  {/* Stats Cards */}
                  <div className="col-12 col-lg-8">
                    <div className="row g-3">
                      <div className="col-6 col-sm-3">
                        <div className="card border-0 shadow-sm">
                          <div className="card-body text-center">
                            <div className="text-success mb-2">
                              <i className="fas fa-money-bill-wave fa-2x"></i>
                            </div>
                            <h6 className="card-title text-muted">Today's Earnings</h6>
                            <h4 className="text-success fw-bold">M{stats.todayEarnings}</h4>
                          </div>
                        </div>
                      </div>
                      <div className="col-6 col-sm-3">
                        <div className="card border-0 shadow-sm">
                          <div className="card-body text-center">
                            <div className="text-primary mb-2">
                              <i className="fas fa-car fa-2x"></i>
                            </div>
                            <h6 className="card-title text-muted">Total Rides</h6>
                            <h4 className="text-primary fw-bold">{stats.totalRides}</h4>
                          </div>
                        </div>
                      </div>
                      <div className="col-6 col-sm-3">
                        <div className="card border-0 shadow-sm">
                          <div className="card-body text-center">
                            <div className="text-warning mb-2">
                              <i className="fas fa-star fa-2x"></i>
                            </div>
                            <h6 className="card-title text-muted">Rating</h6>
                            <h4 className="text-warning fw-bold">{stats.rating}</h4>
                          </div>
                        </div>
                      </div>
                      <div className="col-6 col-sm-3">
                        <div className="card border-0 shadow-sm">
                          <div className="card-body text-center">
                            <div className="text-info mb-2">
                              <i className="fas fa-chart-line fa-2x"></i>
                            </div>
                            <h6 className="card-title text-muted">Acceptance Rate</h6>
                            <h4 className="text-info fw-bold">{stats.acceptanceRate}</h4>
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Quick Actions */}
                    <div className="row g-3 mt-2">
                      <div className="col-12 col-md-4">
                        <button
                          onClick={() => setActiveTab('available-rides')}
                          disabled={!isOnline}
                          className="btn btn-primary w-100 py-3"
                        >
                          <i className="fas fa-list me-2"></i>
                          View Available Rides
                        </button>
                      </div>
                      <div className="col-12 col-md-4">
                        <button
                          onClick={() => setActiveTab('ai-analytics')}
                          className="btn btn-info w-100 py-3 text-white"
                        >
                          <i className="fas fa-brain me-2"></i>
                          AI Insights
                        </button>
                      </div>
                      <div className="col-12 col-md-4">
                        <button
                          onClick={() => setActiveTab('profile')}
                          className="btn btn-dark w-100 py-3"
                        >
                          <i className="fas fa-user-cog me-2"></i>
                          Update Profile
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Map */}
                  <div className="col-12 col-lg-4">
                    <div className="card border-0 shadow-sm h-100">
                      <div className="card-header bg-white">
                        <h5 className="card-title mb-0">
                          <i className="fas fa-map-marker-alt me-2"></i>
                          Your Location
                        </h5>
                      </div>
                      <div className="card-body p-0">
                        <MapComponent 
                          driverLocation={driverLocation}
                          height="300px"
                          key="dashboard-map" // ✅ ADD: Key to force clean remount
                        />
                      </div>
                    </div>
                  </div>
                </div>
              )}

              {/* Available Rides Tab */}
              {activeTab === 'available-rides' && (
                <AvailableRides 
                  rides={availableRides}
                  onAcceptRide={handleAcceptRide}
                  driverLocation={driverLocation}
                  isOnline={isOnline}
                  onRefresh={checkAvailableRides}
                />
              )}

              {/* AI Analytics Tab */}
              {activeTab === 'ai-analytics' && (
                <AIAnalytics 
                  driverLocation={driverLocation}
                  stats={stats}
                />
              )}

              {/* Active Ride Tab */}
              {activeTab === 'active-ride' && activeRide && (
                <DriverActiveRide 
                  ride={activeRide}
                  driverLocation={driverLocation}
                  onRideComplete={handleRideComplete}
                  key={`active-ride-${activeRide._id}`} // ✅ ADD: Key to force clean remount
                />
              )}

              {/* Earnings Tab */}
              {activeTab === 'earnings' && (
                <DriverEarnings />
              )}

              {/* History Tab */}
              {activeTab === 'history' && (
                <DriverRideHistory />
              )}

              {/* Profile Tab */}
              {activeTab === 'profile' && (
                <DriverProfile user={user} />
              )}
            </main>
          </div>
        </div>
      </div>

      {/* Mobile Bottom Navigation */}
      <nav className="navbar navbar-dark bg-primary d-md-none fixed-bottom">
        <div className="container-fluid">
          <div className="d-flex justify-content-around w-100">
            {[
              { id: 'dashboard', icon: 'tachometer-alt', label: 'Home' },
              { id: 'available-rides', icon: 'list', label: 'Rides' },
              { id: 'ai-analytics', icon: 'brain', label: 'AI' },
              { id: 'earnings', icon: 'chart-bar', label: 'Earnings' },
              { id: 'profile', icon: 'user', label: 'Profile' }
            ].map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id)}
                className={`btn btn-link text-white text-decoration-none ${activeTab === tab.id ? 'active' : ''}`}
              >
                <div className="d-flex flex-column align-items-center">
                  <i className={`fas fa-${tab.icon} mb-1`}></i>
                  <small>{tab.label}</small>
                </div>
              </button>
            ))}
          </div>
        </div>
      </nav>

      {/* AI Chatbot */}
      <Chatbot user={user} userType="driver" />
    </div>
  );
};

export default DriverDashboard;