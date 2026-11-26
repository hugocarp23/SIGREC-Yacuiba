import React, { useEffect, useRef } from 'react';
import L from 'leaflet';
import { MapPin, Navigation } from 'lucide-react';

interface LocationPickerMapProps {
  lat: number;
  lon: number;
  onChange: (newLat: number, newLon: number) => void;
  height?: string;
  pointName?: string;
}

export const LocationPickerMap: React.FC<LocationPickerMapProps> = ({
  lat,
  lon,
  onChange,
  height = '280px',
  pointName = 'Punto de Recolección',
}) => {
  const mapContainerRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const isInternalUpdateRef = useRef<boolean>(false);

  // Inicializar mapa y marcador
  useEffect(() => {
    if (!mapContainerRef.current) return;

    const initialLat = typeof lat === 'number' && !isNaN(lat) ? lat : -21.9615;
    const initialLon = typeof lon === 'number' && !isNaN(lon) ? lon : -63.6784;

    const map = L.map(mapContainerRef.current, {
      center: [initialLat, initialLon],
      zoom: 15,
      zoomControl: true,
    });

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap | SIGREC Yacuiba',
      maxZoom: 19,
    }).addTo(map);

    // Icono llamativo y arrastrable
    const pinIcon = L.divIcon({
      className: 'custom-location-picker-marker',
      html: `
        <div style="position: relative; width: 36px; height: 36px; display: flex; align-items: center; justify-content: center;">
          <div style="
            width: 32px; height: 32px;
            background: linear-gradient(135deg, #10b981 0%, #059669 100%);
            border: 2.5px solid #ffffff;
            border-radius: 50% 50% 50% 0;
            transform: rotate(-45deg);
            box-shadow: 0 4px 12px rgba(16, 185, 129, 0.6);
            display: flex; align-items: center; justify-content: center;
          ">
            <span style="transform: rotate(45deg); color: white; font-size: 13px; font-weight: bold;">📍</span>
          </div>
        </div>
      `,
      iconSize: [36, 36],
      iconAnchor: [18, 32],
    });

    const marker = L.marker([initialLat, initialLon], {
      draggable: true,
      icon: pinIcon,
    }).addTo(map);

    marker.bindPopup(`
      <div style="font-family: inherit; color: #0f172a; font-size: 11px;">
        <b>${pointName}</b><br/>
        <span>Arrastra este marcador o haz clic en el mapa para reubicarlo.</span>
      </div>
    `);

    // Evento: Arrastrar el marcador (dragend)
    marker.on('dragend', () => {
      const pos = marker.getLatLng();
      const newLat = Number(pos.lat.toFixed(6));
      const newLon = Number(pos.lng.toFixed(6));
      isInternalUpdateRef.current = true;
      onChange(newLat, newLon);
    });

    // Evento: Clic en el mapa para reubicar
    map.on('click', (e: L.LeafletMouseEvent) => {
      const newLat = Number(e.latlng.lat.toFixed(6));
      const newLon = Number(e.latlng.lng.toFixed(6));
      marker.setLatLng([newLat, newLon]);
      isInternalUpdateRef.current = true;
      onChange(newLat, newLon);
    });

    mapInstanceRef.current = map;
    markerRef.current = marker;

    // Forzar recálculo de dimensiones una vez montado el modal
    const resizeTimer = setTimeout(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    }, 250);

    return () => {
      clearTimeout(resizeTimer);
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Sincronizar posición del marcador cuando cambian las props de latitud/longitud
  useEffect(() => {
    if (isInternalUpdateRef.current) {
      isInternalUpdateRef.current = false;
      return;
    }

    if (
      mapInstanceRef.current &&
      markerRef.current &&
      typeof lat === 'number' &&
      typeof lon === 'number' &&
      !isNaN(lat) &&
      !isNaN(lon) &&
      lat >= -90 &&
      lat <= 90 &&
      lon >= -180 &&
      lon <= 180
    ) {
      const currentPos = markerRef.current.getLatLng();
      if (
        Math.abs(currentPos.lat - lat) > 0.000001 ||
        Math.abs(currentPos.lng - lon) > 0.000001
      ) {
        markerRef.current.setLatLng([lat, lon]);
        mapInstanceRef.current.panTo([lat, lon], { animate: true, duration: 0.3 });
      }
    }
  }, [lat, lon]);

  const handleCenterOnYacuiba = () => {
    if (mapInstanceRef.current && markerRef.current) {
      const defaultLat = -21.9615;
      const defaultLon = -63.6784;
      markerRef.current.setLatLng([defaultLat, defaultLon]);
      mapInstanceRef.current.setView([defaultLat, defaultLon], 15);
      onChange(defaultLat, defaultLon);
    }
  };

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between text-[11px] text-slate-400">
        <span className="flex items-center gap-1.5 font-medium text-emerald-400">
          <MapPin className="w-3.5 h-3.5" />
          Ubicación en el Mapa Interactivo
        </span>
        <button
          type="button"
          onClick={handleCenterOnYacuiba}
          className="text-slate-400 hover:text-white flex items-center gap-1 hover:underline text-[10px]"
          title="Centrar en el centro de Yacuiba"
        >
          <Navigation className="w-3 h-3 text-emerald-400" />
          Centrar Yacuiba
        </button>
      </div>

      <div
        className="relative w-full rounded-xl overflow-hidden border border-slate-700 shadow-inner bg-slate-950"
        style={{ height }}
      >
        <div ref={mapContainerRef} className="w-full h-full z-10" />

        {/* Indicación flotante requerida */}
        <div className="absolute bottom-2 left-2 right-2 z-20 pointer-events-none flex justify-center">
          <div className="bg-slate-900/90 backdrop-blur-md px-3 py-1 rounded-lg border border-slate-700/80 text-[10px] text-slate-300 shadow-lg text-center">
            📍 Haz clic en el mapa o arrastra el marcador para cambiar la ubicación
          </div>
        </div>
      </div>
    </div>
  );
};
