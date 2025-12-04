// src/components/rides/RideHistory.js - SIMPLIFIED VERSION
import React, { useState, useEffect } from 'react';
import axios from 'axios';
import { 
  Clock, MapPin, Car, User, Star, Calendar, 
  DollarSign, Navigation, Clock3, CheckCircle, 
  XCircle, AlertCircle, Search, Filter, Download,
  Loader, Map, Eye, X, Layers, BarChart3
} from 'lucide-react';
import { toast } from 'react-toastify';
import MapComponent from '../map/MapComponent';
import AggregatedRoutesMap from './AggregatedRoutesMap';

const RideHistory = () => {
  const [rides, setRides] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    status: 'all',
    dateRange: 'all',
    search: ''
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 10,
    total: 0,
    pages: 0
  });
  
  // Map modal state - SIMPLIFIED!
  const [selectedRide, setSelectedRide] = useState(null);
  const [viewMode, setViewMode] = useState('list'); // 'list' or 'aggregate'

  useEffect(() => {
    fetchRideHistory();
  }, [filters, pagination.page]);

  // Fetch ride history
  const fetchRideHistory = async () => {
    try {
      setLoading(true);
      const token = localStorage.getItem('token');
      
      const response = await axios.get('/api/rides/my-rides', {
        headers: { Authorization: `Bearer ${token}` },
        params: {
          status: filters.status !== 'all' ? filters.status : undefined,
          page: pagination.page,
          limit: pagination.limit
        }
      });

      if (response.data.success) {
        setRides(response.data.rides);
        setPagination(prev => ({
          ...prev,
          total: response.data.pagination.total,
          pages: response.data.pagination.pages
        }));
      }
    } catch (error) {
      console.error('Error fetching ride history:', error);
      toast.error('Failed to load ride history');
    } finally {
      setLoading(false);
    }
  };

  // ✅ SIMPLIFIED! Open map modal - NO GEOCODING NEEDED!
  const handleViewMap = (ride) => {
    setSelectedRide(ride);
    // Addresses are already available from backend!
  };

  const closeModal = () => {
    setSelectedRide(null);
  };

  const getStatusIcon = (status) => {
    switch (status) {
      case 'completed': return <CheckCircle size={16} className="text-success" />;
      case 'cancelled': return <XCircle size={16} className="text-danger" />;
      case 'accepted':
      case 'arriving':
      case 'arrived':
      case 'started': return <Clock3 size={16} className="text-warning" />;
      case 'pending': return <AlertCircle size={16} className="text-info" />;
      default: return <AlertCircle size={16} className="text-secondary" />;
    }
  };

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed': return 'success';
      case 'cancelled': return 'danger';
      case 'accepted':
      case 'arriving':
      case 'arrived':
      case 'started': return 'warning';
      case 'pending': return 'info';
      default: return 'secondary';
    }
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleDateString('en-LS', {
      weekday: 'short',
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  const formatCurrency = (amount) => {
    return `M${amount?.toFixed(2) || '0.00'}`;
  };

  const handleFilterChange = (key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPagination(prev => ({ ...prev, page: 1 }));
  };

  const handlePageChange = (newPage) => {
    setPagination(prev => ({ ...prev, page: newPage }));
  };

  const handleSearch = (e) => {
    e.preventDefault();
    fetchRideHistory();
  };

  // Get rides with valid coordinates for aggregated map
  const getRidesWithCoordinates = () => {
    return rides.filter(ride => 
      ride.pickup?.coordinates && 
      ride.dropoff?.coordinates
    );
  };

  if (loading && rides.length === 0) {
    return (
      <div className="d-flex justify-content-center align-items-center min-vh-50">
        <div className="text-center">
          <Loader size={32} className="spinner text-primary mb-3" />
          <p>Loading your ride history...</p>
        </div>
      </div>
    );
  }

  const ridesWithCoordinates = getRidesWithCoordinates();

  return (
    <div className="container-fluid p-3">
      {/* Individual Ride Map Modal - SIMPLIFIED! */}
      {selectedRide && (
        <div className="modal show" style={{ display: 'block', backgroundColor: 'rgba(0,0,0,0.5)' }} tabIndex="-1">
          <div className="modal-dialog modal-xl">
            <div className="modal-content">
              <div className="modal-header">
                <h5 className="modal-title">
                  <Map className="me-2" />
                  Historical Route: {selectedRide.rideId}
                </h5>
                <button type="button" className="btn-close" onClick={closeModal}></button>
              </div>
              <div className="modal-body p-0">
                <div className="row g-0">
                  {/* Map Section */}
                  <div className="col-lg-8">
                    <div style={{ height: '500px' }}>
                      <MapComponent
                        pickupLocation={selectedRide.pickup?.coordinates}
                        destinationLocation={selectedRide.dropoff?.coordinates}
                        userLocation={null}
                        onLocationSelect={() => {}} // Empty function for historical view
                        onRideCalculate={() => {}} // Empty function for historical view
                        isHistoricalView={true} // ✅ CRITICAL: Enable historical mode
                        readOnly={true} // ✅ CRITICAL: Enable read-only mode
                      />
                    </div>
                  </div>
                  
                  {/* Ride Details - SIMPLIFIED! Addresses come directly from backend */}
                  <div className="col-lg-4 bg-light p-3">
                    <h6 className="mb-3">Ride Details</h6>
                    
                    <div className="mb-3">
                      <h6 className="fw-bold text-success mb-2">📍 Pickup</h6>
                      {/* ✅ REAL ADDRESS FROM BACKEND - No geocoding needed! */}
                      <p className="mb-1">{selectedRide.pickup?.address}</p>
                      <small className="text-muted">
                        {selectedRide.pickup?.coordinates?.lat?.toFixed(6)}, 
                        {selectedRide.pickup?.coordinates?.lng?.toFixed(6)}
                      </small>
                    </div>
                    
                    <div className="mb-3">
                      <h6 className="fw-bold text-danger mb-2">🎯 Dropoff</h6>
                      {/* ✅ REAL ADDRESS FROM BACKEND - No geocoding needed! */}
                      <p className="mb-1">{selectedRide.dropoff?.address}</p>
                      <small className="text-muted">
                        {selectedRide.dropoff?.coordinates?.lat?.toFixed(6)}, 
                        {selectedRide.dropoff?.coordinates?.lng?.toFixed(6)}
                      </small>
                    </div>
                    
                    <div className="row">
                      <div className="col-6">
                        <div className="card bg-white">
                          <div className="card-body p-2 text-center">
                            <MapPin size={16} className="text-primary mb-1" />
                            <div className="fw-bold">{selectedRide.distance?.toFixed(2)} km</div>
                            <small>Distance</small>
                          </div>
                        </div>
                      </div>
                      <div className="col-6">
                        <div className="card bg-white">
                          <div className="card-body p-2 text-center">
                            <Clock3 size={16} className="text-warning mb-1" />
                            <div className="fw-bold">{selectedRide.estimatedDuration} min</div>
                            <small>Duration</small>
                          </div>
                        </div>
                      </div>
                    </div>
                    
                    <div className="mt-3 p-3 bg-white rounded">
                      <div className="d-flex justify-content-between">
                        <span>Fare:</span>
                        <strong className="text-success">{formatCurrency(selectedRide.fare?.totalFare)}</strong>
                      </div>
                      <div className="d-flex justify-content-between mt-2">
                        <span>Status:</span>
                        <span className={`badge bg-${getStatusColor(selectedRide.status)}`}>
                          {selectedRide.status?.charAt(0).toUpperCase() + selectedRide.status?.slice(1)}
                        </span>
                      </div>
                      <div className="d-flex justify-content-between mt-2">
                        <span>Date:</span>
                        <small>{formatDate(selectedRide.requestedAt)}</small>
                      </div>
                    </div>
                    
                    {selectedRide.driver && (
                      <div className="mt-3 p-3 bg-white rounded">
                        <h6 className="fw-bold mb-2">Driver</h6>
                        <p className="mb-1">{selectedRide.driver.fullName}</p>
                        {selectedRide.driver.driverInfo && (
                          <small className="text-muted">
                            {selectedRide.driver.driverInfo.vehicleType?.toUpperCase()} • 
                            {selectedRide.driver.driverInfo.vehiclePlate}
                          </small>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-secondary" onClick={closeModal}>
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="row">
        <div className="col-12">
          <div className="d-flex justify-content-between align-items-center mb-4">
            <div>
              <h2 className="h4 mb-1 fw-bold">Ride History</h2>
              <p className="text-muted mb-0">
                {pagination.total > 0 
                  ? `${pagination.total} rides found` 
                  : 'No rides found'
                }
              </p>
            </div>
            
            <div className="d-flex gap-2">
              {/* View Mode Toggle */}
              <div className="btn-group" role="group">
                <button
                  type="button"
                  className={`btn btn-outline-primary ${viewMode === 'list' ? 'active' : ''}`}
                  onClick={() => setViewMode('list')}
                >
                  <List size={16} className="me-1" />
                  List View
                </button>
                <button
                  type="button"
                  className={`btn btn-outline-primary ${viewMode === 'aggregate' ? 'active' : ''}`}
                  onClick={() => setViewMode('aggregate')}
                  disabled={ridesWithCoordinates.length === 0}
                >
                  <Layers size={16} className="me-1" />
                  Map View ({ridesWithCoordinates.length})
                </button>
              </div>
              
              <button className="btn btn-outline-primary d-flex align-items-center">
                <Download size={16} className="me-2" />
                Export
              </button>
            </div>
          </div>

          {/* Aggregated Routes Map View */}
          {viewMode === 'aggregate' && ridesWithCoordinates.length > 0 && (
            <div className="card mb-4">
              <div className="card-header bg-primary text-white">
                <h5 className="mb-0 d-flex align-items-center">
                  <BarChart3 size={20} className="me-2" />
                  Your Ride Patterns - All Routes
                </h5>
              </div>
              <div className="card-body p-0">
                <AggregatedRoutesMap rides={ridesWithCoordinates} />
                <div className="p-3 border-top">
                  <div className="row text-center">
                    <div className="col-md-3">
                      <small className="text-muted d-block">Total Routes</small>
                      <strong className="text-primary">{ridesWithCoordinates.length}</strong>
                    </div>
                    <div className="col-md-3">
                      <small className="text-muted d-block">Completed</small>
                      <strong className="text-success">
                        {ridesWithCoordinates.filter(r => r.status === 'completed').length}
                      </strong>
                    </div>
                    <div className="col-md-3">
                      <small className="text-muted d-block">Cancelled</small>
                      <strong className="text-danger">
                        {ridesWithCoordinates.filter(r => r.status === 'cancelled').length}
                      </strong>
                    </div>
                    <div className="col-md-3">
                      <small className="text-muted d-block">Other</small>
                      <strong className="text-warning">
                        {ridesWithCoordinates.filter(r => !['completed', 'cancelled'].includes(r.status)).length}
                      </strong>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Filters */}
          <div className="card mb-4">
            <div className="card-body">
              <div className="row g-3">
                <div className="col-md-3">
                  <label className="form-label">Status</label>
                  <select 
                    className="form-select"
                    value={filters.status}
                    onChange={(e) => handleFilterChange('status', e.target.value)}
                  >
                    <option value="all">All Statuses</option>
                    <option value="pending">Pending</option>
                    <option value="accepted">Accepted</option>
                    <option value="arriving">Arriving</option>
                    <option value="arrived">Arrived</option>
                    <option value="started">Started</option>
                    <option value="completed">Completed</option>
                    <option value="cancelled">Cancelled</option>
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label">Date Range</label>
                  <select 
                    className="form-select"
                    value={filters.dateRange}
                    onChange={(e) => handleFilterChange('dateRange', e.target.value)}
                  >
                    <option value="all">All Time</option>
                    <option value="today">Today</option>
                    <option value="week">This Week</option>
                    <option value="month">This Month</option>
                  </select>
                </div>
                <div className="col-md-3">
                  <label className="form-label">Search</label>
                  <form onSubmit={handleSearch}>
                    <div className="input-group">
                      <input
                        type="text"
                        className="form-control"
                        placeholder="Search by ride ID or location..."
                        value={filters.search}
                        onChange={(e) => handleFilterChange('search', e.target.value)}
                      />
                      <button className="btn btn-primary" type="submit">
                        <Search size={16} />
                      </button>
                    </div>
                  </form>
                </div>
                <div className="col-md-3">
                  <label className="form-label">View Mode</label>
                  <select 
                    className="form-select"
                    value={viewMode}
                    onChange={(e) => setViewMode(e.target.value)}
                  >
                    <option value="list">List View</option>
                    <option value="aggregate" disabled={ridesWithCoordinates.length === 0}>
                      Map View ({ridesWithCoordinates.length})
                    </option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Rides List */}
          {viewMode === 'list' && (
            <div className="card">
              <div className="card-body p-0">
                {rides.length === 0 ? (
                  <div className="text-center py-5">
                    <Clock size={48} className="text-muted mb-3" />
                    <h5>No rides found</h5>
                    <p className="text-muted">You haven't taken any rides yet.</p>
                  </div>
                ) : (
                  <div className="list-group list-group-flush">
                    {rides.map((ride) => (
                      <div key={ride._id} className="list-group-item">
                        <div className="row align-items-center">
                          <div className="col-md-8">
                            <div className="d-flex align-items-center mb-2">
                              {getStatusIcon(ride.status)}
                              <span className={`badge bg-${getStatusColor(ride.status)} ms-2`}>
                                {ride.status?.charAt(0).toUpperCase() + ride.status?.slice(1)}
                              </span>
                              <small className="text-muted ms-3">
                                {ride.rideId}
                              </small>
                              <small className="text-muted ms-3">
                                {formatDate(ride.requestedAt)}
                              </small>
                            </div>
                            
                            <div className="d-flex align-items-start mb-2">
                              <MapPin size={16} className="text-success mt-1 me-2" />
                              <div>
                                <small className="text-muted d-block">From</small>
                                {/* ✅ REAL ADDRESS FROM BACKEND */}
                                <span>{ride.pickup?.address}</span>
                              </div>
                            </div>
                            
                            <div className="d-flex align-items-start">
                              <Navigation size={16} className="text-primary mt-1 me-2" />
                              <div>
                                <small className="text-muted d-block">To</small>
                                {/* ✅ REAL ADDRESS FROM BACKEND */}
                                <span>{ride.dropoff?.address}</span>
                              </div>
                            </div>

                            {ride.driver && (
                              <div className="d-flex align-items-center mt-2">
                                <User size={14} className="text-muted me-2" />
                                <small>
                                  {ride.driver.fullName} • 
                                  {ride.driver.driverInfo?.vehiclePlate ? 
                                    ` ${ride.driver.driverInfo.vehicleType?.toUpperCase()} (${ride.driver.driverInfo.vehiclePlate})` : 
                                    ' Vehicle info not available'
                                  }
                                </small>
                              </div>
                            )}
                          </div>

                          <div className="col-md-4">
                            <div className="d-flex justify-content-between align-items-center mb-2">
                              <span className="text-muted">Distance:</span>
                              <strong>{ride.distance?.toFixed(2)} km</strong>
                            </div>
                            <div className="d-flex justify-content-between align-items-center mb-2">
                              <span className="text-muted">Duration:</span>
                              <strong>{ride.estimatedDuration} min</strong>
                            </div>
                            <div className="d-flex justify-content-between align-items-center mb-2">
                              <span className="text-muted">Fare:</span>
                              <strong className="text-success">
                                {formatCurrency(ride.fare?.totalFare)}
                              </strong>
                            </div>
                            
                            {ride.riderRating?.rating && (
                              <div className="d-flex justify-content-between align-items-center">
                                <span className="text-muted">Your Rating:</span>
                                <div className="d-flex align-items-center">
                                  <Star size={14} className="text-warning me-1" fill="currentColor" />
                                  <span>{ride.riderRating.rating}</span>
                                </div>
                              </div>
                            )}
                          </div>

                          {/* View Map Button */}
                          <div className="col-12 mt-2">
                            <button 
                              className="btn btn-sm btn-outline-primary"
                              onClick={() => handleViewMap(ride)}
                            >
                              <Map size={14} className="me-1" />
                              View Route Map
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Pagination */}
          {pagination.pages > 1 && (
            <div className="d-flex justify-content-center mt-4">
              <nav>
                <ul className="pagination">
                  <li className={`page-item ${pagination.page === 1 ? 'disabled' : ''}`}>
                    <button 
                      className="page-link"
                      onClick={() => handlePageChange(pagination.page - 1)}
                      disabled={pagination.page === 1}
                    >
                      Previous
                    </button>
                  </li>
                  
                  {[...Array(pagination.pages)].map((_, index) => (
                    <li key={index} className={`page-item ${pagination.page === index + 1 ? 'active' : ''}`}>
                      <button 
                        className="page-link"
                        onClick={() => handlePageChange(index + 1)}
                      >
                        {index + 1}
                      </button>
                    </li>
                  ))}
                  
                  <li className={`page-item ${pagination.page === pagination.pages ? 'disabled' : ''}`}>
                    <button 
                      className="page-link"
                      onClick={() => handlePageChange(pagination.page + 1)}
                      disabled={pagination.page === pagination.pages}
                    >
                      Next
                    </button>
                  </li>
                </ul>
              </nav>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

// Add missing List icon component
const List = ({ size, className }) => (
  <svg 
    width={size} 
    height={size} 
    className={className}
    viewBox="0 0 24 24" 
    fill="none" 
    stroke="currentColor" 
    strokeWidth="2"
  >
    <line x1="8" y1="6" x2="21" y2="6"></line>
    <line x1="8" y1="12" x2="21" y2="12"></line>
    <line x1="8" y1="18" x2="21" y2="18"></line>
    <line x1="3" y1="6" x2="3.01" y2="6"></line>
    <line x1="3" y1="12" x2="3.01" y2="12"></line>
    <line x1="3" y1="18" x2="3.01" y2="18"></line>
  </svg>
);

export default RideHistory;