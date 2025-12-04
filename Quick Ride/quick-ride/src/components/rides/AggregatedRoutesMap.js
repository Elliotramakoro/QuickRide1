// src/components/rides/AggregatedRoutesMap.js - FIXED VERSION
import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default markers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
});

const AggregatedRoutesMap = ({ rides }) => {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const [mapReady, setMapReady] = useState(false);
  const [hasRides, setHasRides] = useState(false);

  // Check if we have valid rides data
  useEffect(() => {
    const validRides = rides?.filter(ride => 
      ride?.pickup?.coordinates && 
      ride?.dropoff?.coordinates
    ).length > 0;
    setHasRides(validRides);
  }, [rides]);

  useEffect(() => {
    // Don't initialize if no valid rides or map container not ready
    if (!mapRef.current || !hasRides) {
      return;
    }

    // Check if map is already initialized
    if (mapInstance.current) {
      console.log('🗺️ Map already initialized, skipping...');
      return;
    }

    const initializeMap = () => {
      try {
        // Clean up any existing map first
        if (mapInstance.current) {
          try {
            mapInstance.current.remove();
          } catch (e) {
            console.warn('Error removing existing map:', e);
          }
          mapInstance.current = null;
        }

        // Verify DOM element is still available
        if (!mapRef.current) {
          console.log('❌ Map container no longer available');
          return;
        }

        // Check if container already has a map
        if (mapRef.current._leaflet_id) {
          console.log('🗺️ Container already has a map, cleaning up...');
          // Remove any existing Leaflet instance from container
          Object.keys(mapRef.current).forEach(key => {
            if (key.startsWith('_leaflet')) {
              delete mapRef.current[key];
            }
          });
        }

        // Calculate center from all rides
        const allCoords = rides.flatMap(ride => [
          ride.pickup?.coordinates,
          ride.dropoff?.coordinates
        ].filter(Boolean));

        if (allCoords.length === 0) {
          console.log('❌ No valid coordinates found');
          return;
        }

        const centerLat = allCoords.reduce((sum, coord) => sum + coord.lat, 0) / allCoords.length;
        const centerLng = allCoords.reduce((sum, coord) => sum + coord.lng, 0) / allCoords.length;

        console.log('🗺️ Initializing aggregated map...');

        // ✅ FIXED: Enable navigation but keep popups disabled for click protection
        mapInstance.current = L.map(mapRef.current, {
          zoomControl: true,
          dragging: true, // ✅ Enable dragging
          zoomSnap: 0.5,
          scrollWheelZoom: true, // ✅ Enable scroll zoom
          doubleClickZoom: true, // ✅ Enable double-click zoom
          boxZoom: true, // ✅ Enable box zoom
          keyboard: true, // ✅ Enable keyboard navigation
          tap: true, // ✅ Enable tap (mobile)
          touchZoom: true, // ✅ Enable touch zoom
        }).setView([centerLat, centerLng], 12);

        // Add tile layer with error handling
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          attribution: '&copy; OpenStreetMap contributors',
          maxZoom: 18,
          errorTileUrl: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='
        }).addTo(mapInstance.current);

        // ✅ ADD: Disable map clicks to prevent interaction
        mapInstance.current.on('click', (e) => {
          // Prevent any click interactions on the map
          e.originalEvent.stopPropagation();
        });

        // Colors for different statuses
        const statusColors = {
          completed: '#10b981',
          cancelled: '#ef4444',
          started: '#f59e0b',
          pending: '#6b7280',
          accepted: '#3b82f6',
          arriving: '#8b5cf6',
          arrived: '#f59e0b',
          scheduled: '#6366f1'
        };

        const allMarkers = [];
        const allLines = [];

        // Process each ride
        rides.forEach((ride, index) => {
          if (!ride.pickup?.coordinates || !ride.dropoff?.coordinates) return;

          const routeColor = statusColors[ride.status] || '#6b7280';
          
          // Create pickup marker
          const pickupIcon = L.divIcon({
            html: `
              <div style="
                background-color: ${routeColor};
                width: 20px;
                height: 20px;
                border: 2px solid white;
                border-radius: 50%;
                box-shadow: 0 2px 4px rgba(0,0,0,0.2);
                display: flex;
                align-items: center;
                justify-content: center;
                color: white;
                font-size: 9px;
                font-weight: bold;
              ">
                P
              </div>
            `,
            className: 'aggregated-pickup-marker',
            iconSize: [20, 20],
            iconAnchor: [10, 10],
          });

          const pickupMarker = L.marker([
            ride.pickup.coordinates.lat,
            ride.pickup.coordinates.lng
          ], { 
            icon: pickupIcon,
            riseOnHover: true,
            interactive: false // ✅ Disable marker interaction
          }).addTo(mapInstance.current);

          // ✅ REMOVE popup binding to prevent clicks
          // pickupMarker.bindPopup(`...`); // REMOVED

          allMarkers.push(pickupMarker);

          // Create dropoff marker
          const dropoffIcon = L.divIcon({
            html: `
              <div style="
                background-color: ${routeColor};
                width: 20px;
                height: 20px;
                border: 2px solid white;
                border-radius: 50%;
                box-shadow: 0 2px 4px rgba(0,0,0,0.2);
                display: flex;
                align-items: center;
                justify-content: center;
                color: white;
                font-size: 9px;
                font-weight: bold;
              ">
                D
              </div>
            `,
            className: 'aggregated-dropoff-marker',
            iconSize: [20, 20],
            iconAnchor: [10, 10],
          });

          const dropoffMarker = L.marker([
            ride.dropoff.coordinates.lat,
            ride.dropoff.coordinates.lng
          ], { 
            icon: dropoffIcon,
            riseOnHover: true,
            interactive: false // ✅ Disable marker interaction
          }).addTo(mapInstance.current);

          // ✅ REMOVE popup binding to prevent clicks
          // dropoffMarker.bindPopup(`...`); // REMOVED

          allMarkers.push(dropoffMarker);

          // Add route line
          const routeLine = L.polyline([
            [ride.pickup.coordinates.lat, ride.pickup.coordinates.lng],
            [ride.dropoff.coordinates.lat, ride.dropoff.coordinates.lng]
          ], {
            color: routeColor,
            weight: 2,
            opacity: 0.6,
            dashArray: ride.status === 'cancelled' ? '5, 5' : null,
            interactive: false // ✅ Disable line interaction
          }).addTo(mapInstance.current);

          // ✅ REMOVE popup binding to prevent clicks
          // routeLine.bindPopup(`...`); // REMOVED

          allLines.push(routeLine);
        });

        // Fit bounds to show all routes with padding
        if (allMarkers.length > 0) {
          try {
            const group = L.featureGroup(allMarkers);
            mapInstance.current.fitBounds(group.getBounds(), { 
              padding: [20, 20],
              maxZoom: 15
            });
          } catch (boundsError) {
            console.warn('Could not fit bounds:', boundsError);
            // Fallback to default view
            mapInstance.current.setView([centerLat, centerLng], 12);
          }
        }

        setMapReady(true);
        console.log('✅ Aggregated routes map initialized successfully (Navigation enabled, Clicking disabled)');
      } catch (error) {
        console.error('❌ Error initializing aggregated routes map:', error);
        setMapReady(false);
      }
    };

    // Small delay to ensure DOM is ready
    const timer = setTimeout(initializeMap, 100);

    return () => {
      clearTimeout(timer);
    };
  }, [rides, hasRides]);

  // Cleanup function
  useEffect(() => {
    return () => {
      if (mapInstance.current) {
        try {
          console.log('🧹 Cleaning up aggregated map...');
          mapInstance.current.remove();
          mapInstance.current = null;
        } catch (removeError) {
          console.warn('Error removing map instance:', removeError);
        }
      }
      setMapReady(false);
    };
  }, []);

  // Show loading state
  if (!hasRides) {
    return (
      <div className="aggregated-routes-map position-relative">
        <div
          style={{ 
            height: '400px', 
            borderRadius: '8px',
            border: '2px solid #e5e7eb',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            backgroundColor: '#f8f9fa'
          }}
        >
          <div className="text-center text-muted">
            <div className="spinner-border spinner-border-sm me-2"></div>
            <span>No rides to display on map</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="aggregated-routes-map position-relative">
      {/* Map Container */}
      <div
        ref={mapRef}
        style={{ 
          height: '400px', 
          borderRadius: '8px',
          border: '2px solid #e5e7eb',
          backgroundColor: '#f8f9fa',
          cursor: 'move' // ✅ Show move cursor to indicate navigation
        }}
      />
      
      {/* Loading Overlay */}
      {!mapReady && (
        <div 
          className="position-absolute top-0 start-0 end-0 bottom-0 d-flex align-items-center justify-content-center"
          style={{
            backgroundColor: 'rgba(255,255,255,0.8)',
            borderRadius: '8px',
            zIndex: 1000
          }}
        >
          <div className="text-center">
            <div className="spinner-border text-primary mb-2"></div>
            <div className="small text-muted">Loading routes map...</div>
          </div>
        </div>
      )}
      
      {/* Aggregated Map Legend */}
      {mapReady && (
        <div className="position-absolute top-0 start-0 m-2" style={{ zIndex: 400 }}>
          <div className="card shadow-sm bg-white">
            <div className="card-body p-2">
              <small className="text-muted d-block fw-bold mb-1">Route Status</small>
              <div className="d-flex align-items-center mb-1">
                <div
                  className="rounded-circle me-1"
                  style={{ 
                    width: '10px', 
                    height: '10px',
                    backgroundColor: '#10b981'
                  }}
                ></div>
                <small className="small">Completed</small>
              </div>
              <div className="d-flex align-items-center mb-1">
                <div
                  className="rounded-circle me-1"
                  style={{ 
                    width: '10px', 
                    height: '10px',
                    backgroundColor: '#ef4444'
                  }}
                ></div>
                <small className="small">Cancelled</small>
              </div>
              <div className="d-flex align-items-center mb-1">
                <div
                  className="rounded-circle me-1"
                  style={{ 
                    width: '10px', 
                    height: '10px',
                    backgroundColor: '#f59e0b'
                  }}
                ></div>
                <small className="small">Active</small>
              </div>
              <div className="d-flex align-items-center">
                <div
                  className="rounded-circle me-1"
                  style={{ 
                    width: '10px', 
                    height: '10px',
                    backgroundColor: '#3b82f6'
                  }}
                ></div>
                <small className="small">Scheduled</small>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Navigation Instructions */}
      {mapReady && (
        <div className="position-absolute top-0 end-0 m-2" style={{ zIndex: 400 }}>
          <div className="card shadow-sm bg-info bg-opacity-10 border-info">
            <div className="card-body p-2">
              <small className="text-info d-block fw-bold">🗺️ Navigation</small>
              <small className="text-muted d-block">• Drag to pan</small>
              <small className="text-muted d-block">• Scroll to zoom</small>
              <small className="text-muted">• View-only mode</small>
            </div>
          </div>
        </div>
      )}

      {/* Route Statistics */}
      {mapReady && (
        <div className="position-absolute bottom-0 start-0 end-0" style={{ zIndex: 400 }}>
          <div className="bg-dark bg-opacity-85 text-white p-2">
            <div className="row text-center small">
              <div className="col-3">
                <div>Total</div>
                <strong>{rides.length}</strong>
              </div>
              <div className="col-3">
                <div>Completed</div>
                <strong className="text-success">
                  {rides.filter(r => r.status === 'completed').length}
                </strong>
              </div>
              <div className="col-3">
                <div>Cancelled</div>
                <strong className="text-danger">
                  {rides.filter(r => r.status === 'cancelled').length}
                </strong>
              </div>
              <div className="col-3">
                <div>Active</div>
                <strong className="text-warning">
                  {rides.filter(r => 
                    ['pending', 'accepted', 'arriving', 'arrived', 'started', 'scheduled'].includes(r.status)
                  ).length}
                </strong>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AggregatedRoutesMap;