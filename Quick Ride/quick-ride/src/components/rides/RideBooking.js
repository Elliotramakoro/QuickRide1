// src/components/rides/RideBooking.js - ENHANCED WITH SCHEDULING
import React, { useState, useEffect } from 'react';
import { 
  MapPin, Navigation, Car, Clock, DollarSign, Edit2, 
  AlertCircle, Calendar, Clock as ClockIcon 
} from 'lucide-react';
import { toast } from 'react-toastify';

const RideBooking = ({
  userLocation,
  pickupLocation,
  destinationLocation,
  rideDetails,
  onUseCurrentLocation,
  onBookRide,
  loading,
  user
}) => {
  const [customOffer, setCustomOffer] = useState('');
  const [showCustomOffer, setShowCustomOffer] = useState(false);
  const [finalPrice, setFinalPrice] = useState(0);
  const [profileComplete, setProfileComplete] = useState(false);
  const [isScheduled, setIsScheduled] = useState(false);
  const [scheduledTime, setScheduledTime] = useState('');

  useEffect(() => {
    setFinalPrice(rideDetails.estimatedPrice || 0);
    setCustomOffer('');
    setShowCustomOffer(false);
    checkProfileCompletion();
    
    // Set default scheduled time to 1 hour from now
    const defaultTime = new Date();
    defaultTime.setHours(defaultTime.getHours() + 1);
    defaultTime.setMinutes(0);
    defaultTime.setSeconds(0);
    setScheduledTime(defaultTime.toISOString().slice(0, 16));
  }, [rideDetails.estimatedPrice, user]);

  const checkProfileCompletion = () => {
    if (!user) {
      setProfileComplete(false);
      return false;
    }
    
    const requiredFields = ['fullName', 'email', 'phone'];
    const isComplete = requiredFields.every(field => 
      user[field] && user[field].trim() !== ''
    );
    
    setProfileComplete(isComplete);
    return isComplete;
  };

  const handleCustomOfferChange = (value) => {
    setCustomOffer(value);
    if (value && !isNaN(value) && parseFloat(value) > 0) {
      setFinalPrice(parseFloat(value));
    } else {
      setFinalPrice(rideDetails.estimatedPrice || 0);
    }
  };

  const validateScheduledTime = (time) => {
    if (!time) return false;
    
    const scheduledDateTime = new Date(time);
    const now = new Date();
    const minScheduledTime = new Date(now.getTime() + 30 * 60 * 1000); // 30 minutes from now
    
    return scheduledDateTime > minScheduledTime;
  };

  const handleBookRide = () => {
    // ✅ Validation only — NO API CALL HERE
    if (!checkProfileCompletion()) {
      toast.error('Please complete your profile before booking a ride');
      return;
    }

    if (!pickupLocation || !destinationLocation) {
      toast.error('Please set both pickup and destination locations');
      return;
    }

    if (isScheduled && !validateScheduledTime(scheduledTime)) {
      toast.error('Scheduled time must be at least 30 minutes from now');
      return;
    }

    const rideData = {
      pickup: {
        address: 'Selected on map',
        coordinates: {
          lat: pickupLocation.lat,
          lng: pickupLocation.lng
        }
      },
      dropoff: {
        address: 'Selected on map',
        coordinates: {
          lat: destinationLocation.lat,
          lng: destinationLocation.lng
        }
      },
      rideType: 'standard',
      paymentMethod: 'card',
      isScheduled: isScheduled,
      scheduledTime: isScheduled ? scheduledTime : null,
      riderOfferedPrice: customOffer ? parseFloat(customOffer) : null,
      useSystemPricing: !customOffer
    };

    // ✅ ONLY trigger parent callback — let RiderDashboard handle API
    onBookRide(rideData);
  };

  const formatScheduledTime = (timeString) => {
    if (!timeString) return '';
    const date = new Date(timeString);
    return date.toLocaleString('en-LS', {
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const getMinScheduledTime = () => {
    const minTime = new Date();
    minTime.setMinutes(minTime.getMinutes() + 30);
    return minTime.toISOString().slice(0, 16);
  };

  return (
    <div className="card border-0 shadow-sm">
      <div className="card-body">
        <h5 className="card-title fw-bold mb-4">Ride Details</h5>
        
        {!profileComplete && (
          <div className="alert alert-warning d-flex align-items-center mb-3">
            <AlertCircle size={18} className="me-2" />
            <div>
              <strong>Complete Your Profile</strong>
              <small className="d-block">You need to complete your profile before booking rides</small>
            </div>
          </div>
        )}

        {/* Scheduling Toggle */}
        <div className="mb-4">
          <div className="d-flex justify-content-between align-items-center mb-3">
            <h6 className="mb-0">Ride Timing</h6>
            <div className="form-check form-switch">
              <input
                className="form-check-input"
                type="checkbox"
                id="scheduleToggle"
                checked={isScheduled}
                onChange={(e) => setIsScheduled(e.target.checked)}
                disabled={!profileComplete}
              />
              <label className="form-check-label" htmlFor="scheduleToggle">
                {isScheduled ? 'Schedule for Later' : 'Book Now'}
              </label>
            </div>
          </div>

          {isScheduled && (
            <div className="p-3 bg-light rounded-3">
              <div className="d-flex align-items-center mb-2">
                <Calendar size={16} className="text-primary me-2" />
                <small className="text-muted">Schedule Your Ride</small>
              </div>
              
              <div className="mb-3">
                <label htmlFor="scheduledTime" className="form-label small fw-medium">
                  Select Date & Time
                </label>
                <input
                  type="datetime-local"
                  className="form-control"
                  id="scheduledTime"
                  value={scheduledTime}
                  onChange={(e) => setScheduledTime(e.target.value)}
                  min={getMinScheduledTime()}
                />
                <small className="text-muted">
                  Must be at least 30 minutes from now
                </small>
              </div>

              {scheduledTime && validateScheduledTime(scheduledTime) && (
                <div className="alert alert-info p-2 small">
                  <ClockIcon size={14} className="me-1" />
                  Scheduled for: <strong>{formatScheduledTime(scheduledTime)}</strong>
                </div>
              )}

              {scheduledTime && !validateScheduledTime(scheduledTime) && (
                <div className="alert alert-warning p-2 small">
                  <AlertCircle size={14} className="me-1" />
                  Please select a time at least 30 minutes from now
                </div>
              )}
            </div>
          )}
        </div>

        <div className="mb-4">
          <div className="d-flex align-items-center mb-3 p-3 bg-light rounded-3">
            <div className="bg-primary text-white rounded-circle p-2 me-3">
              <MapPin size={16} />
            </div>
            <div className="flex-grow-1">
              <small className="text-muted d-block">Pickup Location</small>
              {pickupLocation ? (
                <span className="fw-medium text-success">📍 Selected on map</span>
              ) : (
                <span className="text-muted">Click on map to set</span>
              )}
            </div>
          </div>

          <div className="d-flex align-items-center p-3 bg-light rounded-3">
            <div className="bg-danger text-white rounded-circle p-2 me-3">
              <MapPin size={16} />
            </div>
            <div className="flex-grow-1">
              <small className="text-muted d-block">Destination</small>
              {destinationLocation ? (
                <span className="fw-medium text-success">🎯 Selected on map</span>
              ) : (
                <span className="text-muted">Click on map to set</span>
              )}
            </div>
          </div>
        </div>

        <button 
          className="btn btn-outline-primary w-100 mb-4"
          onClick={onUseCurrentLocation}
          disabled={!userLocation}
        >
          <Navigation size={16} className="me-2" />
          {userLocation ? 'Use My Current Location' : 'Getting Location...'}
        </button>

        {rideDetails.distance > 0 && (
          <div className="bg-light rounded-3 p-3 mb-4">
            <h6 className="fw-bold mb-3">Route Information</h6>
            
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-muted">
                <MapPin size={14} className="me-1" />
                Distance:
              </span>
              <strong>{rideDetails.distance} km</strong>
            </div>
            
            <div className="d-flex justify-content-between align-items-center mb-2">
              <span className="text-muted">
                <Clock size={14} className="me-1" />
                Estimated Time:
              </span>
              <strong>{rideDetails.duration} mins</strong>
            </div>
            
            <div className="d-flex justify-content-between align-items-center mb-3">
              <span className="text-muted">
                <DollarSign size={14} className="me-1" />
                System Estimate:
              </span>
              <strong className="text-success">M{rideDetails.estimatedPrice}</strong>
            </div>

            <div className="border-top pt-3">
              <div className="d-flex justify-content-between align-items-center mb-2">
                <span className="fw-medium">Make Your Offer:</span>
                <button 
                  className="btn btn-sm btn-outline-secondary"
                  onClick={() => setShowCustomOffer(!showCustomOffer)}
                  disabled={!profileComplete}
                >
                  <Edit2 size={14} className="me-1" />
                  {showCustomOffer ? 'Cancel' : 'Custom Offer'}
                </button>
              </div>

              {showCustomOffer && (
                <div className="mb-2">
                  <div className="input-group input-group-sm">
                    <span className="input-group-text">M</span>
                    <input
                      type="number"
                      className="form-control"
                      placeholder={rideDetails.estimatedPrice.toString()}
                      value={customOffer}
                      onChange={(e) => handleCustomOfferChange(e.target.value)}
                      min="1"
                      step="0.5"
                    />
                  </div>
                  <small className="text-muted">
                    Offer your price. Drivers will see this amount.
                  </small>
                </div>
              )}

              <div className="d-flex justify-content-between align-items-center mt-2 p-2 bg-white rounded">
                <strong>Final Offer to Drivers:</strong>
                <strong className="text-success fs-5">M{finalPrice}</strong>
              </div>

              {customOffer && parseFloat(customOffer) < rideDetails.estimatedPrice && (
                <div className="alert alert-warning mt-2 p-2 small">
                  ⚠️ Your offer is lower than system estimate. Drivers may decline.
                </div>
              )}

              {customOffer && parseFloat(customOffer) > rideDetails.estimatedPrice && (
                <div className="alert alert-info mt-2 p-2 small">
                  💡 Your offer is higher! Drivers will be more likely to accept.
                </div>
              )}
            </div>
          </div>
        )}

        <button 
          className="btn btn-primary btn-lg w-100 py-3"
          onClick={handleBookRide}
          disabled={
            !pickupLocation || 
            !destinationLocation || 
            loading || 
            !profileComplete || 
            finalPrice <= 0 ||
            (isScheduled && !validateScheduledTime(scheduledTime))
          }
        >
          {loading ? (
            <>
              <span className="spinner-border spinner-border-sm me-2" role="status"></span>
              Processing...
            </>
          ) : (
            <>
              <Car size={20} className="me-2" />
              {!profileComplete 
                ? 'Complete Profile to Book' 
                : isScheduled 
                  ? `Schedule Ride - M${finalPrice}`
                  : `Book Ride Now - M${finalPrice}`
              }
            </>
          )}
        </button>

        {!pickupLocation && (
          <div className="mt-3 p-2 bg-info bg-opacity-10 rounded text-center">
            <small className="text-info">
              💡 <strong>First:</strong> Click on the map to set pickup location
            </small>
          </div>
        )}

        {pickupLocation && !destinationLocation && (
          <div className="mt-3 p-2 bg-warning bg-opacity-10 rounded text-center">
            <small className="text-warning">
              🎯 <strong>Next:</strong> Click on the map to set destination
            </small>
          </div>
        )}

        {isScheduled && !validateScheduledTime(scheduledTime) && (
          <div className="mt-3 p-2 bg-danger bg-opacity-10 rounded text-center">
            <small className="text-danger">
              ⚠️ <strong>Please fix:</strong> Scheduled time must be at least 30 minutes from now
            </small>
          </div>
        )}
      </div>
    </div>
  );
};

export default RideBooking;