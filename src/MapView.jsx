import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';

// Bundlers move MapLibre's files around, so tell it where its worker ended up.
maplibregl.setWorkerUrl(workerUrl);

// Regional basemap for the hackathon MVP.
// OpenStreetMap attribution must remain visible.
function buildStyle() {
  return {
    version: 8,
    sources: {
      streets: {
        type: 'raster',
        tiles: [
          'https://tile.openstreetmap.org/{z}/{x}/{y}.png'
        ],
        tileSize: 256,
        attribution:
          '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap contributors</a>',
        maxzoom: 19,
      },
    },
    layers: [
      {
        id: 'street-map',
        type: 'raster',
        source: 'streets',
      },
    ],
  };
}

function makePin(color, title, onClick) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'map-pin';
  el.style.background = color;
  el.title = title || '';
  el.setAttribute('aria-label', title || 'Issue');
  el.addEventListener('click', (e) => {
    e.stopPropagation();
    onClick();
  });
  return el;
}

export default function MapView({ center, zoom, issues, getColor, onSelect, onMapClick, pendingLocation }) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const markersRef = useRef([]);
  const pendingMarkerRef = useRef(null);
  const onMapClickRef = useRef(onMapClick);
  const onSelectRef = useRef(onSelect);

  useEffect(() => {
    onMapClickRef.current = onMapClick;
    onSelectRef.current = onSelect;
  });

  // Create the map once.
  useEffect(() => {
    const map = new maplibregl.Map({
      container: containerRef.current,
      style: buildStyle(),
      center: [center.lng, center.lat],
      zoom,
      maxZoom: 18,
    });
    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-right');
    map.on('click', (e) => {
      onMapClickRef.current?.({ lat: e.lngLat.lat, lng: e.lngLat.lng });
    });
    mapRef.current = map;
    return () => {
      map.remove();
      mapRef.current = null;
    };
    // The map is created once; center and zoom are only the starting view.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Reposition the map when the active city changes.
  useEffect(() => {
    mapRef.current?.flyTo({
      center: [center.lng, center.lat],
      zoom,
      essential: true,
    });
  }, [center.lat, center.lng, zoom]);

  // Draw a pin for every issue.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = issues
      .filter((issue) => Number.isFinite(issue.lat) && Number.isFinite(issue.lng))
      .map((issue) =>
        new maplibregl.Marker({
          element: makePin(getColor(issue.category), issue.title, () => onSelectRef.current?.(issue)),
        })
          .setLngLat([issue.lng, issue.lat])
          .addTo(map)
      );
  }, [issues, getColor]);

  // Show where the new report will go.
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    pendingMarkerRef.current?.remove();
    pendingMarkerRef.current = null;
    if (pendingLocation) {
      pendingMarkerRef.current = new maplibregl.Marker({ color: '#e63946' })
        .setLngLat([pendingLocation.lng, pendingLocation.lat])
        .addTo(map);
    }
  }, [pendingLocation]);

  return <div ref={containerRef} className="map" />;
}
