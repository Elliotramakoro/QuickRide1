// src/components/driver/AvailableRides.js
import React, { useMemo, useState, useEffect } from 'react';
import MapComponent from './DriverMapComponent';

const RouteView = {
  PICKUP_TO_DROPOFF: 'pickup-to-dropoff',
  DRIVER_TO_PICKUP: 'driver-to-pickup'
};

const AvailableRides = ({
  rides = [],
  driverLocation,
  onAcceptRide,
  onRefresh,
  isOnline
}) => {
  const [selectedRide, setSelectedRide] = useState(null);
  const [routeView, setRouteView] = useState(RouteView.PICKUP_TO_DROPOFF);
  const [isAccepting, setIsAccepting] = useState(false);
  const [lastUpdated, setLastUpdated] = useState(null);

  useEffect(() => {
    if (!selectedRide && rides.length > 0) {
      setSelectedRide(rides[0]);
      return;
    }

    if (selectedRide) {
      const match = rides.find((ride) => ride._id === selectedRide._id);
      if (match) {
        setSelectedRide(match);
      } else if (rides.length > 0) {
        setSelectedRide(rides[0]);
      } else {
        setSelectedRide(null);
      }
    }
  }, [rides, selectedRide]);

  useEffect(() => {
    if (rides.length > 0) {
      setLastUpdated(new Date());
    }
  }, [rides]);

  const handleAcceptRide = async (rideId) => {
    if (!rideId) return;

    try {
      setIsAccepting(true);
      await onAcceptRide(rideId);
    } catch (error) {
      console.error('Error accepting ride:', error);
    } finally {
      setIsAccepting(false);
    }
  };

  const handleRefresh = async () => {
    if (onRefresh) {
      await onRefresh();
      setLastUpdated(new Date());
    }
  };

  const formatCurrency = (amount) => {
    if (typeof amount !== 'number' || Number.isNaN(amount)) return 'M0.00';
    return `M${amount.toFixed(2)}`;
  };

  const formatDistance = (km) => {
    if (typeof km !== 'number' || Number.isNaN(km)) return '—';
    if (km < 1) {
      return `${Math.round(km * 1000)} m`;
    }
    return `${km.toFixed(1)} km`;
  };

  const formatDuration = (minutes) => {
    if (typeof minutes !== 'number' || Number.isNaN(minutes)) return '—';
    if (minutes < 60) {
      return `${minutes} min`;
    }
    const hrs = Math.floor(minutes / 60);
    const mins = minutes % 60;
    return `${hrs}h ${mins}m`;
  };

  const formatTime = (value) => {
    if (!value) return '—';
    return new Date(value).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  };

  const formatDate = (value) => {
    if (!value) return '—';
    return new Date(value).toLocaleDateString();
  };

  const refreshedTimestamp = useMemo(() => {
    if (!lastUpdated) return null;
    return lastUpdated.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }, [lastUpdated]);

  const rideCount = rides.length;

  return (
    <div className="container-fluid">
      <div className="row">
        <div className="col-12">
          <div className="card shadow-sm mb-4">
            <div className="card-header bg-primary text-white d-flex align-items-center justify-content-between">
              <div>
                <h4 className="mb-0">
                  <i className="bi bi-car-front me-2"></i>
                  Available Rides
                </h4>
                <small className="opacity-75">
                  {isOnline ? 'You are online and ready to accept trips.' : 'Go online to start receiving ride requests.'}
                </small>
              </div>
              <div className="d-flex align-items-center gap-2">
                {refreshedTimestamp && (
                  <span className="badge bg-light text-dark">
                    <i className="bi bi-clock me-1"></i>
                    Updated {refreshedTimestamp}
                  </span>
                )}
                <button
                  className="btn btn-outline-light btn-sm"
                  onClick={handleRefresh}
                  disabled={!onRefresh || !isOnline}
                >
                  <i className="bi bi-arrow-clockwise me-1"></i>
                  Refresh
                </button>
              </div>
            </div>
            <div className="card-body">
              {!isOnline ? (
                <div className="text-center py-5">
                  <i className="bi bi-toggle-off text-muted display-1"></i>
                  <h5 className="text-muted mt-3">You are currently offline</h5>
                  <p className="text-muted">Switch to “Online” to start receiving ride requests.</p>
                </div>
              ) : rideCount === 0 ? (
                <div className="text-center py-5">
                  <i className="bi bi-car-front text-muted display-1"></i>
                  <h5 className="text-muted mt-3">No rides available nearby</h5>
                  <p className="text-muted">We’ll notify you when new ride requests appear in your area.</p>
                </div>
              ) : (
                <div className="row g-3">
                  <div className="col-12 col-xl-5">
                    <div className="list-group">
                      {rides.map((ride) => {
                        const isSelected = selectedRide?._id === ride._id;
                        const pickupAddress = ride.pickup?.address || 'Pickup not available';
                        const dropoffAddress = ride.dropoff?.address || 'Destination not available';
                        const riderName = ride.rider?.fullName || 'Rider';
                        const distanceToPickup = ride.proximity?.distanceToPickupKm;
                        const etaToPickup = ride.proximity?.etaToPickupMinutes;

                        return (
                          <div
                            key={ride._id}
                            role="button"
                            tabIndex={0}
                            className={`list-group-item list-group-item-action text-start ${isSelected ? 'active' : ''}`}
                            onClick={() => setSelectedRide(ride)}
                            onKeyDown={(e) => {
                              if (e.key === 'Enter' || e.key === ' ') {
                                e.preventDefault();
                                setSelectedRide(ride);
                              }
                            }}
                          >
                            <div className="d-flex justify-content-between align-items-start">
                              <div className="me-3">
                                <h6 className="mb-1">
                                  {pickupAddress.split(',')[0]}
                                  <small className="text-muted ms-2">
                                    → {dropoffAddress.split(',')[0]}
                                  </small>
                                </h6>
                                <div className="d-flex flex-wrap gap-2">
                                  <span className="badge bg-success-subtle text-success fw-semibold">
                                    {formatCurrency(ride.tripSummary?.fare?.total ?? ride.fare?.totalFare)}
                                  </span>
                                  <span className="badge bg-dark-subtle text-dark">
                                    {formatDistance(ride.tripSummary?.distanceKm ?? ride.distance)}
                                  </span>
                                  <span className="badge bg-primary-subtle text-primary">
                                    {formatDuration(ride.tripSummary?.estimatedDurationMinutes ?? ride.estimatedDuration)}
                                  </span>
                                  {typeof etaToPickup === 'number' && (
                                    <span className="badge bg-info-subtle text-info">
                                      <i className="bi bi-geo-alt me-1"></i>
                                      {formatDistance(distanceToPickup)} away • {formatDuration(etaToPickup)} ETA
                                    </span>
                                  )}
                                </div>
                                <div className="mt-2 small text-muted">
                                  <i className="bi bi-person me-1"></i>
                                  {riderName}
                                  {ride.rider?.rating && (
                                    <span className="ms-2">
                                      <i className="bi bi-star-fill text-warning me-1"></i>
                                      {ride.rider.rating.toFixed(1)}
                                    </span>
                                  )}
                                </div>
                                {ride.customOffer?.offeredByRider && (
                                  <div className="small text-info mt-1">
                                    <i className="bi bi-tag me-1"></i>
                                    Rider offer: {formatCurrency(ride.customOffer.riderPrice)}
                                  </div>
                                )}
                                {ride.scheduling?.isScheduled && (
                                  <div className="small text-warning mt-1">
                                    <i className="bi bi-calendar-event me-1"></i>
                                    Scheduled at {formatTime(ride.scheduling?.scheduledTime)} ({ride.scheduling?.startsInMinutes} min)
                                  </div>
                                )}
                              </div>
                              <div>
                                <button
                                  className="btn btn-success btn-sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    handleAcceptRide(ride._id);
                                  }}
                                  disabled={isAccepting}
                                >
                                  {isAccepting && isSelected ? (
                                    <span className="spinner-border spinner-border-sm"></span>
                                  ) : (
                                    'Accept'
                                  )}
                                </button>
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>

                  <div className="col-12 col-xl-7">
                    {selectedRide ? (
                      <div className="card border-0 shadow-sm">
                        <div className="card-header d-flex flex-wrap gap-2 justify-content-between align-items-center">
                          <div>
                            <h6 className="mb-0">Ride Overview</h6>
                            <small className="text-muted">Ride ID: {selectedRide.rideId || selectedRide._id}</small>
                          </div>
                          <div className="btn-group btn-group-sm" role="group" aria-label="Route view">
                            <button
                              type="button"
                              className={`btn btn-outline-primary ${routeView === RouteView.PICKUP_TO_DROPOFF ? 'active' : ''}`}
                              onClick={() => setRouteView(RouteView.PICKUP_TO_DROPOFF)}
                            >
                              <i className="bi bi-geo me-1"></i>
                              Pickup → Destination
                            </button>
                            <button
                              type="button"
                              className={`btn btn-outline-primary ${routeView === RouteView.DRIVER_TO_PICKUP ? 'active' : ''}`}
                              onClick={() => setRouteView(RouteView.DRIVER_TO_PICKUP)}
                              disabled={!driverLocation}
                            >
                              <i className="bi bi-input-cursor-text me-1"></i>
                              You → Pickup
                            </button>
                          </div>
                        </div>
                        <div className="card-body">
                          <div style={{ height: '260px' }} className="mb-3">
                            <MapComponent
                              driverLocation={driverLocation}
                              pickupLocation={selectedRide.pickup?.coordinates}
                              destinationLocation={selectedRide.dropoff?.coordinates}
                              availableRides={rides}
                              showAvailableRides
                              showRoute
                              routeFromDriver={routeView === RouteView.DRIVER_TO_PICKUP}
                            />
                          </div>

                          <div className="row g-3">
                            <div className="col-12 col-md-6">
                              <div className="border rounded p-3 h-100 bg-light-subtle">
                                <small className="text-muted d-block">Pickup</small>
                                <p className="fw-semibold mb-1">{selectedRide.pickup?.address}</p>
                                <small className="text-muted d-block">Destination</small>
                                <p className="fw-semibold mb-0">{selectedRide.dropoff?.address}</p>
                              </div>
                            </div>
                            <div className="col-12 col-md-6 d-flex flex-column gap-2">
                              <div className="border rounded p-3 bg-light-subtle">
                                <small className="text-muted">Fare Offered</small>
                                <h5 className="fw-bold text-success mb-0">{formatCurrency(selectedRide.tripSummary?.fare?.total)}</h5>
                                <small className="text-muted">Driver earns {formatCurrency(selectedRide.tripSummary?.fare?.driverEarnings)}</small>
                              </div>
                              <div className="border rounded p-3 bg-light-subtle">
                                <small className="text-muted">Trip Distance</small>
                                <h6 className="mb-0">{formatDistance(selectedRide.tripSummary?.distanceKm ?? selectedRide.distance)}</h6>
                                <small className="text-muted">Estimated duration: {formatDuration(selectedRide.tripSummary?.estimatedDurationMinutes ?? selectedRide.estimatedDuration)}</small>
                              </div>
                            </div>
                          </div>

                          <div className="row g-3 mt-1">
                            <div className="col-12 col-md-4">
                              <div className="border rounded p-3">
                                <small className="text-muted d-block">Pickup ETA</small>
                                <span className="fw-semibold">
                                  {formatDuration(selectedRide.proximity?.etaToPickupMinutes)}
                                </span>
                              </div>
                            </div>
                            <div className="col-12 col-md-4">
                              <div className="border rounded p-3">
                                <small className="text-muted d-block">Distance to Pickup</small>
                                <span className="fw-semibold">
                                  {formatDistance(selectedRide.proximity?.distanceToPickupKm)}
                                </span>
                              </div>
                            </div>
                            <div className="col-12 col-md-4">
                              <div className="border rounded p-3">
                                <small className="text-muted d-block">Payment Method</small>
                                <span className="fw-semibold text-uppercase">
                                  {selectedRide.paymentMethod || 'Wallet'}
                                </span>
                              </div>
                            </div>
                          </div>

                          {selectedRide.specialRequests && (
                            <div className="alert alert-warning mt-3">
                              <i className="bi bi-chat-left-text me-2"></i>
                              <strong>Special Request:</strong> {selectedRide.specialRequests}
                            </div>
                          )}

                          {selectedRide.scheduling?.isScheduled && (
                            <div className="alert alert-info mt-3">
                              <i className="bi bi-calendar-event me-2"></i>
                              Scheduled pickup on {formatDate(selectedRide.scheduling?.scheduledTime)} at {formatTime(selectedRide.scheduling?.scheduledTime)}
                              {typeof selectedRide.scheduling?.startsInMinutes === 'number' && (
                                <span className="d-block mt-1">Starts in approximately {formatDuration(selectedRide.scheduling.startsInMinutes)}</span>
                              )}
                            </div>
                          )}

                          <div className="d-grid gap-2 mt-3">
                            <button
                              className="btn btn-success btn-lg"
                              onClick={() => handleAcceptRide(selectedRide._id)}
                              disabled={isAccepting}
                            >
                              {isAccepting ? (
                                <>
                                  <span className="spinner-border spinner-border-sm me-2"></span>
                                  Accepting ride...
                                </>
                              ) : (
                                <>
                                  <i className="bi bi-check-circle me-2"></i>
                                  Accept Ride & Navigate
                                </>
                              )}
                            </button>
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-5">
                        <i className="bi bi-map text-muted display-1"></i>
                        <p className="text-muted mt-3">Select a ride from the list to view details and the route.</p>
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AvailableRides;