import type * as maplibregl from 'maplibre-gl';
import type {
	AddLayerObject,
	CanvasSourceSpecification,
	LightSpecification,
	Marker,
	ProjectionSpecification,
	SkySpecification,
	SourceSpecification,
	StyleSpecification,
	TerrainSpecification
} from 'maplibre-gl';
import { createContext, getAbortSignal, getContext, setContext, untrack } from 'svelte';
import { mergeUserLayers } from './layer-order.js';
import { SvelteMap, SvelteSet } from 'svelte/reactivity';

type SourceSpec = SourceSpecification | CanvasSourceSpecification;

// Marker context is optional. Early versions of createContext have no presence check.
const MARKER_CONTEXT_KEY = Symbol('MapLibre marker context');

// https://svelte.dev/docs/svelte/$state#Classes
class MapContext {
	/** Map instance */
	_map: maplibregl.Map | null = $state.raw(null);
	/** Callbacks to be called when the map style is loaded */
	private _listener?: (ev: maplibregl.MapStyleDataEvent) => void = undefined;
	private _pending: ((map: maplibregl.Map) => void)[] = [];
	/** Names of layers dynamically added */
	userLayers = new SvelteSet<string>();
	/** Names of sources dynamically added */
	userSources = new SvelteSet<string>();
	// Sibling layers can outlive their source component during the same update.
	private readonly pendingSourceRemovals = new Set<string>();
	/** Terrain specification of the current base style */
	baseTerrain?: TerrainSpecification | undefined;
	/** Sky specification set by user */
	userTerrain?: TerrainSpecification | undefined;
	/** Sky specification of the current base style */
	baseSky?: SkySpecification | undefined;
	/** Sky specification set by user */
	userSky?: SkySpecification | undefined;
	/** Light specification of the current base style */
	baseLight?: LightSpecification | undefined;
	/** Light specification set by user */
	userLight?: LightSpecification | undefined;
	/** Projection specification of the current base style */
	baseProjection?: ProjectionSpecification | undefined;
	/** Projection specification set by user */
	userProjection?: ProjectionSpecification | undefined;

	get map() {
		return this._map;
	}

	set map(value: maplibregl.Map | null) {
		if (this._listener) {
			this._map?.off('styledata', this._listener);
			this._listener = undefined;
		}
		this.pendingSourceRemovals.clear();
		this._map = value;
		if (this._map) {
			this._listener = this._onstyledata.bind(this);
			this._map.on('styledata', this._listener);
		}
	}

	addLayer(addLayerObject: AddLayerObject, beforeId?: string) {
		if (!this.map) throw new Error('Map is not initialized');
		this.userLayers.add(addLayerObject.id);
		this.waitForStyleLoaded((map) => {
			map.addLayer(addLayerObject, beforeId);
		});
	}
	removeLayer(id: string) {
		if (!this.map) throw new Error('Map is not initialized');
		this.userLayers.delete(id);
		this.waitForStyleLoaded((map) => {
			const layer = map.getLayer(id);
			if (layer) {
				const source = layer.source;
				map.removeLayer(id);
				if (source && this.pendingSourceRemovals.has(source)) this.tryRemoveSource(map, source);
			}
		});
	}

	addSource(id: string, source: SourceSpec | (() => SourceSpec)) {
		this.userSources.add(id);
		this.pendingSourceRemovals.delete(id);
		this.waitForStyleLoaded((map) => {
			this.pendingSourceRemovals.delete(id);
			// The spec can change while it waits for the style to become writable.
			const next = typeof source === 'function' ? untrack(source) : source;
			if (map.getSource(id)) this.replaceSource(id, next);
			else map.addSource(id, next);
		});
	}

	readonly sourceReplaced = new SvelteSet<(id: string) => void>();

	/** Replace a source without unmounting its consumers, including sibling layers. */
	replaceSource(id: string, next: SourceSpec) {
		const map = this.map;
		if (!map) return;
		const layers = map.getStyle().layers.filter((layer) => 'source' in layer && layer.source === id);
		const order = map.getLayersOrder();
		const terrain = map.getTerrain();
		if (terrain?.source === id) map.setTerrain(null);
		for (const layer of layers) map.removeLayer(layer.id);
		map.removeSource(id);
		map.addSource(id, next);
		// Restore from the top down so even consecutive layers have a live anchor.
		for (const layer of layers.reverse()) {
			map.addLayer(layer, order[order.indexOf(layer.id) + 1]);
		}
		if (terrain?.source === id) map.setTerrain(terrain);
		for (const notify of this.sourceReplaced) notify(id);
	}

	removeSource(id: string) {
		this.userSources.delete(id);
		this.waitForStyleLoaded((map) => this.tryRemoveSource(map, id));
	}

	private tryRemoveSource(map: maplibregl.Map, id: string) {
		if (map.getLayersOrder().some((key) => map.getLayer(key)?.source === id)) {
			this.pendingSourceRemovals.add(id);
			return;
		}
		this.pendingSourceRemovals.delete(id);
		if (map.getSource(id)) map.removeSource(id);
	}

	/**
	 * Waits for the style to be loaded before calling the function.
	 *
	 * If an abort signal is provided, the function call will be cancelled
	 * if the signal is aborted before the style is loaded.
	 */
	waitForStyleLoaded(func: (map: maplibregl.Map) => void, { signal }: { signal?: AbortSignal } = {}) {
		if (signal?.aborted) {
			return;
		}

		if (!this.map) {
			return;
		}

		if (this.map.style?._loaded) {
			// style is already loaded
			func(this.map);
			return;
		}

		// we need to wait the style to be loaded
		this._pending.push(func);

		// cancel the pending function if the signal is aborted
		signal?.addEventListener('abort', () => {
			this._pending = this._pending.filter((f) => f !== func);
		});
	}

	/** Only the latest effect should run once the style becomes writable. */
	applyStyleEffect(func: (map: maplibregl.Map) => void) {
		this.waitForStyleLoaded(func, { signal: getAbortSignal() });
	}

	private _onstyledata(ev: maplibregl.MapStyleDataEvent) {
		const map = ev.target;
		if (map?.style._loaded) {
			for (const func of this._pending) {
				// call pending tasks
				func(map);
			}
			this._pending = [];
		}
	}

	setStyle(
		style: string | StyleSpecification | null,
		globalState?: Record<string, unknown>,
		transformStyle?: maplibregl.TransformStyleFunction,
		signal?: AbortSignal
	) {
		const { userSources: addedSources } = this;
		if (!style) {
			this.map?.setStyle(null);
			return;
		}

		const options = {
			// Initialize the style with the overrides while retaining its own defaults.
			...(globalState && { globalState }),
			// Preserves user styles when the base style changes
			transformStyle: ((previous, baseStyle) => {
				// Older MapLibre releases can finish a URL diff after a newer style was applied.
				if (signal?.aborted && previous) return previous;
				const next = transformStyle?.(previous, baseStyle) ?? baseStyle;
				this.baseLight = next.light;
				this.baseProjection = next.projection;
				this.baseSky = next.sky;
				this.baseTerrain = next.terrain;

				if (!previous) {
					return next;
				}

				const sources = { ...next.sources };
				for (const [key, value] of Object.entries(previous.sources!)) {
					if (addedSources.has(key)) {
						sources[key] = value;
					}
				}

				const layers = mergeUserLayers(previous.layers ?? [], next.layers ?? [], this.userLayers);

				return {
					...next,
					light: this.userLight || this.baseLight,
					projection: this.userProjection || this.baseProjection,
					sky: this.userSky || this.baseSky,
					terrain: this.userTerrain || this.baseTerrain,
					sources,
					layers
				};
			}) satisfies maplibregl.TransformStyleFunction
		};
		const map = this.map;
		if (map) {
			const nextStyle = $state.snapshot(style) as string | StyleSpecification;
			// Applying the style can synchronously invoke user callbacks.
			untrack(() => map.setStyle(nextStyle, options));
		}
	}
}

export const [getMapContext, setMapContext] = createContext<MapContext>();

export function prepareMapContext() {
	return setMapContext(new MapContext());
}

// Persist layer positions across the keyed source instance's teardown and remount.
const [getLayerPositions, setLayerPositions] = createContext<Map<string, string>>();
export function prepareLayerPositions() {
	setLayerPositions(new SvelteMap());
}

class SourceContext {
	positions = getLayerPositions();
	nextLayer = 0;
	id = $state('');
}

export const [getSourceContext, setSourceContext] = createContext<SourceContext>();

export function prepareSourceContext() {
	return setSourceContext(new SourceContext());
}

class LayerContext {
	id = $state('');
}

export const [getLayerContext, setLayerContext] = createContext<LayerContext>();

export function prepareLayerContext() {
	return setLayerContext(new LayerContext());
}

class MarkerContext {
	marker: Marker | null = $state.raw(null);
}

export function prepareMarkerContext(): MarkerContext {
	const markerCtx = new MarkerContext();
	setContext(MARKER_CONTEXT_KEY, markerCtx);
	return markerCtx;
}

export function getMarkerContext(): MarkerContext | null {
	const markerCtx = getContext<MarkerContext>(MARKER_CONTEXT_KEY);
	if (!markerCtx) {
		return null;
	}
	return markerCtx;
}
