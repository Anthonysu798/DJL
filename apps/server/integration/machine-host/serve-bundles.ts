// HTTPS file server for apps/server/dist-bundles, so the e2e host downloads the bundle the way a
// VPS downloads it from the release mirrors. Usage: bun serve-bundles.ts <dir> <cert> <key> <port>
import * as fs from "node:fs";
import * as path from "node:path";

const [dir, cert, key, port] = process.argv.slice(2);
if (!dir || !cert || !key || !port)
  throw new Error("usage: serve-bundles.ts <dir> <cert> <key> <port>");
const root = path.resolve(dir);

Bun.serve({
  hostname: "0.0.0.0",
  port: Number(port),
  tls: { cert: fs.readFileSync(cert, "utf8"), key: fs.readFileSync(key, "utf8") },
  fetch(request) {
    const name = decodeURIComponent(new URL(request.url).pathname.slice(1));
    const file = path.join(root, name);
    if (name.includes("/") || !file.startsWith(root) || !fs.existsSync(file)) {
      return new Response("not found", { status: 404 });
    }
    console.log(`[serve-bundles] GET ${name}`);
    return new Response(Bun.file(file));
  },
});
console.log(`[serve-bundles] https://0.0.0.0:${port} serving ${root}`);
