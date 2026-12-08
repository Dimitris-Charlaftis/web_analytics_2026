import { VectorTile } from '@mapbox/vector-tile';
import Pbf from 'pbf';

// The map's POI layer stores the OSM value but generally omits its tag key.
// For "Local shops" use known retail values, not every named map feature.
const retail = new Set(('bakery books clothes shoes supermarket convenience florist jewelry gift toys electronics ' +
  'butcher deli greengrocer furniture mobile_phone optician sports bicycle stationery hardware department_store ' +
  'beauty cosmetics kiosk wine chocolate confectionery seafood music pet antiques art mall').split(' '));

function tileRow(latitude, n) {
  const rad = Math.max(-85.0511, Math.min(85.0511, latitude)) * Math.PI / 180;
  return Math.floor((1 - Math.asinh(Math.tan(rad)) / Math.PI) * n / 2);
}

function coveringTiles(center, radius) {
  const latDelta = radius / 111000;
  if (Math.abs(center.latitude) + latDelta > 85.0511) throw new Error('Outside map tile coverage.');
  const lonDelta = latDelta / Math.cos((Math.abs(center.latitude) + latDelta) * Math.PI / 180);
  // POIs are omitted from lower zoom levels, so retain the detailed zoom.
  for (let z = 14; z >= 14; z--) {
    const n = 2 ** z;
    const west = Math.floor((center.longitude - lonDelta + 180) / 360 * n);
    const east = Math.floor((center.longitude + lonDelta + 180) / 360 * n);
    const north = tileRow(center.latitude + latDelta, n);
    const south = tileRow(center.latitude - latDelta, n);
    if ((east - west + 1) * (south - north + 1) > 100) throw new Error('Area exceeds map coverage.');
    const tiles = [];
    for (let x = west; x <= east; x++) {
      for (let y = north; y <= south; y++) tiles.push({ x: (x + n) % n, y, z });
    }
    return tiles;
  }
  throw new Error('Area exceeds map coverage.');
}

export async function readMapPlaces(center, radius, tags) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 45000);
  const options = { signal: controller.signal };
  try {
    const response = await fetch('https://tiles.openfreemap.org/planet', options);
    if (!response.ok) throw new Error('Map index unavailable.');
    const { tiles: [template] } = await response.json();
    const values = new Set(tags.map(tag => tag.split('=')[1]).filter(Boolean));
    const includeShops = tags.includes('shop');
    const places = new Map();
    const tiles = coveringTiles(center, radius);
    async function readTile({ x, y, z }) {
      const url = template.replace('{x}', x).replace('{y}', y).replace('{z}', z);
      const response = await fetch(url, options);
      if (response.status === 204) return;
      if (!response.ok) throw new Error('Map tile unavailable.');
      const bytes = new Uint8Array(await response.arrayBuffer());
      const layer = new VectorTile(new Pbf(bytes)).layers.poi;
      if (!layer) return;
      for (let i = 0; i < layer.length; i++) {
        const feature = layer.feature(i);
        const { name, subclass, class: group } = feature.properties;
        const type = String(subclass || group);
        if (!values.has(type) && !(includeShops && (group === 'shop' || retail.has(type)))) continue;
        if (typeof name !== 'string' || !name || feature.type !== 1 || feature.id == null) continue;
        const geometry = feature.toGeoJSON(x, y, z).geometry;
        if (geometry.type !== 'Point') continue;
        const [longitude, latitude] = geometry.coordinates;
        const id = 'map/' + feature.id;
        places.set(id, { id, name, type: type.replace(/_/g, ' '), coordinate: { latitude, longitude }, amenities: {} });
      }
    }
    for (let i = 0; i < tiles.length; i += 8) await Promise.all(tiles.slice(i, i + 8).map(readTile));
    return [...places.values()];
  } finally {
    controller.abort();
    clearTimeout(timeout);
  }
}
