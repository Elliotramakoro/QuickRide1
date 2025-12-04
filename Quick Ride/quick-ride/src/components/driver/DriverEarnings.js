import React, { useEffect, useState } from 'react';
import { driverAPI } from '../../config/api';
import { toast } from 'react-toastify';

const PERIOD_OPTIONS = [
  { value: 'today', label: 'Today' },
  { value: 'week', label: 'Last 7 days' },
  { value: 'month', label: 'Last 30 days' },
  { value: 'year', label: 'Last 12 months' },
];

const summaryCards = [
  { key: 'totalEarnings', label: 'Total Earnings', icon: 'fas fa-wallet', variant: 'success', format: 'currency' },
  { key: 'totalTips', label: 'Tips', icon: 'fas fa-gift', variant: 'warning', format: 'currency' },
  { key: 'totalRides', label: 'Completed Rides', icon: 'fas fa-car-side', variant: 'primary', format: 'number' },
  { key: 'totalDistance', label: 'Distance (km)', icon: 'fas fa-road', variant: 'info', format: 'distance' },
  { key: 'averageEarningsPerRide', label: 'Avg / Ride', icon: 'fas fa-chart-line', variant: 'secondary', format: 'currency' },
  { key: 'averageEarningsPerHour', label: 'Avg / Hour', icon: 'fas fa-hourglass-half', variant: 'secondary', format: 'currency' },
];

const DriverEarnings = () => {
  const [period, setPeriod] = useState('week');
  const [loading, setLoading] = useState(false);
  const [summary, setSummary] = useState(null);
  const [dailyBreakdown, setDailyBreakdown] = useState([]);

  const fetchEarnings = async (selectedPeriod) => {
    try {
      setLoading(true);
      const response = await driverAPI.getEarnings({ period: selectedPeriod });
      if (response.data.success) {
        setSummary(response.data.summary);
        setDailyBreakdown(response.data.dailyBreakdown || []);
      } else {
        toast.error(response.data.message || 'Failed to load earnings data');
      }
    } catch (error) {
      console.error('Failed to fetch earnings:', error);
      toast.error('Failed to fetch earnings data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchEarnings(period);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handlePeriodChange = (event) => {
    const value = event.target.value;
    setPeriod(value);
    fetchEarnings(value);
  };

  return (
    <div className="container-fluid">
      <div className="d-flex flex-column flex-md-row justify-content-between align-items-md-center mb-3">
        <div>
          <h3 className="mb-1">Earnings Overview</h3>
          <p className="text-muted mb-0">
            Track your earnings, tips, and ride performance for the selected period.
          </p>
        </div>
        <div className="mt-3 mt-md-0">
          <label className="form-label me-2 fw-semibold" htmlFor="earningsPeriod">
            Period
          </label>
          <select
            id="earningsPeriod"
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

      {loading && (
        <div className="text-center py-5">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      )}

      {!loading && summary && (
        <>
          {(() => {
            const averageRatingValue = typeof summary.averageRating === 'number'
              ? summary.averageRating
              : 0;
            return (
              <div className="row g-3 mb-4">
                {summaryCards.map(card => (
                  <div key={card.key} className="col-12 col-sm-6 col-lg-4">
                    <div className={`card border-0 shadow-sm bg-${card.variant}-subtle`}>
                      <div className="card-body d-flex align-items-center">
                        <div className={`me-3 text-${card.variant}`}>
                          <i className={`${card.icon} fa-2x`}></i>
                        </div>
                        <div>
                          <p className="mb-1 text-muted fw-semibold">{card.label}</p>
                          <h4 className="mb-0 fw-bold text-dark">
                            {typeof summary[card.key] === 'number'
                              ? card.format === 'currency'
                                ? `M${summary[card.key].toLocaleString(undefined, { minimumFractionDigits: 2 })}`
                                : card.format === 'distance'
                                  ? summary[card.key].toLocaleString(undefined, { minimumFractionDigits: 2 })
                                  : summary[card.key].toLocaleString()
                              : '—'}
                          </h4>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
                <div className="col-12 col-sm-6 col-lg-4">
                  <div className="card border-0 shadow-sm">
                    <div className="card-body d-flex align-items-center">
                      <div className="me-3 text-warning">
                        <i className="fas fa-star fa-2x"></i>
                      </div>
                      <div>
                        <p className="mb-1 text-muted fw-semibold">Average Rating</p>
                        <h4 className="mb-0 fw-bold text-dark">
                          {averageRatingValue.toFixed(1)} / 5
                        </h4>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}

          <div className="card border-0 shadow-sm mb-4">
            <div className="card-header bg-white">
              <h5 className="card-title mb-0">Daily Breakdown</h5>
            </div>
            <div className="card-body p-0">
              {dailyBreakdown.length === 0 ? (
                <div className="text-center py-4 text-muted">
                  No rides found for the selected period.
                </div>
              ) : (
                <div className="table-responsive">
                  <table className="table table-hover mb-0">
                    <thead className="table-light">
                      <tr>
                        <th>Date</th>
                        <th className="text-end">Earnings</th>
                        <th className="text-end">Rides</th>
                        <th className="text-end">Tips</th>
                        <th className="text-end">Distance (km)</th>
                        <th className="text-end">Avg. Ride Duration (min)</th>
                      </tr>
                    </thead>
                    <tbody>
                      {dailyBreakdown.map(entry => (
                        <tr key={entry._id}>
                          <td>{entry._id}</td>
                          <td className="text-end">M{entry.earnings.toFixed(2)}</td>
                          <td className="text-end">{entry.rides}</td>
                          <td className="text-end">M{entry.tips.toFixed(2)}</td>
                          <td className="text-end">{entry.distance.toFixed(2)}</td>
                          <td className="text-end">
                            {entry.onlineHours ? Math.round(entry.onlineHours) : 0}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default DriverEarnings;

