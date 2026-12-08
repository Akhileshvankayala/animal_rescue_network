require('dotenv').config();

const SERIAL_PORT = process.env.SERIAL_PORT;
const SERIAL_BAUD = Number(process.env.SERIAL_BAUD) || 9600;
const API_URL = process.env.API_URL || `http://localhost:${process.env.PORT || 5000}/api/locations`;

async function startSerialBridge(onCoordinate) {
  if (!SERIAL_PORT) {
    console.log('[SerialBridge] SERIAL_PORT not set. Skipping USB serial listener.');
    return null;
  }

  let SerialPort, ReadlineParser;
  try {
    ({ SerialPort } = require('serialport'));
    ({ ReadlineParser } = require('@serialport/parser-readline'));
  } catch (err) {
    console.error('[SerialBridge] serialport package unavailable:', err.message);
    return null;
  }

  const port = new SerialPort({ path: SERIAL_PORT, baudRate: SERIAL_BAUD });
  const parser = port.pipe(new ReadlineParser({ delimiter: '\n' }));

  port.on('open', () => {
    console.log(`[SerialBridge] Listening to Arduino NEO-6M on ${SERIAL_PORT} @ ${SERIAL_BAUD} baud`);
  });

  port.on('error', (err) => {
    console.error(`[SerialBridge] Serial error on ${SERIAL_PORT}:`, err.message);
  });

  parser.on('data', async (rawLine) => {
    const line = rawLine.trim();
    if (!line.startsWith('{')) return;

    try {
      const payload = JSON.parse(line);
      if (payload.status) {
        console.log(`[SerialBridge] Arduino status (${payload.deviceId}): ${payload.status}`);
        return;
      }

      if (typeof payload.lat === 'number' && typeof payload.lng === 'number') {
        if (onCoordinate) {
          await onCoordinate(payload);
        } else {
          await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...payload, source: 'arduino-neo6m-serial' }),
          });
        }
        console.log(
          `[SerialBridge] ${payload.deviceId || 'TAG-001'} -> lat: ${payload.lat}, lng: ${payload.lng} (sats: ${payload.satellites ?? 0})`
        );
      }
    } catch (err) {
      console.warn('[SerialBridge] Failed to parse line:', line, err.message);
    }
  });

  return port;
}

if (require.main === module) {
  if (!SERIAL_PORT) {
    console.error('Please set SERIAL_PORT (e.g. COM3 or /dev/ttyUSB0) before running serialBridge.js');
    process.exit(1);
  }
  startSerialBridge();
}

module.exports = { startSerialBridge };
