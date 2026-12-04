import React, { useEffect, useRef, useState } from 'react';
import L from 'leaflet';
import { Crosshair, MapPin } from 'lucide-react';
import { useLanguage } from '../contexts/LanguageContext';

interface LeafletPinMapProps {
  lat: number;
  lng: number;
  onChange: (lat: number, lng: number) => void;
}

const greenPinIcon = L.divIcon({
  className: 'custom-sabzi-pin',
  html: `<div style="width:32px;height:32px;display:flex;align-items:center;justify-content:center;transform:translate(-16px,-32px);">
    <svg width="32" height="32" viewBox="0 0 24 24" fill="#15803d" stroke="#ffffff" stroke-width="2">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
      <circle cx="12" cy="10" r="3" fill="#ffffff"/>
    </svg>
  </div>`,
  iconSize: [32, 32],
  iconAnchor: [16, 32],
});

export const LeafletPinMap: React.FC<LeafletPinMapProps> = ({ lat, lng, onChange }) => {
  const { t, lang } = useLanguage();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const [locating, setLocating] = useState(false);
  const [geoError, setGeoError] = useState<string | null>(null);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = L.map(containerRef.current, {
      center: [lat, lng],
      zoom: 15,
      zoomControl: true,
    });

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap',
      maxZoom: 19,
    }).addTo(map);

    const marker = L.marker([lat, lng], {
      draggable: true,
      icon: greenPinIcon,
    }).addTo(map);

    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      onChange(Number(pos.lat.toFixed(6)), Number(pos.lng.toFixed(6)));
    });

    map.on('click', (e: L.LeafletMouseEvent) => {
      marker.setLatLng(e.latlng);
      onChange(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    });

    mapRef.current = map;
    markerRef.current = marker;

    return () => {
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // Initialize map once; external lat/lng updates handled in second effect
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (mapRef.current && markerRef.current) {
      const cur = markerRef.current.getLatLng();
      if (Math.abs(cur.lat - lat) > 0.00001 || Math.abs(cur.lng - lng) > 0.00001) {
        markerRef.current.setLatLng([lat, lng]);
        mapRef.current.panTo([lat, lng]);
      }
    }
  }, [lat, lng]);

  const handleUseCurrentLocation = () => {
    setGeoError(null);
    if (!navigator.geolocation) {
      setGeoError(lang === 'ur' ? 'آپ کے براؤزر میں GPS دستیاب نہیں۔' : 'Geolocation is not supported in this browser.');
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const nextLat = Number(pos.coords.latitude.toFixed(6));
        const nextLng = Number(pos.coords.longitude.toFixed(6));
        onChange(nextLat, nextLng);
        if (mapRef.current) {
          mapRef.current.setView([nextLat, nextLng], 17);
        }
        setLocating(false);
      },
      () => {
        setGeoError(
          lang === 'ur'
            ? 'لوکیشن کی اجازت نہیں ملی۔ براہِ کرم نقشے پر پن خود سیٹ کریں۔'
            : 'Location permission denied. Please drag the pin on the map.'
        );
        setLocating(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  return (
    <div className="space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label className="text-sm font-semibold text-[#1A201C] flex items-center gap-1.5">
          <MapPin className="w-4 h-4 text-[#15803d]" />
          <span>{t.pinLocation}</span>
        </label>
        <button
          type="button"
          onClick={handleUseCurrentLocation}
          disabled={locating}
          className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 border border-emerald-200 px-3 py-2 text-xs font-semibold text-[#15803d] hover:bg-emerald-100 transition disabled:opacity-60 min-h-[40px]"
        >
          <Crosshair className="w-4 h-4" />
          <span>{locating ? t.locating : t.useCurrentLocation}</span>
        </button>
      </div>

      <div
        ref={containerRef}
        className="w-full h-48 rounded-2xl border border-stone-200 overflow-hidden bg-stone-100"
      />

      <div className="flex items-center justify-between text-xs text-[#5C665F]">
        <span>{t.dragPinHint}</span>
        <span className="font-mono tabular-nums">
          {lat.toFixed(4)}, {lng.toFixed(4)}
        </span>
      </div>
      {geoError && <p className="text-xs text-red-600">{geoError}</p>}
    </div>
  );
};
