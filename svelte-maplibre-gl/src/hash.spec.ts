import { expect, it } from 'vitest';
import type { LngLat } from 'maplibre-gl';
import { cameraHash, hashUrl, hashValue } from './lib/controls/hash';

it('uses zoom-dependent precision and compact rotation fields', () => {
	const hash = (zoom: number, bearing = 0, pitch = 0) =>
		cameraHash({
			getCenter: () => ({ lng: 139.7671248, lat: 35.6812362 }) as LngLat,
			getZoom: () => zoom,
			getBearing: () => bearing,
			getPitch: () => pitch
		});
	expect(hash(3.1415927, -12.3456789, 45.1234567)).toBe('3.14/35.68/139.77/-12.3/45');
	expect(hash(16)).toBe('16/35.681236/139.767125');
	expect(hash(10, 0, 30)).toMatch(/\/0\/30$/);
});
it('hands routers a plain URL with other fragment parameters intact', () => {
	const url = hashUrl('https://example.org/?q=1#tab=one', 'map', '3/4/5');
	expect(Object.getPrototypeOf(url)).toBe(URL.prototype);
	expect(url.href).toBe('https://example.org/?q=1#tab=one&map=3/4/5');
	expect(hashValue(url.hash, 'map')).toBe('3/4/5');
});
