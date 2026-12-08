const androidKey = process.env.GOOGLE_MAPS_ANDROID_KEY || process.env.GOOGLE_MAPS_API_KEY;
const iosKey = process.env.GOOGLE_MAPS_IOS_KEY || process.env.GOOGLE_MAPS_API_KEY;

module.exports = ({ config }) => ({
  ...config,
  plugins: [
    ...(config.plugins || []),
    [
      'expo-location',
      { locationWhenInUsePermission: 'Matchspot uses your location to find places nearby.' },
    ],
    [
      'react-native-maps',
      { ...(androidKey ? { androidGoogleMapsApiKey: androidKey } : {}),
        ...(iosKey ? { iosGoogleMapsApiKey: iosKey } : {}) },
    ],
  ],
});