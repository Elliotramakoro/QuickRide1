import React, { useEffect, useState } from 'react';
import { driverAPI } from '../../config/api';
import DriverMapComponent from './DriverMapComponent';
import { toast } from 'react-toastify';

const STATUS_OPTIONS = [
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'completed,cancelled', label: 'Completed & Cancelled' },
  { value: 'all', label: 'All Rides' }
];

const PERIOD_OPTIONS = [
  { value: '30d', label: 'Last 30 days' },
  { value: '90d', label: 'Last 90 days' },
  { value: 'year', label: 'Last 12 months' },
  { value: 'all', label: 'All Time' }
];

const DriverRideHistory = () => {
  const [statusFilter, setStatusFilter] = useState('completed');
  const [period, setPeriod] = useState('30d');
  const [rides, setRides] = useState([]);
  const [summary, setSummary] = useState({ completed: 0, cancelled: 0, earnings: 0 });
  const [pagination, setPagination] = useState({ page: 1, pages: 1, total: 0 });
  const [loading, setLoading] = useState(false);

  const fetchHistory = async (override = {}) => {
    try {
      setLoading(true);
      const response = await driverAPI.getRideHistory({
        status: override.status || statusFilter,
        period: override.period || period,
        page: override.page || 1
      });

      if (response.data.success) {
        const { rides: fetchedRides, pagination: pager, summary: overview } = response.data;
        setRides(fetchedRides || []);
        setPagination(pager || { page: 1, pages: 1, total: 0 });
        setSummary(overview || { completed: 0, cancelled: 0, earnings: 0 });
      } else {
        toast.error(response.data.message || 'Failed to load ride history');
      }
    } catch (error) {
      console.error('Failed to fetch ride history:', error);
      toast.error('Failed to fetch ride history');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchHistory({ page: 1 });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleStatusChange = (event) => {
    const value = event.target.value;
    setStatusFilter(value);
    fetchHistory({ status: value, page: 1 });
  };

  const handlePeriodChange = (event) => {
    const value = event.target.value;
    setPeriod(value);
    fetchHistory({ period: value, page: 1 });
  };

  const handlePageChange = (direction) => {
    const nextPage = pagination.page + direction;
    if (nextPage < 1 || nextPage > pagination.pages) return;
    fetchHistory({ page: nextPage });
  };

  return (
    <div className="container-fluid">
      <div className="d-flex flex-column flex-lg-row justify-content-between align-items-lg-center mb-3">
        <div>
          <h3 className="mb-1">Ride History</h3>
          <p className="text-muted mb-0">
            Review your past rides, including routes, earnings, and statuses.
          </p>
        </div>
        <div className="d-flex flex-column flex-md-row gap-2 mt-3 mt-lg-0">
          <div>
            <label className="form-label fw-semibold" htmlFor="historyStatus">
              Status
            </label>
            <select
              id="historyStatus"
              className="form-select"
              value={statusFilter}
              onChange={handleStatusChange}
              disabled={loading}
            >
              {STATUS_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label fw-semibold" htmlFor="historyPeriod">
              Period
            </label>
            <select
              id="historyPeriod"
              className="form-select"
              value={period}
              onChange={handlePeriodChange}
              disabled={loading}
            >
              {PERIOD_OPTIONS.map(option => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      <div className="row g-3 mb-3">
        <div className="col-12 col-lg-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1 fw-semibold">Completed Rides</p>
              <h4 className="mb-0 fw-bold text-success">{summary.completed}</h4>
            </div>
          </div>
        </div>
        <div className="col-12 col-lg-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1 fw-semibold">Cancelled Rides</p>
              <h4 className="mb-0 fw-bold text-danger">{summary.cancelled}</h4>
            </div>
          </div>
        </div>
        <div className="col-12 col-lg-4">
          <div className="card border-0 shadow-sm">
            <div className="card-body">
              <p className="text-muted mb-1 fw-semibold">Total Earnings</p>
              <h4 className="mb-0 fw-bold text-primary">
                M{summary.earnings?.toLocaleString(undefined, { minimumFractionDigits: 2 })}
              </h4>
            </div>
          </div>
        </div>
      </div>

      {loading ? (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      ) : rides.length === 0 ? (
        <div className="text-center py-5 text-muted">
          No rides found for the selected filters.
        </div>
      ) : (
        <div className="row g-3">
          {rides.map((ride) => {
            const pickup = ride.pickup?.coordinates;
            const dropoff = ride.dropoff?.coordinates;
            const rideDate = ride.completedAt || ride.startedAt || ride.requestedAt;
            const formattedDate = rideDate ? new Date(rideDate).toLocaleString() : '—';
            const totalFare = ride.fare?.totalFare ?? 0;
            const driverEarnings = ride.fare?.driverEarnings ?? 0;
            const tips = ride.fare?.tip ?? 0;

            return (
              <div key={ride.id} className="col-12">
                <div className="card border-0 shadow-sm">
                  <div className="card-body">
                    <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-3">
                      <div>
                        <h5 className="mb-1">Ride #{ride.rideId}</h5>
                        <p className="text-muted mb-0">
                          {formattedDate} • Status: <span className="text-capitalize">{ride.status}</span>
                        </p>
                        <p className="text-muted mb-0">
                          {ride.pickup?.address || 'Pickup unknown'} → {ride.dropoff?.address || 'Destination unknown'}
                        </p>
                      </div>
                      <div className="text-md-end mt-3 mt-md-0">
                        <p className="mb-1 fw-semibold text-success">
                          Earnings: M{(driverEarnings + tips).toFixed(2)}
                        </p>
                        <p className="mb-0 text-muted">
                          Base: M{driverEarnings.toFixed(2)} • Tips: M{tips.toFixed(2)}
                        </p>
                      </div>
                    </div>

                    <div className="row g-3">
                      <div className="col-12 col-lg-6">
                        <DriverMapComponent
                          driverLocation={null}
                          pickupLocation={pickup ? { lat: pickup.lat, lng: pickup.lng } : null}
                          destinationLocation={dropoff ? { lat: dropoff.lat, lng: dropoff.lng } : null}
                          customRoute={ride.route}
                          showRoute
                          interactive={false}
                          height="240px"
                        />
                      </div>
                      <div className="col-12 col-lg-6">
                        <div className="row g-2">
                          <div className="col-6">
                            <div className="border rounded p-3 h-100">
                              <small className="text-muted d-block">Distance</small>
                              <span className="fw-semibold">{ride.distance?.toFixed(2) || 0} km</span>
                            </div>
                          </div>
                          <div className="col-6">
                            <div className="border rounded p-3 h-100">
                              <small className="text-muted d-block">Duration</small>
                              <span className="fw-semibold">
                                {ride.actualDuration || ride.estimatedDuration || 0} min
                              </span>
                            </div>
                          </div>
                          <div className="col-6">
                            <div className="border rounded p-3 h-100">
                              <small className="text-muted d-block">Fare</small>
                              <span className="fw-semibold">M{totalFare.toFixed(2)}</span>
                            </div>
                          </div>
                          <div className="col-6">
                            <div className="border rounded p-3 h-100">
                              <small className="text-muted d-block">Payment</small>
                              <span className="fw-semibold text-capitalize">
                                {ride.paymentMethod || 'wallet'} • {ride.paymentStatus || 'pending'}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {!loading && pagination.pages > 1 && (
        <div className="d-flex justify-content-between align-items-center mt-4">
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => handlePageChange(-1)}
            disabled={pagination.page <= 1 || loading}
          >
            <i className="fas fa-arrow-left me-2"></i>
            Previous
          </button>
          <span className="text-muted">
            Page {pagination.page} of {pagination.pages} (Total rides: {pagination.total})
          </span>
          <button
            type="button"
            className="btn btn-outline-secondary"
            onClick={() => handlePageChange(1)}
            disabled={pagination.page >= pagination.pages || loading}
          >
            Next
            <i className="fas fa-arrow-right ms-2"></i>
          </button>
        </div>
      )}
    </div>
  );
};

export default DriverRideHistory;

