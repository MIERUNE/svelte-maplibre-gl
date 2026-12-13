import type * as maplibregl from 'maplibre-gl';
import type {
	AddLayerObject,
	CanvasSourceSpecification,
	LayerSpecification,
	LightSpecification,
	Marker,
	ProjectionSpecification,
	SkySpecification,
	SourceSpecification,
	StyleSpecification,
	TerrainSpecification
} from 'maplibre-gl';
import { getContext, setContext, untrack } from 'svelte';
import { SvelteSet } from 'svelte/reactivity';

const MAP_CONTEXT_KEY = Symbol('MapLibre map context');
const SOURCE_CONTEXT_KEY = Symbol('MapLibre source context');
const LAYER_CONTEXT_KEY = Symbol('MapLibre layer context');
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
			if (map.getLayer(id)) {
				map.removeLayer(id);
			}
		});
	}

	addSource(id: string, source: SourceSpecification | CanvasSourceSpecification) {
		this.userSources.add(id);
		this.waitForStyleLoaded((map) => {
			map.addSource(id, source);
		});
	}

	removeSource(id: string) {
		this.userSources.delete(id);
		this.waitForStyleLoaded((map) => {
			if (map.getSource(id)) {
				map.removeSource(id);
			}
		});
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

		if (this.map.style._loaded) {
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

	private _mergeUserLayers(previousLayers: LayerSpecification[], nextLayers: LayerSpecification[]) {
		const userLayerIds = new Set(
			previousLayers.filter((layer) => this.userLayers.has(layer.id)).map((layer) => layer.id)
		);
		if (userLayerIds.size === 0) {
			return nextLayers;
		}

		// User layer IDs are owned by Svelte components. If the next base style
		// contains the same ID, keep the user layer to avoid duplicate layer IDs.
		const baseLayers = nextLayers.filter((layer) => !userLayerIds.has(layer.id));
		const baseLayerIds = new Set(baseLayers.map((layer) => layer.id));
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const userLayersByAnchor = new Map<string, LayerSpecification[]>();
		const trailingUserLayers: LayerSpecification[] = [];
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const anchorByUserLayerId = new Map<string, string>();

		// addLayer(layer, beforeId) puts the user layer before the target in
		// the style array, so the target is the following non-user layer.
		let followingBaseLayerId: string | undefined;
		for (let i = previousLayers.length - 1; i >= 0; i--) {
			const layer = previousLayers[i];
			if (userLayerIds.has(layer.id)) {
				if (followingBaseLayerId) {
					anchorByUserLayerId.set(layer.id, followingBaseLayerId);
				}
			} else if (baseLayerIds.has(layer.id)) {
				followingBaseLayerId = layer.id;
			}
		}

		for (const layer of previousLayers) {
			if (!userLayerIds.has(layer.id)) {
				continue;
			}

			const anchorId = anchorByUserLayerId.get(layer.id);

			if (anchorId) {
				const layers = userLayersByAnchor.get(anchorId) ?? [];
				layers.push(layer);
				userLayersByAnchor.set(anchorId, layers);
			} else {
				trailingUserLayers.push(layer);
			}
		}

		const layers: LayerSpecification[] = [];
		for (const layer of baseLayers) {
			const userLayers = userLayersByAnchor.get(layer.id);
			if (userLayers) {
				layers.push(...userLayers);
			}
			layers.push(layer);
		}
		layers.push(...trailingUserLayers);

		return layers;
	}

	setStyle(
		style: string | StyleSpecification | null,
		globalState?: Record<string, unknown>,
		transformStyle?: maplibregl.TransformStyleFunction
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

				const layers = this._mergeUserLayers(previous.layers ?? [], next.layers ?? []);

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

export function prepareMapContext(): MapContext {
	const mapCtx = new MapContext();
	setContext(MAP_CONTEXT_KEY, mapCtx);
	return mapCtx;
}

export function getMapContext(): MapContext {
	const mapCtx = getContext<MapContext>(MAP_CONTEXT_KEY);
	if (!mapCtx) throw new Error('Map context not found');
	return mapCtx;
}

// https://svelte.dev/docs/svelte/$state#Classes
class SourceContext {
	/** sourceId */
	id: string = $state('');
}

export function prepareSourceContext(): SourceContext {
	const sourceCtx = new SourceContext();
	setContext(SOURCE_CONTEXT_KEY, sourceCtx);
	return sourceCtx;
}

export function getSourceContext(): SourceContext {
	const sourceCtx = getContext<SourceContext>(SOURCE_CONTEXT_KEY);
	if (!sourceCtx || !sourceCtx.id) throw new Error('Source context not found');
	return sourceCtx;
}

class LayerContext {
	id: string = $state('');
}

export function prepareLayerContext(): LayerContext {
	const layerCtx = new LayerContext();
	setContext(LAYER_CONTEXT_KEY, layerCtx);
	return layerCtx;
}

export function getLayerContext(): LayerContext | null {
	const layerCtx = getContext<LayerContext>(LAYER_CONTEXT_KEY);
	if (!layerCtx || !layerCtx.id) throw new Error('Layer context not found');
	return layerCtx;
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
