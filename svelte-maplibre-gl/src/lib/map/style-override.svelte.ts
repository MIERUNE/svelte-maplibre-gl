import { onDestroy, untrack } from 'svelte';
import { getMapContext } from '../contexts.svelte.js';

/** Restore the current base style's value when a child stops overriding it. */
export function styleOverride<T>(value: () => T, read: () => T | null, write: (value: T | null) => void) {
	const ctx = getMapContext();
	const map = ctx.map;
	if (!map) throw new Error('Map instance is not initialized.');

	let base: T | null = null;
	let active = false;
	const onLoad = () => {
		// A style diff may fire synchronously inside the parent style effect.
		untrack(() => {
			base = read();
			active = true;
			write(value());
		});
	};
	map.on('style.load', onLoad);

	$effect(() => {
		const next = value();
		if (!map.style?._loaded) return;
		if (!active) {
			base = read();
			active = true;
		}
		write(next);
	});

	onDestroy(() => {
		map.off('style.load', onLoad);
		if (ctx.map && active && map.style?._loaded) write(base);
	});
}
