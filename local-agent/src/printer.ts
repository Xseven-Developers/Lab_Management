import { execFile } from 'child_process';
import net from 'net';
import os from 'os';
import fs from 'fs';
import path from 'path';

export interface PrintJob {
  kind: 'A4' | 'Thermal' | 'Label';
  printerName?: string;
  tcpHost?: string;
  tcpPort?: number;
  payloadBase64?: string;
  rawText?: string;
}

/**
 * Send raw ESC/POS, ZPL/TSPL, or PDF print jobs across Windows, macOS, and Linux.
 */
export async function dispatchPrintJob(job: PrintJob): Promise<void> {
  if (job.tcpHost) {
    const port = job.tcpPort || 9100;
    const data = job.payloadBase64
      ? Buffer.from(job.payloadBase64, 'base64')
      : Buffer.from(job.rawText || '', 'utf8');
    await new Promise<void>((resolve, reject) => {
      const sock = net.createConnection({ host: job.tcpHost, port }, () => {
        sock.write(data, () => {
          sock.end();
          resolve();
        });
      });
      sock.on('error', reject);
    });
    return;
  }

  const tmpFile = path.join(os.tmpdir(), `lab-print-${Date.now()}.${job.kind === 'A4' ? 'pdf' : 'bin'}`);
  const buf = job.payloadBase64
    ? Buffer.from(job.payloadBase64, 'base64')
    : Buffer.from(job.rawText || '', 'utf8');
  fs.writeFileSync(tmpFile, buf);

  const platform = os.platform();
  await new Promise<void>((resolve, reject) => {
    if (platform === 'win32') {
      const args = job.printerName
        ? ['-Command', `Get-Content -Raw -Path "${tmpFile}" | Out-Printer -Name "${job.printerName}"`]
        : ['-Command', `Start-Process -FilePath "${tmpFile}" -Verb Print -WindowStyle Hidden`];
      execFile('powershell.exe', args, (err) => (err ? reject(err) : resolve()));
    } else {
      // macOS (darwin) and Linux both route via CUPS `lp`
      const args = job.printerName ? ['-d', job.printerName, tmpFile] : [tmpFile];
      execFile('lp', args, (err) => (err ? reject(err) : resolve()));
    }
  });
}
