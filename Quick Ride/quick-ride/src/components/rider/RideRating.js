// components/rider/RideRating.js - Ride Rating Component for Riders
import React, { useState, useEffect } from 'react';
import { Star, Send, AlertTriangle, MessageSquare, Eye, EyeOff } from 'lucide-react';
import api from '../../config/api';

const RideRating = ({ rideId, driverInfo, onRatingComplete, onClose }) => {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [comment, setComment] = useState('');
  const [categories, setCategories] = useState({
    driving: 0,
    cleanliness: 0,
    communication: 0,
    timeliness: 0
  });
  const [isAnonymous, setIsAnonymous] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showComplaint, setShowComplaint] = useState(false);
  const [complaint, setComplaint] = useState({
    type: 'driver_behavior',
    severity: 'medium',
    description: '',
    recommendation: '',
    isPublic: false
  });

  const ratingLabels = {
    1: 'Poor',
    2: 'Fair',
    3: 'Good',
    4: 'Very Good',
    5: 'Excellent'
  };

  const categoryLabels = {
    driving: 'Driving Skill',
    cleanliness: 'Vehicle Cleanliness',
    communication: 'Communication',
    timeliness: 'Punctuality'
  };

  const complaintTypes = [
    { value: 'driver_behavior', label: 'Driver Behavior' },
    { value: 'vehicle_condition', label: 'Vehicle Condition' },
    { value: 'route_issue', label: 'Route/Navigation Issue' },
    { value: 'billing', label: 'Billing/Payment Issue' },
    { value: 'safety', label: 'Safety Concern' },
    { value: 'other', label: 'Other' }
  ];

  const severityLevels = [
    { value: 'low', label: 'Low Priority', color: 'text-yellow-600' },
    { value: 'medium', label: 'Medium Priority', color: 'text-orange-600' },
    { value: 'high', label: 'High Priority', color: 'text-red-600' },
    { value: 'critical', label: 'Critical Issue', color: 'text-red-800' }
  ];

  const handleCategoryRating = (category, value) => {
    setCategories(prev => ({
      ...prev,
      [category]: value
    }));
  };

  const handleSubmitRating = async () => {
    if (rating === 0) {
      alert('Please select an overall rating');
      return;
    }

    setIsSubmitting(true);
    try {
      const ratingData = {
        rating,
        comment: comment.trim(),
        categories: Object.fromEntries(
          Object.entries(categories).filter(([_, value]) => value > 0)
        ),
        isAnonymous
      };

      const response = await api.post(`/ratings/submit/${rideId}`, ratingData);

      if (response.data.success) {
        alert('Thank you for your rating!');
        onRatingComplete?.();
        onClose?.();
      }
    } catch (error) {
      console.error('Rating submission error:', error);
      alert(error.response?.data?.message || 'Failed to submit rating. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmitComplaint = async () => {
    if (!complaint.description.trim()) {
      alert('Please describe your complaint');
      return;
    }

    setIsSubmitting(true);
    try {
      const response = await api.post(`/ratings/complaint/${rideId}`, complaint);

      if (response.data.success) {
        alert('Complaint submitted successfully. We will review it shortly.');
        setShowComplaint(false);
        setComplaint({
          type: 'driver_behavior',
          severity: 'medium',
          description: '',
          recommendation: '',
          isPublic: false
        });
      }
    } catch (error) {
      console.error('Complaint submission error:', error);
      alert(error.response?.data?.message || 'Failed to submit complaint. Please try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const StarRating = ({ value, onChange, size = 'large', readonly = false }) => {
    const starSize = size === 'large' ? 'w-8 h-8' : 'w-6 h-6';

    return (
      <div className="flex space-x-1">
        {[1, 2, 3, 4, 5].map((star) => (
          <button
            key={star}
            type="button"
            className={`${starSize} ${readonly ? 'cursor-default' : 'cursor-pointer'} transition-colors`}
            onClick={() => !readonly && onChange(star)}
            onMouseEnter={() => !readonly && setHoverRating(star)}
            onMouseLeave={() => !readonly && setHoverRating(0)}
            disabled={readonly}
          >
            <Star
              className={`${
                star <= (hoverRating || value)
                  ? 'fill-yellow-400 text-yellow-400'
                  : 'text-gray-300'
              } transition-colors`}
            />
          </button>
        ))}
      </div>
    );
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg max-w-lg w-full max-h-[90vh] overflow-y-auto">
        {/* Header */}
        <div className="p-6 border-b">
          <h2 className="text-xl font-semibold text-gray-900">Rate Your Ride</h2>
          <p className="text-gray-600 mt-1">
            Help us improve by rating your experience with {driverInfo?.name || 'your driver'}
          </p>
        </div>

        {/* Rating Form */}
        {!showComplaint ? (
          <div className="p-6 space-y-6">
            {/* Overall Rating */}
            <div className="text-center">
              <label className="block text-lg font-medium text-gray-900 mb-3">
                Overall Rating
              </label>
              <StarRating
                value={rating}
                onChange={setRating}
                size="large"
              />
              {rating > 0 && (
                <p className="text-gray-600 mt-2">{ratingLabels[rating]}</p>
              )}
            </div>

            {/* Category Ratings */}
            <div className="space-y-4">
              <label className="block text-lg font-medium text-gray-900">
                Detailed Feedback
              </label>
              {Object.entries(categoryLabels).map(([key, label]) => (
                <div key={key} className="flex items-center justify-between">
                  <span className="text-sm text-gray-700">{label}</span>
                  <StarRating
                    value={categories[key]}
                    onChange={(value) => handleCategoryRating(key, value)}
                    size="small"
                  />
                </div>
              ))}
            </div>

            {/* Comment */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Comment (Optional)
              </label>
              <textarea
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                placeholder="Share your experience..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                rows={3}
                maxLength={500}
              />
              <p className="text-xs text-gray-500 mt-1">{comment.length}/500 characters</p>
            </div>

            {/* Anonymous Option */}
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="anonymous"
                checked={isAnonymous}
                onChange={(e) => setIsAnonymous(e.target.checked)}
                className="rounded border-gray-300 text-blue-600 focus:ring-blue-500"
              />
              <label htmlFor="anonymous" className="text-sm text-gray-700">
                Submit anonymously
              </label>
            </div>

            {/* Action Buttons */}
            <div className="flex space-x-3 pt-4">
              <button
                onClick={handleSubmitRating}
                disabled={rating === 0 || isSubmitting}
                className="flex-1 bg-blue-600 text-white py-2 px-4 rounded-md hover:bg-blue-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
              >
                <Send className="w-4 h-4" />
                <span>{isSubmitting ? 'Submitting...' : 'Submit Rating'}</span>
              </button>

              <button
                onClick={onClose}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Skip
              </button>
            </div>

            {/* Complaint Option */}
            <div className="pt-4 border-t">
              <button
                onClick={() => setShowComplaint(true)}
                className="flex items-center space-x-2 text-orange-600 hover:text-orange-700"
              >
                <AlertTriangle className="w-4 h-4" />
                <span>Report an issue with this ride</span>
              </button>
            </div>
          </div>
        ) : (
          /* Complaint Form */
          <div className="p-6 space-y-6">
            <div className="flex items-center space-x-2">
              <button
                onClick={() => setShowComplaint(false)}
                className="text-gray-500 hover:text-gray-700"
              >
                ← Back to Rating
              </button>
            </div>

            <div>
              <h3 className="text-lg font-medium text-gray-900 flex items-center space-x-2">
                <AlertTriangle className="w-5 h-5 text-orange-500" />
                <span>Report an Issue</span>
              </h3>
              <p className="text-gray-600 mt-1">
                Help us maintain quality standards by reporting any issues.
              </p>
            </div>

            {/* Complaint Type */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Issue Type
              </label>
              <select
                value={complaint.type}
                onChange={(e) => setComplaint(prev => ({ ...prev, type: e.target.value }))}
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
              >
                {complaintTypes.map(type => (
                  <option key={type.value} value={type.value}>
                    {type.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Severity */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Severity Level
              </label>
              <div className="grid grid-cols-2 gap-2">
                {severityLevels.map(level => (
                  <button
                    key={level.value}
                    type="button"
                    onClick={() => setComplaint(prev => ({ ...prev, severity: level.value }))}
                    className={`px-3 py-2 text-sm rounded-md border ${
                      complaint.severity === level.value
                        ? 'border-orange-500 bg-orange-50 text-orange-700'
                        : 'border-gray-300 text-gray-700 hover:bg-gray-50'
                    }`}
                  >
                    {level.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Description */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Description *
              </label>
              <textarea
                value={complaint.description}
                onChange={(e) => setComplaint(prev => ({ ...prev, description: e.target.value }))}
                placeholder="Please describe the issue in detail..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                rows={4}
                maxLength={1000}
                required
              />
              <p className="text-xs text-gray-500 mt-1">{complaint.description.length}/1000 characters</p>
            </div>

            {/* Recommendation */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Suggestion for Improvement (Optional)
              </label>
              <textarea
                value={complaint.recommendation}
                onChange={(e) => setComplaint(prev => ({ ...prev, recommendation: e.target.value }))}
                placeholder="How can we improve this..."
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-orange-500 focus:border-transparent"
                rows={2}
                maxLength={500}
              />
            </div>

            {/* Public Visibility */}
            <div className="flex items-center space-x-2">
              <input
                type="checkbox"
                id="publicComplaint"
                checked={complaint.isPublic}
                onChange={(e) => setComplaint(prev => ({ ...prev, isPublic: e.target.checked }))}
                className="rounded border-gray-300 text-orange-600 focus:ring-orange-500"
              />
              <label htmlFor="publicComplaint" className="text-sm text-gray-700 flex items-center space-x-1">
                <span>Make this complaint visible to other users</span>
                {complaint.isPublic ? (
                  <Eye className="w-4 h-4 text-gray-500" />
                ) : (
                  <EyeOff className="w-4 h-4 text-gray-500" />
                )}
              </label>
            </div>

            {/* Submit Complaint */}
            <div className="flex space-x-3 pt-4">
              <button
                onClick={handleSubmitComplaint}
                disabled={!complaint.description.trim() || isSubmitting}
                className="flex-1 bg-orange-600 text-white py-2 px-4 rounded-md hover:bg-orange-700 disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center space-x-2"
              >
                <MessageSquare className="w-4 h-4" />
                <span>{isSubmitting ? 'Submitting...' : 'Submit Complaint'}</span>
              </button>

              <button
                onClick={() => setShowComplaint(false)}
                className="px-4 py-2 text-gray-700 border border-gray-300 rounded-md hover:bg-gray-50"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default RideRating;
