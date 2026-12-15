/**
 * Static server for extended atomic fixtures.
 * Injects the core-engine UMD bundle into each HTML response (same idea as
 * core-engine-auditor webpack.devServer middleware).
 *
 * Usage:
 *   CORE_ENGINE_ROOT=/path/to/core-engine-auditor node scripts/serve-extended-atomic.js
 */
const http = require("http");
const fs = require("fs");
const path = require("path");

const PORT = Number(process.env.ATOMIC_EXTENDED_PORT || 9410);
const ROOT = path.join(__dirname, "..");
const RULES_DIR = path.join(ROOT, "src/components/pages/engine-rules");
const CORE_ROOT =
  process.env.CORE_ENGINE_ROOT ||
  path.resolve(ROOT, "../../../Desktop/core-engine-auditor");
const ENGINE_BUNDLE = path.join(CORE_ROOT, "dist/index.umd.js");

function contentType(filePath) {
  if (filePath.endsWith(".js")) return "application/javascript; charset=utf-8";
  if (filePath.endsWith(".html")) return "text/html; charset=utf-8";
  if (filePath.endsWith(".css")) return "text/css; charset=utf-8";
  if (filePath.endsWith(".json")) return "application/json; charset=utf-8";
  return "application/octet-stream";
}

function getTestedClass(pageContent) {
  const match = pageContent.match(/"testedClass"\s*:\s*"([^"]+)"/);
  return match ? match[1] : null;
}

function injectEngine(html) {
  const testedClass = getTestedClass(html) || "Rules.AltMisuse";
  return (
    html +
    `
<script>
  window.__atomicExtendedReady = false;
  window.__atomicExtendedError = null;
  async function __runExtendedAtomic() {
    try {
      const testedClass = eval("window.acsbCoreEngineAuditor." + ${JSON.stringify(
        testedClass
      )});
      if (!testedClass) {
        throw new Error("testedClass not exported: ${testedClass}");
      }
      const auditor = new window.acsbCoreEngineAuditor(document.documentElement, [testedClass]);
      auditor.classifier.setOptions({
        modifications: [
          { type: "ignore", selector: "iframe[role='presentation']" },
        ],
      });
      window.auditorResponse = Array.from(await auditor.getReport())[0];
      window.__atomicExtendedReady = true;
    } catch (err) {
      window.__atomicExtendedError = String(err && err.stack ? err.stack : err);
      window.__atomicExtendedReady = true;
    }
  }
</script>
<script src="/engine/index.umd.js" onload="__runExtendedAtomic()"></script>
`
  );
}

const CORE_RULES_DIR = path.join(CORE_ROOT, "src/rules");

// Mirrors core's dev-server layout (/rules/<rule>/...) so relative assets and
// fixtures that hardcode their own URL resolve the same way they do in core.
function resolveRequest(urlPath) {
  if (urlPath === "/engine/index.umd.js") return ENGINE_BUNDLE;
  const match = urlPath.match(/^\/rules\/(.+)$/);
  if (!match) return null;
  const rel = path.normalize(match[1]);
  if (rel.startsWith("..")) return null;
  const base = rel.includes("/atomic-tests-extended/") ? RULES_DIR : CORE_RULES_DIR;
  const candidate = path.join(base, rel);
  if (fs.existsSync(candidate)) return candidate;
  const fallback = path.join(base === RULES_DIR ? CORE_RULES_DIR : RULES_DIR, rel);
  return fs.existsSync(fallback) ? fallback : null;
}

function start() {
  if (!fs.existsSync(ENGINE_BUNDLE)) {
    console.error(
      `Engine bundle missing: ${ENGINE_BUNDLE}\n` +
        `Build core with: cd "$CORE_ENGINE_ROOT" && npx webpack --config webpack.transpile.config.js`
    );
    process.exit(1);
  }

  const server = http.createServer((req, res) => {
    const urlPath = decodeURIComponent((req.url || "/").split("?")[0]);
    if (urlPath === "/health") {
      res.writeHead(200, { "Content-Type": "application/json" });
      res.end(JSON.stringify({ ok: true, engine: ENGINE_BUNDLE }));
      return;
    }
    if (urlPath === "/") {
      res.writeHead(200, { "Content-Type": "text/plain" });
      res.end("atomic-extended fixture server");
      return;
    }

    const filePath = resolveRequest(urlPath);
    if (!filePath || !fs.existsSync(filePath)) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      res.end(`Not found: ${urlPath}`);
      return;
    }

    let body = fs.readFileSync(filePath);
    if (filePath.endsWith(".html") && /atomic-tests/.test(filePath)) {
      body = Buffer.from(injectEngine(body.toString("utf8")), "utf8");
    }
    res.writeHead(200, { "Content-Type": contentType(filePath) });
    res.end(body);
  });

  server.listen(PORT, "127.0.0.1", () => {
    console.log(`atomic-extended server on http://127.0.0.1:${PORT}`);
    console.log(`engine: ${ENGINE_BUNDLE}`);
  });
}

if (require.main === module) {
  start();
}

module.exports = { PORT, RULES_DIR, ENGINE_BUNDLE, start };
