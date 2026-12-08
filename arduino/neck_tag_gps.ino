/*
 * Animal Rescue Neck-Tag GPS Tracker (Arduino + NEO-6M)
 *
 * Wiring (Arduino Uno / Nano):
 *   NEO-6M VCC -> Arduino 5V
 *   NEO-6M GND -> Arduino GND
 *   NEO-6M TX  -> Arduino Digital Pin 4 (RX)
 *   NEO-6M RX  -> Arduino Digital Pin 3 (TX)
 *
 * Required Library:
 *   Install "TinyGPSPlus" by Mikal Hart via Arduino IDE Library Manager.
 *
 * Output Format (Serial @ 9600 baud):
 *   {"deviceId":"TAG-001","lat":12.971598,"lng":77.594566,"satellites":7,"speed":1.20,"altitude":920.5}
 *
 * The Node.js serialBridge.js (or ESP8266/ESP32 WiFi forwarder) reads this JSON
 * and sends it to the MERN backend (POST /api/locations).
 */

#include <SoftwareSerial.h>
#include <TinyGPSPlus.h>

static const int RXPin = 4; // Connect to NEO-6M TX
static const int TXPin = 3; // Connect to NEO-6M RX
static const uint32_t GPSBaud = 9600;

// Unique ID for this animal's neck tag
const char* DEVICE_ID = "TAG-001";

// Send interval in milliseconds
const unsigned long SEND_INTERVAL_MS = 2000;
unsigned long lastSentTime = 0;

TinyGPSPlus gps;
SoftwareSerial gpsSerial(RXPin, TXPin);

void setup() {
  Serial.begin(9600);
  gpsSerial.begin(GPSBaud);

  Serial.println("{\"status\":\"booting\",\"deviceId\":\"TAG-001\"}");
}

void loop() {
  // Continuously feed NMEA characters from NEO-6M into TinyGPS++
  while (gpsSerial.available() > 0) {
    gps.encode(gpsSerial.read());
  }

  unsigned long now = millis();
  if (now - lastSentTime >= SEND_INTERVAL_MS) {
    lastSentTime = now;

    if (gps.location.isValid() && gps.location.isUpdated()) {
      double lat = gps.location.lat();
      double lng = gps.location.lng();
      int sats = gps.satellites.isValid() ? gps.satellites.value() : 0;
      double speedKmph = gps.speed.isValid() ? gps.speed.kmph() : 0.0;
      double altMeters = gps.altitude.isValid() ? gps.altitude.meters() : 0.0;

      // Emit clean JSON line for the Node.js Serial Bridge
      Serial.print("{\"deviceId\":\"");
      Serial.print(DEVICE_ID);
      Serial.print("\",\"lat\":");
      Serial.print(lat, 6);
      Serial.print(",\"lng\":");
      Serial.print(lng, 6);
      Serial.print(",\"satellites\":");
      Serial.print(sats);
      Serial.print(",\"speed\":");
      Serial.print(speedKmph, 2);
      Serial.print(",\"altitude\":");
      Serial.print(altMeters, 1);
      Serial.println("}");
    } else {
      // Helpful status while waiting for outdoor satellite lock
      Serial.print("{\"status\":\"searching_gps\",\"deviceId\":\"");
      Serial.print(DEVICE_ID);
      Serial.print("\",\"charsProcessed\":");
      Serial.print(gps.charsProcessed());
      Serial.println("}");
    }
  }
}
