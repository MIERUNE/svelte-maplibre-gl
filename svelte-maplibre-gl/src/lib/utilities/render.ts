import type { Map } from 'maplibre-gl';
import { createSubscriber } from 'svelte/reactivity';

const subscriptions = new WeakMap<Map, () => void>();

/** Share a render listener across queries until the last consumer unsubscribes. */
export function trackRender(map: Map) {
	let subscribe = subscriptions.get(map);
	if (!subscribe) {
		subscribe = createSubscriber((update) => {
			map.on('render', update);
			return () => {
				map.off('render', update);
			};
		});
		subscriptions.set(map, subscribe);
	}
	subscribe();
}
