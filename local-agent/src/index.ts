import os from 'os';
import { startHL7Listener } from './analyzer';
import { dispatchPrintJob } from './printer';

const API_BASE = process.env.LAB_API_URL || 'http://127.0.0.1:8000/api/v1';
const PAIRING_TOKEN = process.env.PAIRING_TOKEN || '';
const HL7_PORT = Number(process.env.HL7_PORT || '5000');

function detectOS(): 'Windows' | 'macOS' | 'Linux' {
  const p = os.platform();
  if (p === 'win32') return 'Windows';
  if (p === 'darwin') return 'macOS';
  return 'Linux';
}

async function sendHeartbeat() {
  if (!PAIRING_TOKEN) {
    console.warn('[local-agent] PAIRING_TOKEN is not set; skipping cloud heartbeat.');
    return;
  }
  try {
    const res = await fetch(`${API_BASE}/admin/platform/agents/heartbeat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pairing_token: PAIRING_TOKEN,
        os_type: detectOS(),
        hostname: os.hostname(),
        printer_status: 'Ready',
        hl7_port_status: `Listening :${HL7_PORT}`,
      }),
    });
    if (!res.ok) {
      console.error('[local-agent] Heartbeat failed:', res.status, await res.text());
    }
  } catch (err) {
    console.error('[local-agent] Heartbeat error:', err);
  }
}

async function main() {
  console.log(`[local-agent] Starting on ${detectOS()} (${os.hostname()})...`);
  startHL7Listener(HL7_PORT, (reading) => {
    console.log('[local-agent] HL7/ASTM payload received:', reading.source, reading.rawPayload.slice(0, 80));
  });
  console.log(`[local-agent] HL7/ASTM TCP listener active on port ${HL7_PORT}`);
  await sendHeartbeat();
  setInterval(sendHeartbeat, 30_000);
}

export { dispatchPrintJob };
main();
