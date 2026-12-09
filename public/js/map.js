// Map view (Leaflet + OpenStreetMap tiles), loaded only when someone opens the map.
import { esc, travelText } from "./core.js";

let loading = null;
function loadLeaflet() {
  if (window.L) return Promise.resolve(window.L);
  if (loading) return loading;
  loading = new Promise((resolve, reject) => {
    const css = document.createElement("link");
    css.rel = "stylesheet";
    css.href = "/vendor/leaflet/leaflet.css";
    document.head.appendChild(css);
    const js = document.createElement("script");
    js.src = "/vendor/leaflet/leaflet.js";
    js.onload = () => resolve(window.L);
    js.onerror = () => {
      loading = null;
      reject(new Error("Couldn't load the map."));
    };
    document.head.appendChild(js);
  });
  return loading;
}

let map = null;
let layer = null;

export async function renderMap(el, loc, places) {
  const L = await loadLeaflet();
  if (!el.isConnected) return;
  if (map && map.getContainer() !== el) {
    map.remove();
    map = null;
  }
  if (!map) {
    map = L.map(el, { zoomControl: true }).setView([loc.lat, loc.lon], 14);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
  }
  if (layer) layer.remove();
  layer = L.layerGroup().addTo(map);

  L.circleMarker([loc.lat, loc.lon], { radius: 8, color: "#fff", weight: 3, fillColor: "#3b82f6", fillOpacity: 1 })
    .bindTooltip("You")
    .addTo(layer);

  const bounds = [[loc.lat, loc.lon]];
  for (const p of places.slice(0, 200)) {
    const color = p.hours.open === true ? (p.hours.closingSoon ? "#f2b84b" : "#4cc38a") : p.hours.open === false ? "#f0645a" : "#a69e98";
    L.circleMarker([p.lat, p.lon], { radius: 7, color: "#141118", weight: 2, fillColor: color, fillOpacity: 0.95 })
      .bindPopup(
        `<strong>${esc(p.name)}</strong><br>${esc(p.hours.label)}<br>${p.distance.toFixed(1)} mi · ${travelText(p)}<br>
         <a href="#/place/${esc(p.id)}">Menu & details →</a>`
      )
      .addTo(layer);
    bounds.push([p.lat, p.lon]);
  }
  if (bounds.length > 1) map.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
  setTimeout(() => map && map.invalidateSize(), 50);
}

export function destroyMap() {
  if (map) {
    map.remove();
    map = null;
    layer = null;
  }
}
