# Google Places service

Set GOOGLE_PLACES_API_KEY on the server and enable Places API (New) and Geocoding API in Google Cloud. Run `node server/photos.cjs` with Node 22 or later. Set EXPO_PUBLIC_PLACES_SERVICE_URL to the server URL before starting Expo. For a physical device the URL must be reachable from the device. Production requires HTTPS and a hosted service.

For web maps set EXPO_PUBLIC_GOOGLE_MAPS_WEB_KEY to a separate key restricted by website referrer and enable Maps JavaScript API. For native maps set GOOGLE_MAPS_ANDROID_KEY and GOOGLE_MAPS_IOS_KEY at build time and configure Maps SDK for Android and Maps SDK for iOS. Use separately restricted platform keys in production. Native map key changes require a new build.

Keep the Places web service key on the server. Restrict its API and outbound IP and configure quotas and billing alerts. Update the server environment and restart the service to rotate the key. Google Nearby Search returns at most 20 places per request. Some requested fields, including photos and ratings, incur different SKU charges.

This service is intended for local development. Before public deployment, add authentication, rate limiting, appropriate origin restrictions, and usage monitoring.

For a local phone trial on macOS, connect the phone and Mac to the same Wi-Fi and run `npm run demo`. Paste a Maps Demo Key at the hidden prompt. The command starts the Places service and Expo together. The key stays in the server process. If the Mac has several network interfaces, set EXPO_PUBLIC_PLACES_SERVICE_URL to the Mac's reachable LAN address and service port before running the command. Demo mode uses Geocoding v4, omits photo requests and uses the system map on iOS. Android map rendering depends on the installed app's native map configuration.
