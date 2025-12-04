// src/components/map/SimpleRouteMap.js
import React, { useEffect, useRef } from 'react';

const SimpleRouteMap = ({ pickup, dropoff }) => {
  const mapRef = useRef(null);

  useEffect(() => {
    // Simple static map using Google Maps Static API or similar
    // For now, we'll create a simple placeholder
    const createSimpleMap = () => {
      if (!pickup || !dropoff) return;

      const mapContainer = mapRef.current;
      if (!mapContainer) return;

      // Clear previous content
      mapContainer.innerHTML = '';

      // Create a simple SVG representation
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      svg.setAttribute('width', '100%');
      svg.setAttribute('height', '100%');
      svg.setAttribute('viewBox', '0 0 400 200');
      
      // Background
      const rect = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
      rect.setAttribute('width', '100%');
      rect.setAttribute('height', '100%');
      rect.setAttribute('fill', '#e8f4fd');
      svg.appendChild(rect);
      
      // Route line (simplified)
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', '50');
      line.setAttribute('y1', '50');
      line.setAttribute('x2', '350');
      line.setAttribute('y2', '150');
      line.setAttribute('stroke', '#007bff');
      line.setAttribute('stroke-width', '3');
      line.setAttribute('stroke-dasharray', '5,5');
      svg.appendChild(line);
      
      // Pickup marker
      const pickupCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      pickupCircle.setAttribute('cx', '50');
      pickupCircle.setAttribute('cy', '50');
      pickupCircle.setAttribute('r', '8');
      pickupCircle.setAttribute('fill', '#28a745');
      svg.appendChild(pickupCircle);
      
      // Dropoff marker
      const dropoffCircle = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      dropoffCircle.setAttribute('cx', '350');
      dropoffCircle.setAttribute('cy', '150');
      dropoffCircle.setAttribute('r', '8');
      dropoffCircle.setAttribute('fill', '#dc3545');
      svg.appendChild(dropoffCircle);
      
      // Labels
      const pickupText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      pickupText.setAttribute('x', '60');
      pickupText.setAttribute('y', '45');
      pickupText.setAttribute('fill', '#28a745');
      pickupText.setAttribute('font-size', '12');
      pickupText.setAttribute('font-weight', 'bold');
      pickupText.textContent = 'PICKUP';
      svg.appendChild(pickupText);
      
      const dropoffText = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      dropoffText.setAttribute('x', '280');
      dropoffText.setAttribute('y', '165');
      dropoffText.setAttribute('fill', '#dc3545');
      dropoffText.setAttribute('font-size', '12');
      dropoffText.setAttribute('font-weight', 'bold');
      dropoffText.textContent = 'DROPOFF';
      svg.appendChild(dropoffText);

      mapContainer.appendChild(svg);
    };

    createSimpleMap();
  }, [pickup, dropoff]);

  return (
    <div 
      ref={mapRef} 
      className="simple-route-map d-flex align-items-center justify-content-center bg-light"
      style={{ 
        height: '200px', 
        borderRadius: '8px',
        background: 'linear-gradient(135deg, #e8f4fd 0%, #d1e7ff 100%)'
      }}
    >
      <div className="text-center text-muted">
        <div className="mb-2">
          <div className="d-inline-block me-3">
            <div className="bg-success rounded-circle d-inline-block me-1" style={{width: '10px', height: '10px'}}></div>
            <small>Pickup</small>
          </div>
          <div className="d-inline-block">
            <div className="bg-danger rounded-circle d-inline-block me-1" style={{width: '10px', height: '10px'}}></div>
            <small>Dropoff</small>
          </div>
        </div>
        <div style={{borderTop: '2px dashed #007bff', width: '80%', margin: '0 auto'}}></div>
        <small>Route from pickup to destination</small>
      </div>
    </div>
  );
};

export default SimpleRouteMap;