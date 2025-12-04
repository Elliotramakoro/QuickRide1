// Updated MapComponent.js with SCROLLABLE Historical Maps
import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet-routing-machine/dist/leaflet-routing-machine.css';
import { toast } from 'react-toastify';

// Fix for default markers
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
});

// Create custom icons
const createCustomIcon = (color, emoji) => {
  return L.divIcon({
    html: `
      <div style="
        background-color: ${color};
        width: 40px;
        height: 40px;
        border: 3px solid white;
        border-radius: 50%;
        box-shadow: 0 2px 10px rgba(0,0,0,0.3);
        display: flex;
        align-items: center;
        justify-content: center;
        color: white;
        font-weight: bold;
        font-size: 16px;
        font-family: Arial, sans-serif;
      ">
        ${emoji}
      </div>
    `,
    className: 'custom-marker',
    iconSize: [40, 40],
    iconAnchor: [20, 20],
  });
};

const icons = {
  user: createCustomIcon('#10b981', '📍'),
  pickup: createCustomIcon('#3b82f6', '🚗'),
  destination: createCustomIcon('#ef4444', '🎯'),
};

const MapComponent = ({
  userLocation,
  pickupLocation,
  destinationLocation,
  onLocationSelect,
  onRideCalculate,
  isHistoricalView = false,
  readOnly = false,
}) => {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);
  const markersRef = useRef({});
  const routingLineRef = useRef(null);
  const directionMarkersRef = useRef([]);
  const [mapInitialized, setMapInitialized] = useState(false);

  // Check if map is in read-only mode
  const isReadOnly = isHistoricalView || readOnly;

  // Cleanup function
  const cleanupMap = () => {
    directionMarkersRef.current.forEach(marker => {
      if (marker && mapInstance.current) mapInstance.current.removeLayer(marker);
    });
    directionMarkersRef.current = [];

    if (routingLineRef.current && mapInstance.current) {
      mapInstance.current.removeLayer(routingLineRef.current);
      routingLineRef.current = null;
    }

    Object.values(markersRef.current).forEach(marker => {
      if (marker && mapInstance.current) mapInstance.current.removeLayer(marker);
    });
    markersRef.current = {};

    if (mapInstance.current) {
      mapInstance.current.remove();
      mapInstance.current = null;
    }
  };

  useEffect(() => {
    if (!mapRef.current) return;

    try {
      const center = userLocation || pickupLocation || { lat: -29.3100, lng: 27.4800 };
      const zoom = userLocation || pickupLocation ? 15 : 12;

      mapInstance.current = L.map(mapRef.current, {
        zoomControl: true,
        preferCanvas: true,
        dragging: true, // ✅ Disable dragging in read-only mode
        touchZoom: !isReadOnly, // ✅ Disable touch zoom in read-only mode
        scrollWheelZoom: true, // ✅ CHANGED: ALWAYS allow scroll wheel zoom (even in read-only)
        doubleClickZoom: !isReadOnly, // ✅ Disable double-click zoom in read-only mode
        boxZoom: !isReadOnly, // ✅ Disable box zoom in read-only mode
        keyboard: !isReadOnly, // ✅ Disable keyboard navigation in read-only mode
      }).setView([center.lat, center.lng], zoom);

      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
      }).addTo(mapInstance.current);

      setMapInitialized(true);
      console.log('✅ Map initialized successfully', isReadOnly ? '(Read-Only Mode)' : '(Interactive Mode)');
    } catch (error) {
      console.error('❌ Map initialization error:', error);
      if (!isReadOnly) {
        toast.error('Failed to load map');
      }
    }

    return () => {
      cleanupMap();
      setMapInitialized(false);
    };
  }, []);

  // Handle map click (DISABLED in historical/read-only mode)
  useEffect(() => {
    if (!mapInitialized || !mapInstance.current) return;

    // Skip adding click handler if in read-only mode
    if (isReadOnly) {
      console.log('🔒 Map click handler disabled (read-only mode)');
      return;
    }

    const handleMapClick = e => {
      const { lat, lng } = e.latlng;
      const location = { lat, lng };

      if (!pickupLocation) {
        onLocationSelect('pickup', location);
        toast.success('🚗 Pickup location set! Now click destination');
      } else if (!destinationLocation) {
        onLocationSelect('destination', location);
        toast.success('🎯 Destination set! Calculating real route...');
      } else {
        onLocationSelect('pickup', location);
        onLocationSelect('destination', null);
        toast.info('🔄 Starting over. Pickup location set!');
      }
    };

    mapInstance.current.on('click', handleMapClick);
    return () => {
      if (mapInstance.current) mapInstance.current.off('click', handleMapClick);
    };
  }, [mapInitialized, pickupLocation, destinationLocation, onLocationSelect, isReadOnly]);

  // Update markers and route
  useEffect(() => {
    if (!mapInitialized || !mapInstance.current) return;

    Object.values(markersRef.current).forEach(marker => {
      if (marker) mapInstance.current.removeLayer(marker);
    });
    markersRef.current = {};

    if (routingLineRef.current) {
      mapInstance.current.removeLayer(routingLineRef.current);
      routingLineRef.current = null;
    }

    directionMarkersRef.current.forEach(marker => {
      if (marker) mapInstance.current.removeLayer(marker);
    });
    directionMarkersRef.current = [];

    // User marker
    if (userLocation) {
      markersRef.current.user = L.marker([userLocation.lat, userLocation.lng], {
        icon: icons.user,
      })
        .addTo(mapInstance.current)
        .bindPopup('📍 Your Current Location');
    }

    // Pickup marker
    if (pickupLocation) {
      markersRef.current.pickup = L.marker([pickupLocation.lat, pickupLocation.lng], {
        icon: icons.pickup,
      })
        .addTo(mapInstance.current)
        .bindPopup('🚗 Pickup Location');
    }

    // Destination marker
    if (destinationLocation) {
      markersRef.current.destination = L.marker(
        [destinationLocation.lat, destinationLocation.lng],
        { icon: icons.destination }
      )
        .addTo(mapInstance.current)
        .bindPopup('🎯 Destination');
    }

    // Fit bounds
    const visibleMarkers = Object.values(markersRef.current).filter(m => m);
    if (visibleMarkers.length > 0) {
      const group = new L.FeatureGroup(visibleMarkers);
      mapInstance.current.fitBounds(group.getBounds().pad(0.1));
    }

    // Calculate route
    if (pickupLocation && destinationLocation) {
      calculateRealRoute(pickupLocation, destinationLocation);
    }
  }, [pickupLocation, destinationLocation, userLocation, mapInitialized, isReadOnly]);

  const calculateRealRoute = async (start, end) => {
    try {
      console.log('🌐 Attempting to fetch real route from OSRM...');
      
      const response = await fetch(
        `https://router.project-osrm.org/route/v1/driving/${start.lng},${start.lat};${end.lng},${end.lat}?overview=full&geometries=geojson`,
        { 
          signal: AbortSignal.timeout(10000) // 10 second timeout
        }
      );

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }

      const data = await response.json();

      if (data.routes && data.routes[0]) {
        const route = data.routes[0];
        const distance = (route.distance / 1000).toFixed(2);
        const duration = Math.ceil(route.duration / 60);
        const baseFare = 2.5;
        const perKmRate = 1.2;
        const estimatedPrice = (baseFare + parseFloat(distance) * perKmRate).toFixed(2);

        const routeCoordinates = route.geometry.coordinates.map(coord => [coord[1], coord[0]]);
        
        // ✅ ADD NULL CHECK before adding to map
        if (mapInstance.current) {
          routingLineRef.current = L.polyline(routeCoordinates, {
            color: '#0066cc',
            weight: 6,
            opacity: 0.7,
            lineJoin: 'round',
          }).addTo(mapInstance.current);

          const step = Math.floor(routeCoordinates.length / 4);
          for (let i = 1; i < 4; i++) {
            const index = i * step;
            if (index < routeCoordinates.length) {
              const marker = L.marker(routeCoordinates[index], {
                icon: L.divIcon({
                  html: '➡️',
                  className: 'direction-marker',
                  iconSize: [20, 20],
                  iconAnchor: [10, 10],
                }),
              }).addTo(mapInstance.current);
              directionMarkersRef.current.push(marker);
            }
          }
        }

        // Safe call (avoids TypeError)
        if (typeof onRideCalculate === 'function') {
          onRideCalculate({
            distance: parseFloat(distance),
            duration,
            estimatedPrice: parseFloat(estimatedPrice),
            pickupTime: 'now',
            routeType: 'real_roads',
          });
        }

        // Only show toast notification if NOT in read-only mode
        if (!isReadOnly) {
          toast.success(`🛣️ Real Route: ${distance} km • ${duration} mins • M${estimatedPrice}`);
        }
        
        console.log('✅ Real route calculated successfully');
      } else {
        throw new Error('No route found in response');
      }
    } catch (error) {
      console.warn('🌐 OSRM routing failed, using fallback:', error.message);
      if (!isReadOnly) {
        toast.warning('Using straight line route (fallback)');
      }
      calculateStraightRoute(start, end);
    }
  };

  const calculateStraightRoute = (start, end) => {
    // ✅ ADD NULL CHECK before adding to map
    if (!mapInstance.current) {
      console.error('❌ Map not available for straight route calculation');
      return;
    }

    try {
      const distance = calculateDistance(start.lat, start.lng, end.lat, end.lng);
      const duration = Math.ceil(distance * 3);
      const estimatedPrice = (2.5 + distance * 1.2).toFixed(2);

      routingLineRef.current = L.polyline(
        [
          [start.lat, start.lng],
          [end.lat, end.lng],
        ],
        {
          color: '#8b5cf6',
          weight: 4,
          opacity: 0.6,
          dashArray: '10, 10',
        }
      ).addTo(mapInstance.current);

      if (typeof onRideCalculate === 'function') {
        onRideCalculate({
          distance: parseFloat(distance.toFixed(2)),
          duration,
          estimatedPrice: parseFloat(estimatedPrice),
          pickupTime: 'now',
          routeType: 'straight_line',
        });
      }

      // Only show toast notification if NOT in read-only mode
      if (!isReadOnly) {
        toast.info(`📐 Straight Route: ${distance.toFixed(2)} km • ${duration} mins • M${estimatedPrice}`);
      }
      
      console.log('✅ Straight route calculated successfully');
    } catch (error) {
      console.error('❌ Error calculating straight route:', error);
    }
  };

  const calculateDistance = (lat1, lon1, lat2, lon2) => {
    const R = 6371;
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  };

  const getInstructionText = () => {
    if (isReadOnly) return '🗺️ Historical Route View (Scroll to zoom)';
    if (!pickupLocation) return '📍 Click to set PICKUP location';
    if (!destinationLocation) return '🎯 Click to set DESTINATION location';
    return '✅ Real route calculated! Click to start over';
  };

  const getInstructionColor = () => {
    if (isReadOnly) return 'bg-secondary';
    if (!pickupLocation) return 'bg-primary';
    if (!destinationLocation) return 'bg-warning text-dark';
    return 'bg-success';
  };

  return (
    <div className="position-relative h-100">
      <div
        ref={mapRef}
        className="w-100 h-100"
        style={{ 
          minHeight: '500px', 
          background: '#f8f9fa',
          cursor: isReadOnly ? 'default' : 'crosshair'
        }}
      />

      {/* Show instruction banner for both modes */}
      <div className="position-absolute top-0 start-0 end-0 m-3">
        <div className={`card shadow-lg border-0 ${getInstructionColor()}`}>
          <div className="card-body py-2 text-center">
            <small className="fw-bold">{getInstructionText()}</small>
            {isReadOnly && (
              <small className="d-block mt-1 opacity-75">
                Zoom with mouse wheel • Clicking disabled
              </small>
            )}
          </div>
        </div>
      </div>

      {/* Show legend for both modes */}
      <div className="position-absolute bottom-0 end-0 m-3">
        <div className="card shadow-sm bg-white">
          <div className="card-body p-2">
            <small className="text-muted d-block fw-bold mb-2">Map Legend</small>
            <div className="d-flex align-items-center mb-1">
              <div
                className="bg-success rounded-circle me-2"
                style={{ width: '12px', height: '12px' }}
              ></div>
              <small>📍 Your Location</small>
            </div>
            <div className="d-flex align-items-center mb-1">
              <div
                className="bg-primary rounded-circle me-2"
                style={{ width: '12px', height: '12px' }}
              ></div>
              <small>🚗 Pickup</small>
            </div>
            <div className="d-flex align-items-center">
              <div
                className="bg-danger rounded-circle me-2"
                style={{ width: '12px', height: '12px' }}
              ></div>
              <small>🎯 Destination</small>
            </div>
          </div>
        </div>
      </div>

      {!mapInitialized && (
        <div className="position-absolute top-50 start-50 translate-middle">
          <div className="bg-white p-4 rounded-3 shadow text-center">
            <div className="spinner-border text-primary mb-2"></div>
            <p className="mb-0 text-muted">
              {isReadOnly ? 'Loading historical route...' : 'Loading map with real routing...'}
            </p>
          </div>
        </div>
      )}
    </div>
  );
};

export default MapComponent;