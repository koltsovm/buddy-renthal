import { Buffer } from "node:buffer";
import { fileURLToPath } from "node:url";

import { loadEnv, type Plugin } from "vite";

const root = fileURLToPath(new URL("../", import.meta.url));
const authRoutes = new Set([
  "register",
  "login",
  "session",
  "logout",
  "update",
]);

export function localApi(): Plugin {
  return {
    name: "local-api",
    apply: "serve",
    configureServer(server) {
      const env = loadEnv(server.config.mode, root, "SUPABASE_");
      for (const key of ["SUPABASE_URL", "SUPABASE_ANON_KEY"]) {
        if (process.env[key] === undefined && env[key] !== undefined) {
          process.env[key] = env[key];
        }
      }

      server.middlewares.use((req, res, next) => {
        const path = req.url?.split("?")[0] ?? "";
        const match = /^\/api\/auth\/([^/]+)$/.exec(path);
        if (
          path !== "/api/bookings" &&
          path !== "/api/groups" &&
          (!match || !authRoutes.has(match[1]))
        ) {
          next();
          return;
        }

        const respond = async () => {
          if (req.method !== "POST") {
            res.writeHead(405, { Allow: "POST" });
            res.end();
            return;
          }
          if (!process.env.SUPABASE_URL || !process.env.SUPABASE_ANON_KEY) {
            res.writeHead(503, { "Content-Type": "application/json" });
            res.end(
              JSON.stringify({
                data: null,
                error:
                  "Укажите SUPABASE_URL и SUPABASE_ANON_KEY в .env.local и перезапустите Vite",
              }),
            );
            return;
          }
          const headers = new Headers();
          for (let i = 0; i < req.rawHeaders.length; i += 2) {
            headers.append(req.rawHeaders[i], req.rawHeaders[i + 1]);
          }
          const chunks: Buffer[] = [];
          let size = 0;
          for await (const chunk of req) {
            const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
            size += buffer.length;
            if (size > 256 * 1024) {
              res.writeHead(413, { "Content-Type": "application/json" });
              res.end(
                JSON.stringify({ data: null, error: "Запрос слишком большой" }),
              );
              return;
            }
            chunks.push(buffer);
          }
          const request = new Request(`http://${req.headers.host}${req.url}`, {
            method: "POST",
            headers,
            body: Buffer.concat(chunks).toString("utf8"),
          });
          const module = await server.ssrLoadModule(`/..${path}.ts`);
          const response: Response = await module.POST(request);
          res.statusCode = response.status;
          response.headers.forEach((value, key) => {
            if (key !== "set-cookie") res.setHeader(key, value);
          });
          const cookies = response.headers.getSetCookie();
          if (cookies.length) res.setHeader("Set-Cookie", cookies);
          res.end(await response.text());
        };

        void respond().catch((error: unknown) => {
          server.config.logger.error(
            error instanceof Error ? error.message : String(error),
          );
          if (res.headersSent) {
            res.end();
            return;
          }
          res.writeHead(500, { "Content-Type": "application/json" });
          res.end(
            JSON.stringify({ data: null, error: "Локальный API недоступен" }),
          );
        });
      });
    },
  };
}
