// src/components/rides/ScheduledRides.js - ENHANCED WITH REROUTING FUNCTIONALITY
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Calendar, Clock, MapPin, Navigation, User, Car, 
  X, AlertCircle, CheckCircle, Loader, PlayCircle,
  Trash2, Edit3, AlertTriangle, Ban, RefreshCw,
  RotateCcw
} from 'lucide-react';
import { toast } from 'react-toastify';
import MapComponent from '../map/MapComponent';

const ScheduledRides = ({ onRideUpdate }) => {
  const [scheduledRides, setScheduledRides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [cancellingId, setCancellingId] = useState(null);
  const [refreshing, setRefreshing] = useState(false);
  
  // EDIT FUNCTIONALITY STATES
  const [editingRide, setEditingRide] = useState(null);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editLoading, setEditLoading] = useState(false);

  // REROUTING FUNCTIONALITY STATES
  const [showRerouteMap, setShowRerouteMap] = useState(false);
  const [newPickupLocation, setNewPickupLocation] = useState(null);
  const [newDestinationLocation, setNewDestinationLocation] = useState(null);
  const [rerouteCalculations, setRerouteCalculations] = useState(null);

  useEffect(() => {
    fetchScheduledRides();
    
    // ✅ ADDED: Set up auto-refresh every 2 minutes to catch auto-cancellations
    const interval = setInterval(() => {
      fetchScheduledRides(false); // Silent refresh
    }, 2 * 60 * 1000);
    
    return () => clearInterval(interval);
  }, []);

  const fetchScheduledRides = async (showLoading = true) => {
    try {
      if (showLoading) setLoading(true);
      const token = localStorage.getItem('token');
      
      // TRY BOTH ENDPOINTS TO GET SCHEDULED RIDES
      let allScheduledRides = [];

      // Option 1: Try dedicated scheduled rides endpoint
      try {
        const scheduledResponse = await axios.get('/api/rides/scheduled/upcoming', {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (scheduledResponse.data.success) {
          allScheduledRides = scheduledResponse.data.rides;
          console.log('✅ Got scheduled rides from dedicated endpoint:', allScheduledRides.length);
        }
      } catch (scheduledError) {
        console.log('Dedicated scheduled endpoint failed, trying general endpoint...');
      }

      // Option 2: Also try general rides endpoint to catch any scheduled rides
      try {
        const generalResponse = await axios.get('/api/rides/my-rides', {
          headers: { Authorization: `Bearer ${token}` }
        });

        if (generalResponse.data.success) {
          // ✅ ENHANCED: Filter for scheduled rides including new 'expired' status
          const now = new Date();
          const scheduledFromGeneral = generalResponse.data.rides.filter(ride => {
            // Look for rides that are scheduled (future dates) OR recently expired
            const hasScheduledTime = ride.scheduledTime && new Date(ride.scheduledTime) > now;
            const isScheduledStatus = ride.status === 'scheduled' || ride.isScheduled;
            const isRecentlyExpired = ride.status === 'expired' && 
                                    ride.expiredAt && 
                                    (now - new Date(ride.expiredAt)) < (24 * 60 * 60 * 1000); // Last 24 hours
            
            return (hasScheduledTime || isScheduledStatus) && !isRecentlyExpired;
          });

          // Combine both results, remove duplicates
          const combinedRides = [...allScheduledRides, ...scheduledFromGeneral];
          const uniqueRides = combinedRides.filter((ride, index, self) => 
            index === self.findIndex(r => r._id === ride._id)
          );

          allScheduledRides = uniqueRides;
          console.log('✅ Combined scheduled rides:', allScheduledRides.length);
        }
      } catch (generalError) {
        console.log('General endpoint also failed');
      }

      setScheduledRides(allScheduledRides);
      
      if (allScheduledRides.length === 0 && showLoading) {
        console.log('ℹ️ No scheduled rides found in either endpoint');
      }

    } catch (error) {
      console.error('❌ Error in fetchScheduledRides:', error);
      if (showLoading) {
        toast.error('Failed to load scheduled rides');
      }
    } finally {
      if (showLoading) setLoading(false);
      setRefreshing(false);
    }
  };

  // ✅ ENHANCED: Handle scheduled ride cancellation with penalty checks
  const handleCancelScheduledRide = async (rideId) => {
    try {
      const token = localStorage.getItem('token');
      
      // First check cancellation rules and potential penalties
      const ride = scheduledRides.find(r => r._id === rideId);
      if (!ride) return;

      const cancellationCheck = await axios.get(`/api/rides/${rideId}/cancellation-check`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      let confirmMessage = 'Are you sure you want to cancel this scheduled ride?';
      let showPenaltyWarning = false;

      if (cancellationCheck.data.penalty) {
        confirmMessage = `Cancelling this ride will incur a penalty of M${cancellationCheck.data.amount}. Are you sure you want to proceed?`;
        showPenaltyWarning = true;
      }

      if (!window.confirm(confirmMessage)) {
        return;
      }

      setCancellingId(rideId);
      
      const response = await axios.put(`/api/rides/${rideId}/cancel`, 
        { reason: 'Changed plans' },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        if (showPenaltyWarning) {
          toast.warning(`Scheduled ride cancelled. Penalty of M${cancellationCheck.data.amount} applied.`);
        } else {
          toast.success('Scheduled ride cancelled successfully');
        }
        
        // Remove from list
        setScheduledRides(prev => prev.filter(ride => ride._id !== rideId));
        
        // Notify parent component
        if (onRideUpdate) {
          onRideUpdate();
        }
      }
    } catch (error) {
      console.error('❌ Error cancelling scheduled ride:', error);
      
      if (error.response?.status === 400) {
        // Cancellation not allowed
        toast.error(error.response.data.message || 'Cannot cancel this ride at this time');
      } else {
        toast.error(error.response?.data?.message || 'Failed to cancel scheduled ride');
      }
    } finally {
      setCancellingId(null);
    }
  };

  // ✅ ADDED: EDIT SCHEDULED RIDE FUNCTIONALITY
  const handleEditScheduledRide = async (rideData) => {
    try {
      setEditLoading(true);
      const token = localStorage.getItem('token');
      
      const response = await axios.put(`/api/rides/${editingRide._id}/edit-scheduled`, 
        rideData,
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        if (response.data.penaltyApplied) {
          toast.success(`Scheduled ride updated successfully! Rerouting penalty applied: M${response.data.penaltyAmount?.toFixed(2)}`);
        } else {
          toast.success('Scheduled ride updated successfully!');
        }
        setEditModalOpen(false);
        setEditingRide(null);
        
        // Refresh the scheduled rides list
        fetchScheduledRides(true);
        
        // Notify parent component
        if (onRideUpdate) {
          onRideUpdate();
        }
      }
    } catch (error) {
      console.error('❌ Error editing scheduled ride:', error);
      toast.error(error.response?.data?.message || 'Failed to update scheduled ride');
    } finally {
      setEditLoading(false);
    }
  };

  // ✅ ADDED: REROUTING FUNCTIONS
  const handleStartReroute = () => {
    setShowRerouteMap(true);
    // Initialize with current locations
    setNewPickupLocation(editingRide.pickup?.coordinates);
    setNewDestinationLocation(editingRide.dropoff?.coordinates);
  };

  const handleLocationSelect = (type, location) => {
    if (type === 'pickup') {
      setNewPickupLocation(location);
      toast.success('New pickup location set!');
    } else if (type === 'destination') {
      setNewDestinationLocation(location);
      toast.success('New destination set! Calculating route...');
    }
  };

  const handleRerouteCalculate = (calculations) => {
    setRerouteCalculations(calculations);
  };

  const handleConfirmReroute = async () => {
    if (!newPickupLocation || !newDestinationLocation) {
      toast.error('Please set both pickup and destination locations');
      return;
    }

    try {
      setEditLoading(true);
      const token = localStorage.getItem('token');
      
      const response = await axios.put(`/api/rides/${editingRide._id}/edit-scheduled`, 
        {
          pickup: {
            coordinates: newPickupLocation,
            address: 'Location updated - recalculating...'
          },
          dropoff: {
            coordinates: newDestinationLocation,
            address: 'Location updated - recalculating...'
          },
          scheduledTime: editingRide.scheduledTime,
          specialRequests: editingRide.specialRequests,
          newDistance: rerouteCalculations?.distance,
          newDuration: rerouteCalculations?.duration,
          newFare: rerouteCalculations?.estimatedPrice
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        if (response.data.penaltyApplied) {
          toast.success(`Ride locations updated successfully! Rerouting penalty applied: M${response.data.penaltyAmount?.toFixed(2)}`);
        } else {
          toast.success('Ride locations updated successfully!');
        }
        setShowRerouteMap(false);
        setEditModalOpen(false);
        setEditingRide(null);
        
        // Refresh the scheduled rides list
        fetchScheduledRides(true);
        
        // Notify parent component
        if (onRideUpdate) {
          onRideUpdate();
        }
      }
    } catch (error) {
      console.error('❌ Error updating ride locations:', error);
      toast.error(error.response?.data?.message || 'Failed to update ride locations');
    } finally {
      setEditLoading(false);
    }
  };

  const handleCancelReroute = () => {
    setShowRerouteMap(false);
    setNewPickupLocation(null);
    setNewDestinationLocation(null);
    setRerouteCalculations(null);
  };

  // Calculate rerouting penalty (5% of original fare)
  const calculateReroutePenalty = () => {
    if (!editingRide?.fare?.totalFare) return 0;
    return editingRide.fare.totalFare * 0.05;
  };

  // ✅ ADDED: Check if ride can be edited
  const canEditRide = (ride) => {
    if (!ride.isScheduled || ride.status !== 'scheduled') return false;
    if (ride.driver) return false; // Can't edit if driver assigned
    
    const now = new Date();
    const scheduledTime = new Date(ride.scheduledTime);
    const timeUntilRide = scheduledTime - now;
    const oneHour = 60 * 60 * 1000; // 1 hour
    
    return timeUntilRide > oneHour;
  };

  // ✅ ADDED: Get edit restriction message
  const getEditRestrictionMessage = (ride) => {
    if (ride.driver) {
      return "Cannot edit - driver already assigned";
    }
    
    const now = new Date();
    const scheduledTime = new Date(ride.scheduledTime);
    const timeUntilRide = scheduledTime - now;
    const oneHour = 60 * 60 * 1000;
    
    if (timeUntilRide <= oneHour) {
      return "Cannot edit within 1 hour of scheduled time";
    }
    
    return null;
  };

  // ✅ ADDED: Handle manual refresh
  const handleRefresh = async () => {
    setRefreshing(true);
    await fetchScheduledRides(true);
    toast.info('Scheduled rides updated');
  };

  const formatScheduledTime = (scheduledTime) => {
    const now = new Date();
    const scheduledDate = new Date(scheduledTime);
    const timeDiff = scheduledDate - now;
    const hoursUntil = Math.floor(timeDiff / (1000 * 60 * 60));
    const daysUntil = Math.floor(hoursUntil / 24);

    if (daysUntil > 0) {
      return `${daysUntil} day${daysUntil > 1 ? 's' : ''} from now`;
    } else if (hoursUntil > 0) {
      return `${hoursUntil} hour${hoursUntil > 1 ? 's' : ''} from now`;
    } else {
      return 'Less than 1 hour from now';
    }
  };

  const getTimeUntilRide = (scheduledTime) => {
    const now = new Date();
    const scheduledDate = new Date(scheduledTime);
    return scheduledDate - now;
  };

  const isRideSoon = (scheduledTime) => {
    const timeUntil = getTimeUntilRide(scheduledTime);
    return timeUntil < (30 * 60 * 1000); // Less than 30 minutes
  };

  const isRideVerySoon = (scheduledTime) => {
    const timeUntil = getTimeUntilRide(scheduledTime);
    return timeUntil < (10 * 60 * 1000); // Less than 10 minutes
  };

  // ✅ ADDED: Check if ride is about to be auto-cancelled
  const isRideAboutToExpire = (ride) => {
    if (!ride.scheduledTime) return false;
    const timeUntil = getTimeUntilRide(ride.scheduledTime);
    return timeUntil < (45 * 60 * 1000) && !ride.driver; // 45 minutes and no driver
  };

  // ✅ ADDED: Get cancellation penalty info for display
  const getCancellationInfo = (ride) => {
    const timeUntil = getTimeUntilRide(ride.scheduledTime);
    const thirtyMinutes = 30 * 60 * 1000;
    
    if (timeUntil < thirtyMinutes) {
      return { penalty: true, amount: 5.00, reason: 'Late cancellation' };
    }
    
    if (ride.driver && ride.status === 'accepted') {
      return { penalty: true, amount: 8.00, reason: 'Driver already assigned' };
    }
    
    return { penalty: false, amount: 0, reason: 'No penalty' };
  };

  if (loading) {
    return (
      <div className="d-flex justify-content-center align-items-center py-5">
        <div className="text-center">
          <Loader size={32} className="spinner text-primary mb-3" />
          <p className="text-muted">Loading your scheduled rides...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="scheduled-rides-container">
      {/* Header with Refresh Button */}
      <div className="bg-white border-bottom p-4">
        <div className="d-flex align-items-center justify-content-between">
          <div className="d-flex align-items-center">
            <Calendar size={32} className="text-primary me-3" />
            <div>
              <h2 className="h4 mb-1 fw-bold">Scheduled Rides</h2>
              <p className="text-muted mb-0">
                {scheduledRides.length === 0 
                  ? "You don't have any upcoming scheduled rides"
                  : `You have ${scheduledRides.length} upcoming ride${scheduledRides.length > 1 ? 's' : ''}`
                }
              </p>
            </div>
          </div>
          
          {/* ✅ ADDED: Refresh Button */}
          <button
            className="btn btn-outline-primary btn-sm"
            onClick={handleRefresh}
            disabled={refreshing}
          >
            {refreshing ? (
              <Loader size={16} className="spinner me-2" />
            ) : (
              <RefreshCw size={16} className="me-2" />
            )}
            Refresh
          </button>
        </div>
      </div>

      {/* Scheduled Rides List */}
      <div className="p-4">
        {scheduledRides.length === 0 ? (
          // Empty State
          <div className="text-center py-5">
            <Calendar size={64} className="text-muted mb-3 opacity-50" />
            <h5 className="text-muted mb-2">No Scheduled Rides</h5>
            <p className="text-muted mb-4">
              You haven't scheduled any rides yet. Book a ride and choose "Schedule for later" to see them here.
            </p>
            <div className="d-flex justify-content-center gap-2">
              <div className="bg-light rounded p-3 text-center">
                <Clock size={20} className="text-primary mb-2" />
                <small className="d-block text-muted">Plan ahead</small>
              </div>
              <div className="bg-light rounded p-3 text-center">
                <MapPin size={20} className="text-primary mb-2" />
                <small className="d-block text-muted">Set locations</small>
              </div>
              <div className="bg-light rounded p-3 text-center">
                <CheckCircle size={20} className="text-primary mb-2" />
                <small className="d-block text-muted">Reliable service</small>
              </div>
            </div>
          </div>
        ) : (
          // Scheduled Rides Grid
          <div className="row g-4">
            {scheduledRides.map((ride) => {
              const timeUntil = getTimeUntilRide(ride.scheduledTime);
              const isSoon = isRideSoon(ride.scheduledTime);
              const isVerySoon = isRideVerySoon(ride.scheduledTime);
              const isAboutToExpire = isRideAboutToExpire(ride);
              const cancellationInfo = getCancellationInfo(ride);
              const canEdit = canEditRide(ride);
              const editRestriction = getEditRestrictionMessage(ride);
              
              return (
                <div key={ride._id} className="col-md-6 col-lg-4">
                  <div className={`card h-100 border-0 shadow-sm ${
                    isVerySoon ? 'border-warning' : 
                    isSoon ? 'border-info' : 
                    isAboutToExpire ? 'border-danger' : ''
                  }`}>
                    <div className="card-body">
                      {/* Header with Status */}
                      <div className="d-flex justify-content-between align-items-start mb-3">
                        <div>
                          <h6 className="card-title mb-1">
                            {ride.rideType === 'xl' ? 'XL Ride' : 
                             ride.rideType === 'premium' ? 'Premium Ride' : 'Standard Ride'}
                          </h6>
                          <small className="text-muted">ID: {ride.rideId}</small>
                        </div>
                        <div className="text-end">
                          {isAboutToExpire && (
                            <span className="badge bg-danger text-white">
                              <AlertTriangle size={12} className="me-1" />
                              Expiring Soon
                            </span>
                          )}
                          {isVerySoon && !isAboutToExpire && (
                            <span className="badge bg-warning text-dark">
                              <AlertTriangle size={12} className="me-1" />
                              Very Soon
                            </span>
                          )}
                          {isSoon && !isVerySoon && !isAboutToExpire && (
                            <span className="badge bg-info text-white">
                              <Clock size={12} className="me-1" />
                              Soon
                            </span>
                          )}
                          {!isSoon && !isAboutToExpire && (
                            <span className="badge bg-secondary">
                              <Calendar size={12} className="me-1" />
                              Scheduled
                            </span>
                          )}
                          
                          {/* Driver Assigned Badge */}
                          {ride.driver && (
                            <span className="badge bg-success mt-1">
                              <User size={12} className="me-1" />
                              Driver Assigned
                            </span>
                          )}
                        </div>
                      </div>

                      {/* Time Information */}
                      <div className="mb-3 p-3 bg-light rounded">
                        <div className="d-flex align-items-center mb-2">
                          <Clock size={16} className="text-primary me-2" />
                          <strong>
                            {new Date(ride.scheduledTime).toLocaleString()}
                          </strong>
                        </div>
                        <small className="text-muted">
                          {formatScheduledTime(ride.scheduledTime)}
                        </small>
                        
                        {isAboutToExpire && (
                          <div className="mt-2 p-2 bg-danger bg-opacity-10 rounded">
                            <small className="text-danger">
                              <Ban size={12} className="me-1" />
                              Will auto-cancel soon if no driver accepts
                            </small>
                          </div>
                        )}
                        
                        {isVerySoon && (
                          <div className="mt-2 p-2 bg-warning bg-opacity-10 rounded">
                            <small className="text-warning">
                              <AlertTriangle size={12} className="me-1" />
                              Ride starting soon! {cancellationInfo.penalty && `Cancellation fee: M${cancellationInfo.amount}`}
                            </small>
                          </div>
                        )}
                        
                        {/* Cancellation Penalty Info */}
                        {cancellationInfo.penalty && !isVerySoon && (
                          <div className="mt-2 p-2 bg-warning bg-opacity-10 rounded">
                            <small className="text-warning">
                              <AlertTriangle size={12} className="me-1" />
                              Cancellation fee: M{cancellationInfo.amount}
                            </small>
                          </div>
                        )}
                      </div>

                      {/* Route Information */}
                      <div className="mb-3">
                        <div className="d-flex align-items-start mb-2">
                          <MapPin size={16} className="text-success mt-1 me-2 flex-shrink-0" />
                          <div className="flex-grow-1">
                            <small className="text-muted d-block">Pickup</small>
                            <span className="small">{ride.pickup?.address}</span>
                          </div>
                        </div>
                        
                        <div className="d-flex align-items-start">
                          <Navigation size={16} className="text-primary mt-1 me-2 flex-shrink-0" />
                          <div className="flex-grow-1">
                            <small className="text-muted d-block">Destination</small>
                            <span className="small">{ride.dropoff?.address}</span>
                          </div>
                        </div>
                      </div>

                      {/* Ride Details */}
                      <div className="row small text-muted mb-3">
                        <div className="col-6">
                          <span>Distance:</span>
                          <strong className="d-block">{ride.distance?.toFixed(1)} km</strong>
                        </div>
                        <div className="col-6">
                          <span>Duration:</span>
                          <strong className="d-block">{ride.estimatedDuration} min</strong>
                        </div>
                      </div>

                      {/* Fare Information */}
                      {ride.fare && (
                        <div className="mb-3 p-2 bg-success bg-opacity-10 rounded">
                          <div className="d-flex justify-content-between align-items-center">
                            <span className="small">Estimated Fare:</span>
                            <strong className="text-success">
                              M{ride.fare.totalFare?.toFixed(2)}
                            </strong>
                          </div>
                        </div>
                      )}

                      {/* Actions */}
                      <div className="d-grid gap-2">
                        <button
                          className="btn btn-outline-primary btn-sm"
                          onClick={() => {
                            if (!canEdit) {
                              toast.info(editRestriction || "Cannot edit this ride");
                            } else {
                              setEditingRide(ride);
                              setEditModalOpen(true);
                            }
                          }}
                          disabled={!canEdit}
                          title={editRestriction || "Edit ride details"}
                        >
                          <Edit3 size={14} className="me-1" />
                          {canEdit ? 'Edit Ride' : 'Edit (Locked)'}
                        </button>
                        
                        <button
                          className="btn btn-outline-danger btn-sm"
                          onClick={() => handleCancelScheduledRide(ride._id)}
                          disabled={cancellingId === ride._id}
                        >
                          {cancellingId === ride._id ? (
                            <>
                              <Loader size={14} className="spinner me-1" />
                              Cancelling...
                            </>
                          ) : (
                            <>
                              <Trash2 size={14} className="me-1" />
                              {cancellationInfo.penalty ? `Cancel (M${cancellationInfo.amount} fee)` : 'Cancel Ride'}
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ENHANCED EDIT MODAL WITH REROUTING OPTIONS */}
      {editModalOpen && editingRide && !showRerouteMap && (
        <div className="modal show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex="-1">
          <div className="modal-dialog modal-lg">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  <Edit3 size={20} className="me-2" />
                  Edit Scheduled Ride
                </h5>
                <button 
                  type="button" 
                  className="btn-close" 
                  onClick={() => {
                    setEditModalOpen(false);
                    setEditingRide(null);
                  }}
                ></button>
              </div>
              <div className="modal-body">
                {/* Current Locations with Change Buttons */}
                <div className="row mb-4">
                  <div className="col-md-6">
                    <div className="mb-3">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <label className="form-label fw-medium mb-0">Pickup Location</label>
                        <button
                          className="btn btn-outline-primary btn-sm"
                          onClick={handleStartReroute}
                        >
                          <MapPin size={14} className="me-1" />
                          Change on Map
                        </button>
                      </div>
                      <div className="p-2 bg-light rounded">
                        <small>{editingRide.pickup?.address}</small>
                      </div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="mb-3">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <label className="form-label fw-medium mb-0">Destination</label>
                        <button
                          className="btn btn-outline-primary btn-sm"
                          onClick={handleStartReroute}
                        >
                          <Navigation size={14} className="me-1" />
                          Change on Map
                        </button>
                      </div>
                      <div className="p-2 bg-light rounded">
                        <small>{editingRide.dropoff?.address}</small>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="mb-3">
                  <label className="form-label fw-medium">Current Scheduled Time</label>
                  <div className="p-2 bg-light rounded">
                    <small>{new Date(editingRide.scheduledTime).toLocaleString()}</small>
                  </div>
                </div>

                <div className="alert alert-info">
                  <div className="d-flex align-items-start">
                    <AlertCircle size={16} className="mt-1 me-2 flex-shrink-0" />
                    <div>
                      <small>
                        <strong>Note:</strong> Changing locations will recalculate your fare and may include a 5% rerouting penalty.
                      </small>
                    </div>
                  </div>
                </div>

                <div className="mb-3">
                  <label htmlFor="editScheduledTime" className="form-label fw-medium">
                    New Scheduled Time
                  </label>
                  <input
                    type="datetime-local"
                    className="form-control"
                    id="editScheduledTime"
                    defaultValue={editingRide.scheduledTime.slice(0, 16)}
                    min={new Date(Date.now() + 30 * 60 * 1000).toISOString().slice(0, 16)}
                  />
                  <small className="text-muted">
                    Must be at least 30 minutes from now
                  </small>
                </div>

                <div className="mb-3">
                  <label htmlFor="editSpecialRequests" className="form-label fw-medium">
                    Special Requests
                  </label>
                  <textarea
                    className="form-control"
                    id="editSpecialRequests"
                    rows="3"
                    placeholder="Any special requests for your ride..."
                    defaultValue={editingRide.specialRequests || ''}
                  ></textarea>
                </div>

                {editingRide.fare && (
                  <div className="p-3 bg-light rounded">
                    <h6 className="fw-bold mb-2">Fare Information</h6>
                    <div className="d-flex justify-content-between">
                      <span>Current Fare:</span>
                      <strong className="text-success">M{editingRide.fare.totalFare?.toFixed(2)}</strong>
                    </div>
                    <small className="text-muted">
                      Note: Fare will be recalculated if you change locations (5% penalty may apply)
                    </small>
                  </div>
                )}
              </div>
              <div className="modal-footer">
                <button
                  type="button"
                  className="btn btn-outline-secondary"
                  onClick={() => {
                    setEditModalOpen(false);
                    setEditingRide(null);
                  }}
                  disabled={editLoading}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={async () => {
                    const scheduledTimeInput = document.getElementById('editScheduledTime');
                    const specialRequestsInput = document.getElementById('editSpecialRequests');
                    
                    const editData = {
                      scheduledTime: scheduledTimeInput.value,
                      specialRequests: specialRequestsInput.value
                    };

                    // Validate scheduled time
                    const newScheduledTime = new Date(editData.scheduledTime);
                    const minTime = new Date(Date.now() + 30 * 60 * 1000);
                    
                    if (newScheduledTime <= minTime) {
                      toast.error('New scheduled time must be at least 30 minutes from now');
                      return;
                    }

                    await handleEditScheduledRide(editData);
                  }}
                  disabled={editLoading}
                >
                  {editLoading ? (
                    <>
                      <Loader size={16} className="spinner me-2" />
                      Updating...
                    </>
                  ) : (
                    <>
                      <CheckCircle size={16} className="me-2" />
                      Update Ride
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REROUTE MAP MODAL */}
      {showRerouteMap && editingRide && (
        <div className="modal show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex="-1">
          <div className="modal-dialog modal-xl">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  <RotateCcw size={20} className="me-2" />
                  Change Your Route
                </h5>
                <button type="button" className="btn-close" onClick={handleCancelReroute}></button>
              </div>
              <div className="modal-body p-0">
                <div className="row g-0">
                  {/* Map Section */}
                  <div className="col-lg-8">
                    <div style={{ height: '500px' }}>
                      <MapComponent
                        userLocation={editingRide.pickup?.coordinates}
                        pickupLocation={newPickupLocation}
                        destinationLocation={newDestinationLocation}
                        onLocationSelect={handleLocationSelect}
                        onRideCalculate={handleRerouteCalculate}
                        isHistoricalView={false}
                        readOnly={false}
                      />
                    </div>
                  </div>
                  
                  {/* Reroute Details */}
                  <div className="col-lg-4 bg-light p-3">
                    <h6 className="mb-3">Update Your Route</h6>
                    
                    {/* Current Route Info */}
                    <div className="mb-3 p-3 bg-white rounded">
                      <h6 className="fw-bold mb-2">Current Route</h6>
                      <div className="mb-2">
                        <small className="text-muted d-block">Pickup</small>
                        <span className="small">{editingRide.pickup?.address}</span>
                      </div>
                      <div className="mb-2">
                        <small className="text-muted d-block">Destination</small>
                        <span className="small">{editingRide.dropoff?.address}</span>
                      </div>
                      <div className="d-flex justify-content-between">
                        <small className="text-muted">Current Fare:</small>
                        <small className="fw-bold">M{editingRide.fare?.totalFare?.toFixed(2)}</small>
                      </div>
                    </div>
                    
                    <div className="mb-3">
                      <h6 className="fw-bold text-success mb-2">📍 New Pickup</h6>
                      <p className="mb-1 small">
                        {newPickupLocation ? 
                          `New location selected` : 
                          'Click on map to set pickup'
                        }
                      </p>
                      {newPickupLocation && (
                        <small className="text-muted">
                          Coordinates: {newPickupLocation.lat.toFixed(6)}, {newPickupLocation.lng.toFixed(6)}
                        </small>
                      )}
                    </div>
                    
                    <div className="mb-3">
                      <h6 className="fw-bold text-danger mb-2">🎯 New Destination</h6>
                      <p className="mb-1 small">
                        {newDestinationLocation ? 
                          `New location selected` : 
                          'Click on map to set destination'
                        }
                      </p>
                      {newDestinationLocation && (
                        <small className="text-muted">
                          Coordinates: {newDestinationLocation.lat.toFixed(6)}, {newDestinationLocation.lng.toFixed(6)}
                        </small>
                      )}
                    </div>
                    
                    {rerouteCalculations && (
                      <div className="mt-3 p-3 bg-white rounded">
                        <h6 className="fw-bold mb-2">New Route Details</h6>
                        <div className="d-flex justify-content-between mb-2">
                          <span>Distance:</span>
                          <strong>{rerouteCalculations.distance} km</strong>
                        </div>
                        <div className="d-flex justify-content-between mb-2">
                          <span>Duration:</span>
                          <strong>{rerouteCalculations.duration} min</strong>
                        </div>
                        <div className="d-flex justify-content-between mb-2">
                          <span>Route Fare:</span>
                          <strong className="text-success">
                            M{rerouteCalculations.estimatedPrice?.toFixed(2)}
                          </strong>
                        </div>
                        
                        {/* Rerouting Penalty Information */}
                        <div className="mt-2 p-2 bg-warning bg-opacity-10 rounded">
                          <div className="d-flex justify-content-between small">
                            <span>Rerouting Penalty (5%):</span>
                            <strong className="text-warning">M{calculateReroutePenalty().toFixed(2)}</strong>
                          </div>
                          <div className="d-flex justify-content-between mt-1">
                            <span className="fw-bold">Total with Penalty:</span>
                            <strong className="text-danger">M{(rerouteCalculations.estimatedPrice + calculateReroutePenalty()).toFixed(2)}</strong>
                          </div>
                        </div>

                        {editingRide.fare && (
                          <div className="mt-2 p-2 bg-light rounded">
                            <small className="text-muted d-block">Original Fare: M{editingRide.fare.totalFare?.toFixed(2)}</small>
                            <small className={`d-block ${(rerouteCalculations.estimatedPrice + calculateReroutePenalty()) > editingRide.fare.totalFare ? 'text-danger' : 'text-success'}`}>
                              Total Difference: M{((rerouteCalculations.estimatedPrice + calculateReroutePenalty()) - editingRide.fare.totalFare).toFixed(2)}
                            </small>
                          </div>
                        )}
                      </div>
                    )}
                    
                    <div className="mt-4 d-grid gap-2">
                      <button
                        className="btn btn-success"
                        onClick={handleConfirmReroute}
                        disabled={!newPickupLocation || !newDestinationLocation || editLoading}
                      >
                        {editLoading ? (
                          <>
                            <Loader size={16} className="spinner me-2" />
                            Updating Route...
                          </>
                        ) : (
                          <>
                            <CheckCircle size={16} className="me-2" />
                            Confirm New Route
                          </>
                        )}
                      </button>
                      <button
                        className="btn btn-outline-secondary"
                        onClick={handleCancelReroute}
                        disabled={editLoading}
                      >
                        <X size={16} className="me-2" />
                        Cancel
                      </button>
                    </div>

                    {/* Rerouting Warning */}
                    <div className="mt-3 p-2 bg-warning bg-opacity-10 rounded">
                      <div className="d-flex align-items-start">
                        <AlertCircle size={14} className="text-warning mt-1 me-2 flex-shrink-0" />
                        <small className="text-warning">
                          <strong>Note:</strong> Rerouting incurs a 5% penalty of your original fare. This helps cover system costs for recalculating your route.
                        </small>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Information Card */}
      {scheduledRides.length > 0 && (
        <div className="px-4 pb-4">
          <div className="card border-info">
            <div className="card-body">
              <div className="d-flex align-items-start">
                <AlertCircle size={20} className="text-info mt-1 me-3 flex-shrink-0" />
                <div>
                  <h6 className="card-title text-info mb-2">About Scheduled Rides</h6>
                  <ul className="list-unstyled small mb-0">
                    <li className="mb-1">• Rides are automatically assigned to drivers 30 minutes before scheduled time</li>
                    <li className="mb-1">• <strong>Auto-cancellation:</strong> Rides expire 30 minutes before scheduled time if no driver accepts</li>
                    <li className="mb-1">• <strong>Editing:</strong> You can edit scheduled time, locations, and special requests up to 1 hour before the ride</li>
                    <li className="mb-1">• <strong>Location changes:</strong> 5% rerouting penalty applies for location changes</li>
                    <li className="mb-1">• <strong>Cancellation fees:</strong> M5.00 within 30 minutes, M8.00 if driver already assigned</li>
                    <li className="mb-0">• You'll receive notifications when your driver is assigned</li>
                  </ul>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ScheduledRides;