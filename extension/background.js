const BACKEND_URL = "http://localhost:3000";
const POLL_INTERVAL_MINUTES = 5;

chrome.runtime.onInstalled.addListener(() => {
  chrome.alarms.create("location-poll", { periodInMinutes: POLL_INTERVAL_MINUTES });
  collectLocation();
});

chrome.alarms.onAlarm.addListener((alarm) => {
  if (alarm.name === "location-poll") collectLocation();
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.action === "collectNow") {
    collectLocation().then(() => sendResponse({ ok: true }));
    return true;
  }
  if (msg.action === "getHistory") {
    chrome.storage.local.get("history", (data) => {
      sendResponse({ history: data.history || [] });
    });
    return true;
  }
  if (msg.action === "clearHistory") {
    chrome.storage.local.set({ history: [] }, () => sendResponse({ ok: true }));
    return true;
  }
});

async function collectLocation() {
  try {
    const ipData = await fetchIPLocation();
    const entry = buildEntry(ipData);
    await saveEntry(entry);
    await pushToBackend(entry);
    checkForNewLocation(entry);
    return entry;
  } catch (err) {
    console.error("Location collection failed:", err);
  }
}

async function fetchIPLocation() {
  const res = await fetch("https://ip-api.com/json/?fields=status,message,country,regionName,city,lat,lon,isp,org,query");
  if (!res.ok) throw new Error("IP API request failed");
  const data = await res.json();
  if (data.status !== "success") throw new Error(data.message || "IP API error");
  return data;
}

function buildEntry(ipData) {
  return {
    id: Date.now().toString(),
    timestamp: new Date().toISOString(),
    type: "ip",
    ip: ipData.query,
    isp: ipData.isp,
    org: ipData.org,
    lat: ipData.lat,
    lng: ipData.lon,
    city: ipData.city,
    region: ipData.regionName,
    country: ipData.country,
    accuracy: 5000,
    label: `${ipData.city}, ${ipData.regionName}`
  };
}

async function saveEntry(entry) {
  return new Promise((resolve) => {
    chrome.storage.local.get("history", (data) => {
      const history = data.history || [];
      history.unshift(entry);
      const trimmed = history.slice(0, 500);
      chrome.storage.local.set({ history: trimmed, lastEntry: entry }, resolve);
    });
  });
}

async function pushToBackend(entry) {
  try {
    await fetch(`${BACKEND_URL}/api/locations`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(entry)
    });
  } catch {
    // Backend offline - data already saved locally
  }
}

async function checkForNewLocation(entry) {
  return new Promise((resolve) => {
    chrome.storage.local.get("lastKnownCity", (data) => {
      const prev = data.lastKnownCity;
      if (prev && prev !== entry.city) {
        chrome.notifications.create({
          type: "basic",
          iconUrl: "icons/icon48.png",
          title: "New location detected",
          message: `Now in ${entry.city}, ${entry.region} via ${entry.isp}`
        });
      }
      chrome.storage.local.set({ lastKnownCity: entry.city }, resolve);
    });
  });
}
