import { useEffect, useRef } from 'react';

/**
 * To'yxona joylashuvi — OpenStreetMap + Leaflet. Yandex/Google'ga bog'liq emas (ba'zi
 * tarmoqlarda ular ochilmaydi), API kaliti ham kerak emas. Leaflet faqat xarita ko'ringanda
 * alohida bo'lak bo'lib yuklanadi — bosh sahifa og'irlashmaydi.
 */

const PIN_SVG = `
<svg viewBox="0 0 40 52" width="40" height="52" aria-hidden="true">
  <defs>
    <linearGradient id="hall-pin" x1="0" x2="1" y1="0" y2="1">
      <stop offset="0" stop-color="#ead39a"/>
      <stop offset="0.55" stop-color="#c9a24b"/>
      <stop offset="1" stop-color="#9c7a2e"/>
    </linearGradient>
  </defs>
  <path d="M20 51C20 51 3 31.5 3 19a17 17 0 0 1 34 0c0 12.5-17 32-17 32z" fill="url(#hall-pin)" stroke="#0a3328" stroke-opacity=".55" stroke-width="1.5"/>
  <circle cx="20" cy="19" r="6.5" fill="#0f4c3a"/>
  <circle cx="20" cy="19" r="2.6" fill="#ead39a"/>
</svg>`;

const escapeHtml = (text: string) =>
  text.replace(
    /[&<>"']/g,
    (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch]!,
  );

export function HallMap({
  lat,
  lng,
  name,
  address,
  directions,
  directionsLabel,
  onReady,
}: {
  lat: number;
  lng: number;
  name: string;
  address: string;
  directions: string;
  directionsLabel: string;
  onReady: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const readyRef = useRef(onReady);
  readyRef.current = onReady;

  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    void Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]).then(([mod]) => {
      const L = mod.default;
      if (disposed || !ref.current) return;
      const touch = window.matchMedia('(pointer: coarse)').matches;
      const map = L.map(ref.current, {
        center: [lat, lng],
        zoom: 16,
        // Sahifani aylantirayotganda xarita "ushlab qolmasin": g'ildirak bilan zoom yo'q,
        // telefonda bir barmoq bilan surish o'chiq (+/- tugmalari va ikki barmoq bor).
        scrollWheelZoom: false,
        dragging: !touch,
        attributionControl: true,
      });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      })
        .once('load', () => readyRef.current())
        .addTo(map);

      const icon = L.divIcon({
        html: PIN_SVG,
        className: 'hall-pin',
        iconSize: [40, 52],
        iconAnchor: [20, 51],
        popupAnchor: [0, -46],
      });
      const popup = [
        `<strong class="hall-pop-name">${escapeHtml(name)}</strong>`,
        address ? `<span class="hall-pop-address">${escapeHtml(address)}</span>` : '',
        directions
          ? `<a class="hall-pop-link" href="${escapeHtml(directions)}" target="_blank" rel="noopener noreferrer">${escapeHtml(directionsLabel)} →</a>`
          : '',
      ].join('');
      L.marker([lat, lng], { icon, keyboard: true, title: name })
        .addTo(map)
        .bindPopup(popup, { closeButton: false, className: 'hall-pop' });

      cleanup = () => map.remove();
    });
    return () => {
      disposed = true;
      cleanup();
    };
  }, [lat, lng, name, address, directions, directionsLabel]);

  return <div ref={ref} className="absolute inset-0 z-0" />;
}
