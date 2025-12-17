# React Leaflet Map Implementation

## Overview
The fine form now includes an interactive React Leaflet map that displays the user's real-time location with live coordinates.

## Installation

### Step 1: Install Dependencies
Run the following command in your project root:

```bash
npm install leaflet react-leaflet
```

Or with yarn:
```bash
yarn add leaflet react-leaflet
```

The packages have been added to `package.json`:
- `leaflet`: ^1.9.4
- `react-leaflet`: ^4.2.3

## Files Modified/Created

### New Component
**File**: `components/LocationMap.tsx`
- Displays interactive Leaflet map
- Shows custom blue marker at location
- Displays coordinates and location name on marker popup
- Defaults to Colombo, Sri Lanka (6.9271, 80.7789)
- Responsive and mobile-friendly

### Updated Files

1. **app/police/add-fine/page.tsx**
   - Imports LocationMap component
   - Replaces static map placeholder with actual map
   - Map updates in real-time when user clicks "Get My Location"

2. **package.json**
   - Added leaflet and react-leaflet dependencies

## Features

### Real-Time Location Capture
- User clicks "📍 Get My Location" button
- Browser requests permission for geolocation
- Coordinates automatically fill latitude/longitude fields
- Map updates to show the captured location
- Green confirmation card shows when location is captured

### Map Functionality
- **Interactive**: Users can pan and zoom
- **Marker**: Blue location marker shows violation spot
- **Popup**: Click marker to see coordinates and address
- **Default Location**: Colombo if no location provided
- **Responsive**: Adapts to mobile and desktop screens

### Location Card Display
When user captures location:
```
✓ Location Captured
📍 6.934972, 79.842574
📌 Near Colombo Fort Railway Station
```

## Usage

### In the Add Fine Form

1. Navigate to Step 3: Incident Location
2. Optionally enter location description
3. Click "📍 Get My Location" button
4. Allow browser permission for geolocation
5. Map automatically updates with your location
6. Coordinates and location card appear
7. Review map for accuracy
8. Continue to Review step

### Map Component Props

```typescript
interface LocationMapProps {
  latitude?: string;      // Decimal latitude
  longitude?: string;     // Decimal longitude
  location?: string;      // Human-readable location name
}
```

### Example
```jsx
<LocationMap
  latitude="6.934972"
  longitude="79.842574"
  location="Near Colombo Fort Railway Station"
/>
```

## CSS & Styling

The Leaflet CSS is imported automatically in the component:
```tsx
import 'leaflet/dist/leaflet.css';
```

## Map Tile Provider

Uses OpenStreetMap tiles:
- Source: https://tile.openstreetmap.org/
- Free and open-source
- Global coverage
- No API key required

## Geolocation API

The browser's native Geolocation API is used:
```javascript
navigator.geolocation.getCurrentPosition((position) => {
  const latitude = position.coords.latitude;
  const longitude = position.coords.longitude;
});
```

### Requirements
- HTTPS connection (localhost works in development)
- User must grant permission
- Browser must support Geolocation API (all modern browsers)

## Customization

### Change Default Location
Edit `components/LocationMap.tsx`:
```typescript
const defaultLat = latitude ? parseFloat(latitude) : 6.9271;  // Change 6.9271
const defaultLng = longitude ? parseFloat(longitude) : 80.7789; // Change 80.7789
```

### Change Marker Icon
The custom marker icon in `LocationMap.tsx` uses an inline SVG. Modify the `customMarkerIcon` to use a different color or style.

### Change Map Zoom Level
In `MapContainer` component:
```jsx
<MapContainer center={[defaultLat, defaultLng]} zoom={15} // Change 15 to desired zoom
```

## Browser Compatibility

Supported in all modern browsers:
- Chrome 5+
- Firefox 3.5+
- Safari 5+
- Edge 12+
- Mobile browsers (iOS Safari 5+, Chrome Mobile)

## Testing

To test the map:

1. Run development server: `npm run dev`
2. Navigate to `/police/add-fine`
3. Go to Step 3: Incident Location
4. Click "📍 Get My Location"
5. Grant location permission when prompted
6. Verify map displays your location with blue marker
7. Check coordinates are accurate

## Troubleshooting

### Map Not Displaying
- Ensure dependencies are installed: `npm install`
- Check browser console for errors
- Verify page uses 'use client' directive

### Geolocation Not Working
- Check browser permission settings
- Ensure HTTPS (except localhost)
- Verify location services are enabled on device
- Try different browser

### Map Showing Wrong Location
- Browser geolocation can be off by several meters
- User can manually adjust coordinates
- Click marker on map to see exact coordinates

## Performance Notes

- Map component only renders after client-side mount (prevents SSR issues)
- Lazy loads Leaflet library
- Responsive map container (400px height)
- Optimized for mobile viewing

## Future Enhancements

Possible improvements:
- Add reverse geocoding to get address from coordinates
- Allow users to click map to set location
- Show multiple violation zones on map
- Integration with offline map tiles
- Search address by name functionality
