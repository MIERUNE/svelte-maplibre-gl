<script lang="ts">
	// https://maplibre.org/maplibre-gl-js/docs/API/classes/Map/#setfeaturestate

	import { onDestroy, type Snippet } from 'svelte';
	import type * as maplibregl from 'maplibre-gl';
	import { getMapContext, getSourceContext } from '../contexts.svelte.js';

	interface Props extends Omit<maplibregl.FeatureIdentifier, 'source'> {
		source?: string;
		state: Record<string, unknown>;
		children?: Snippet;
	}

	let { id, source: _sourceId, sourceLayer, state: featureState, children }: Props = $props();

	const mapCtx = getMapContext();
	const map = mapCtx.map;
	if (!map) throw new Error('Map instance is not initialized.');

	let source = $derived(_sourceId || getSourceContext().id);

	let previous: maplibregl.FeatureIdentifier | undefined;
	let previousState: Record<string, unknown> = {};
	let appliedSource: maplibregl.Source | undefined;

	// Feature state belongs to the source instance, which a style rebuild can replace.
	const restore = () => {
		if (previous?.id === undefined) return;
		const current = map.getSource(previous.source);
		if (current && current !== appliedSource) {
			map.setFeatureState(previous, previousState);
			appliedSource = current;
		}
	};
	const onReplace = (id: string) => {
		if (previous?.source === id) restore();
	};
	mapCtx.sourceReplaced.add(onReplace);
	map.on('style.load', restore);

	$effect(() => {
		const identifier = $state.snapshot({ source, sourceLayer, id });
		const state = $state.snapshot(featureState);
		if (previous && appliedSource && map.getSource(previous.source) === appliedSource) {
			const targetChanged = previous.id !== id || previous.source !== source || previous.sourceLayer !== sourceLayer;
			for (const key of Object.keys(previousState)) {
				if (targetChanged || !Object.hasOwn(state, key)) {
					map.removeFeatureState(previous, key);
				}
			}
		}

		previous = identifier;
		previousState = state;
		appliedSource = undefined;
		restore();
		// RawSource defers addSource to a microtask when mounting in a loaded style.
		if (!appliedSource && id !== undefined) queueMicrotask(restore);
	});

	onDestroy(() => {
		mapCtx.sourceReplaced.delete(onReplace);
		map.off('style.load', restore);
		if (mapCtx.map && previous && appliedSource && map.getSource(previous.source) === appliedSource) {
			for (const key of Object.keys(previousState)) {
				map.removeFeatureState(previous, key);
			}
		}
		previous = undefined;
	});
</script>

{@render children?.()}
