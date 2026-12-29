<script lang="ts">
	// https://maplibre.org/maplibre-gl-js/docs/API/classes/RasterTileSource/
	// https://maplibre.org/maplibre-style-spec/sources/#raster

	import type { Snippet } from 'svelte';
	import type * as maplibregl from 'maplibre-gl';
	import RawSource from './RawSource.svelte';

	interface Props extends Omit<maplibregl.RasterSourceSpecification, 'type'> {
		id?: string;
		source?: maplibregl.RasterTileSource;
		/** Set to false to preserve RGBA data. Defaults to true. Ignored on MapLibre versions without setPremultiplyAlpha. */
		premultiplyAlpha?: boolean;
		children?: Snippet;
	}
	let { source = $bindable(undefined), id, premultiplyAlpha = true, children, ...spec }: Props = $props();

	// This is a runtime option. A style rebuild replaces the bound source and resets it.
	$effect(() => {
		if (source && 'setPremultiplyAlpha' in source && typeof source.setPremultiplyAlpha === 'function') {
			source.setPremultiplyAlpha(premultiplyAlpha);
		}
	});
</script>

<RawSource {id} bind:source type="raster" {...spec}>
	{@render children?.()}
</RawSource>
