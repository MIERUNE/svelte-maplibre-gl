import type { Map } from 'maplibre-gl';
import { createSubscriber } from 'svelte/reactivity';

const subscriptions = {
	render: new WeakMap<Map, () => void>(),
	idle: new WeakMap<Map, () => void>()
};

/** Queries sharing a map and update mode need only one listener. */
export function trackQuery(map: Map, event: keyof typeof subscriptions) {
	const listeners = subscriptions[event];
	let subscribe = listeners.get(map);
	if (!subscribe) {
		subscribe = createSubscriber((update) => {
			map.on(event, update);
			return () => {
				map.off(event, update);
			};
		});
		listeners.set(map, subscribe);
	}
	subscribe();
}
