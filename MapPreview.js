import React from 'react';
import { Platform, View } from 'react-native';
import MapView, { Circle, Marker, PROVIDER_GOOGLE } from 'react-native-maps';

export default function MapPreview({ coordinate, radiusMeters, places = [], onSelectPlace = undefined, onSelectCoordinate = undefined }) {
  const center = coordinate;
  const latitudeDelta = Math.max(0.018, (radiusMeters / 111000) * 2.8);
  const region = {
    ...center,
    latitudeDelta,
    longitudeDelta: latitudeDelta / Math.max(Math.cos((center.latitude * Math.PI) / 180), 0.2),
  };

  return (
    <View style={{ height: 220, borderRadius: 16, overflow: 'hidden' }}>
      <MapView
        provider={Platform.OS === 'ios' && process.env.EXPO_PUBLIC_PLACES_DEMO === '1' ? undefined : PROVIDER_GOOGLE}
        style={{ flex: 1 }}
        initialRegion={region}
        onPress={onSelectCoordinate ? (event) => onSelectCoordinate(event.nativeEvent.coordinate) : undefined}
        accessibilityLabel="Map showing the selected search area"
      >
        <Marker coordinate={center} title="Search center" pinColor="#0F1B2D" />
        {places.map(place => (
          <Marker key={place.id} coordinate={place.coordinate} title={place.name}
            pinColor="#0E7C66" onPress={() => onSelectPlace?.(place)} />
        ))}
        <Circle
          center={center}
          radius={radiusMeters}
          strokeColor="rgba(14, 124, 102, 0.8)"
          fillColor="rgba(14, 124, 102, 0.14)"
          strokeWidth={2}
        />
      </MapView>
    </View>
  );
}