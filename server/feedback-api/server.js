const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { randomUUID } = require('crypto');

/**
 * Tiny feedback receiver for Ed Digest.
 *
 * Deploy anywhere Node runs (Render / Fly / 你自己的 VPS)：
 *   cd server/feedback-api
 *   npm start
 *
 * Env:
 *   PORT=8787
 *   INBOX_DIR=./inbox          # where zips are stored
 *   UPLOAD_TOKEN=optional      # if set, require header x-ed-digest-token
 *
 * Client posts multipart/form-data to POST /api/feedback
 * fields: note, version, platform, file (zip)
 */

const PORT = Number(process.env.PORT || 8787);
const INBOX = path.resolve(process.env.INBOX_DIR || path.join(__dirname, 'inbox'));
const TOKEN = process.env.UPLOAD_TOKEN || '';
const MAX_BYTES = 20 * 1024 * 1024;

fs.mkdirSync(INBOX, { recursive: true });

function sendJson(res, code, body) {
  const payload = JSON.stringify(body);
  res.writeHead(code, {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type, x-ed-digest-token',
    'Access-Control-Allow-Methods': 'POST, OPTIONS, GET',
  });
  res.end(payload);
}

function parseMultipart(buffer, boundary) {
  const parts = [];
  const marker = Buffer.from(`--${boundary}`);
  let start = buffer.indexOf(marker) + marker.length;
  while (start < buffer.length) {
    if (buffer[start] === 45 && buffer[start + 1] === 45) break; // --
    if (buffer[start] === 13 && buffer[start + 1] === 10) start += 2;
    const next = buffer.indexOf(marker, start);
    if (next < 0) break;
    let chunk = buffer.subarray(start, next - 2); // trim CRLF
    const headerEnd = chunk.indexOf('\r\n\r\n');
    if (headerEnd < 0) {
      start = next + marker.length;
      continue;
    }
    const headerText = chunk.subarray(0, headerEnd).toString('utf8');
    const body = chunk.subarray(headerEnd + 4);
    const nameMatch = /name="([^"]+)"/i.exec(headerText);
    const fileMatch = /filename="([^"]*)"/i.exec(headerText);
    if (nameMatch) {
      parts.push({
        name: nameMatch[1],
        filename: fileMatch ? fileMatch[1] : null,
        data: body,
      });
    }
    start = next + marker.length;
  }
  return parts;
}

const server = http.createServer(async (req, res) => {
  if (req.method === 'OPTIONS') {
    return sendJson(res, 204, { ok: true });
  }

  if (req.method === 'GET' && (req.url === '/' || req.url === '/health')) {
    return sendJson(res, 200, { ok: true, service: 'ed-digest-feedback', inbox: INBOX });
  }

  if (req.method === 'POST' && req.url && req.url.startsWith('/api/feedback')) {
    if (TOKEN) {
      const got = req.headers['x-ed-digest-token'];
      if (got !== TOKEN) return sendJson(res, 401, { ok: false, error: 'unauthorized' });
    }

    const chunks = [];
    let size = 0;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BYTES) {
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on('end', () => {
      try {
        if (size > MAX_BYTES) return sendJson(res, 413, { ok: false, error: 'file too large' });
        const contentType = String(req.headers['content-type'] || '');
        const boundaryMatch = /boundary=(?:"([^"]+)"|([^;]+))/i.exec(contentType);
        if (!boundaryMatch) return sendJson(res, 400, { ok: false, error: 'expected multipart form' });
        const boundary = boundaryMatch[1] || boundaryMatch[2];
        const buffer = Buffer.concat(chunks);
        const parts = parseMultipart(buffer, boundary);
        const fields = {};
        let filePart = null;
        for (const part of parts) {
          if (part.filename) filePart = part;
          else fields[part.name] = part.data.toString('utf8');
        }
        if (!filePart) return sendJson(res, 400, { ok: false, error: 'missing file' });

        const id = `${new Date().toISOString().replace(/[:.]/g, '-')}-${randomUUID().slice(0, 8)}`;
        const dir = path.join(INBOX, id);
        fs.mkdirSync(dir, { recursive: true });
        const safeName = String(filePart.filename || 'diagnostics.zip').replace(/[<>:"/\\|?*]+/g, '_');
        fs.writeFileSync(path.join(dir, safeName), filePart.data);
        fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({
          id,
          receivedAt: new Date().toISOString(),
          note: fields.note || '',
          version: fields.version || '',
          platform: fields.platform || '',
          hostname: fields.hostname || '',
          remote: req.socket.remoteAddress,
          fileName: safeName,
          bytes: filePart.data.length,
        }, null, 2));

        console.log(`[feedback] ${id} v${fields.version || '?'} ${safeName} (${filePart.data.length} bytes)`);
        return sendJson(res, 200, { ok: true, id, message: 'received' });
      } catch (error) {
        console.error(error);
        return sendJson(res, 500, { ok: false, error: error.message });
      }
    });
    return;
  }

  sendJson(res, 404, { ok: false, error: 'not found' });
});

server.listen(PORT, () => {
  console.log(`Ed Digest feedback API listening on http://0.0.0.0:${PORT}`);
  console.log(`Inbox: ${INBOX}`);
  console.log(`Host: ${os.hostname()}`);
});
