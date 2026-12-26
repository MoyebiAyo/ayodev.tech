// Local preview: node scripts/preview.js, then open http://localhost:4173
const http = require("http");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");

const root = path.resolve(__dirname, "..");
const types = { ".html": "text/html; charset=utf-8", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".webp": "image/webp", ".png": "image/png", ".jpg": "image/jpeg", ".ico": "image/x-icon", ".woff2": "font/woff2", ".xml": "application/xml", ".txt": "text/plain" };
let port = 4173;

const server = http.createServer((req, res) => {
  let file;
  try { file = path.join(root, decodeURIComponent(req.url.split("?")[0])); } catch { file = ""; }
  const hidden = path.relative(root, file).split(path.sep).some((part) => part.startsWith("."));
  if (!file || hidden) { res.writeHead(404); return res.end("Not found"); }
  if (fs.existsSync(file) && fs.statSync(file).isDirectory()) file = path.join(file, "index.html");
  if (!fs.existsSync(file) && fs.existsSync(`${file}.html`)) file += ".html";
  if (!fs.existsSync(file)) { res.writeHead(404); return res.end("Not found"); }
  res.writeHead(200, { "Content-Type": types[path.extname(file)] || "application/octet-stream", "Cache-Control": "no-store" });
  fs.createReadStream(file).pipe(res);
});

server.on("error", (error) => {
  if (error.code !== "EADDRINUSE") throw error;
  port += 1;
  server.listen(port, "127.0.0.1");
});
server.on("listening", () => {
  const url = `http://localhost:${port}`;
  console.log(`\n  Your site is running at ${url}\n  Keep this window open. Close it to stop.\n`);
  if (process.platform === "win32") exec(`start "" "${url}"`);
});
server.listen(port, "127.0.0.1");
