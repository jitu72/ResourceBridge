const RAD = Math.PI / 180;
const RADII = new Set([5, 10, 25, 50, 100]);

export function parseGeo(input) {
  const p = input instanceof URLSearchParams ? input : new URLSearchParams(input || '');
  const latRaw = p.get('lat');
  const lonRaw = p.get('lon');
  const radiusRaw = p.get('radius_km');
  if ((latRaw === null) !== (lonRaw === null)) throw new RangeError('lat and lon must be supplied together.');
  if (latRaw === null) {
    if (radiusRaw !== null) throw new RangeError('radius_km requires lat and lon.');
    return { lat: null, lon: null, radiusKm: null };
  }
  const lat = Number(latRaw); const lon = Number(lonRaw);
  if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lon) || lon < -180 || lon > 180) throw new RangeError('coordinates are invalid.');
  const radiusKm = radiusRaw === null ? 100 : Number(radiusRaw);
  if (!Number.isInteger(radiusKm) || !RADII.has(radiusKm)) throw new RangeError('radius_km must be 5, 10, 25, 50 or 100.');
  return { lat, lon, radiusKm };
}

export function haversineKm(lat1, lon1, lat2, lon2) {
  const p1 = Number(lat1) * RAD; const p2 = Number(lat2) * RAD;
  const dLat = (Number(lat2) - Number(lat1)) * RAD;
  const dLon = (Number(lon2) - Number(lon1)) * RAD;
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(p1) * Math.cos(p2) * Math.sin(dLon / 2) ** 2;
  return 6371.0088 * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

export function applyGeography(matches, geo) {
  if (!geo || geo.lat === null || geo.lon === null) return matches;
  return matches.map((m, index) => {
    const r = m.resource || {};
    const hasCoords = r.latitude !== null && r.latitude !== undefined && r.longitude !== null && r.longitude !== undefined;
    const distanceKm = hasCoords && Number.isFinite(Number(r.latitude)) && Number.isFinite(Number(r.longitude))
      ? haversineKm(geo.lat, geo.lon, r.latitude, r.longitude) : null;
    return Object.assign({}, m, { distanceKm: distanceKm === null ? null : Math.round(distanceKm * 100) / 100, _geoIndex: index });
  }).filter((m) => m.distanceKm !== null && m.distanceKm <= geo.radiusKm)
    .map((m) => {
      const proximity = Math.max(0, Math.round(15 * (1 - m.distanceKm / geo.radiusKm)));
      const reasons = (m.reasons || []).slice();
      reasons.push({ code: 'geographic_proximity', points: proximity, en: `${m.distanceKm} km straight-line distance from the selected location.`, bn: `নির্বাচিত স্থান থেকে সরলরেখায় দূরত্ব ${m.distanceKm} কিমি।` });
      return Object.assign({}, m, { score: m.score + proximity, maxScore: (m.maxScore || 120) + 15, reasons });
    }).sort((a, b) => b.score - a.score || a._geoIndex - b._geoIndex).map(({ _geoIndex, ...m }) => m);
}
