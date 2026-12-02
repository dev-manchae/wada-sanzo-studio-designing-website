#!/usr/bin/env node
/**
 * Hardened Localhost Server for Wada Sanzo Studio
 * - Binds strictly to 127.0.0.1 (no unintended LAN exposure)
 * - Canonical path-traversal prevention
 * - Strict CSP & security headers on every response
 * - Zero external dependencies
 */
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PUBLIC_DIR = path.resolve(__dirname, "public");
const DATA_FILE = path.resolve(__dirname, "data", "wada-sanzo-colors.json");

const MIME_TYPES = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml; charset=utf-8",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

const SECURITY_HEADERS = {
  "Content-Security-Policy":
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; frame-ancestors 'none'",
  "X-Content-Type-Options": "nosniff",
  "X-Frame-Options": "DENY",
  "Referrer-Policy": "no-referrer",
  "Permissions-Policy": "camera=(), microphone=(), geolocation=()"
};

function sendResponse(res, status, contentType, body, extraHeaders = {}) {
  res.writeHead(status, {
    ...SECURITY_HEADERS,
    "Content-Type": contentType,
    ...extraHeaders
  });
  res.end(body);
}

export function createStudioServer() {
  const cachedColors = fs.readFileSync(DATA_FILE, "utf8");

  return http.createServer((req, res) => {
    if (req.method !== "GET" && req.method !== "HEAD") {
      return sendResponse(res, 405, "application/json; charset=utf-8", JSON.stringify({ error: "Method Not Allowed" }));
    }

    const rawPathOnly = (req.url || "/").split("?")[0];
    let decodedRaw;
    try {
      decodedRaw = decodeURIComponent(rawPathOnly);
    } catch {
      return sendResponse(res, 400, "text/plain; charset=utf-8", "Bad Request");
    }

    if (decodedRaw.includes("\0")) {
      return sendResponse(res, 400, "text/plain; charset=utf-8", "Bad Request");
    }

    if (decodedRaw.includes("\\") || /(^|\/)\.\.(\/|$)/.test(decodedRaw)) {
      return sendResponse(res, 403, "text/plain; charset=utf-8", "Forbidden");
    }

    let pathname;
    try {
      const url = new URL(req.url || "/", "http://127.0.0.1");
      pathname = decodeURIComponent(url.pathname);
    } catch {
      return sendResponse(res, 400, "text/plain; charset=utf-8", "Bad Request");
    }

    if (pathname === "/healthz" || pathname === "/ping") {
      return sendResponse(res, 200, "application/json; charset=utf-8", JSON.stringify({ status: "ok" }));
    }

    if (pathname === "/api/colors") {
      return sendResponse(res, 200, "application/json; charset=utf-8", cachedColors, {
        "Cache-Control": "public, max-age=3600"
      });
    }

    const relPath = pathname === "/" ? "index.html" : pathname.replace(/^\/+/, "");
    // Explicit null-byte & path-traversal canonicalization guard
    if (relPath.includes("\0")) {
      return sendResponse(res, 400, "text/plain; charset=utf-8", "Bad Request");
    }

    const resolved = path.resolve(PUBLIC_DIR, relPath);
    if (resolved !== PUBLIC_DIR && !resolved.startsWith(PUBLIC_DIR + path.sep)) {
      return sendResponse(res, 403, "text/plain; charset=utf-8", "Forbidden");
    }

    if (!fs.existsSync(resolved) || !fs.statSync(resolved).isFile()) {
      return sendResponse(res, 404, "text/plain; charset=utf-8", "Not Found");
    }

    const ext = path.extname(resolved).toLowerCase();
    const mime = MIME_TYPES[ext] || "application/octet-stream";
    const content = fs.readFileSync(resolved);
    return sendResponse(res, 200, mime, req.method === "HEAD" ? undefined : content, {
      "Cache-Control": [".html", ".css", ".mjs", ".js"].includes(ext) ? "no-cache" : "public, max-age=300"
    });
  });
}

// Direct CLI execution
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.env.PORT || 4321);
  const server = createStudioServer();
  server.listen(port, "127.0.0.1", () => {
    const addr = server.address();
    console.log(`Wada Sanzo Studio listening on http://127.0.0.1:${addr.port}`);
  });
}
