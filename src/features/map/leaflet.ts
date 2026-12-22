
const LEAFLET_VERSION = "1.9.4";
const CSS_URL = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.css`;
const JS_URL = `https://unpkg.com/leaflet@${LEAFLET_VERSION}/dist/leaflet.js`;

export type LatLngTuple = [number, number];

export interface LeafletLayer {
  remove(): void;
}

export interface LeafletMarker extends LeafletLayer {
  addTo(map: LeafletMap): LeafletMarker;
  on(event: "click", handler: () => void): LeafletMarker;
  setIcon(icon: LeafletIcon): LeafletMarker;
  setZIndexOffset(offset: number): LeafletMarker;
}

export interface LeafletCircleMarker extends LeafletLayer {
  addTo(map: LeafletMap): LeafletCircleMarker;
  setLatLng(position: LatLngTuple): LeafletCircleMarker;
}

export interface LeafletCircle extends LeafletLayer {
  addTo(map: LeafletMap): LeafletCircle;
  setLatLng(position: LatLngTuple): LeafletCircle;
  setRadius(meters: number): LeafletCircle;
}

export interface LeafletTileLayer extends LeafletLayer {
  addTo(map: LeafletMap): LeafletTileLayer;
}

export interface LeafletBounds {
  getSouth(): number;
  getWest(): number;
  getNorth(): number;
  getEast(): number;
}

export interface LeafletMap {
  setView(center: LatLngTuple, zoom: number): LeafletMap;
  fitBounds(
    bounds: LatLngTuple[],
    options?: {
      paddingTopLeft?: [number, number];
      paddingBottomRight?: [number, number];
      maxZoom?: number;
    },
  ): LeafletMap;
  flyTo(center: LatLngTuple, zoom?: number, options?: { duration?: number }): LeafletMap;
  getZoom(): number;
  getBounds(): LeafletBounds;
  on(event: "moveend", handler: () => void): LeafletMap;
  off(event: "moveend", handler: () => void): LeafletMap;
  zoomIn(): LeafletMap;
  zoomOut(): LeafletMap;
  invalidateSize(): LeafletMap;
  remove(): void;
}

export type LeafletIcon = { readonly __brand: "LeafletIcon" };

export interface LeafletStatic {
  map(
    element: HTMLElement,
    options?: { zoomControl?: boolean; attributionControl?: boolean },
  ): LeafletMap;
  tileLayer(
    urlTemplate: string,
    options?: { maxZoom?: number; attribution?: string; subdomains?: string },
  ): LeafletTileLayer;
  circleMarker(
    position: LatLngTuple,
    options?: {
      radius?: number;
      color?: string;
      weight?: number;
      fillColor?: string;
      fillOpacity?: number;
    },
  ): LeafletCircleMarker;
  circle(
    position: LatLngTuple,
    options?: {
      radius?: number;
      color?: string;
      weight?: number;
      fillColor?: string;
      fillOpacity?: number;
      interactive?: boolean;
    },
  ): LeafletCircle;
  marker(position: LatLngTuple, options?: { icon?: LeafletIcon; title?: string }): LeafletMarker;
  divIcon(options: {
    html: string;
    className?: string;
    iconSize?: [number, number];
    iconAnchor?: [number, number];
  }): LeafletIcon;
}

declare global {
  interface Window {
    L?: LeafletStatic;
  }
}

let loading: Promise<LeafletStatic> | null = null;

function addStylesheet(): void {
  if (document.querySelector(`link[href="${CSS_URL}"]`)) return;

  const link = document.createElement("link");
  link.rel = "stylesheet";
  link.href = CSS_URL;
  document.head.appendChild(link);
}

export function loadLeaflet(): Promise<LeafletStatic> {
  if (window.L) return Promise.resolve(window.L);
  if (loading) return loading;

  addStylesheet();

  loading = new Promise<LeafletStatic>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = JS_URL;
    script.async = true;
    script.onload = () => {
      if (window.L) resolve(window.L);
      else reject(new Error("Leaflet no quedó disponible."));
    };
    script.onerror = () => {
      loading = null;
      script.remove();
      reject(new Error("No se pudo cargar el mapa."));
    };
    document.head.appendChild(script);
  });

  return loading;
}
