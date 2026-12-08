/*
 * Animal Rescue Neck-Tag GPS Tracker (ESP32 + NEO-6M + SIM800L GSM)
 *
 * Sends real-time GPS coordinates over cellular GPRS (2G) directly
 * to the MERN backend: POST /api/locations
 *
 * ESP32 Hardware UART Wiring:
 *   NEO-6M TX -> ESP32 GPIO 16 (Serial2 RX)
 *   NEO-6M RX -> ESP32 GPIO 17 (Serial2 TX)
 *   NEO-6M VCC -> 3.3V or 5V (check module regulator)
 *   NEO-6M GND -> GND
 *
 *   SIM800L TX -> ESP32 GPIO 26 (Serial1 RX)
 *   SIM800L RX -> ESP32 GPIO 27 (Serial1 TX)
 *   SIM800L VCC -> 3.7V - 4.2V LiPo battery (2A peak! Do NOT power from ESP32 3.3V pin)
 *   SIM800L GND -> Common GND with ESP32
 *
 * Required Arduino Libraries:
 *   1. TinyGPSPlus (by Mikal Hart)
 *   2. TinyGSM (by Volodymyr Shymanskyy)
 *   3. ArduinoHttpClient (by Arduino)
 */

#define TINY_GSM_MODEM_SIM800
#include <TinyGsmClient.h>
#include <ArduinoHttpClient.h>
#include <TinyGPSPlus.h>

// Cellular APN settings (update for your SIM carrier, e.g., "airtelgprs.com", "jionet", "internet")
const char apn[]      = "YOUR_SIM_APN";
const char gprsUser[] = "";
const char gprsPass[] = "";

// Backend server host (use your deployed domain or ngrok/cloudflared tunnel host during testing)
const char server[] = "your-server-domain-or-ngrok.ngrok-free.app";
const int  port     = 80; // Use 80 for HTTP (or 443 with TinyGsmClientSecure if HTTPS)
const char resource[] = "/api/locations";

const char* DEVICE_ID = "TAG-001";
const unsigned long SEND_INTERVAL_MS = 5000;

// ESP32 Hardware Serials
HardwareSerial simSerial(1); // SIM800L
HardwareSerial gpsSerial(2); // NEO-6M

TinyGPSPlus gps;
TinyGsm modem(simSerial);
TinyGsmClient client(modem);
HttpClient http(client, server, port);

unsigned long lastSent = 0;

void setup() {
  Serial.begin(115200);

  // Start NEO-6M on GPIO 16 (RX), 17 (TX)
  gpsSerial.begin(9600, SERIAL_8N1, 16, 17);

  // Start SIM800L on GPIO 26 (RX), 27 (TX)
  simSerial.begin(9600, SERIAL_8N1, 26, 27);
  delay(3000);

  Serial.println("Initializing SIM800L modem...");
  modem.restart();

  Serial.print("Waiting for cellular network...");
  if (!modem.waitForNetwork()) {
    Serial.println(" fail");
    return;
  }
  Serial.println(" OK");

  Serial.print("Connecting to GPRS APN: ");
  Serial.println(apn);
  if (!modem.gprsConnect(apn, gprsUser, gprsPass)) {
    Serial.println(" GPRS fail");
    return;
  }
  Serial.println("GPRS connected!");
}

void loop() {
  while (gpsSerial.available() > 0) {
    gps.encode(gpsSerial.read());
  }

  unsigned long now = millis();
  if (now - lastSent >= SEND_INTERVAL_MS) {
    lastSent = now;

    if (!gps.location.isValid()) {
      Serial.println("Waiting for GPS satellite fix...");
      return;
    }

    if (!modem.isGprsConnected()) {
      Serial.println("Reconnecting GPRS...");
      modem.gprsConnect(apn, gprsUser, gprsPass);
    }

    String payload = "{";
    payload += "\"deviceId\":\"" + String(DEVICE_ID) + "\",";
    payload += "\"lat\":" + String(gps.location.lat(), 6) + ",";
    payload += "\"lng\":" + String(gps.location.lng(), 6) + ",";
    payload += "\"satellites\":" + String(gps.satellites.isValid() ? gps.satellites.value() : 0) + ",";
    payload += "\"speed\":" + String(gps.speed.isValid() ? gps.speed.kmph() : 0.0, 2) + ",";
    payload += "\"altitude\":" + String(gps.altitude.isValid() ? gps.altitude.meters() : 0.0, 1) + ",";
    payload += "\"source\":\"esp32-sim800l\"";
    payload += "}";

    Serial.println("POST -> " + payload);
    http.beginRequest();
    http.post(resource);
    http.sendHeader("Content-Type", "application/json");
    http.sendHeader("Content-Length", payload.length());
    http.beginBody();
    http.print(payload);
    http.endRequest();

    int statusCode = http.responseStatusCode();
    String response = http.responseBody();
    Serial.print("HTTP Status: ");
    Serial.println(statusCode);
    Serial.println("Response: " + response);
  }
}
