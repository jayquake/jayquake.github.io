/**
 * Static server for the Stable Selectors Lab (public/stable-selectors-lab), for its self-test.
 *   node scripts/serve-stable-selectors-lab.js   (port: SSL_LAB_PORT, default 9420)
 */
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.SSL_LAB_PORT || 9420);
const ROOT = path.join(__dirname, "..", "public", "stable-selectors-lab");
const TYPES = { ".js": "application/javascript", ".html": "text/html", ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml", ".png": "image/png" };

http
  .createServer((req, res) => {
    const url = new URL(req.url, `http://127.0.0.1:${PORT}`);
    if (url.pathname === "/health") return res.end("ok");
    const rel = decodeURIComponent(url.pathname === "/" ? "/index.html" : url.pathname);
    const file = path.join(ROOT, path.normalize(rel));
    if (!file.startsWith(ROOT) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.statusCode = 404;
      return res.end("not found");
    }
    const type = TYPES[path.extname(file)] || "application/octet-stream";
    res.setHeader("Content-Type", type.startsWith("image/png") ? type : `${type}; charset=utf-8`);
    res.setHeader("Cache-Control", "no-store");
    fs.createReadStream(file).pipe(res);
  })
  .listen(PORT, "127.0.0.1", () => console.log(`stable-selectors-lab on http://127.0.0.1:${PORT}`));
