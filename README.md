# Animal Rescue GPS Neck-Tag Tracker (MERN + Arduino NEO-6M + Google Maps)

Real-time animal location tracking system using an **Arduino + NEO-6M GPS module** neck tag, a **Node.js/Express/MongoDB/Socket.io** backend, and a **React + Google Maps** live dashboard.

## How Data Flows (Hardware → Map)

1. **NEO-6M GPS Module → Arduino**
   - The NEO-6M outputs NMEA 0183 serial sentences (`$GPGGA`, `$GPRMC`) at `9600` baud.
   - [`arduino/neck_tag_gps.ino`](arduino/neck_tag_gps.ino) uses `TinyGPS++` + `SoftwareSerial` to parse latitude (`lat`), longitude (`lng`), satellite count, speed, and altitude into a single-line JSON string every 2 seconds:
     ```json
     {"deviceId":"TAG-001","lat":12.971598,"lng":77.594566,"satellites":8,"speed":1.40,"altitude":920.5}
     ```
2. **Arduino → MERN Backend**
   - **Option A (USB Serial):** Connect Arduino to your PC, set `SERIAL_PORT=COM3` (your Arduino COM port) in `server/.env` (or run `npm run bridge` in `server/`). [`server/serialBridge.js`](server/serialBridge.js) reads the JSON lines and forwards them to `POST /api/locations`.
   - **Option B (Wireless Neck Tag via ESP8266/ESP32/SIM800L):** Have the microcontroller `POST` the same JSON payload directly to `http://<your-server-ip>:5000/api/locations`.
3. **MERN Backend → Google Maps UI**
   - [`server/routes/locationRoutes.js`](server/routes/locationRoutes.js) validates `lat`/`lng`, saves the latest tag position and movement trail in MongoDB (`AnimalTag` & `LocationHistory` models, with automatic in-memory fallback if MongoDB isn't running), and emits `location:update` via **Socket.io**.
   - [`client/src/components/AnimalMap.jsx`](client/src/components/AnimalMap.jsx) updates the animal's pointer and movement trail (`Polyline`) live on **Google Maps** (Hybrid / Roadmap / Satellite views).

## Quick Start

### 1. Start the Backend (`server/`)
```bash
cd server
npm start
```
Runs on `http://localhost:5000`. (Uses MongoDB at `MONGO_URI` if available, or automatically falls back to in-memory storage for instant testing.)

### 2. Configure Google Maps API Key & Start Frontend (`client/`)
1. Get a **Maps JavaScript API** key from Google Cloud Console.
2. Add it to `client/.env`:
   ```env
   VITE_API_URL=http://localhost:5000
   VITE_GOOGLE_MAPS_API_KEY=your_google_maps_api_key
   ```
3. Start the React app:
   ```bash
   cd client
   npm run dev
   ```
   Open `http://localhost:5173`.

### 3. Test Without Hardware
Use the **Simulate Walk** button or **Send Coordinates (Test)** form in the sidebar to watch the Google Maps pointer and movement trail update in real time.
