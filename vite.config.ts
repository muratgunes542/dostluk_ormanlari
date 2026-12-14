import { defineConfig, Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';
import fs from 'fs';

function apiDevPlugin(): Plugin {
  return {
    name: 'api-dev-middleware',
    configureServer(server) {
      const configuredTarget=process.env.TURSO_DATABASE_URL;
      const databaseLabel=configuredTarget?(configuredTarget.startsWith('file:')?path.basename(configuredTarget.slice('file:'.length).split(/[?#]/,1)[0]):'remote libSQL database'):'demo-preview.db';
      console.info(`[DEV] API database target: ${databaseLabel}`);
      server.middlewares.use(async (req, res, next) => {
        if (!req.url?.startsWith('/api/')) {
          return next();
        }

        try {
          const urlObj = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
          let routePath = urlObj.pathname.replace(/^\/api\//, '');
          if (routePath.endsWith('/')) {
            routePath = routePath.slice(0, -1);
          }

          let apiFilePath = path.resolve(process.cwd(), 'api', `${routePath}.ts`);
          if (!fs.existsSync(apiFilePath)) {
            apiFilePath = path.resolve(process.cwd(), 'api', routePath, 'index.ts');
          }

          if (!fs.existsSync(apiFilePath)) {
            res.statusCode = 404;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: `API endpoint /api/${routePath} not found` }));
            return;
          }

          let body: any = null;
          if (req.method !== 'GET' && req.method !== 'HEAD') {
            const buffers: Buffer[] = [];
            for await (const chunk of req) {
              buffers.push(chunk as Buffer);
            }
            const rawBody = Buffer.concat(buffers).toString('utf8');
            if (rawBody) {
              try {
                body = JSON.parse(rawBody);
              } catch {
                body = rawBody;
              }
            }
          }

          (req as any).body = body;
          (req as any).query = Object.fromEntries(urlObj.searchParams.entries());

          const relPath = '/' + path.relative(process.cwd(), apiFilePath).replace(/\\/g, '/');
          const mod = await server.ssrLoadModule(relPath);
          const handler = mod.default || mod;

          if (typeof handler === 'function') {
            if (!res.status) {
              (res as any).status = function (code: number) {
                res.statusCode = code;
                return res;
              };
            }
            if (!res.json) {
              (res as any).json = function (data: any) {
                res.setHeader('Content-Type', 'application/json');
                res.end(JSON.stringify(data));
                return res;
              };
            }

            await handler(req, res);
          } else {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: `Handler in ${relPath} is not a function` }));
          }
        } catch (err: any) {
          console.error(`[API DEV ERROR] ${req.url}:`, err);
          if (!res.headersSent) {
            res.statusCode = 500;
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ error: err.message || 'Internal Server Error' }));
          }
        }
      });
    }
  };
}

export default defineConfig({
  plugins: [
    react(),
    tailwindcss(),
    apiDevPlugin()
  ],
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) {
            if (id.includes('leaflet') || id.includes('react-leaflet')) {
              return 'vendor-leaflet';
            }
            if (id.includes('recharts')) {
              return 'vendor-recharts';
            }
            if (id.includes('react') || id.includes('react-dom') || id.includes('react-router-dom')) {
              return 'vendor-react';
            }
            return 'vendor-misc';
          }
        }
      }
    },
    chunkSizeWarningLimit: 600
  }
});
