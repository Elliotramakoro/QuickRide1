// utils/geocoding.js - Reverse Geocoding Utility for Lesotho
const axios = require('axios');

/**
 * Reverse geocode coordinates to human-readable address using Nominatim
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude  
 * @returns {Promise<string>} Human-readable address
 */
const reverseGeocode = async (lat, lng) => {
  try {
    // Call Nominatim API from backend (no CORS issues)
    const response = await axios.get('https://nominatim.openstreetmap.org/reverse', {
      params: {
        lat: lat,
        lon: lng,
        format: 'json',
        addressdetails: 1,
        'accept-language': 'en'
      },
      headers: {
        'User-Agent': 'RideShare App (support@ridesharer.com)' // Required by Nominatim
      },
      timeout: 10000 // 10 second timeout
    });

    // Extract human-readable address from response
    const address = response.data.display_name;
    
    if (address) {
      console.log(`✅ Geocoding successful: ${lat},${lng} → ${address.substring(0, 50)}...`);
      return address;
    } else {
      throw new Error('No address found in response');
    }
    
  } catch (error) {
    console.error(`❌ Geocoding failed for ${lat},${lng}:`, error.message);
    
    // Fallback: Return coordinates with Lesotho area name
    return getLesothoAreaName(lat, lng);
  }
};

/**
 * Get human-readable area name for Lesotho coordinates when geocoding fails
 * @param {number} lat - Latitude
 * @param {number} lng - Longitude
 * @returns {string} Area name with coordinates
 */
const getLesothoAreaName = (lat, lng) => {
  // Lesotho area coordinates mapping
  const lesothoAreas = [
    { name: 'Limkokwing University Area, Maseru', lat: [-29.29, -29.31], lng: [27.47, 27.50] },
    { name: 'Maseru City Center', lat: [-29.31, -29.33], lng: [27.48, 27.52] },
    { name: 'Maseru Mall Area', lat: [-29.33, -29.36], lng: [27.48, 27.52] },
    { name: 'Pioneer Mall Area', lat: [-29.36, -29.39], lng: [27.50, 27.53] },
    { name: 'Queen Elizabeth II Hospital Area', lat: [-29.315, -29.325], lng: [27.485, 27.495] },
    { name: 'Maseru Central Business District', lat: [-29.30, -29.32], lng: [27.48, 27.52] },
    { name: 'Ha Thetsane Industrial Area', lat: [-29.32, -29.35], lng: [27.45, 27.48] },
    { name: 'Roma University Area', lat: [-29.28, -29.30], lng: [27.52, 27.55] },
    { name: 'Mazenod Area', lat: [-29.34, -29.37], lng: [27.43, 27.46] },
    { name: 'Thetsane Residential Area', lat: [-29.33, -29.36], lng: [27.46, 27.49] }
  ];

  // Find matching area
  const matchedArea = lesothoAreas.find(area => 
    lat >= area.lat[0] && lat <= area.lat[1] && 
    lng >= area.lng[0] && lng <= area.lng[1]
  );

  if (matchedArea) {
    return matchedArea.name;
  } else {
    // Return coordinates if no area matches
    return `Location (${lat.toFixed(4)}, ${lng.toFixed(4)})`;
  }
};

module.exports = { reverseGeocode, getLesothoAreaName };