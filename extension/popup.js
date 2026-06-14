function timeAgo(iso) {
  const s = Math.floor((Date.now() - new Date(iso)) / 1000);
  if (s < 60)   return s + "s ago";
  if (s < 3600) return Math.floor(s / 60) + "m ago";
  if (s < 86400)return Math.floor(s / 3600) + "h ago";
  return Math.floor(s / 86400) + "d ago";
}

const typeColor = { wifi: "#60a5fa", ip: "#fbbf24", gps: "#34d399" };

function renderMain(history) {
  const el = document.getElementById("main-content");
  if (!history || !history.length) {
    el.innerHTML = `<div class="empty">No location data yet.<br>Press "Scan now" to start.</div>`;
    return;
  }

  const cur = history[0];
  const recent = history.slice(1, 6);

  el.innerHTML = `
    <div class="current-card">
      <div class="current-card-header">
        <span>Current location</span>
        <span class="badge">${cur.type.toUpperCase()}</span>
      </div>
      <div class="current-body">
        <div class="location-main">${cur.city || "Unknown"}</div>
        <div class="location-sub">${cur.region || ""}, ${cur.country || ""} · ${timeAgo(cur.timestamp)}</div>
        <div class="meta-grid">
          <div class="meta-item">
            <div class="meta-label">IP address</div>
            <div class="meta-value">${cur.ip || "—"}</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">ISP</div>
            <div class="meta-value">${cur.isp ? cur.isp.substring(0, 22) : "—"}</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Coords</div>
            <div class="meta-value">${cur.lat?.toFixed(4)}, ${cur.lng?.toFixed(4)}</div>
          </div>
          <div class="meta-item">
            <div class="meta-label">Accuracy</div>
            <div class="meta-value">±${cur.accuracy ? (cur.accuracy >= 1000 ? (cur.accuracy/1000).toFixed(1)+"km" : cur.accuracy+"m") : "—"}</div>
          </div>
        </div>
      </div>
    </div>

    ${recent.length ? `
    <div class="history-section">
      <div class="section-label">Recent history</div>
      <div class="history-list">
        ${recent.map(h => `
          <div class="history-item">
            <div class="h-dot" style="background:${typeColor[h.type] || '#64748b'}"></div>
            <div class="h-info">
              <div class="h-city">${h.city || "Unknown"}, ${h.country || ""}</div>
              <div class="h-time">${timeAgo(h.timestamp)} · ${h.isp ? h.isp.substring(0,20) : h.type}</div>
            </div>
            <div class="h-ip">${h.ip || ""}</div>
          </div>
        `).join("")}
      </div>
    </div>` : ""}
  `;
}

function load() {
  chrome.runtime.sendMessage({ action: "getHistory" }, (res) => {
    renderMain(res?.history || []);
  });
}

document.getElementById("btn-scan").addEventListener("click", () => {
  const btn = document.getElementById("btn-scan");
  btn.textContent = "Scanning…";
  btn.disabled = true;
  chrome.runtime.sendMessage({ action: "collectNow" }, () => {
    load();
    btn.textContent = "Scan now";
    btn.disabled = false;
  });
});

document.getElementById("btn-dashboard").addEventListener("click", () => {
  chrome.tabs.create({ url: "http://localhost:3000" });
});

document.getElementById("btn-clear").addEventListener("click", () => {
  if (confirm("Clear all location history?")) {
    chrome.runtime.sendMessage({ action: "clearHistory" }, load);
  }
});

load();
