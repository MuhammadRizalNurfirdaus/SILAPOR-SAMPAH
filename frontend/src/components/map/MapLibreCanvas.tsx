'use client';

import { useEffect, useRef } from 'react';
import * as maplibregl from 'maplibre-gl';
import 'maplibre-gl/dist/maplibre-gl.css';

if (typeof window !== 'undefined') {
  maplibregl.setWorkerUrl('/maplibre-gl-worker.mjs');
}

export interface MapMarkerItem {
  id: string;
  lat: number;
  lng: number;
  title: string;
  subtitle: string;
  color?: string;
  metaLines?: string[];
}

export interface MapLineItem {
  id: string;
  color: string;
  /** [lat, lng][] */
  coordinates: [number, number][];
}

export interface MapCircleItem {
  id: string;
  lat: number;
  lng: number;
  color: string;
  popupTitle: string;
  popupText: string;
}

interface MapLibreCanvasProps {
  center: [number, number]; // [lat, lng]
  zoom?: number;
  markers: MapMarkerItem[];
  lines?: MapLineItem[];
  circles?: MapCircleItem[];
  followedId?: string | null;
  onMarkerClick?: (id: string) => void;
  onTileError?: (hasError: boolean) => void;
  reloadKey?: number;
}

const OPENFREEMAP_STYLE = 'https://tiles.openfreemap.org/styles/liberty';

const OSM_FALLBACK_STYLE: maplibregl.StyleSpecification = {
  version: 8,
  sources: {
    osm: {
      type: 'raster',
      tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
      tileSize: 256,
      attribution: '&copy; OpenStreetMap contributors',
    },
  },
  layers: [
    {
      id: 'osm-tiles',
      type: 'raster',
      source: 'osm',
      minzoom: 0,
      maxzoom: 19,
    },
  ],
};

function createTruckPinElement(color = '#15803D') {
  const el = document.createElement('button');
  el.type = 'button';
  el.setAttribute('aria-label', 'Lokasi armada');
  el.style.cssText =
    `background-color:${color};color:white;border-radius:9999px;width:44px;height:44px;display:flex;align-items:center;justify-content:center;border:2px solid white;box-shadow:0 2px 6px rgba(0,0,0,0.25);cursor:pointer;`;
  el.innerHTML = `<svg style="width:20px;height:20px;pointer-events:none" fill="none" stroke="currentColor" viewBox="0 0 24 24">
    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 17a2 2 0 11-4 0 2 2 0 014 0zM19 17a2 2 0 11-4 0 2 2 0 014 0z" />
    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M13 16V6a1 1 0 00-1-1H4a1 1 0 00-1 1v10a1 1 0 001 1h1m8-1a1 1 0 01-1 1H9m4-1V8a1 1 0 011-1h2.586a1 1 0 01.707.293l3.414 3.414a1 1 0 01.293.707V16a1 1 0 01-1 1h-1m-6-1a1 1 0 001 1h2" />
  </svg>`;
  return el;
}

function createPopupContent(title: string, subtitle: string, metaLines: string[] = []) {
  const wrap = document.createElement('div');
  wrap.className = 'space-y-1 p-1 pr-6 text-xs [overflow-wrap:anywhere]';
  const titleEl = document.createElement('div');
  titleEl.className = 'font-mono font-bold text-sm text-gray-900';
  titleEl.textContent = title;
  wrap.appendChild(titleEl);

  if (subtitle) {
    const subEl = document.createElement('div');
    subEl.className = 'text-xs text-gray-600';
    subEl.textContent = subtitle;
    wrap.appendChild(subEl);
  }

  for (const line of metaLines) {
    const lineEl = document.createElement('div');
    lineEl.className = 'text-[11px] text-gray-500';
    lineEl.textContent = line;
    wrap.appendChild(lineEl);
  }
  return wrap;
}

export function MapLibreCanvas({
  center,
  zoom = 12,
  markers,
  lines = [],
  circles = [],
  followedId = null,
  onMarkerClick,
  onTileError,
  reloadKey = 0,
}: MapLibreCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<Map<string, maplibregl.Marker>>(new Map());
  const prevFollowedIdRef = useRef<string | null>(null);
  const latestDataRef = useRef({ lines, circles });
  const onMarkerClickRef = useRef(onMarkerClick);
  const onTileErrorRef = useRef(onTileError);

  useEffect(() => {
    latestDataRef.current = { lines, circles };
    onMarkerClickRef.current = onMarkerClick;
    onTileErrorRef.current = onTileError;
  });

  const syncGeoJsonLayers = (map: maplibregl.Map) => {
    const { lines: curLines, circles: curCircles } = latestDataRef.current;

    const lineFeatures: GeoJSON.Feature<GeoJSON.LineString>[] = curLines
      .filter((l) => l.coordinates.length > 1)
      .map((l) => ({
        type: 'Feature',
        properties: { id: l.id, color: l.color },
        geometry: {
          type: 'LineString',
          coordinates: l.coordinates.map(([lat, lng]) => [lng, lat]),
        },
      }));

    const circleFeatures: GeoJSON.Feature<GeoJSON.Point>[] = curCircles.map((c) => ({
      type: 'Feature',
      properties: {
        id: c.id,
        color: c.color,
        popupTitle: c.popupTitle,
        popupText: c.popupText,
      },
      geometry: {
        type: 'Point',
        coordinates: [c.lng, c.lat],
      },
    }));

    const lineSource = map.getSource('silapor-lines') as maplibregl.GeoJSONSource | undefined;
    if (lineSource) {
      lineSource.setData({ type: 'FeatureCollection', features: lineFeatures });
    } else {
      map.addSource('silapor-lines', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: lineFeatures },
      });
      map.addLayer({
        id: 'silapor-lines-layer',
        type: 'line',
        source: 'silapor-lines',
        layout: { 'line-join': 'round', 'line-cap': 'round' },
        paint: {
          'line-color': ['get', 'color'],
          'line-width': 4,
          'line-opacity': 0.8,
        },
      });
    }

    const circleSource = map.getSource('silapor-circles') as maplibregl.GeoJSONSource | undefined;
    if (circleSource) {
      circleSource.setData({ type: 'FeatureCollection', features: circleFeatures });
    } else {
      map.addSource('silapor-circles', {
        type: 'geojson',
        data: { type: 'FeatureCollection', features: circleFeatures },
      });
      map.addLayer({
        id: 'silapor-circles-layer',
        type: 'circle',
        source: 'silapor-circles',
        paint: {
          'circle-radius': 5,
          'circle-color': '#ffffff',
          'circle-stroke-color': ['get', 'color'],
          'circle-stroke-width': 2.5,
        },
      });
      map.on('click', 'silapor-circles-layer', (e: maplibregl.MapLayerMouseEvent) => {
        const feat = e.features?.[0];
        if (!feat || feat.geometry.type !== 'Point') return;
        const coords = feat.geometry.coordinates as [number, number];
        const title = String(feat.properties?.popupTitle || '');
        const text = String(feat.properties?.popupText || '');
        new maplibregl.Popup({ offset: 10 })
          .setLngLat(coords)
          .setDOMContent(createPopupContent(title, text))
          .addTo(map);
      });
      map.on('mouseenter', 'silapor-circles-layer', () => {
        map.getCanvas().style.cursor = 'pointer';
      });
      map.on('mouseleave', 'silapor-circles-layer', () => {
        map.getCanvas().style.cursor = '';
      });
    }
  };

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let fellBackToOsm = false;
    const map = new maplibregl.Map({
      container,
      style: OPENFREEMAP_STYLE,
      center: [center[1], center[0]],
      zoom,
      scrollZoom: false,
      attributionControl: { compact: true },
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'top-left');
    mapRef.current = map;

    map.on('styleimagemissing', (e: maplibregl.MapStyleImageMissingEvent) => {
      if (!map.hasImage(e.id)) {
        map.addImage(e.id, { width: 1, height: 1, data: new Uint8Array(4) });
      }
    });

    map.on('load', () => {
      onTileErrorRef.current?.(false);
      syncGeoJsonLayers(map);
    });

    map.on('style.load', () => {
      syncGeoJsonLayers(map);
    });

    map.on('error', () => {
      if (!fellBackToOsm) {
        fellBackToOsm = true;
        map.setStyle(OSM_FALLBACK_STYLE);
      } else {
        onTileErrorRef.current?.(true);
      }
    });

    const resizeObserver = new ResizeObserver(() => {
      map.resize();
    });
    resizeObserver.observe(container);

    const existingMarkers = markersRef.current;
    return () => {
      resizeObserver.disconnect();
      for (const marker of existingMarkers.values()) {
        marker.remove();
      }
      existingMarkers.clear();
      map.remove();
      mapRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  // Sinkronkan layer GeoJSON saat rute/titik berubah
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !map.isStyleLoaded()) return;
    syncGeoJsonLayers(map);
  }, [lines, circles]);

  // Sinkronkan marker armada
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;

    const currentIds = new Set(markers.map((m) => m.id));
    for (const [id, marker] of markersRef.current.entries()) {
      if (!currentIds.has(id)) {
        marker.remove();
        markersRef.current.delete(id);
      }
    }

    for (const item of markers) {
      const popupDom = createPopupContent(item.title, item.subtitle, item.metaLines);
      const existing = markersRef.current.get(item.id);
      if (existing) {
        existing.setLngLat([item.lng, item.lat]);
        existing.getElement().style.backgroundColor = item.color ?? '#15803D';
        const popup = existing.getPopup();
        if (popup) popup.setDOMContent(popupDom);
      } else {
        const el = createTruckPinElement(item.color);
        el.addEventListener('click', () => onMarkerClickRef.current?.(item.id));
        const popup = new maplibregl.Popup({ offset: 24 }).setDOMContent(popupDom);
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([item.lng, item.lat])
          .setPopup(popup)
          .addTo(map);
        markersRef.current.set(item.id, marker);
      }
    }
  }, [markers]);

  // Ikuti armada terpilih
  const followedTarget = markers.find((m) => m.id === followedId);
  useEffect(() => {
    const map = mapRef.current;
    if (!map || !followedTarget) {
      if (!followedTarget) prevFollowedIdRef.current = null;
      return;
    }
    const isNew = prevFollowedIdRef.current !== followedTarget.id;
    prevFollowedIdRef.current = followedTarget.id;
    if (isNew) {
      map.flyTo({
        center: [followedTarget.lng, followedTarget.lat],
        zoom: Math.max(map.getZoom(), 15),
        duration: 800,
      });
    } else {
      map.panTo([followedTarget.lng, followedTarget.lat], { duration: 800 });
    }
  }, [followedTarget, followedTarget?.lat, followedTarget?.lng]);

  return (
    <div
      ref={containerRef}
      className="w-full h-full min-h-[320px] [&_.maplibregl-ctrl-group_button]:w-11 [&_.maplibregl-ctrl-group_button]:h-11 [&_.maplibregl-popup-close-button]:w-9 [&_.maplibregl-popup-close-button]:h-9 [&_.maplibregl-popup-close-button]:text-base"
    />
  );
}
