import type { ClassValue } from 'svelte/elements';
import type { Snippet } from 'svelte';
import type * as maplibregl from 'maplibre-gl';

export interface MarkerProps extends Omit<maplibregl.MarkerOptions, 'className'> {
	lnglat: maplibregl.LngLatLike;
	marker?: maplibregl.Marker;
	class?: ClassValue;
	/** HTML content of the marker */
	content?: Snippet;
	children?: Snippet;
	// Events
	// https://maplibre.org/maplibre-gl-js/docs/API/classes/Marker/#events
	ondrag?: maplibregl.Listener;
	ondragstart?: maplibregl.Listener;
	ondragend?: maplibregl.Listener;
	onclick?: maplibregl.Listener;
}

export interface PopupProps extends Omit<maplibregl.PopupOptions, 'className'> {
	lnglat?: maplibregl.LngLatLike;
	/**
	 * If `true`, the popup follows the cursor position instead of being anchored to `lnglat`.
	 * Hidden on touchscreens. Replaces the `lnglat` behavior while enabled.
	 *
	 * https://maplibre.org/maplibre-gl-js/docs/API/classes/Popup/#trackpointer
	 */
	trackPointer?: boolean;
	popup?: maplibregl.Popup;
	class?: ClassValue;
	open?: boolean;
	/** HTML content of the popup */
	children?: Snippet;
	// Events
	// https://maplibre.org/maplibre-gl-js/docs/API/classes/Popup/#events
	onopen?: maplibregl.Listener;
	onclose?: maplibregl.Listener;
}
