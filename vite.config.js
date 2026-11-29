import { defineConfig, loadEnv } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const MAX_BODY_BYTES = 6 * 1024 * 1024;

function localApiPlugin() {
  return {
    name: 'local-vercel-api',
    configureServer(server) {
      const env = loadEnv(server.config.mode, process.cwd(), '');
      for (const [key, value] of Object.entries(env)) {
        if (process.env[key] === undefined) {
          process.env[key] = value;
        }
      }

      server.middlewares.use(async (req, res, next) => {
        if (!req.url || !req.url.startsWith('/api/')) {
          return next();
        }

        const parsedUrl = new URL(req.url, 'http://localhost');
        const endpoint = parsedUrl.pathname.replace(/^\/api\//, '').replace(/\/+$/, '');

        if (!endpoint || endpoint.includes('..') || endpoint.startsWith('_lib')) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'API uç noktası bulunamadı.' }));
          return;
        }

        const handlerPath = path.resolve(process.cwd(), 'api', `${endpoint}.js`);
        if (!fs.existsSync(handlerPath)) {
          res.statusCode = 404;
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.end(JSON.stringify({ error: 'API uç noktası bulunamadı.' }));
          return;
        }

        try {
          req.query = Object.fromEntries(parsedUrl.searchParams.entries());

          if (req.method !== 'GET' && req.method !== 'HEAD' && req.method !== 'OPTIONS') {
            const chunks = [];
            let totalBytes = 0;
            for await (const chunk of req) {
              totalBytes += chunk.length;
              if (totalBytes > MAX_BODY_BYTES) {
                res.statusCode = 413;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ error: 'İstek boyutu çok büyük (maks. 6 MB).' }));
                return;
              }
              chunks.push(chunk);
            }
            const rawBody = Buffer.concat(chunks).toString('utf8');
            if (rawBody) {
              try {
                req.body = JSON.parse(rawBody);
              } catch {
                res.statusCode = 400;
                res.setHeader('Content-Type', 'application/json; charset=utf-8');
                res.end(JSON.stringify({ error: 'Geçersiz JSON gövdesi.' }));
                return;
              }
            } else {
              req.body = {};
            }
          }

          res.status = (code) => {
            res.statusCode = code;
            return res;
          };
          res.json = (data) => {
            if (!res.getHeader('Content-Type')) {
              res.setHeader('Content-Type', 'application/json; charset=utf-8');
            }
            res.end(JSON.stringify(data));
            return res;
          };

          const moduleUrl = `${pathToFileURL(handlerPath).href}?t=${Date.now()}`;
          const mod = await import(moduleUrl);
          const handler = mod.default;
          if (typeof handler !== 'function') {
            res.status(500).json({ error: 'API handler dışa aktarılmamış.' });
            return;
          }
          await handler(req, res);
        } catch (err) {
          console.error('[local-api]', err);
          if (!res.writableEnded) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json; charset=utf-8');
            res.end(JSON.stringify({ error: err?.message || 'Sunucu hatası oluştu.' }));
          }
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), localApiPlugin()],
});
