<script lang="ts">
	import { clsx } from 'clsx';
	import type { PopupProps } from './props.js';
	// https://maplibre.org/maplibre-gl-js/docs/API/classes/Popup/

	import { onDestroy } from 'svelte';
	import * as maplibregl from 'maplibre-gl';
	import { getMapContext, getMarkerContext } from '../contexts.svelte.js';

	let {
		// reactive
		lnglat,
		trackPointer,
		class: className = undefined,
		popup: instance = $bindable(),
		open = $bindable(),
		offset,
		maxWidth,
		subpixelPositioning,
		padding,
		//
		closeButton,
		closeOnClick,
		closeOnMove,
		focusAfterOpen,
		// Events
		onopen,
		onclose,
		// Children
		children,
		...restOptions
	}: PopupProps = $props();

	let container = $state<HTMLElement | null>(null);

	const mapCtx = getMapContext();
	if (!mapCtx.map) throw new Error('Map instance is not initialized.');

	let popup: maplibregl.Popup | null = $state.raw(null);

	const markerContext = getMarkerContext();

	$effect(() => {
		if (popup) {
			return;
		}
		if (!mapCtx.map) throw new Error('MapLibre is not initialized');

		const options: maplibregl.PopupOptions = {
			className: clsx(className),
			offset,
			subpixelPositioning,
			...restOptions
		};

		maxWidth !== undefined && (options.maxWidth = maxWidth);
		padding !== undefined && (options.padding = padding);
		closeButton !== undefined && (options.closeButton = closeButton);
		closeOnClick !== undefined && (options.closeOnClick = closeOnClick);
		closeOnMove !== undefined && (options.closeOnMove = closeOnMove);
		focusAfterOpen !== undefined && (options.focusAfterOpen = focusAfterOpen);

		if (!container) throw new Error('Popup content container is not initialized');

		popup = new maplibregl.Popup(options);
		instance = popup;
		popup.setDOMContent(container);

		if (trackPointer) {
			popup.trackPointer();
			if (open === undefined) {
				open = true;
			}
		} else if (lnglat) {
			popup.setLngLat(lnglat);
			if (open === undefined) {
				open = true;
			}
		}
	});

	$effect(() => {
		if (markerContext?.marker) {
			markerContext.marker.setPopup(popup);
		}
	});

	let firstRun = true;
	let internalOpen = false;
	let destroying = false;

	$effect(() => {
		if (open === true) {
			if (mapCtx.map && !internalOpen) {
				if (!trackPointer && !popup?.getLngLat()) {
					const lnglat = markerContext?.marker?.getLngLat();
					if (!lnglat) return;
					popup?.setLngLat(lnglat);
				}
				popup?.addTo(mapCtx.map);
				internalOpen = true;
			}
		} else if (open === false && internalOpen) {
			popup?.remove();
			internalOpen = false;
		}
	});

	$effect(() => {
		function _onopen(ev: maplibregl.Event) {
			open = true;
			internalOpen = true;
			onopen?.(ev);
		}
		const current = popup;
		current?.on('open', _onopen);
		return () => {
			current?.off('open', _onopen);
		};
	});

	$effect(() => {
		function _onclose(ev: maplibregl.Event) {
			if (destroying) return;
			open = false;
			internalOpen = false;
			onclose?.(ev);
		}
		const current = popup;
		current?.on('close', _onclose);
		return () => {
			current?.off('close', _onclose);
		};
	});

	$effect(() => {
		const shouldTrackPointer = trackPointer;
		const anchor = lnglat ?? markerContext?.marker?.getLngLat();
		if (firstRun || !popup) return;
		if (shouldTrackPointer) {
			popup.trackPointer();
		} else {
			popup.setLngLat(anchor ?? popup.getLngLat() ?? mapCtx.map!.getCenter());
		}
	});

	$effect(() => {
		maxWidth;
		if (!firstRun) {
			popup?.setMaxWidth(maxWidth ?? 'none');
		}
	});

	$effect(() => {
		offset;
		if (!firstRun) {
			popup?.setOffset(offset);
		}
	});

	$effect(() => {
		if (subpixelPositioning !== undefined && !firstRun) {
			popup?.setSubpixelPositioning(subpixelPositioning);
		}
	});

	$effect(() => {
		padding;
		if (!firstRun) {
			popup?.setPadding(padding);
		}
	});

	let prevClassNames: string[] = [];
	$effect(() => {
		const next = clsx(className).split(/\s+/).filter(Boolean);
		if (!popup || firstRun) {
			// Initial classes are added by the Popup constructor via
			// PopupOptions.className; record them so later diffs are correct.
			prevClassNames = next;
			return;
		}
		const nextSet = new Set(next);
		for (const c of prevClassNames) {
			if (!nextSet.has(c)) popup.removeClassName(c);
		}
		const prevSet = new Set(prevClassNames);
		for (const c of next) {
			if (!prevSet.has(c)) popup.addClassName(c);
		}
		prevClassNames = next;
	});

	$effect(() => {
		firstRun = false;
	});

	onDestroy(() => {
		destroying = true;
		instance = undefined;
		popup?.remove();
		markerContext?.marker?.setPopup(null);
	});
</script>

<div bind:this={container}>
	{@render children?.()}
</div>
