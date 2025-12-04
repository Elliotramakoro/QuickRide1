// src/components/rides/ActiveRide.js - ENHANCED WITH TIMEOUT NOTIFICATIONS & OFFER INCREASE
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  MapPin, Navigation, Clock, User, Car, Phone, 
  MessageCircle, AlertTriangle, CheckCircle, Loader,
  X, Star, Map, RotateCcw, AlertCircle, History,
  DollarSign, TrendingUp, Shield
} from 'lucide-react';
import { toast } from 'react-toastify';
import MapComponent from '../map/MapComponent';

const ActiveRide = ({ ride, onRideUpdate, onCancelRide, onReroute }) => {
  const [loading, setLoading] = useState(false);
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [driverLocation, setDriverLocation] = useState(null);
  const [showRerouteMap, setShowRerouteMap] = useState(false);
  const [newPickupLocation, setNewPickupLocation] = useState(null);
  const [newDestinationLocation, setNewDestinationLocation] = useState(null);
  const [rerouteCalculations, setRerouteCalculations] = useState(null);
  
  // ✅ ADDED: Timeout notification state
  const [showOfferIncreaseModal, setShowOfferIncreaseModal] = useState(false);
  const [timeoutData, setTimeoutData] = useState(null);
  const [increasingOffer, setIncreasingOffer] = useState(false);

  useEffect(() => {
    let interval;
    if (ride && ride.requestedAt) {
      const startTime = new Date(ride.requestedAt).getTime();
      interval = setInterval(() => {
        setTimeElapsed(Math.floor((Date.now() - startTime) / 1000));
      }, 1000);
    }
    return () => clearInterval(interval);
  }, [ride]);

  useEffect(() => {
    // Simulate driver location updates for active rides
    if (ride?.driver && ride.status !== 'completed' && ride.status !== 'cancelled') {
      const interval = setInterval(() => {
        // In real app, this would come from WebSocket or API
        setDriverLocation({
          lat: ride.pickup.coordinates.lat + (Math.random() - 0.5) * 0.01,
          lng: ride.pickup.coordinates.lng + (Math.random() - 0.5) * 0.01
        });
      }, 5000);
      return () => clearInterval(interval);
    }
  }, [ride]);

  // ✅ ADDED: Timeout notification checking
  useEffect(() => {
    if (ride?.status === 'pending' && !ride.driver) {
      const checkTimeout = async () => {
        try {
          const token = localStorage.getItem('token');
          const response = await axios.get(`/api/rides/${ride._id}/timeout-check`, {
            headers: { Authorization: `Bearer ${token}` }
          });

          if (response.data.success && response.data.timeout && !showOfferIncreaseModal) {
            setTimeoutData(response.data);
            setShowOfferIncreaseModal(true);
            console.log('⏰ Timeout detected, showing offer increase modal');
          }
        } catch (error) {
          console.error('Timeout check error:', error);
        }
      };

      // Check every 30 seconds after 8 minutes (to catch at 10 minutes)
      const timer = setTimeout(checkTimeout, 8 * 60 * 1000);
      const interval = setInterval(checkTimeout, 30 * 1000);

      return () => {
        clearTimeout(timer);
        clearInterval(interval);
      };
    }
  }, [ride, showOfferIncreaseModal]);

  // ✅ ADDED: Handle offer increase
  const handleIncreaseOffer = async (newPrice) => {
    try {
      setIncreasingOffer(true);
      const token = localStorage.getItem('token');
      
      const response = await axios.put(`/api/rides/${ride._id}/increase-offer`, 
        { newPrice },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      if (response.data.success) {
        toast.success('Offer increased successfully! Drivers will see your new price.');
        setShowOfferIncreaseModal(false);
        if (onRideUpdate) {
          onRideUpdate(response.data.ride);
        }
      }
    } catch (error) {
      console.error('Error increasing offer:', error);
      toast.error(error.response?.data?.message || 'Failed to increase offer');
    } finally {
      setIncreasingOffer(false);
    }
  };

  // ✅ ADDED: Handle offer increase modal actions
  const handleAcceptIncrease = () => {
    if (timeoutData?.suggestedIncrease) {
      handleIncreaseOffer(parseFloat(timeoutData.suggestedIncrease));
    }
  };

  const handleCustomIncrease = () => {
    const customPrice = prompt(
      'Enter your new offer amount:',
      timeoutData?.suggestedIncrease || (ride.fare.totalFare * 1.2).toFixed(2)
    );
    
    if (customPrice && !isNaN(customPrice)) {
      const newPrice = parseFloat(customPrice);
      if (newPrice > ride.fare.totalFare) {
        handleIncreaseOffer(newPrice);
      } else {
        toast.error('New price must be higher than current offer');
      }
    }
  };

  const handleDeclineIncrease = () => {
    setShowOfferIncreaseModal(false);
    toast.info('We will continue searching for drivers with your current offer');
  };

  const formatTime = (seconds) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  const handleCancelRide = async () => {
    if (!window.confirm('Are you sure you want to cancel this ride?')) {
      return;
    }

    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      
      await axios.put(`/api/rides/${ride._id}/cancel`, 
        { reason: 'Changed my mind' },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      toast.success('Ride cancelled successfully');
      if (onCancelRide) onCancelRide();
    } catch (error) {
      console.error('Error cancelling ride:', error);
      toast.error(error.response?.data?.message || 'Failed to cancel ride');
    } finally {
      setLoading(false);
    }
  };

  const handleContactDriver = () => {
    if (ride.driver?.phone) {
      window.open(`tel:${ride.driver.phone}`);
    } else {
      toast.info('Driver phone number not available');
    }
  };

  // Rerouting functionality
  const handleStartReroute = () => {
    if (ride.status !== 'pending') {
      toast.warning('Rerouting is only available for pending rides');
      return;
    }
    setShowRerouteMap(true);
    // Initialize with current locations
    setNewPickupLocation(ride.pickup?.coordinates);
    setNewDestinationLocation(ride.dropoff?.coordinates);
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
      setLoading(true);
      const token = localStorage.getItem('token');
      
      const response = await axios.put(`/api/rides/${ride._id}/reroute`, 
        {
          newPickup: newPickupLocation,
          newDropoff: newDestinationLocation,
          newDistance: rerouteCalculations?.distance,
          newDuration: rerouteCalculations?.duration,
          newFare: rerouteCalculations?.estimatedPrice
        },
        { headers: { Authorization: `Bearer ${token}` } }
      );

      const updatedRide = response.data.ride;
      
      if (updatedRide.penaltyApplied) {
        toast.success(`Ride route updated successfully! Rerouting penalty applied: M${updatedRide.penaltyAmount?.toFixed(2)}`);
      } else {
        toast.success('Ride route updated successfully!');
      }
      
      setShowRerouteMap(false);
      
      if (onReroute) {
        onReroute(updatedRide);
      }
    } catch (error) {
      console.error('Error rerouting ride:', error);
      toast.error(error.response?.data?.message || 'Failed to update ride route');
    } finally {
      setLoading(false);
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
    if (!ride.fare?.totalFare) return 0;
    return ride.fare.totalFare * 0.05;
  };

  const getStatusMessage = () => {
    switch (ride.status) {
      case 'scheduled':
        return {
          title: 'Ride Scheduled',
          message: `Your ride is scheduled for ${new Date(ride.scheduledTime).toLocaleString()}`,
          icon: <Clock size={24} className="text-info" />,
          color: 'info'
        };
      case 'pending':
        return {
          title: 'Looking for drivers',
          message: 'We are finding the best driver for your route',
          icon: <Loader size={24} className="spinner text-info" />,
          color: 'info'
        };
      case 'accepted':
        return {
          title: 'Driver on the way',
          message: 'Your driver is heading to your pickup location',
          icon: <Car size={24} className="text-primary" />,
          color: 'primary'
        };
      case 'arriving':
        return {
          title: 'Driver arriving',
          message: 'Your driver will arrive shortly',
          icon: <MapPin size={24} className="text-warning" />,
          color: 'warning'
        };
      case 'arrived':
        return {
          title: 'Driver has arrived',
          message: 'Your driver is waiting at the pickup location',
          icon: <CheckCircle size={24} className="text-success" />,
          color: 'success'
        };
      case 'started':
        return {
          title: 'Ride in progress',
          message: 'You are on your way to the destination',
          icon: <Navigation size={24} className="text-success" />,
          color: 'success'
        };
      case 'completed':
        return {
          title: 'Ride completed',
          message: 'Thank you for riding with us',
          icon: <CheckCircle size={24} className="text-success" />,
          color: 'success'
        };
      case 'cancelled':
        return {
          title: 'Ride cancelled',
          message: 'This ride has been cancelled',
          icon: <X size={24} className="text-danger" />,
          color: 'danger'
        };
      default:
        return {
          title: 'Ride status unknown',
          message: 'Please check ride details',
          icon: <AlertTriangle size={24} className="text-secondary" />,
          color: 'secondary'
        };
    }
  };

  if (!ride) {
    return (
      <div className="text-center py-4">
        <p className="text-muted">No active ride</p>
      </div>
    );
  }

  const statusInfo = getStatusMessage();
  const reroutePenalty = calculateReroutePenalty();
  const totalWithPenalty = rerouteCalculations ? rerouteCalculations.estimatedPrice + reroutePenalty : 0;

  return (
    <div className="active-ride-container">
      {/* ✅ ADDED: Offer Increase Modal */}
      {showOfferIncreaseModal && timeoutData && (
        <div className="modal show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex="-1">
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content">
              <div className="modal-header bg-warning text-dark">
                <h5 className="modal-title">
                  <TrendingUp size={20} className="me-2" />
                  Attract More Drivers
                </h5>
              </div>
              <div className="modal-body">
                <div className="text-center mb-4">
                  <AlertTriangle size={48} className="text-warning mb-3" />
                  <h5 className="text-warning">No Drivers Available Yet</h5>
                  <p className="text-muted">
                    {timeoutData.message}
                  </p>
                </div>

                <div className="card mb-3">
                  <div className="card-body">
                    <div className="row text-center">
                      <div className="col-6">
                        <small className="text-muted d-block">Current Offer</small>
                        <strong className="h5 text-primary">M{timeoutData.currentOffer}</strong>
                      </div>
                      <div className="col-6">
                        <small className="text-muted d-block">Suggested</small>
                        <strong className="h5 text-success">M{timeoutData.suggestedIncrease}</strong>
                      </div>
                    </div>
                    <div className="mt-2 text-center">
                      <small className="text-muted">
                        Wait time: {timeoutData.waitTime} minutes
                      </small>
                    </div>
                  </div>
                </div>

                <div className="alert alert-info">
                  <div className="d-flex align-items-start">
                    <Shield size={16} className="mt-1 me-2 flex-shrink-0" />
                    <small>
                      <strong>Tip:</strong> Increasing your offer makes your ride more visible to drivers and helps you get matched faster.
                    </small>
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button
                  className="btn btn-success"
                  onClick={handleAcceptIncrease}
                  disabled={increasingOffer}
                >
                  {increasingOffer ? (
                    <>
                      <Loader size={16} className="spinner me-2" />
                      Increasing...
                    </>
                  ) : (
                    <>
                      <CheckCircle size={16} className="me-2" />
                      Use Suggested (M{timeoutData.suggestedIncrease})
                    </>
                  )}
                </button>
                <button
                  className="btn btn-outline-primary"
                  onClick={handleCustomIncrease}
                  disabled={increasingOffer}
                >
                  <DollarSign size={16} className="me-2" />
                  Custom Amount
                </button>
                <button
                  className="btn btn-outline-secondary"
                  onClick={handleDeclineIncrease}
                  disabled={increasingOffer}
                >
                  <X size={16} className="me-2" />
                  Keep Current
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Reroute Map Modal */}
      {showRerouteMap && (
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
                        userLocation={ride.pickup?.coordinates}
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
                        <span className="small">{ride.pickup?.address}</span>
                      </div>
                      <div className="mb-2">
                        <small className="text-muted d-block">Destination</small>
                        <span className="small">{ride.dropoff?.address}</span>
                      </div>
                      <div className="d-flex justify-content-between">
                        <small className="text-muted">Current Fare:</small>
                        <small className="fw-bold">M{ride.fare?.totalFare?.toFixed(2)}</small>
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
                            <strong className="text-warning">M{reroutePenalty.toFixed(2)}</strong>
                          </div>
                          <div className="d-flex justify-content-between mt-1">
                            <span className="fw-bold">Total with Penalty:</span>
                            <strong className="text-danger">M{totalWithPenalty.toFixed(2)}</strong>
                          </div>
                        </div>

                        {ride.fare && (
                          <div className="mt-2 p-2 bg-light rounded">
                            <small className="text-muted d-block">Original Fare: M{ride.fare.totalFare?.toFixed(2)}</small>
                            <small className={`d-block ${totalWithPenalty > ride.fare.totalFare ? 'text-danger' : 'text-success'}`}>
                              Total Difference: M{(totalWithPenalty - ride.fare.totalFare).toFixed(2)}
                            </small>
                          </div>
                        )}
                      </div>
                    )}
                    
                    <div className="mt-4 d-grid gap-2">
                      <button
                        className="btn btn-success"
                        onClick={handleConfirmReroute}
                        disabled={!newPickupLocation || !newDestinationLocation || loading}
                      >
                        {loading ? (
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
                        disabled={loading}
                      >
                        <X size={16} className="me-2" />
                        Cancel
                      </button>
                    </div>

                    {/* Rerouting Warning */}
                    <div className="mt-3 p-2 bg-danger bg-opacity-10 rounded">
                      <div className="d-flex align-items-start">
                        <AlertCircle size={14} className="text-danger mt-1 me-2 flex-shrink-0" />
                        <small className="text-danger">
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

      {/* Status Header */}
      <div className={`card border-${statusInfo.color} mb-4`}>
        <div className="card-body">
          <div className="d-flex align-items-center">
            <div className="me-3">
              {statusInfo.icon}
            </div>
            <div className="flex-grow-1">
              <h5 className={`card-title text-${statusInfo.color} mb-1`}>
                {statusInfo.title}
              </h5>
              <p className="card-text mb-0">{statusInfo.message}</p>
              
              {/* Show scheduled time if applicable */}
              {ride.isScheduled && ride.scheduledTime && (
                <small className="text-muted">
                  <Clock size={12} className="me-1" />
                  Scheduled for: {new Date(ride.scheduledTime).toLocaleString()}
                </small>
              )}
            </div>
            <div className="text-end">
              <div className="text-muted small">Time elapsed</div>
              <div className="h6 mb-0">
                <Clock size={16} className="me-1" />
                {formatTime(timeElapsed)}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Driver Info */}
      {ride.driver && (
        <div className="card mb-4">
          <div className="card-body">
            <h6 className="card-title mb-3">Your Driver</h6>
            <div className="d-flex align-items-center">
              <div className="flex-shrink-0">
                <div className="bg-primary text-white rounded-circle d-flex align-items-center justify-content-center" 
                     style={{width: '50px', height: '50px'}}>
                  <User size={24} />
                </div>
              </div>
              <div className="flex-grow-1 ms-3">
                <h6 className="mb-1">{ride.driver.fullName}</h6>
                <div className="d-flex align-items-center mb-1">
                  <Star size={14} className="text-warning me-1" fill="currentColor" />
                  <span className="text-muted">
                    {ride.driver.rating?.toFixed(1) || '5.0'} 
                    {ride.driver.totalRatings && ` (${ride.driver.totalRatings})`}
                  </span>
                </div>
                {ride.driver.driverInfo?.vehicle && (
                  <small className="text-muted">
                    {ride.driver.driverInfo.vehicle.color} {ride.driver.driverInfo.vehicle.make} {ride.driver.driverInfo.vehicle.model} • {ride.driver.driverInfo.vehicle.plate}
                  </small>
                )}
              </div>
              <div className="flex-shrink-0">
                <button 
                  className="btn btn-outline-primary btn-sm me-2"
                  onClick={handleContactDriver}
                  disabled={!ride.driver.phone}
                >
                  <Phone size={16} />
                </button>
                <button className="btn btn-outline-secondary btn-sm">
                  <MessageCircle size={16} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Ride Details */}
      <div className="card mb-4">
        <div className="card-body">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="card-title mb-0">Ride Details</h6>
            {ride.rerouteHistory && ride.rerouteHistory.length > 0 && (
              <span className="badge bg-warning text-dark">
                <History size={12} className="me-1" />
                Rerouted {ride.rerouteHistory.length} time(s)
              </span>
            )}
          </div>
          
          <div className="d-flex align-items-start mb-3">
            <MapPin size={20} className="text-success mt-1 me-3" />
            <div className="flex-grow-1">
              <small className="text-muted d-block">Pickup</small>
              <span>{ride.pickup?.address}</span>
              <small className="text-muted d-block mt-1">
                {ride.pickup?.coordinates?.lat?.toFixed(6)}, {ride.pickup?.coordinates?.lng?.toFixed(6)}
              </small>
            </div>
          </div>

          <div className="d-flex align-items-start mb-3">
            <Navigation size={20} className="text-primary mt-1 me-3" />
            <div className="flex-grow-1">
              <small className="text-muted d-block">Destination</small>
              <span>{ride.dropoff?.address}</span>
              <small className="text-muted d-block mt-1">
                {ride.dropoff?.coordinates?.lat?.toFixed(6)}, {ride.dropoff?.coordinates?.lng?.toFixed(6)}
              </small>
            </div>
          </div>

          <div className="row">
            <div className="col-6">
              <small className="text-muted d-block">Distance</small>
              <strong>{ride.distance?.toFixed(2)} km</strong>
            </div>
            <div className="col-6">
              <small className="text-muted d-block">Est. Duration</small>
              <strong>{ride.estimatedDuration} min</strong>
            </div>
          </div>

          {ride.fare && (
            <div className="mt-3 p-3 bg-light rounded">
              <div className="d-flex justify-content-between align-items-center">
                <span className="text-muted">Total Fare</span>
                <strong className="h5 text-success mb-0">
                  M{ride.fare.totalFare?.toFixed(2)}
                </strong>
              </div>
              
              {ride.fare.riderOfferedPrice && (
                <small className="text-muted d-block">
                  Custom offer: M{ride.fare.riderOfferedPrice}
                </small>
              )}
              
              {ride.fare.reroutePenalty > 0 && (
                <small className="text-warning d-block">
                  Includes rerouting penalty: M{ride.fare.reroutePenalty?.toFixed(2)}
                </small>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Actions */}
      {ride.status !== 'completed' && ride.status !== 'cancelled' && (
        <div className="card">
          <div className="card-body">
            <h6 className="card-title mb-3">Ride Actions</h6>
            <div className="d-grid gap-2">
              {/* Reroute Button - Only show for pending rides */}
              {ride.status === 'pending' && (
                <button
                  className="btn btn-outline-warning"
                  onClick={handleStartReroute}
                >
                  <RotateCcw size={16} className="me-2" />
                  Change Route
                </button>
              )}
              
              {ride.status === 'pending' && (
                <button
                  className="btn btn-outline-danger"
                  onClick={handleCancelRide}
                  disabled={loading}
                >
                  {loading ? (
                    <>
                      <Loader size={16} className="spinner me-2" />
                      Cancelling...
                    </>
                  ) : (
                    <>
                      <X size={16} className="me-2" />
                      Cancel Ride
                    </>
                  )}
                </button>
              )}
              
              <button className="btn btn-outline-secondary">
                <MessageCircle size={16} className="me-2" />
                Contact Support
              </button>
              
              <button className="btn btn-outline-primary">
                <Map size={16} className="me-2" />
                View Route Map
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Map Integration Placeholder */}
      {driverLocation && (
        <div className="card mt-4">
          <div className="card-body">
            <h6 className="card-title mb-3">Driver Location</h6>
            <div className="bg-light rounded text-center py-4">
              <p className="text-muted mb-2">Live driver tracking would be displayed here</p>
              <small className="text-muted">
                Driver is approximately {Math.round(ride.distance * 1000)}m away
              </small>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default ActiveRide;