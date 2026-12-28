<script lang="ts">
	import { getMapContext } from '../contexts.svelte.js';
	import { styleOverride } from './style-override.svelte.js';

	/** Glyph URL template containing {fontstack} and {range}. */
	let { url }: { url: string } = $props();
	const map = getMapContext().map;
	if (map) {
		styleOverride(
			() => url,
			() => map.getGlyphs(),
			(value) => map.setGlyphs(value)
		);
	}
</script>
