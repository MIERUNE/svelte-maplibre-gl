import type { Map } from 'maplibre-gl';

export function cameraHash(map: Pick<Map, 'getCenter' | 'getZoom' | 'getBearing' | 'getPitch'>) {
	const { lat, lng } = map.getCenter();
	const zoom = Math.round(map.getZoom() * 100) / 100;
	// Round to roughly half a pixel at this zoom on a 512px Mercator tile.
	const digits = Math.max(0, Math.ceil(Math.log10((512 * 2 ** zoom) / 180)));
	const bearing = Math.round(map.getBearing() * 10) / 10;
	const pitch = Math.round(map.getPitch());
	const parts = [zoom, Number(lat.toFixed(digits)), Number(lng.toFixed(digits))];
	if (bearing || pitch) parts.push(bearing);
	if (pitch) parts.push(pitch);
	return parts.join('/');
}

export function hashUrl(href: string, name: string | undefined, value: string) {
	const url = new URL(href);
	if (name) {
		const params = new URLSearchParams(url.hash.slice(1));
		params.set(name, value);
		url.hash = params.toString().replaceAll('%2F', '/');
	} else url.hash = value;
	return url;
}

export function hashValue(hash: string, name?: string) {
	const fragment = hash.slice(1);
	return name ? new URLSearchParams(fragment).get(name) : fragment;
}
