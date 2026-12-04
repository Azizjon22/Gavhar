import type * as Leaflet from 'leaflet';
import type { LeafletMouseEvent, Map as LeafletMap, Marker } from 'leaflet';
import { Crosshair, Loader2, MapPin, Search, X } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import type { GeoPoint } from '../api/website.api';

/**
 * To'yxona joyini xaritadan tanlash: xaritaga bosish (yoki pinni surish), manzil bo'yicha
 * qidirish (OpenStreetMap Nominatim) yoki "Hozir turgan joyim". Saytda pin aynan shu nuqtaga
 * tushadi. Yandex/Google'ga bog'liq emas, API kaliti kerak emas.
 */

/** Toshkent markazi — nuqta hali qo'yilmagan bo'lsa xarita shu yerdan ochiladi. */
const TASHKENT: [number, number] = [41.3111, 69.2797];

const PIN_SVG = `
<svg viewBox="0 0 40 52" width="40" height="52" aria-hidden="true">
  <path d="M20 51C20 51 3 31.5 3 19a17 17 0 0 1 34 0c0 12.5-17 32-17 32z" fill="#c9a24b" stroke="#0a3328" stroke-opacity=".55" stroke-width="1.5"/>
  <circle cx="20" cy="19" r="6.5" fill="#0f4c3a"/>
  <circle cx="20" cy="19" r="2.6" fill="#ead39a"/>
</svg>`;

const round = (value: number) => Math.round(value * 1e6) / 1e6;

/** "41.31, 69.24" ko'rinishidagi matndan nuqta (Yandex "Координаты" nusxasi ham shunday). */
function parsePoint(text: string): GeoPoint | null {
  const match = text.trim().match(/^(-?\d{1,2}(?:\.\d+)?)\s*[,;\s]\s*(-?\d{1,3}(?:\.\d+)?)$/);
  if (!match) return null;
  const lat = Number(match[1]);
  const lng = Number(match[2]);
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat: round(lat), lng: round(lng) };
}

interface SearchHit {
  lat: string;
  lon: string;
  display_name: string;
}

export function LocationPicker({
  value,
  onChange,
}: {
  value: GeoPoint | null;
  onChange: (value: GeoPoint | null) => void;
}) {
  const { t, i18n } = useTranslation();
  const box = useRef<HTMLDivElement>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const markerRef = useRef<Marker | null>(null);
  const leafletRef = useRef<typeof Leaflet | null>(null);
  const changeRef = useRef(onChange);
  changeRef.current = onChange;
  const [ready, setReady] = useState(false);
  const [query, setQuery] = useState('');
  const [searching, setSearching] = useState(false);
  const [locating, setLocating] = useState(false);

  // Xarita bir marta yaratiladi; Leaflet alohida bo'lak bo'lib yuklanadi.
  useEffect(() => {
    let disposed = false;
    void Promise.all([import('leaflet'), import('leaflet/dist/leaflet.css')]).then(([mod]) => {
      const L = mod.default;
      if (disposed || !box.current) return;
      leafletRef.current = L;
      const map = L.map(box.current, { center: TASHKENT, zoom: 12, scrollWheelZoom: true });
      L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
        maxZoom: 19,
        attribution: '&copy; OpenStreetMap',
      }).addTo(map);
      map.on('click', (event: LeafletMouseEvent) =>
        changeRef.current({ lat: round(event.latlng.lat), lng: round(event.latlng.lng) }),
      );
      mapRef.current = map;
      setReady(true);
    });
    return () => {
      disposed = true;
      mapRef.current?.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
  }, []);

  // Pin qiymatga ergashadi (bosish, qidiruv, koordinata kiritish, "Bekor qilish").
  useEffect(() => {
    const L = leafletRef.current;
    const map = mapRef.current;
    if (!ready || !L || !map) return;
    if (!value) {
      markerRef.current?.remove();
      markerRef.current = null;
      return;
    }
    if (!markerRef.current) {
      const icon = L.divIcon({
        html: PIN_SVG,
        className: 'location-picker-pin',
        iconSize: [40, 52],
        iconAnchor: [20, 51],
      });
      const marker = L.marker([value.lat, value.lng], { icon, draggable: true }).addTo(map);
      marker.on('dragend', () => {
        const { lat, lng } = marker.getLatLng();
        changeRef.current({ lat: round(lat), lng: round(lng) });
      });
      markerRef.current = marker;
      map.setView([value.lat, value.lng], Math.max(map.getZoom(), 16));
    } else {
      markerRef.current.setLatLng([value.lat, value.lng]);
    }
  }, [ready, value]);

  const flyTo = (point: GeoPoint) => {
    mapRef.current?.flyTo([point.lat, point.lng], 17, { duration: 0.8 });
  };

  const search = async () => {
    const text = query.trim();
    if (!text) return;
    const typed = parsePoint(text);
    if (typed) {
      onChange(typed);
      flyTo(typed);
      return;
    }
    setSearching(true);
    try {
      const url = new URL('https://nominatim.openstreetmap.org/search');
      url.search = new URLSearchParams({
        q: text,
        format: 'json',
        limit: '1',
        countrycodes: 'uz',
        'accept-language': i18n.language === 'ru' ? 'ru' : 'uz,ru',
      }).toString();
      const response = await fetch(url);
      const hits = (await response.json()) as SearchHit[];
      const hit = hits[0];
      if (!hit) {
        toast.error(t('website.contact.location.notFound'));
        return;
      }
      // Qidiruv faqat xaritani o'sha joyga olib boradi — pinni admin o'zi aniq qo'yadi.
      mapRef.current?.flyTo([Number(hit.lat), Number(hit.lon)], 17, { duration: 0.8 });
      toast.info(t('website.contact.location.clickToPlace'));
    } catch {
      toast.error(t('website.contact.location.searchFailed'));
    } finally {
      setSearching(false);
    }
  };

  const locate = () => {
    if (!navigator.geolocation) {
      toast.error(t('website.contact.location.geoFailed'));
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (position) => {
        setLocating(false);
        const point = {
          lat: round(position.coords.latitude),
          lng: round(position.coords.longitude),
        };
        onChange(point);
        flyTo(point);
      },
      () => {
        setLocating(false);
        toast.error(t('website.contact.location.geoFailed'));
      },
      { enableHighAccuracy: true, timeout: 15_000 },
    );
  };

  return (
    <div className="grid gap-2">
      <Label>{t('website.contact.location.title')}</Label>
      <p className="text-xs text-muted-foreground">{t('website.contact.location.hint')}</p>

      <form
        className="flex flex-col gap-2 sm:flex-row"
        onSubmit={(event) => {
          event.preventDefault();
          void search();
        }}
      >
        <Input
          value={query}
          maxLength={200}
          placeholder={t('website.contact.location.searchPlaceholder')}
          onChange={(event) => setQuery(event.target.value)}
          className="sm:flex-1"
        />
        <div className="flex gap-2">
          <Button type="submit" variant="outline" disabled={searching} className="flex-1">
            {searching ? <Loader2 className="animate-spin" /> : <Search />}
            {t('website.contact.location.search')}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={locating}
            onClick={locate}
            className="flex-1"
          >
            {locating ? <Loader2 className="animate-spin" /> : <Crosshair />}
            {t('website.contact.location.myPlace')}
          </Button>
        </div>
      </form>

      <div className="relative isolate h-80 overflow-hidden rounded-xl border bg-muted sm:h-96">
        <div ref={box} className="absolute inset-0 z-0" />
        {!ready && (
          <div className="absolute inset-0 grid place-items-center text-muted-foreground">
            <Loader2 className="size-6 animate-spin" />
          </div>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-2 text-sm">
        <MapPin className="size-4 text-primary" />
        {value ? (
          <>
            <span className="font-medium tabular-nums">
              {value.lat.toFixed(6)}, {value.lng.toFixed(6)}
            </span>
            <Button type="button" variant="ghost" size="sm" onClick={() => onChange(null)}>
              <X />
              {t('website.contact.location.clear')}
            </Button>
          </>
        ) : (
          <span className="text-muted-foreground">{t('website.contact.location.empty')}</span>
        )}
      </div>
    </div>
  );
}
