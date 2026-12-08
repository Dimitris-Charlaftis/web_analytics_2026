export const categories = ['Cafés', 'Restaurants', 'Bars and pubs', 'Bakeries', 'Bookstores',
  'Parks and outdoors', 'Gyms and studios', 'Coworking spaces', 'Cinemas and theaters', 'Local shops'];
export const radii = { '500 m': 500, '1 km': 1000, '3 km': 3000, '5 km': 5000 };

export function validCoordinate(point) {
  return Number.isFinite(point?.latitude) && Math.abs(point.latitude) <= 90 &&
    Number.isFinite(point?.longitude) && Math.abs(point.longitude) <= 180;
}
function distanceFrom(a, b) {
  const rad = Math.PI / 180;
  const h = Math.sin((b.latitude - a.latitude) * rad / 2) ** 2 +
    Math.cos(a.latitude * rad) * Math.cos(b.latitude * rad) *
    Math.sin((b.longitude - a.longitude) * rad / 2) ** 2;
  return 12742000 * Math.asin(Math.sqrt(Math.min(1, h)));
}
export function formatDistance(meters) {
  return meters < 1000 ? Math.round(meters) + ' m' : (meters / 1000).toFixed(1) + ' km';
}
async function request(path) {
  const base = process.env.EXPO_PUBLIC_PLACES_SERVICE_URL;
  if (!base) throw new Error('Places service is not configured.');
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 20000);
  try {
    const response = await fetch(base.replace(/\/$/, '') + path, { signal: controller.signal });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || 'Places service unavailable.');
    return data;
  } finally { clearTimeout(timer); }
}
function convert(place) {
  const amenities = {};
  if (place.outdoorSeating === true) amenities.m2 = 'Outdoor seating';
  if (place.allowsDogs === true) amenities.m3 = 'Dogs welcome';
  if (place.servesVegetarianFood === true) amenities.m4 = 'Vegetarian options';
  if (place.accessibilityOptions?.wheelchairAccessibleEntrance === true) amenities.m5 = 'Wheelchair-accessible entrance';
  return { id: 'google/' + place.id, name: place.displayName?.text, coordinate: place.location,
    type: place.primaryTypeDisplayName?.text || 'Place', address: place.formattedAddress,
    website: place.websiteUri, hours: place.regularOpeningHours?.weekdayDescriptions,
    description: place.editorialSummary?.text, rating: place.rating, ratingCount: place.userRatingCount,
    priceLevel: place.priceLevel, photo: place.photo, attributions: place.attributions,
    googleMapsUri: place.googleMapsUri, amenities };
}
export async function findAreas(query) {
  const text = query.trim();
  const mainCampus = /^(?:aueb|athens university of economics and business)(?: main campus)?$/i.test(text);
  // AUEB lists its main building at 76 Patission (28is Oktovriou), Athens.
  const address = mainCampus ? '28is Oktovriou 76, Athens 104 34, Greece' : text;
  if (!mainCampus) {
    const matches = await request('/locations?q=' + encodeURIComponent(text));
    const places = (matches.places || []).filter(place => validCoordinate(place.location))
      .map(place => ({
        coordinate: place.location,
        label: [...new Set([place.displayName?.text, place.formattedAddress].filter(Boolean))].join(' · '),
      })).filter(area => area.label);
    if (places.length) return places;
  }
  const data = await request('/area?q=' + encodeURIComponent(address));
  const areas = (data.results || []).map(result => ({
    coordinate: { latitude: result.geometry.location.lat, longitude: result.geometry.location.lng },
    label: mainCampus ? 'AUEB Main Campus · ' + result.formatted_address : result.formatted_address,
  })).filter(area => validCoordinate(area.coordinate));
  if (!areas.length) throw new Error('Area not found. Try including the city or entering coordinates.');
  return areas;
}
export async function describePoint({ latitude, longitude }) {
  const data = await request('/area?q=' + encodeURIComponent(latitude + ',' + longitude));
  return data.results?.[0]?.formatted_address || '';
}
export async function findPlaces(center, radius, selected) {
  const query = '?lat=' + center.latitude + '&lon=' + center.longitude + '&radius=' + radius +
    selected.map(category => '&category=' + encodeURIComponent(category)).join('');
  const data = await request('/nearby' + query);
  const places = (data.places || []).map(convert).filter(place => place.name && validCoordinate(place.coordinate))
    .map(place => ({ ...place, distance: distanceFrom(center, place.coordinate) }))
    .filter(place => place.distance <= radius).sort((a, b) => a.distance - b.distance);
  return { places, source: 'google' };
}
export async function enrichPlace(place) {
  if (!place.id.startsWith('google/')) {
    if (!place.name || !validCoordinate(place.coordinate)) throw new Error('This older saved place cannot be matched.');
    const data = await request('/match?name=' + encodeURIComponent(place.name) +
      '&lat=' + place.coordinate.latitude + '&lon=' + place.coordinate.longitude);
    const match = (data.places || []).map(convert).find(item => item.name?.trim().toLocaleLowerCase() === place.name.trim().toLocaleLowerCase() &&
      validCoordinate(item.coordinate) && distanceFrom(place.coordinate, item.coordinate) <= 75);
    if (!match) throw new Error('Could not find a matching Google place.');
    return enrichPlace(match);
  }
  const data = await request('/details?id=' + encodeURIComponent(place.id.slice(7)));
  return { ...place, ...convert(data), distance: place.distance };
}
export async function findSavedPlace(id) {
  if (!id.startsWith('google/')) throw new Error('This saved place uses the previous data source.');
  return enrichPlace({ id });
}
