"use client";

import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

export type Issue = {
  id: string;
  lat: number;
  lng: number;
  type: string;
  status: string;
  area: string;
  description: string;
};

const INDIA_CENTER: [number, number] = [20.5937, 78.9629];
const INDIA_ZOOM = 5;

// Popup me user ka data jaata hai, isliye HTML escape karna zaroori hai (XSS se bachne ke liye)
const escapeHtml = (value: unknown) =>
  String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const statusColor = (status: string) =>
  status === "resolved"
    ? "#64846d"
    : status === "in_progress"
    ? "#C5A880"
    : "#ad665b";

export function MapView({ issues }: { issues: Issue[] }) {
  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<any>(null);
  const markersLayerRef = useRef<any>(null);

  /* ---------------------------------------
   * 1) MAP BANANA (sirf ek baar)
   * --------------------------------------- */
  useEffect(() => {
    let destroyed = false;
    let resizeObserver: ResizeObserver | null = null;

    const setupMap = async () => {
      if (!mapContainerRef.current || mapRef.current) return;

      const L = await import("leaflet");

      if (destroyed || !mapContainerRef.current || mapRef.current) return;

      const map = L.map(mapContainerRef.current, {
        zoomControl: true,
        scrollWheelZoom: true,
      }).setView(INDIA_CENTER, INDIA_ZOOM);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap",
        maxZoom: 19,
      }).addTo(map);

      mapRef.current = map;
      markersLayerRef.current = L.layerGroup().addTo(map);

      // Container ka size badle (screen resize / layout change) to map ko batao
      resizeObserver = new ResizeObserver(() => {
        mapRef.current?.invalidateSize();
      });
      resizeObserver.observe(mapContainerRef.current);

      // Pehli baar render hone ke baad markers dikhane ke liye ek event bhejo
      window.dispatchEvent(new Event("safaisetu:map-ready"));
    };

    setupMap();

    return () => {
      destroyed = true;
      resizeObserver?.disconnect();

      if (mapRef.current) {
        mapRef.current.stop();
        mapRef.current.off();
        mapRef.current.remove();
        mapRef.current = null;
        markersLayerRef.current = null;
      }
    };
  }, []);

  /* ---------------------------------------
   * 2) MARKERS UPDATE KARNA (issues badalne par)
   * --------------------------------------- */
  useEffect(() => {
    let cancelled = false;

    const updateMarkers = async () => {
      if (!mapRef.current || !markersLayerRef.current) return;

      const L = await import("leaflet");
      if (cancelled || !mapRef.current || !markersLayerRef.current) return;

      const map = mapRef.current;
      const layer = markersLayerRef.current;

      layer.clearLayers();

      const points: [number, number][] = [];

      issues.forEach((issue) => {
        const lat = Number(issue.lat);
        const lng = Number(issue.lng);

        if (!Number.isFinite(lat) || !Number.isFinite(lng)) return;

        const color = statusColor(issue.status);

        const icon = L.divIcon({
          className: "",
          html: `<div style="width:18px;height:18px;border-radius:50%;background:${color};border:3px solid #FFFFF0;box-shadow:0 2px 8px #0A193188;"></div>`,
          iconSize: [18, 18],
          iconAnchor: [9, 9],
        });

        const marker = L.marker([lat, lng], { icon });

        marker.bindPopup(`
          <div>
            <b>${escapeHtml(issue.type)}</b><br />
            ${escapeHtml(issue.area || "Reported location")}<br />
            <small>${escapeHtml(issue.status.replace(/_/g, " "))}</small>
          </div>
        `);

        marker.addTo(layer);
        points.push([lat, lng]);
      });

      // Markers hain to unhi par map fit karo, warna poora India dikhao
      if (points.length === 1) {
        map.setView(points[0], 12);
      } else if (points.length > 1) {
        map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 12 });
      } else {
        map.setView(INDIA_CENTER, INDIA_ZOOM);
      }
    };

    updateMarkers();

    // Agar markers map ban'ne se pehle aa gaye the, to map ready hone par dobara chalao
    const onReady = () => updateMarkers();
    window.addEventListener("safaisetu:map-ready", onReady);

    return () => {
      cancelled = true;
      window.removeEventListener("safaisetu:map-ready", onReady);
    };
  }, [issues]);

  /* ---------------------------------------
   * 3) MAP CONTAINER (FIXED HEIGHT)
   * Mobile: 360px, tablet: 440px, desktop: 560px
   * --------------------------------------- */
  return (
    <div
      ref={mapContainerRef}
      className="h-[360px] w-full overflow-hidden rounded-2xl sm:h-[440px] lg:h-[560px]"
    />
  );
}