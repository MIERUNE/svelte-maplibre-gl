<script lang="ts">
	import { cameraHash, hashUrl, hashValue } from './hash.js';
	import { untrack } from 'svelte';
	import { getMapContext } from '../contexts.svelte.js';

	interface Props {
		/** Keep other fragment parameters by storing the camera under this name. */
		name?: string;
		/** For routers such as SvelteKit, delegate URL replacement to the app. */
		replace?: (url: URL) => void;
	}
	let { name, replace }: Props = $props();
	const map = getMapContext().map;
	if (!map) throw new Error('Map instance is not initialized.');

	$effect(() => {
		const key = name;
		const update = () => {
			const url = hashUrl(location.href, key, cameraHash(map));
			if (url.href === location.href) return;
			if (replace) replace(url);
			else history.replaceState(history.state, '', url);
		};
		const read = () => {
			const raw = hashValue(location.hash, key);
			if (!raw) return false;
			const fields = raw.split('/');
			if (fields.length < 3 || fields.length > 5 || fields.some((v) => !v.trim() || !Number.isFinite(Number(v))))
				return false;
			const [zoom, lat, lng, bearing = 0, pitch = 0] = fields.map(Number);
			if (Math.abs(lat) > 90 || pitch < map.getMinPitch() || pitch > map.getMaxPitch()) return false;
			map.jumpTo({ zoom, center: [lng, lat], bearing, pitch });
			return true;
		};
		untrack(() => {
			if (!read()) update();
		});
		window.addEventListener('hashchange', read);
		window.addEventListener('popstate', read);
		map.on('moveend', update);
		return () => {
			window.removeEventListener('hashchange', read);
			window.removeEventListener('popstate', read);
			map.off('moveend', update);
		};
	});
</script>
