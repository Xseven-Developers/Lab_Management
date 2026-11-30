import net from 'net';
import os from 'os';

export interface AnalyzerReading {
  rawPayload: string;
  receivedAt: string;
  source: string;
}

/**
 * Starts a TCP/IP HL7/ASTM listener (works identically on Windows, macOS, and Linux).
 * For RS-232 / USB serial analyzers:
 *   Windows: COM1 / COM3
 *   macOS:   /dev/tty.usbserial-*
 *   Linux:   /dev/ttyUSB0
 */
export function startHL7Listener(port: number, onMessage: (msg: AnalyzerReading) => void): net.Server {
  const server = net.createServer((socket) => {
    let buffer = '';
    socket.on('data', (chunk) => {
      buffer += chunk.toString('utf8');
      if (buffer.includes('\x1c') || buffer.includes('\r')) {
        onMessage({
          rawPayload: buffer.trim(),
          receivedAt: new Date().toISOString(),
          source: `${socket.remoteAddress}:${socket.remotePort} (${os.platform()})`,
        });
        // Send HL7 ACK
        socket.write('\x0bMSH|^~\\&|LAB_AGENT|ACK|\rMSA|AA|1|\x1c\r');
        buffer = '';
      }
    });
  });
  server.listen(port, '0.0.0.0');
  return server;
}
