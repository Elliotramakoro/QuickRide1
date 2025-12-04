// components/shared/DriverRatingCard.js - Public Driver Rating Display (Uber-style)
import React, { useState, useEffect } from 'react';
import { Star, MessageSquare, AlertTriangle, User, MapPin, Car } from 'lucide-react';
import api from '../../config/api';

const DriverRatingCard = ({ driverId, showDetailed = true, compact = false }) => {
  const [driverData, setDriverData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    fetchDriverRating();
  }, [driverId]);

  const fetchDriverRating = async () => {
    try {
      setLoading(true);
      const response = await api.get(`/ratings/driver/${driverId}`);

      if (response.data.success) {
        setDriverData(response.data);
      }
    } catch (err) {
      console.error('Failed to fetch driver rating:', err);
      setError(err.response?.data?.message || 'Failed to load driver rating');
    } finally {
      setLoading(false);
    }
  };

  const renderStars = (rating, size = 'small') => {
    const starSize = size === 'large' ? 'w-6 h-6' : 'w-4 h-4';

    return (
      <div className="flex items-center space-x-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <Star
            key={star}
            className={`${
              star <= rating
                ? 'fill-yellow-400 text-yellow-400'
                : 'text-gray-300'
            } ${starSize}`}
          />
        ))}
        <span className="ml-1 text-sm font-medium text-gray-900">
          {rating.toFixed(1)}
        </span>
      </div>
    );
  };

  const getRatingColor = (rating) => {
    if (rating >= 4.5) return 'text-green-600 bg-green-50';
    if (rating >= 4.0) return 'text-blue-600 bg-blue-50';
    if (rating >= 3.5) return 'text-yellow-600 bg-yellow-50';
    if (rating >= 3.0) return 'text-orange-600 bg-orange-50';
    return 'text-red-600 bg-red-50';
  };

  if (loading) {
    return (
      <div className={`${compact ? 'p-4' : 'p-6'} bg-white rounded-lg border animate-pulse`}>
        <div className="flex items-center space-x-4">
          <div className="w-12 h-12 bg-gray-200 rounded-full"></div>
          <div className="flex-1">
            <div className="h-4 bg-gray-200 rounded w-3/4 mb-2"></div>
            <div className="h-3 bg-gray-200 rounded w-1/2"></div>
          </div>
        </div>
      </div>
    );
  }

  if (error || !driverData) {
    return (
      <div className={`${compact ? 'p-4' : 'p-6'} bg-white rounded-lg border`}>
        <div className="text-center text-gray-500">
          <User className="w-8 h-8 mx-auto mb-2 text-gray-400" />
          <p>Unable to load driver information</p>
        </div>
      </div>
    );
  }

  const { driver, ratingStats, recentRatings, publicComplaints } = driverData;

  if (compact) {
    // Compact version for ride booking screens
    return (
      <div className="flex items-center justify-between p-4 bg-white rounded-lg border">
        <div className="flex items-center space-x-3">
          {driver.profileImage?.url ? (
            <img
              src={driver.profileImage.url}
              alt={driver.name}
              className="w-10 h-10 rounded-full object-cover"
            />
          ) : (
            <div className="w-10 h-10 bg-gray-200 rounded-full flex items-center justify-center">
              <User className="w-5 h-5 text-gray-500" />
            </div>
          )}
          <div>
            <h3 className="font-medium text-gray-900">{driver.name}</h3>
            {renderStars(driver.rating)}
          </div>
        </div>

        <div className="text-right">
          <p className="text-sm text-gray-500">{driver.totalRatings} ratings</p>
          {publicComplaints.length > 0 && (
            <p className="text-xs text-orange-600 flex items-center">
              <AlertTriangle className="w-3 h-3 mr-1" />
              {publicComplaints.length} report{publicComplaints.length !== 1 ? 's' : ''}
            </p>
          )}
        </div>
      </div>
    );
  }

  // Full detailed version for driver profile pages
  return (
    <div className="bg-white rounded-lg border shadow-sm">
      {/* Driver Header */}
      <div className="p-6 border-b">
        <div className="flex items-start space-x-4">
          {driver.profileImage?.url ? (
            <img
              src={driver.profileImage.url}
              alt={driver.name}
              className="w-16 h-16 rounded-full object-cover"
            />
          ) : (
            <div className="w-16 h-16 bg-gray-200 rounded-full flex items-center justify-center">
              <User className="w-8 h-8 text-gray-500" />
            </div>
          )}

          <div className="flex-1">
            <h2 className="text-xl font-semibold text-gray-900">{driver.name}</h2>

            {/* Overall Rating */}
            <div className="flex items-center space-x-4 mt-2">
              <div className={`px-3 py-1 rounded-full ${getRatingColor(driver.rating)}`}>
                {renderStars(driver.rating, 'large')}
              </div>
              <span className="text-sm text-gray-600">
                ({driver.totalRatings} rating{driver.totalRatings !== 1 ? 's' : ''})
              </span>
            </div>
          </div>
        </div>
      </div>

      {showDetailed && (
        <>
          {/* Rating Breakdown */}
          <div className="p-6 border-b">
            <h3 className="text-lg font-medium text-gray-900 mb-4">Rating Breakdown</h3>

            <div className="grid grid-cols-5 gap-2 mb-4">
              {[5, 4, 3, 2, 1].map((stars) => (
                <div key={stars} className="text-center">
                  <div className="flex justify-center mb-1">
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`w-3 h-3 ${
                          star <= stars
                            ? 'fill-yellow-400 text-yellow-400'
                            : 'text-gray-300'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-xs text-gray-600">
                    {ratingStats.ratingDistribution[stars] || 0}
                  </p>
                </div>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-4 text-sm">
              <div className="flex justify-between">
                <span className="text-gray-600">Excellent:</span>
                <span className="font-medium">{ratingStats.ratingBreakdown.excellent}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Good:</span>
                <span className="font-medium">{ratingStats.ratingBreakdown.good}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Average:</span>
                <span className="font-medium">{ratingStats.ratingBreakdown.average}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-600">Poor:</span>
                <span className="font-medium">{ratingStats.ratingBreakdown.poor}</span>
              </div>
            </div>
          </div>

          {/* Recent Reviews */}
          {recentRatings.length > 0 && (
            <div className="p-6 border-b">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Recent Reviews</h3>

              <div className="space-y-4">
                {recentRatings.map((rating, index) => (
                  <div key={index} className="border-b border-gray-100 pb-4 last:border-b-0 last:pb-0">
                    <div className="flex items-center justify-between mb-2">
                      {renderStars(rating.rating)}
                      <span className="text-xs text-gray-500">
                        {new Date(rating.ratedAt).toLocaleDateString()}
                      </span>
                    </div>

                    {rating.comment && (
                      <p className="text-gray-700 text-sm mb-2">"{rating.comment}"</p>
                    )}

                    {rating.categories && Object.keys(rating.categories).length > 0 && (
                      <div className="flex flex-wrap gap-2">
                        {Object.entries(rating.categories).map(([category, score]) => (
                          <span
                            key={category}
                            className="text-xs px-2 py-1 bg-gray-100 rounded-full capitalize"
                          >
                            {category}: {score}
                          </span>
                        ))}
                      </div>
                    )}

                    <p className="text-xs text-gray-500 mt-1">
                      by {rating.riderName}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Public Complaints */}
          {publicComplaints.length > 0 && (
            <div className="p-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4 flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5 text-orange-500" />
                <span>Public Reports</span>
              </h3>

              <div className="space-y-3">
                {publicComplaints.map((complaint, index) => (
                  <div key={index} className="bg-orange-50 border border-orange-200 rounded-lg p-3">
                    <div className="flex items-start space-x-3">
                      <AlertTriangle className="w-4 h-4 text-orange-500 mt-0.5 flex-shrink-0" />
                      <div className="flex-1">
                        <div className="flex items-center space-x-2 mb-1">
                          <span className="text-sm font-medium text-orange-800 capitalize">
                            {complaint.type.replace('_', ' ')}
                          </span>
                          <span className="text-xs text-orange-600">
                            {new Date(complaint.submittedAt).toLocaleDateString()}
                          </span>
                        </div>

                        <p className="text-sm text-orange-700 mb-2">
                          {complaint.description}
                        </p>

                        {complaint.recommendation && (
                          <p className="text-sm text-orange-600 italic">
                            "Suggestion: {complaint.recommendation}"
                          </p>
                        )}

                        {complaint.adminResponse && (
                          <div className="mt-2 p-2 bg-white rounded border-l-2 border-orange-400">
                            <p className="text-xs text-gray-600">
                              <strong>Admin Response:</strong> {complaint.adminResponse}
                            </p>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <p className="text-xs text-gray-500 mt-3">
                These reports are visible to help inform rider decisions and maintain service quality.
              </p>
            </div>
          )}
        </>
      )}
    </div>
  );
};

export default DriverRatingCard;
