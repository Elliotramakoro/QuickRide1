// src/components/driver/DriverActiveRide.js
import React, { useState, useEffect } from 'react';
import MapComponent from './DriverMapComponent';

const DriverActiveRide = ({ ride, driverLocation, onRideComplete }) => {
  const [currentStatus, setCurrentStatus] = useState(ride.status);
  const [updating, setUpdating] = useState(false);
  const [timeUntilPickup, setTimeUntilPickup] = useState(null);

  useEffect(() => {
    if (ride.isScheduled) {
      const interval = setInterval(() => {
        const now = new Date();
        const scheduled = new Date(ride.scheduledTime);
        const diff = scheduled - now;
        setTimeUntilPickup(Math.max(0, Math.floor(diff / 60000))); // minutes
      }, 60000);
      return () => clearInterval(interval);
    }
  }, [ride]);

  const updateRideStatus = async (newStatus) => {
    try {
      setUpdating(true);
      const response = await fetch(`/api/rides/${ride._id}/status`, {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${localStorage.getItem('token')}`
        },
        body: JSON.stringify({ status: newStatus })
      });

      const data = await response.json();
      
      if (data.success) {
        setCurrentStatus(newStatus);
        
        if (newStatus === 'completed') {
          onRideComplete(ride._id);
        }
      } else {
        alert(data.message || 'Failed to update status');
      }
    } catch (error) {
      console.error('Error updating ride status:', error);
      alert('Error updating ride status');
    } finally {
      setUpdating(false);
    }
  };

  const getStatusSteps = () => {
    const steps = [
      { key: 'accepted', label: 'Accepted', icon: 'bi-check-circle' },
      { key: 'arriving', label: 'Arriving', icon: 'bi-car-front' },
      { key: 'arrived', label: 'Arrived', icon: 'bi-geo-alt' },
      { key: 'started', label: 'Started', icon: 'bi-play-circle' },
      { key: 'completed', label: 'Completed', icon: 'bi-flag' }
    ];

    const currentIndex = steps.findIndex(step => step.key === currentStatus);
    
    return steps.map((step, index) => ({
      ...step,
      active: index <= currentIndex,
      completed: index < currentIndex
    }));
  };

  const getNextAction = () => {
    switch (currentStatus) {
      case 'accepted': return { label: 'Start to Pickup', action: 'arriving' };
      case 'arriving': return { label: 'Arrived at Pickup', action: 'arrived' };
      case 'arrived': return { label: 'Start Ride', action: 'started' };
      case 'started': return { label: 'Complete Ride', action: 'completed' };
      default: return null;
    }
  };

  const statusSteps = getStatusSteps();
  const nextAction = getNextAction();

  return (
    <div className="container-fluid">
      <div className="row">
        <div className="col-12">
          <div className="card shadow-sm mb-4">
            <div className="card-header bg-success text-white">
              <h4 className="mb-0">
                <i className="bi bi-car-front me-2"></i>
                Active Ride - {ride.rideId}
              </h4>
            </div>
            <div className="card-body">
              {/* Status Progress */}
              <div className="row mb-4">
                <div className="col-12">
                  <div className="d-flex justify-content-between align-items-center">
                    {statusSteps.map((step, index) => (
                      <div key={step.key} className="text-center flex-fill">
                        <div className={`rounded-circle d-inline-flex align-items-center justify-content-center ${
                          step.completed ? 'bg-success' : step.active ? 'bg-primary' : 'bg-light'
                        } text-white`}
                        style={{ width: '50px', height: '50px' }}>
                          <i className={`${step.icon} ${step.completed || step.active ? 'text-white' : 'text-muted'}`}></i>
                        </div>
                        <div className={`mt-2 small ${step.active ? 'fw-bold text-primary' : 'text-muted'}`}>
                          {step.label}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="row">
                {/* Map */}
                <div className="col-md-8">
                  <div className="card">
                    <div className="card-body p-0">
                      <MapComponent
                        driverLocation={driverLocation}
                        pickupLocation={ride.pickup.coordinates}
                        destinationLocation={ride.dropoff.coordinates}
                        showRoute={currentStatus === 'started'}
                        height="400px"
                      />
                    </div>
                  </div>
                </div>

                {/* Ride Details & Controls */}
                <div className="col-md-4">
                  <div className="card">
                    <div className="card-header">
                      <h6 className="mb-0">Ride Information</h6>
                    </div>
                    <div className="card-body">
                      {/* Rider Info */}
                      <div className="mb-3">
                        <small className="text-muted">Rider</small>
                        <p className="mb-1 fw-semibold">
                          {ride.rider?.fullName || 'Loading...'}
                        </p>
                        <small className="text-muted">
                          <i className="bi bi-star-fill text-warning me-1"></i>
                          {ride.rider?.rating || '5.0'} • {ride.rider?.completedRides || 0} rides
                        </small>
                      </div>

                      {/* Pickup & Destination */}
                      <div className="mb-3">
                        <small className="text-muted">Pickup</small>
                        <p className="mb-1 small">{ride.pickup.address}</p>
                        
                        <small className="text-muted">Destination</small>
                        <p className="mb-1 small">{ride.dropoff.address}</p>
                      </div>

                      {/* Ride Details */}
                      <div className="row text-center mb-3">
                        <div className="col-6">
                          <small className="text-muted">Distance</small>
                          <p className="mb-0 fw-bold">{ride.distance?.toFixed(1)} km</p>
                        </div>
                        <div className="col-6">
                          <small className="text-muted">Earnings</small>
                          <p className="mb-0 fw-bold text-success">
                            M{ride.fare.driverEarnings?.toFixed(2)}
                          </p>
                        </div>
                      </div>

                      {ride.isScheduled && timeUntilPickup !== null && (
                        <div className="alert alert-warning">
                          <i className="bi bi-clock me-2"></i>
                          <strong>Scheduled Ride</strong><br />
                          Pickup in {timeUntilPickup} minutes
                        </div>
                      )}

                      {/* Action Button */}
                      {nextAction && (
                        <button
                          className={`btn ${
                            nextAction.action === 'completed' ? 'btn-success' : 'btn-primary'
                          } w-100`}
                          onClick={() => updateRideStatus(nextAction.action)}
                          disabled={updating}
                        >
                          {updating ? (
                            <span className="spinner-border spinner-border-sm me-2"></span>
                          ) : (
                            <i className="bi bi-check-circle me-2"></i>
                          )}
                          {nextAction.label}
                        </button>
                      )}

                      {/* Special Instructions */}
                      {ride.specialRequests && (
                        <div className="alert alert-info mt-3">
                          <i className="bi bi-info-circle me-2"></i>
                          <strong>Special Requests:</strong><br />
                          {ride.specialRequests}
                        </div>
                      )}

                      {/* Cancellation Warning */}
                      <div className="alert alert-warning mt-3">
                        <small>
                          <i className="bi bi-exclamation-triangle me-1"></i>
                          <strong>Note:</strong> If rider cancels now, they will pay M{ride.fare.totalFare * 0.2} cancellation fee
                        </small>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default DriverActiveRide;