/** Map helpers. The area we deliver in and keep map tiles for: Hawassa with Shashamane, Yirgalem, Dore Bafana and the lake shore. */
export const AREA = { south: 6.6, west: 38.2, north: 7.35, east: 38.8 } as const;
export const HAWASSA = { lat: 7.0504, lng: 38.4955 } as const;
export const inArea = (lat: number, lng: number) => Number.isFinite(lat) && Number.isFinite(lng) && lat >= AREA.south && lat <= AREA.north && lng >= AREA.west && lng <= AREA.east;
/** A pin from a form: both numbers, inside the area, rounded to about a metre; anything else is no pin. */
export function readPin(latRaw: string, lngRaw: string): { lat: number; lng: number } | null {
  if (!/^-?\d{1,3}(\.\d{1,8})?$/.test(latRaw) || !/^-?\d{1,3}(\.\d{1,8})?$/.test(lngRaw)) return null;
  const lat = Number(latRaw), lng = Number(lngRaw);
  return inArea(lat, lng) ? { lat: Math.round(lat * 1e5) / 1e5, lng: Math.round(lng * 1e5) / 1e5 } : null;
}
/** Straight-line distance in kilometres (good enough to rank riders; roads come later). */
export function km(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const r = Math.PI / 180, dLat = (b.lat - a.lat) * r, dLng = (b.lng - a.lng) * r;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * r) * Math.cos(b.lat * r) * Math.sin(dLng / 2) ** 2;
  return 12_742 * Math.asin(Math.sqrt(h));
}
/** A rider's position is "live" for 15 minutes after their last Telegram update. */
export const FRESH_MS = 15 * 60_000;
export const mapsTo = (o: { lat: number | null; lng: number | null; address: string }) =>
  o.lat != null && o.lng != null ? `https://www.google.com/maps/dir/?api=1&destination=${o.lat},${o.lng}` : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(o.address)}`;
