# WiFi Location Tracker — Security Extension

A browser extension + backend system that tracks your location using IP geolocation (and optionally Wi-Fi BSSID), logs history, and displays it on an interactive map dashboard.

---

## Project structure

```
wifi-security-extension/
├── extension/          ← Chrome/Edge browser extension
│   ├── manifest.json
│   ├── background.js   ← Service worker (polls every 5 min)
│   ├── popup.html      ← Extension popup UI
│   └── popup.js
├── server/             ← Node.js backend (no dependencies needed)
│   ├── server.js
│   ├── package.json
│   └── locations.json  ← Auto-created, stores all entries
└── dashboard/
    └── index.html      ← Full map dashboard (served by backend)
```

---

## Setup in 3 steps

### Step 1 — Start the backend server

```bash
cd server
node server.js
```

You'll see:
```
✅  WiFi Location Tracker backend running
    Dashboard → http://localhost:3000
    API       → http://localhost:3000/api/locations
```

### Step 2 — Load the browser extension

1. Open Chrome and go to `chrome://extensions`
2. Enable **Developer mode** (top right toggle)
3. Click **Load unpacked**
4. Select the `extension/` folder
5. Pin the extension to your toolbar

### Step 3 — Open the dashboard

Visit `http://localhost:3000` in your browser.

---

## How it works

1. The **background service worker** wakes up every 5 minutes
2. It calls `ip-api.com` to get your current IP, city, ISP, and approximate coordinates
3. The entry is saved to **local Chrome storage** (works offline)
4. It also POSTs the entry to your **backend server** (persistent storage)
5. If your city changes, a **push notification** fires
6. The **dashboard** polls the backend every 30 seconds and updates the map

---

## API endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET    | `/api/locations` | Get all entries (query: `?limit=200&type=ip&since=2025-01-01`) |
| POST   | `/api/locations` | Add a new entry |
| DELETE | `/api/locations` | Clear all entries |
| GET    | `/api/stats`     | Summary stats |

---

## Adding real Wi-Fi BSSID support (Android)

The extension works with IP geolocation out of the box. To add BSSID-level accuracy on Android, add this to your mobile app:

```kotlin
// AndroidManifest.xml
<uses-permission android:name="android.permission.ACCESS_WIFI_STATE"/>
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION"/>

// Scan and POST to your server
val wm = getSystemService(WIFI_SERVICE) as WifiManager
val aps = wm.scanResults.take(5).map {
    mapOf("macAddress" to it.BSSID, "signalStrength" to it.level)
}

// Call Google Geolocation API
val body = JSONObject(mapOf(
    "wifiAccessPoints" to aps
))
// POST to https://www.googleapis.com/geolocation/v1/geolocate?key=YOUR_KEY
// Then POST result to http://YOUR_SERVER_IP:3000/api/locations
```

---

## Customise polling interval

In `extension/background.js`, change:
```js
const POLL_INTERVAL_MINUTES = 5;  // change to 1, 10, 30, etc.
```

---

## Privacy note

- All data is stored **locally** on your machine (`server/locations.json`)
- No data is sent anywhere except `ip-api.com` (free, no key needed)
- The backend runs only on `localhost` — not exposed to the internet
- To delete all data: click "Clear all" in the dashboard, or delete `server/locations.json`
