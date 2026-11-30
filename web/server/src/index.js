import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import { WebSocketServer } from 'ws';
import { loadConfig } from './config.js';
import { LiveSession } from './session.js';
import { runSetup } from './setup.js';
import { mockStatus } from './status.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function createApp(cfg) {
  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '30mb' }));

  const pinOk = (pin) => !cfg.demoPin || pin === cfg.demoPin;

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, stt: cfg.sttProvider, llm: cfg.llmEnabled ? cfg.llmModel : 'offline', pinRequired: Boolean(cfg.demoPin) });
  });

  app.use('/api', (req, res, next) => {
    if (pinOk(req.query.pin || req.get('x-wispriya-pin'))) return next();
    res.status(401).json({ error: 'PIN required' });
  });

  app.get('/api/mock-status/:kind/:identifier', (req, res) => {
    const s = mockStatus(req.params.kind, req.params.identifier);
    if (!s) return res.status(404).json({ error: 'unknown' });
    res.json(s);
  });

  app.post('/api/setup', async (req, res) => {
    try {
      res.json(await runSetup(cfg, req.body || {}));
    } catch (e) {
      console.error('[setup]', e);
      res.status(500).json({ error: 'Setup failed', message: String(e.message || e) });
    }
  });

  const dist = path.resolve(__dirname, '../../client/dist');
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.use((req, res, next) => {
      if (req.method !== 'GET' || req.path.startsWith('/api') || req.path.startsWith('/ws')) return next();
      res.sendFile(path.join(dist, 'index.html'));
    });
  }
  return app;
}

export function startServer(cfg = loadConfig()) {
  const app = createApp(cfg);
  const server = http.createServer(app);
  const wss = new WebSocketServer({ noServer: true, maxPayload: 1 << 20 });

  server.on('upgrade', (req, socket, head) => {
    const url = new URL(req.url, 'http://x');
    if (url.pathname !== '/ws') { socket.destroy(); return; }
    const pin = url.searchParams.get('pin') || req.headers['x-wispriya-pin'];
    if (cfg.demoPin && pin !== cfg.demoPin) {
      socket.write('HTTP/1.1 401 Unauthorized\r\nConnection: close\r\n\r\n');
      socket.destroy();
      return;
    }
    wss.handleUpgrade(req, socket, head, (ws) => wss.emit('connection', ws, req));
  });

  wss.on('connection', (ws) => {
    const session = new LiveSession({ cfg, send: (obj) => { if (ws.readyState === 1) ws.send(JSON.stringify(obj)); } });
    ws.on('message', (data, isBinary) => {
      try {
        if (isBinary) { session.onAudio(Buffer.isBuffer(data) ? data : Buffer.concat(data)); return; }
        const msg = JSON.parse(data.toString());
        switch (msg.type) {
          case 'start': session.start(msg.profile); break;
          case 'profile': session.setProfile(msg.profile); break;
          case 'stop': session.stop(); break;
          case 'inject': session.inject(msg); break;
          case 'clarify': session.clarify(msg); break;
          default: session.send({ type: 'error', message: `Unknown message type: ${msg.type}` });
        }
      } catch (e) {
        console.error('[ws]', e);
        session.send({ type: 'error', message: `Bad message: ${e.message}` });
      }
    });
    ws.on('close', () => session.close());
    ws.on('error', () => session.close());
  });

  server.listen(cfg.port, '0.0.0.0', () => {
    console.log(`[wispriya] listening on 0.0.0.0:${cfg.port} stt=${cfg.sttProvider} llm=${cfg.llmEnabled ? cfg.llmModel : 'offline'} pin=${cfg.demoPin ? 'required' : 'off'}`);
  });
  return { server, wss, close: () => { wss.clients.forEach((c) => c.terminate()); server.close(); } };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) startServer();
