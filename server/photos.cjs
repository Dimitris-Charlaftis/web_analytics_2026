const http = require('node:http');
const demoKey = process.env.GOOGLE_MAPS_DEMO_KEY;
const key = demoKey || process.env.GOOGLE_PLACES_API_KEY;
const port = Number(process.env.PORT || 8787);
const categories = {
  'Cafés': ['cafe', 'coffee_shop'],
  Restaurants: ['restaurant'],
  'Bars and pubs': ['bar', 'pub'],
  Bakeries: ['bakery'],
  Bookstores: ['book_store'],
  'Parks and outdoors': ['park'],
  'Gyms and studios': ['gym', 'fitness_center'],
  'Coworking spaces': ['coworking_space'],
  'Cinemas and theaters': ['movie_theater', 'performing_arts_theater'],
  'Local shops': ['store'],
};
async function google(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(15000),
    headers: { ...options.headers, 'X-Goog-Api-Key': key } });
  if (response.status === 429 && demoKey) throw new Error('Google Demo request limit reached. Try again later.');
  if (!response.ok) throw new Error('Google Places request failed (' + response.status + ')');
  return response.json();
}
const server = http.createServer(async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Type', 'application/json');
  if (req.method !== 'GET') return res.writeHead(405).end('{}');
  if (!key) return res.writeHead(503).end(JSON.stringify({ error: 'Google Places API key is not configured.' }));
  const url = new URL(req.url, 'http://localhost');
  try {
    let result;
    if (url.pathname === '/nearby') {
      const latitude = Number(url.searchParams.get('lat'));
      const longitude = Number(url.searchParams.get('lon'));
      const radius = Number(url.searchParams.get('radius'));
      const selected = url.searchParams.getAll('category');
      if (!url.searchParams.has('lat') || !url.searchParams.has('lon') ||
        !Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) ||
        Math.abs(longitude) > 180 || !Number.isFinite(radius) || radius <= 0 || radius > 5000 ||
        !selected.length || selected.some(value => !categories[value])) return res.writeHead(400).end('{}');
      result = await google('https://places.googleapis.com/v1/places:searchNearby', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json',
          'X-Goog-FieldMask': 'places.id,places.displayName,places.location,places.primaryTypeDisplayName,places.formattedAddress' },
        body: JSON.stringify({ includedTypes: [...new Set(selected.flatMap(value => categories[value]))],
          maxResultCount: 20, rankPreference: 'DISTANCE',
          locationRestriction: { circle: { center: { latitude, longitude }, radius } } }),
      });
    } else if (url.pathname === '/locations') {
      const query = (url.searchParams.get('q') || '').trim();
      if (!query || query.length > 200) return res.writeHead(400).end('{}');
      result = await google('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json',
          'X-Goog-FieldMask': 'places.displayName,places.formattedAddress,places.location' },
        body: JSON.stringify({ textQuery: query, pageSize: 5 }),
      });
    } else if (url.pathname === '/match') {
      const name = url.searchParams.get('name') || '';
      const latitude = Number(url.searchParams.get('lat'));
      const longitude = Number(url.searchParams.get('lon'));
      if (!name.trim() || name.length > 150 || !url.searchParams.has('lat') || !url.searchParams.has('lon') ||
        !Number.isFinite(latitude) || Math.abs(latitude) > 90 || !Number.isFinite(longitude) || Math.abs(longitude) > 180) return res.writeHead(400).end('{}');
      result = await google('https://places.googleapis.com/v1/places:searchText', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json',
          'X-Goog-FieldMask': 'places.id,places.displayName,places.location,places.primaryTypeDisplayName,places.formattedAddress' },
        body: JSON.stringify({ textQuery: name, pageSize: 5,
          locationBias: { circle: { center: { latitude, longitude }, radius: 100 } } }),
      });
    } else if (url.pathname === '/details') {
      const id = url.searchParams.get('id') || '';
      if (!/^[A-Za-z0-9_-]{1,250}$/.test(id)) return res.writeHead(400).end('{}');
      const place = await google('https://places.googleapis.com/v1/places/' + id, {
        headers: { 'X-Goog-FieldMask': 'id,displayName,location,primaryTypeDisplayName,formattedAddress,websiteUri,regularOpeningHours,editorialSummary,rating,userRatingCount,priceLevel,accessibilityOptions,outdoorSeating,servesVegetarianFood,allowsDogs,googleMapsUri,attributions' + (demoKey ? '' : ',photos') },
      });
      const photo = !demoKey && place.photos?.[0];
      delete place.photos;
      if (photo && /^places\/[^/]+\/photos\/[^/]+$/.test(photo.name)) {
        try {
          const media = await google('https://places.googleapis.com/v1/' + photo.name +
            '/media?maxWidthPx=800&skipHttpRedirect=true');
          place.photo = { url: media.photoUri, authors: photo.authorAttributions || [], provider: 'google' };
        } catch { /* The rest of the details are still useful. */ }
      }
      result = place;
    } else if (url.pathname === '/area') {
      const address = url.searchParams.get('q') || '';
      if (!address.trim() || address.length > 200) return res.writeHead(400).end('{}');
      if (demoKey) {
        const coordinate = /^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/.exec(address.trim());
        const endpoint = coordinate
          ? 'location/' + coordinate[1] + ',' + coordinate[2]
          : 'address/' + encodeURIComponent(address.trim());
        const data = await google('https://geocode.googleapis.com/v4/geocode/' + endpoint, {
          headers: { 'X-Goog-FieldMask': 'results.location,results.formattedAddress' },
        });
        result = { results: (data.results || []).filter(item => item.location).map(item => ({
          geometry: { location: { lat: item.location.latitude, lng: item.location.longitude } },
          formatted_address: item.formattedAddress,
        })) };
      } else {
        result = await google('https://maps.googleapis.com/maps/api/geocode/json?address=' + encodeURIComponent(address) + '&key=' + encodeURIComponent(key));
        if (result.status !== 'OK' && result.status !== 'ZERO_RESULTS') throw new Error('Geocoding failed');
      }
    } else {
      return res.writeHead(404).end('{}');
    }
    res.end(JSON.stringify(result));
  } catch (error) {
    res.writeHead(502).end(JSON.stringify({ error: error.message || 'Search service unavailable.' }));
  }
});
server.listen(port, '0.0.0.0', () => console.log('Places service listening on port ' + port));
