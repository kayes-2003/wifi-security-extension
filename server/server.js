const http = require("http");
const fs   = require("fs");
const path = require("path");
const PORT = 3000;
const DB   = path.join(__dirname, "locations.json");

function loadDB() {
  try { return JSON.parse(fs.readFileSync(DB, "utf8")); }
  catch { return []; }
}

function saveDB(data) {
  fs.writeFileSync(DB, JSON.stringify(data, null, 2));
}

function cors(res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
}

function json(res, data, code = 200) {
  cors(res);
  res.writeHead(code, { "Content-Type": "application/json" });
  res.end(JSON.stringify(data));
}

function serveFile(res, filePath, contentType) {
  fs.readFile(filePath, (err, data) => {
    if (err) { res.writeHead(404); res.end("Not found"); return; }
    res.writeHead(200, { "Content-Type": contentType });
    res.end(data);
  });
}

const server = http.createServer((req, res) => {
  const url  = new URL(req.url, `http://localhost:${PORT}`);
  const pth  = url.pathname;

  if (req.method === "OPTIONS") { cors(res); res.writeHead(204); res.end(); return; }

  // --- API routes ---
  if (pth === "/api/locations" && req.method === "GET") {
    const all    = loadDB();
    const limit  = parseInt(url.searchParams.get("limit") || "200");
    const type   = url.searchParams.get("type");
    const since  = url.searchParams.get("since");
    let rows = all;
    if (type)  rows = rows.filter(r => r.type === type);
    if (since) rows = rows.filter(r => new Date(r.timestamp) >= new Date(since));
    return json(res, rows.slice(0, limit));
  }

  if (pth === "/api/locations" && req.method === "POST") {
    let body = "";
    req.on("data", c => body += c);
    req.on("end", () => {
      try {
        const entry = JSON.parse(body);
        if (!entry.lat || !entry.lng) return json(res, { error: "lat/lng required" }, 400);
        entry.id = entry.id || Date.now().toString();
        const all = loadDB();
        all.unshift(entry);
        saveDB(all.slice(0, 2000));
        return json(res, { ok: true, id: entry.id }, 201);
      } catch { return json(res, { error: "Invalid JSON" }, 400); }
    });
    return;
  }

  if (pth === "/api/locations" && req.method === "DELETE") {
    saveDB([]);
    return json(res, { ok: true });
  }

  if (pth === "/api/stats" && req.method === "GET") {
    const all = loadDB();
    const cities = [...new Set(all.map(r => r.city).filter(Boolean))];
    const countries = [...new Set(all.map(r => r.country).filter(Boolean))];
    const last = all[0];
    return json(res, {
      total: all.length,
      cities: cities.length,
      countries: countries.length,
      lastSeen: last?.timestamp,
      lastCity: last?.city,
      lastIP: last?.ip
    });
  }

  // --- Dashboard ---
  if (pth === "/" || pth === "/index.html") {
    return serveFile(res, path.join(__dirname, "../dashboard/index.html"), "text/html");
  }

  res.writeHead(404); res.end("Not found");
});

server.listen(PORT, () => {
  console.log(`\n✅  WiFi Location Tracker backend running`);
  console.log(`    Dashboard → http://localhost:${PORT}`);
  console.log(`    API       → http://localhost:${PORT}/api/locations\n`);
});
