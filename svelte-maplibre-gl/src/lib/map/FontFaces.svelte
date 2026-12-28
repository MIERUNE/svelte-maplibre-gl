<script lang="ts">
	import type { Map } from 'maplibre-gl';
	import { getMapContext } from '../contexts.svelte.js';
	import { styleOverride } from './style-override.svelte.js';

	type FontFaces = Map extends { getFontFaces(): infer T } ? NonNullable<T> : never;
	let { value }: { value: FontFaces } = $props();

	const map = getMapContext().map as
		| (Map & {
				getFontFaces?: () => FontFaces | null;
				setFontFaces?: (faces: FontFaces | null) => void;
		  })
		| null;
	if (map?.getFontFaces && map.setFontFaces) {
		styleOverride<FontFaces>(
			() => $state.snapshot(value) as FontFaces,
			() => map.getFontFaces!(),
			(faces) => map.setFontFaces!(faces)
		);
	}
</script>
