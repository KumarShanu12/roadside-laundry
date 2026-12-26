/**
 * Detects the user's current location using Browser Geolocation API and
 * reverse-geocodes it via OpenStreetMap Nominatim (free, zero API key needed).
 */
export async function detectCurrentAddress() {
  if (!('geolocation' in navigator)) {
    throw new Error('Location detection is not supported by your browser.');
  }

  const position = await new Promise((resolve, reject) => {
    navigator.geolocation.getCurrentPosition(resolve, reject, {
      enableHighAccuracy: true,
      timeout: 12000,
      maximumAge: 30000,
    });
  }).catch((err) => {
    if (err.code === 1) throw new Error('Location permission denied. Please allow location access in your browser.');
    if (err.code === 2) throw new Error('Unable to determine your GPS location right now.');
    if (err.code === 3) throw new Error('Location request timed out. Please try again.');
    throw new Error('Could not detect current location.');
  });

  const { latitude, longitude } = position.coords;

  const resp = await fetch(
    `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${encodeURIComponent(
      latitude
    )}&lon=${encodeURIComponent(longitude)}&addressdetails=1`,
    {
      headers: { Accept: 'application/json' },
    }
  );
  if (!resp.ok) {
    throw new Error('Could not look up street address from your coordinates.');
  }

  const data = await resp.json();
  const a = data.address || {};

  const streetParts = [
    a.house_number,
    a.building,
    a.road || a.pedestrian || a.residential,
    a.neighbourhood || a.suburb || a.locality,
  ].filter(Boolean);

  const cityName = a.city || a.town || a.village || a.county || a.state_district || '';
  const stateName = a.state || '';
  const city = [cityName, stateName].filter(Boolean).join(', ');
  const street = streetParts.join(', ') || (data.display_name || '').split(',').slice(0, 2).join(', ').trim();
  const zip = a.postcode || '';

  return {
    street: street || `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`,
    city: city || 'Detected Location',
    zip: zip || '000000',
    instructions: a.amenity ? `Near ${a.amenity}` : '',
    displayName: data.display_name || '',
    lat: latitude,
    lng: longitude,
  };
}
