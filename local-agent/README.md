# Cross-OS Local Hardware Bridge (`local-agent`)

Unified Windows / macOS / Linux local bridge for:
- **Silent A4, 80mm Thermal (ESC/POS), and Barcode Label (ZPL/TSPL) printing** via Windows Print Spooler, macOS/Linux CUPS (`lp`), or raw TCP port `9100`.
- **HL7 / ASTM Analyzer Gateway** listening on TCP port `5000` (plus serial port support for `COMx` on Windows, `/dev/tty.usbserial*` on macOS, and `/dev/ttyUSB0` on Linux).
- **Master Admin Telemetry:** Sends heartbeats every 30 seconds to `/api/v1/admin/platform/agents/heartbeat` using the `PAIRING_TOKEN` generated in **7. Hardware & OS Agents**.

## Usage
```bash
npm install
npm run build
PAIRING_TOKEN=AGT-XXXX LAB_API_URL=http://127.0.0.1:8000/api/v1 npm start
```
