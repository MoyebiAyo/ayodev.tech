#!/usr/bin/env node
// Syncs partials/*.html into every page between marker comments:
//   <!-- <name>:start --> ... <!-- <name>:end -->
// The partial is indented to match the marker line, so pages keep tidy markup.
// Usage:
//   node scripts/sync-partials.js          # rewrite pages from partials
//   node scripts/sync-partials.js --check  # exit 1 if any page is out of sync
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const partialsDir = path.join(root, "partials");
const check = process.argv.includes("--check");

const SKIP_DIRS = new Set([
  ".git", ".vercel", ".opencode", "graphify-out", "node_modules", "partials", "scripts"
]);

const listHtmlFiles = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    if (entry.isDirectory()) {
      return SKIP_DIRS.has(entry.name) ? [] : listHtmlFiles(path.join(dir, entry.name));
    }
    return entry.name.endsWith(".html") ? [path.join(dir, entry.name)] : [];
  });

const partials = fs
  .readdirSync(partialsDir)
  .filter((name) => name.endsWith(".html"))
  .map((name) => ({ name: path.basename(name, ".html"), html: fs.readFileSync(path.join(partialsDir, name), "utf8").trim() }));

if (partials.length === 0) {
  console.error(`No partials found in ${partialsDir}`);
  process.exit(1);
}

const lineStartOf = (text, index) => text.lastIndexOf("\n", index) + 1;
const indentOf = (text, lineStart) => /^[ \t]*/.exec(text.slice(lineStart, text.indexOf("\n", lineStart)))[0];
const indentLines = (text, indent) =>
  text
    .split("\n")
    .map((line) => (line.length > 0 ? indent + line : line))
    .join("\n");

let stale = 0;

for (const file of listHtmlFiles(root)) {
  const source = fs.readFileSync(file, "utf8");
  const eol = source.includes("\r\n") ? "\r\n" : "\n";
  let updated = source;

  for (const { name, html } of partials) {
    const startMarker = `<!-- ${name}:start -->`;
    const endMarker = `<!-- ${name}:end -->`;
    const startMarkerIndex = updated.indexOf(startMarker);
    const endMarkerIndex = updated.indexOf(endMarker);

    if (startMarkerIndex === -1 && endMarkerIndex === -1) continue;

    if (startMarkerIndex === -1 || endMarkerIndex === -1 || endMarkerIndex < startMarkerIndex) {
      console.error(`${path.relative(root, file)}: broken ${name} markers, skipping`);
      process.exitCode = 1;
      continue;
    }

    const body =
      indentLines(html.replace(/\r?\n/g, "\n"), indentOf(updated, lineStartOf(updated, startMarkerIndex))).replace(/\n/g, eol);
    const bodyStart = updated.indexOf("\n", startMarkerIndex) + 1;
    const bodyEnd = lineStartOf(updated, endMarkerIndex);
    updated = updated.slice(0, bodyStart) + body + eol + updated.slice(bodyEnd);
  }

  if (updated !== source) {
    if (check) {
      console.log(`out of sync: ${path.relative(root, file)}`);
      stale += 1;
    } else {
      fs.writeFileSync(file, updated);
      console.log(`updated: ${path.relative(root, file)}`);
    }
  }
}

if (check && stale > 0) {
  console.error(`${stale} file(s) out of sync. Run: node scripts/sync-partials.js`);
  process.exit(1);
}
console.log(check ? "all pages in sync." : "done.");
