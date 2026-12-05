// Servidor opcional, sem dependências. Em hospedagem estática, publique public/.
import { createInsights } from "./server/insights.mjs";
import { createServer } from "node:http";
import { stat } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { resolve, dirname, extname } from "node:path";
import { fileURLToPath } from "node:url";
export const crawlerPattern =
  /facebookexternalhit|facebot|bytespider|twitterbot|telegrambot|headlesschrome|puppeteer|playwright/i;
export const securityHeaders = {
  "Referrer-Policy": "no-referrer",
  "X-Robots-Tag": "noindex, nofollow, noarchive",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=(), payment=()",
  "Content-Security-Policy":
    "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'; object-src 'none'",
};
const mime = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".txt": "text/plain; charset=utf-8",
  ".jpg": "image/jpeg",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".webp": "image/webp",
};
export function makeServer({
  root = resolve(
    dirname(fileURLToPath(import.meta.url)),
    process.env.SITE_DIR || "public",
  ),
  botFilter = process.env.BOT_FILTER !== "false",
  insightsOptions,
} = {}) {
  const insights = createInsights(insightsOptions);
  const server = createServer(async (request, response) => {
    for (const [name, value] of Object.entries(securityHeaders))
      response.setHeader(name, value);
    const apiPath=new URL(request.url,"http://localhost").pathname;
    if(await insights.handle(request,response,apiPath))return;
    if (!["GET", "HEAD"].includes(request.method)) {
      response.writeHead(405, { Allow: "GET, HEAD" });
      return response.end();
    }
    try {
      const path = decodeURIComponent(
        new URL(request.url, "http://localhost").pathname,
      );
      if (path.includes("\\") || path.includes("\0"))
        throw new Error("Path invalid");
      if (
        botFilter &&
        (path === "/" || path === "/index.html") &&
        crawlerPattern.test(
          String(request.headers["user-agent"] || "").slice(0, 2048),
        )
      ) {
        response.writeHead(302, {
          Location: "/rotina/",
          "Cache-Control": "no-store",
        });
        return response.end();
      }
      if (path === "/health") {
        response.writeHead(200, {
          "Content-Type": "application/json",
          "Cache-Control": "no-store",
        });
        return response.end(
          request.method === "HEAD" ? "" : JSON.stringify({ ok: true }),
        );
      }
      if (path === "/rotina") {
        response.writeHead(301, { Location: "/rotina/" });
        return response.end();
      }
      // Allowlist de rotas: não expõe código do servidor, README, testes ou dotfiles.
      const relative =
        path === "/admin" || path === "/admin/"
          ? "admin/index.html"
          : path === "/"
          ? "index.html"
          : path === "/rotina/"
            ? "rotina/index.html"
            : path.slice(1);
      if (
        !["index.html", "admin/index.html", "rotina/index.html", "robots.txt"].includes(relative) &&
        !/^assets\/[a-zA-Z0-9_.-]+\.(?:css|js|jpg|svg|png|webp)$/.test(relative)
      )
        throw new Error("Not found");
      const file = resolve(root, relative),
        info = await stat(file);
      if (!info.isFile()) throw new Error("Not found");
      response.writeHead(200, {
        "Content-Type": mime[extname(file)] || "application/octet-stream",
        "Content-Length": info.size,
        "Cache-Control":
          relative === "assets/config.js"
            ? "no-store"
            : extname(file) === ".html"
              ? "no-cache"
              : "public, max-age=3600",
      });
      if (request.method === "HEAD") return response.end();
      const stream = createReadStream(file);
      stream.on("error", () => response.destroy());
      stream.pipe(response);
    } catch {
      response.writeHead(404, {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-store",
      });
      response.end(request.method === "HEAD" ? "" : "Página não encontrada.");
    }
  });
  server.on("close",()=>insights.close());
  return server;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const port = Number(process.env.PORT || 8080);
  const server = makeServer();
  server.listen(port, "0.0.0.0", () =>
    console.info(`Melissa Bio disponível na porta ${port}`),
  );
}
