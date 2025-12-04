// src/components/user/AIRiderDashboard.js - AI-Powered Rider Experience
import React, { useEffect, useState } from 'react';
import { Card, Row, Col, Badge, Alert, Spinner, ProgressBar, Button, Form, Modal } from 'react-bootstrap';
import { aiService } from '../../services/AIAnalyticsService';
import './AIRiderDashboard.css';

const AIRiderDashboard = ({ userLocation, rideHistory }) => {
  const [surgeData, setSurgeData] = useState(null);
  const [pricePrediction, setPricePrediction] = useState(null);
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showBookingModal, setShowBookingModal] = useState(false);
  const [selectedRecommendation, setSelectedRecommendation] = useState(null);

  useEffect(() => {
    if (!userLocation?.lat || !userLocation?.lng) {
      setLoading(false);
      return;
    }

    const loadAIData = async () => {
      try {
        setLoading(true);
        setError(null);

        const [surgeInfo, pricePred] = await Promise.all([
          aiService.getSurgePrediction(userLocation),
          aiService.getPricePrediction(userLocation)
        ]);

        setSurgeData(surgeInfo);
        setPricePrediction(pricePred);
        setRecommendations(generateRideRecommendations(surgeInfo, userLocation, rideHistory));

      } catch (err) {
        console.error('Failed to load AI rider data:', err);
        setError('Unable to load AI insights. Using basic recommendations.');
        setRecommendations(generateBasicRecommendations());
      } finally {
        setLoading(false);
      }
    };

    loadAIData();
  }, [userLocation, rideHistory]);

  const generateRideRecommendations = (surgeInfo, location, history) => {
    const recommendations = [];
    const currentHour = new Date().getHours();
    const dayOfWeek = new Date().getDay();

    // Time-based recommendations
    if (currentHour >= 7 && currentHour <= 9) {
      recommendations.push({
        type: 'time_based',
        title: 'Morning Rush Hour Special',
        description: 'Take advantage of pool rides during peak morning hours',
        savings: 'Save up to 30%',
        urgency: 'high',
        rideType: 'pool'
      });
    }

    if (currentHour >= 17 && currentHour <= 20) {
      recommendations.push({
        type: 'time_based',
        title: 'Evening Peak Pricing',
        description: 'Premium rides available with guaranteed pickup',
        savings: 'Fastest pickup',
        urgency: 'high',
        rideType: 'premium'
      });
    }

    // Surge-based recommendations
    if (surgeInfo?.multiplier > 1.2) {
      recommendations.push({
        type: 'surge_alert',
        title: 'High Demand Alert',
        description: 'Current surge pricing detected. Consider booking now or later.',
        savings: surgeInfo.multiplier > 1.5 ? 'Wait 30 mins to save' : 'Book now for guaranteed ride',
        urgency: surgeInfo.multiplier > 1.5 ? 'low' : 'medium',
        rideType: 'economy'
      });
    }

    // Location-based recommendations
    recommendations.push({
      type: 'location_based',
      title: 'Popular Destination',
      description: 'Maseru Mall is trending. Pool rides available.',
      savings: '15% off pool rides',
      urgency: 'medium',
      rideType: 'pool',
      destination: 'Maseru Mall'
    });

    // History-based recommendations
    if (history && history.length > 0) {
      const favoriteDestinations = getFavoriteDestinations(history);
      if (favoriteDestinations.length > 0) {
        recommendations.push({
          type: 'personalized',
          title: 'Your Regular Route',
          description: `Quick ride to ${favoriteDestinations[0]}`,
          savings: 'Frequent rider discount applied',
          urgency: 'medium',
          rideType: 'economy',
          destination: favoriteDestinations[0]
        });
      }
    }

    return recommendations;
  };

  const generateBasicRecommendations = () => {
    return [
      {
        type: 'basic',
        title: 'Economy Ride Available',
        description: 'Standard pricing with reliable service',
        savings: 'Best value',
        urgency: 'low',
        rideType: 'economy'
      },
      {
        type: 'basic',
        title: 'Pool Ride Option',
        description: 'Share your ride and save money',
        savings: 'Up to 25% savings',
        urgency: 'low',
        rideType: 'pool'
      }
    ];
  };

  const getFavoriteDestinations = (history) => {
    // Simple frequency analysis of destinations
    const destinations = history.map(ride => ride.dropoffLocation).filter(Boolean);
    const frequency = {};
    destinations.forEach(dest => {
      frequency[dest] = (frequency[dest] || 0) + 1;
    });
    return Object.keys(frequency).sort((a, b) => frequency[b] - frequency[a]).slice(0, 3);
  };

  const getUrgencyColor = (urgency) => {
    switch (urgency) {
      case 'high': return 'danger';
      case 'medium': return 'warning';
      case 'low': return 'success';
      default: return 'secondary';
    }
  };

  const handleBookRecommendation = (recommendation) => {
    setSelectedRecommendation(recommendation);
    setShowBookingModal(true);
  };

  if (loading) {
    return (
      <Card className="shadow-sm border-0">
        <Card.Body className="text-center py-5">
          <Spinner animation="border" variant="primary" role="status">
            <span className="visually-hidden">Loading AI recommendations...</span>
          </Spinner>
          <p className="mt-3 text-muted">Analyzing your preferences with AI...</p>
        </Card.Body>
      </Card>
    );
  }

  return (
    <div className="ai-rider-dashboard">
      {/* Header */}
      <div className="d-flex align-items-center justify-content-between mb-4 pb-3 border-bottom">
        <div className="d-flex align-items-center">
          <i className="fas fa-robot text-primary me-2 fa-2x"></i>
          <div>
            <h4 className="mb-0">AI Ride Assistant</h4>
            <small className="text-muted">Personalized recommendations powered by machine learning</small>
          </div>
        </div>
        <Badge bg="primary">AI v2.0</Badge>
      </div>

      {error && (
        <Alert variant="light" className="small mb-3">
          <i className="fas fa-info-circle me-1"></i>
          {error}
        </Alert>
      )}

      {/* Current Pricing & Surge */}
      <Row className="g-3 mb-4">
        {/* Current Surge Status */}
        <Col md={6} lg={4}>
          <Card className="h-100 shadow-sm border-0">
            <Card.Body>
              <div className="d-flex justify-content-between align-items-start">
                <div className="w-100">
                  <h6 className="text-muted mb-2">Current Pricing</h6>
                  <h2 className="mb-2 text-primary">
                    {surgeData?.multiplier ? `${surgeData.multiplier.toFixed(1)}x` : '1.0x'}
                  </h2>
                  <small className="d-block text-muted mb-2">
                    {surgeData?.reason || 'Standard pricing'}
                  </small>
                  <Badge bg={surgeData?.multiplier > 1.3 ? 'warning' : 'success'}>
                    {surgeData?.multiplier > 1.3 ? '🔥 HIGH DEMAND' : '✅ NORMAL'}
                  </Badge>
                </div>
              </div>
            </Card.Body>
          </Card>
        </Col>

        {/* Price Prediction */}
        <Col md={6} lg={4}>
          <Card className="h-100 shadow-sm border-0">
            <Card.Body>
              <h6 className="text-muted mb-2">Price Prediction</h6>
              <h3 className="mb-2 text-success">M{pricePrediction?.estimatedPrice || 25}</h3>
              <small className="text-muted d-block mb-2">
                Average fare for 5km trip
              </small>
              <div className="text-small">
                <Badge bg="light" text="dark">
                  ±M{pricePrediction?.variance || 5} variance
                </Badge>
              </div>
            </Card.Body>
          </Card>
        </Col>

        {/* AI Confidence */}
        <Col md={12} lg={4}>
          <Card className="h-100 shadow-sm border-0">
            <Card.Body>
              <h6 className="text-muted mb-2">AI Prediction Accuracy</h6>
              <h2 className="mb-2 text-info">87%</h2>
              <ProgressBar
                now={87}
                variant="info"
                style={{ height: '8px' }}
                className="mb-2"
              />
              <small className="text-muted">
                Based on 10,000+ historical rides
              </small>
            </Card.Body>
          </Card>
        </Col>
      </Row>

      {/* AI Recommendations */}
      <Card className="shadow-sm border-0 mb-4">
        <Card.Header className="bg-light">
          <h5 className="mb-0">
            <i className="fas fa-lightbulb text-warning me-2"></i>
            Smart Recommendations
          </h5>
        </Card.Header>
        <Card.Body>
          <Row className="g-3">
            {recommendations.map((rec, idx) => (
              <Col md={6} lg={4} key={idx}>
                <Card className={`h-100 border-start border-4 border-${getUrgencyColor(rec.urgency)}`}>
                  <Card.Body>
                    <div className="d-flex justify-content-between align-items-start mb-2">
                      <h6 className="mb-0">{rec.title}</h6>
                      <Badge bg={getUrgencyColor(rec.urgency)} className="small">
                        {rec.urgency.toUpperCase()}
                      </Badge>
                    </div>
                    <p className="text-muted small mb-2">{rec.description}</p>
                    <div className="d-flex justify-content-between align-items-center">
                      <Badge bg="success" className="small">
                        {rec.savings}
                      </Badge>
                      <Button
                        size="sm"
                        variant="primary"
                        onClick={() => handleBookRecommendation(rec)}
                      >
                        Book Now
                      </Button>
                    </div>
                  </Card.Body>
                </Card>
              </Col>
            ))}
          </Row>
        </Card.Body>
      </Card>

      {/* Content Discovery */}
      <Card className="shadow-sm border-0">
        <Card.Header className="bg-light">
          <h5 className="mb-0">
            <i className="fas fa-compass text-info me-2"></i>
            Discover Places
          </h5>
        </Card.Header>
        <Card.Body>
          <Row className="g-3">
            <Col md={4}>
              <Card className="text-center border-0 bg-light">
                <Card.Body>
                  <i className="fas fa-shopping-bag fa-2x text-primary mb-2"></i>
                  <h6>Maseru Mall</h6>
                  <small className="text-muted">Trending destination</small>
                  <br />
                  <Badge bg="primary" className="mt-2">15% off pool rides</Badge>
                </Card.Body>
              </Card>
            </Col>
            <Col md={4}>
              <Card className="text-center border-0 bg-light">
                <Card.Body>
                  <i className="fas fa-utensils fa-2x text-success mb-2"></i>
                  <h6>Restaurant District</h6>
                  <small className="text-muted">Popular evening spot</small>
                  <br />
                  <Badge bg="success" className="mt-2">Premium service</Badge>
                </Card.Body>
              </Card>
            </Col>
            <Col md={4}>
              <Card className="text-center border-0 bg-light">
                <Card.Body>
                  <i className="fas fa-plane fa-2x text-info mb-2"></i>
                  <h6>Moshoeshoe Airport</h6>
                  <small className="text-muted">Airport transfers</small>
                  <br />
                  <Badge bg="info" className="mt-2">Guaranteed pickup</Badge>
                </Card.Body>
              </Card>
            </Col>
          </Row>
        </Card.Body>
      </Card>

      {/* Booking Modal */}
      <Modal show={showBookingModal} onHide={() => setShowBookingModal(false)}>
        <Modal.Header closeButton>
          <Modal.Title>Book AI-Recommended Ride</Modal.Title>
        </Modal.Header>
        <Modal.Body>
          {selectedRecommendation && (
            <div>
              <h5>{selectedRecommendation.title}</h5>
              <p>{selectedRecommendation.description}</p>
              <Badge bg="success" className="me-2">
                {selectedRecommendation.rideType.toUpperCase()}
              </Badge>
              <Badge bg="info">{selectedRecommendation.savings}</Badge>

              <Form className="mt-3">
                <Form.Group className="mb-3">
                  <Form.Label>Pickup Location</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="Enter pickup location"
                    defaultValue={userLocation ? `${userLocation.lat}, ${userLocation.lng}` : ''}
                  />
                </Form.Group>
                <Form.Group className="mb-3">
                  <Form.Label>Dropoff Location</Form.Label>
                  <Form.Control
                    type="text"
                    placeholder="Enter destination"
                    defaultValue={selectedRecommendation.destination || ''}
                  />
                </Form.Group>
              </Form>
            </div>
          )}
        </Modal.Body>
        <Modal.Footer>
          <Button variant="secondary" onClick={() => setShowBookingModal(false)}>
            Cancel
          </Button>
          <Button variant="primary">
            Confirm Booking
          </Button>
        </Modal.Footer>
      </Modal>
    </div>
  );
};

export default AIRiderDashboard;
