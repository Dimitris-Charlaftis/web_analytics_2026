import React, { useEffect, useRef, useState } from 'react';
import { Text, View } from 'react-native';

const empty = [];
let loading;
function loadMaps(key) {
  if (window.google?.maps) return Promise.resolve(window.google.maps);
  if (!loading) loading = new Promise((resolve, reject) => {
    const script = document.createElement('script');
    script.src = 'https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(key);
    script.onload = () => resolve(window.google.maps);
    script.onerror = () => { loading = null; reject(new Error('Map unavailable')); };
    document.head.appendChild(script);
  });
  return loading;
}
export default function MapPreview({ coordinate, radiusMeters, places = empty, onSelectCoordinate, onSelectPlace }) {
  const container = useRef(null);
  const callbacks = useRef({ onSelectCoordinate, onSelectPlace });
  const [error, setError] = useState('');
  useEffect(() => { callbacks.current = { onSelectCoordinate, onSelectPlace }; }, [onSelectCoordinate, onSelectPlace]);
  useEffect(() => {
    let active = true;
    const key = process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY;
    if (!key) return;
    let markers = [], circle, listener;
    loadMaps(key).then(maps => {
      if (!active) return;
      const center = { lat: coordinate.latitude, lng: coordinate.longitude };
      const map = new maps.Map(container.current, { center, zoom: 14, scrollwheel: false });
      circle = new maps.Circle({ map, center, radius: radiusMeters, strokeColor: '#0E7C66', fillColor: '#0E7C66', fillOpacity: 0.14 });
      map.fitBounds(circle.getBounds());
      markers = [new maps.Marker({ map, position: center, title: 'Search center' })];
      for (const place of places) {
        const marker = new maps.Marker({ map, position: { lat: place.coordinate.latitude, lng: place.coordinate.longitude }, title: place.name });
        marker.addListener('click', () => callbacks.current.onSelectPlace?.(place));
        markers.push(marker);
      }
      listener = map.addListener('click', event => callbacks.current.onSelectCoordinate?.({ latitude: event.latLng.lat(), longitude: event.latLng.lng() }));
    }).catch(() => { if (active) setError('Map could not be loaded.'); });
    return () => { active = false; markers.forEach(marker => marker.setMap(null)); circle?.setMap(null); listener?.remove(); };
  }, [coordinate, radiusMeters, places]);
  if (!process.env.EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY || error) return <View style={{ height: 100, padding: 16 }}><Text>{error || 'Google Maps is not configured.'}</Text></View>;
  return <div ref={container} aria-label="Map of the search area" style={{ height: 220, borderRadius: 16 }} />;
}
