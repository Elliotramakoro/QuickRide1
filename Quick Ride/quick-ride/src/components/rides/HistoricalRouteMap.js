// src/components/rides/HistoricalRouteMap.js
import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';

// Fix for default markers in historical maps
delete L.Icon.Default.prototype._getIconUrl;
L.Icon.Default.mergeOptions({
  iconRetinaUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon-2x.png',
  iconUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-icon.png',
  shadowUrl: 'https://unpkg.com/leaflet@1.7.1/dist/images/marker-shadow.png',
});

const HistoricalRouteMap = ({ ride, interactive = false }) => {
  const mapRef = useRef(null);
  const mapInstance = useRef(null);

  useEffect(() => {
    if (!mapRef.current || !ride.pickup?.coordinates || !ride.dropoff?.coordinates) return;

    try {
      const center = ride.pickup.coordinates;
      
      // Initialize map with historical view settings
      mapInstance.current = L.map(mapRef.current, {
        zoomControl: true,
        dragging: interactive,
        zoomSnap: 0.5,
        zoomDelta: 0.5
      }).setView([center.lat, center.lng], 13);

      // Add tile layer
      L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
        attribution: '&copy; OpenStreetMap contributors',
        maxZoom: 18,
      }).addTo(mapInstance.current);

      // Create custom icons for historical view
      const createHistoricalIcon = (color, emoji) => {
        return L.divIcon({
          html: `
            <div style="
              background-color: ${color};
              width: 36px;
              height: 36px;
              border: 3px solid white;
              border-radius: 50%;
              box-shadow: 0 2px 8px rgba(0,0,0,0.3);
              display: flex;
              align-items: center;
              justify-content: center;
              color: white;
              font-weight: bold;
              font-size: 14px;
              font-family: Arial, sans-serif;
            ">
              ${emoji}
            </div>
          `,
          className: 'historical-marker',
          iconSize: [36, 36],
          iconAnchor: [18, 18],
        });
      };

      const historicalIcons = {
        pickup: createHistoricalIcon('#3b82f6', '🚗'),
        dropoff: createHistoricalIcon('#ef4444', '🏁'),
      };

      // Add pickup marker
      const pickupMarker = L.marker([ride.pickup.coordinates.lat, ride.pickup.coordinates.lng], {
        icon: historicalIcons.pickup,
      }).addTo(mapInstance.current);

      pickupMarker.bindPopup(`
        <div class="text-center">
          <strong>🚗 Pickup Location</strong><br/>
          <small>${new Date(ride.requestedAt).toLocaleDateString()}</small><br/>
          <small>Status: <span class="badge bg-${getStatusColor(ride.status)}">${ride.status}</span></small>
        </div>
      `);

      // Add dropoff marker
      const dropoffMarker = L.marker([ride.dropoff.coordinates.lat, ride.dropoff.coordinates.lng], {
        icon: historicalIcons.dropoff,
      }).addTo(mapInstance.current);

      dropoffMarker.bindPopup(`
        <div class="text-center">
          <strong>🏁 Destination</strong><br/>
          <small>${ride.distance?.toFixed(2)} km • ${ride.estimatedDuration} min</small><br/>
          <small>Fare: <strong>M${ride.fare?.totalFare?.toFixed(2)}</strong></small>
        </div>
      `);

      // Add route line (straight line for historical view)
      const routeLine = L.polyline([
        [ride.pickup.coordinates.lat, ride.pickup.coordinates.lng],
        [ride.dropoff.coordinates.lat, ride.dropoff.coordinates.lng]
      ], {
        color: getRouteColor(ride.status),
        weight: 4,
        opacity: 0.7,
        dashArray: ride.status === 'cancelled' ? '10, 10' : null,
      }).addTo(mapInstance.current);

      // Fit bounds to show both markers
      const group = new L.FeatureGroup([pickupMarker, dropoffMarker]);
      mapInstance.current.fitBounds(group.getBounds().pad(0.1));

      // Add route info to the line
      routeLine.bindPopup(`
        <div class="text-center">
          <strong>${ride.rideId}</strong><br/>
          <small>${ride.distance?.toFixed(2)} km • ${ride.estimatedDuration} min</small><br/>
          <small class="text-muted">${new Date(ride.requestedAt).toLocaleDateString()}</small>
        </div>
      `);

    } catch (error) {
      console.error('Error initializing historical map:', error);
    }

    return () => {
      if (mapInstance.current) {
        mapInstance.current.remove();
        mapInstance.current = null;
      }
    };
  }, [ride]);

  const getStatusColor = (status) => {
    switch (status) {
      case 'completed': return 'success';
      case 'cancelled': return 'danger';
      case 'started': return 'warning';
      default: return 'secondary';
    }
  };

  const getRouteColor = (status) => {
    switch (status) {
      case 'completed': return '#10b981'; // green
      case 'cancelled': return '#ef4444'; // red
      case 'started': return '#f59e0b'; // amber
      default: return '#6b7280'; // gray
    }
  };

  return (
    <div className="historical-route-map position-relative">
      <div
        ref={mapRef}
        style={{ 
          height: '300px', 
          borderRadius: '8px',
          border: '2px solid #e5e7eb'
        }}
      />
      
      {/* Map Legend */}
      <div className="position-absolute top-0 end-0 m-2">
        <div className="card shadow-sm bg-white bg-opacity-90">
          <div className="card-body p-2">
            <small className="text-muted d-block fw-bold mb-1">Route Status</small>
            <div className="d-flex align-items-center mb-1">
              <div
                className="rounded me-1"
                style={{ 
                  width: '12px', 
                  height: '3px',
                  backgroundColor: '#10b981'
                }}
              ></div>
              <small>Completed</small>
            </div>
            <div className="d-flex align-items-center mb-1">
              <div
                className="rounded me-1"
                style={{ 
                  width: '12px', 
                  height: '3px',
                  backgroundColor: '#ef4444'
                }}
              ></div>
              <small>Cancelled</small>
            </div>
            <div className="d-flex align-items-center">
              <div
                className="rounded me-1"
                style={{ 
                  width: '12px', 
                  height: '3px',
                  backgroundColor: '#f59e0b'
                }}
              ></div>
              <small>Incomplete</small>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default HistoricalRouteMap;