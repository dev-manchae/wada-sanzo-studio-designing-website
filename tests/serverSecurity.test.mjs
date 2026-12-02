import assert from "node:assert/strict";
import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import test from "node:test";
import { fileURLToPath } from "node:url";
import { createStudioServer } from "../server.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function rawGet(port, rawPath, method = "GET") {
  return new Promise((resolve, reject) => {
    const req = http.request({ hostname: "127.0.0.1", port, path: rawPath, method }, (res) => {
      let body = "";
      res.setEncoding("utf8");
      res.on("data", (chunk) => (body += chunk));
      res.on("end", () => resolve({ status: res.statusCode, headers: res.headers, body }));
    });
    req.on("error", reject);
    req.end();
  });
}

test("Hardened server enforces CSP, security headers, API data, and blocks path traversal", async () => {
  const server = createStudioServer();
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  const { port } = server.address();

  try {
    const health = await rawGet(port, "/healthz");
    assert.equal(health.status, 200);
    assert.deepEqual(JSON.parse(health.body), { status: "ok" });
    assert.equal(health.headers["x-content-type-options"], "nosniff");
    assert.equal(health.headers["x-frame-options"], "DENY");
    assert.ok(health.headers["content-security-policy"].includes("script-src 'self'"));

    const api = await rawGet(port, "/api/colors");
    assert.equal(api.status, 200);
    assert.equal(JSON.parse(api.body).length, 159);

    const home = await rawGet(port, "/");
    assert.equal(home.status, 200);
    assert.ok(home.body.includes("Wada Sanzo Studio"));

    const methodNotAllowed = await rawGet(port, "/api/colors", "POST");
    assert.equal(methodNotAllowed.status, 405);

    const traversal1 = await rawGet(port, "/%2e%2e/server.mjs");
    assert.equal(traversal1.status, 403);

    const traversal2 = await rawGet(port, "/%2e%2e/data/wada-sanzo-colors.json");
    assert.equal(traversal2.status, 403);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test("Every relative ES module import under public/src resolves to an existing file", () => {
  const srcRoot = path.resolve(__dirname, "../public/src");
  const files = [];
  (function walk(dir) {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) walk(full);
      else if (entry.name.endsWith(".mjs")) files.push(full);
    }
  })(srcRoot);

  assert.ok(files.length >= 10, `Expected >= 10 frontend modules, found ${files.length}`);
  const importRe = /from\s+["'](\.[^"']+)["']/g;
  for (const file of files) {
    const content = fs.readFileSync(file, "utf8");
    let m;
    while ((m = importRe.exec(content)) !== null) {
      const target = path.resolve(path.dirname(file), m[1]);
      assert.ok(
        fs.existsSync(target),
        `Broken relative import "${m[1]}" in ${path.relative(srcRoot, file)}`
      );
    }
  }
});
