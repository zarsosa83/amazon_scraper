#!/usr/bin/env node

const fs = require("fs");
const path = require("path");

function escapeCSV(value) {
  const text = String(value ?? "");
  if (text.includes(",") || text.includes('"') || text.includes("\n")) {
    return `"${text.replace(/"/g, '""')}"`;
  }
  return text;
}

function normalizeRows(payload) {
  if (!Array.isArray(payload)) {
    return [];
  }

  // Flyscrape default output: [{ url, data: [...] }, ...]
  if (payload.length > 0 && payload.some((item) => item && Array.isArray(item.data))) {
    return payload.flatMap((item) => (Array.isArray(item.data) ? item.data : []));
  }

  // Already flattened output: [{ asin, ... }, ...]
  return payload;
}

function dedupeByASIN(rows) {
  const seen = new Set();
  const output = [];

  for (const row of rows) {
    if (!row || typeof row !== "object") {
      continue;
    }

    const asin = String(row.asin || "").trim();
    if (!asin || seen.has(asin)) {
      continue;
    }

    seen.add(asin);
    output.push(row);
  }

  return output;
}

function main() {
  const inputPath = process.argv[2] || "amazon-results.json";
  const outputPath = process.argv[3] || "amazon-results.csv";

  const raw = fs.readFileSync(path.resolve(inputPath), "utf8");
  const parsed = JSON.parse(raw);
  const flattened = normalizeRows(parsed);
  const rows = dedupeByASIN(flattened);

  const headers = ["asin", "avg_rating", "price", "review_count", "title"];
  const lines = [headers.join(",")];

  for (const row of rows) {
    lines.push(headers.map((key) => escapeCSV(row[key])).join(","));
  }

  fs.writeFileSync(path.resolve(outputPath), `${lines.join("\n")}\n`, "utf8");

  console.log(
    `Wrote ${rows.length} rows to ${path.resolve(outputPath)} from ${path.resolve(inputPath)}`
  );
}

main();
