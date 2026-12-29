---
title: Limit Map Interactions
description: Set the zoom/pitch range and toggle UI handlers on the map.
original: https://maplibre.org/maplibre-gl-js/docs/examples/toggle-interactions/
---

<script lang="ts">
  import Demo from "./LimitInteraction.svelte";
  import demoRaw from "./LimitInteraction.svelte?raw";
  import CodeBlock from "../../CodeBlock.svelte";
  let { shiki } = $props();
</script>

<Demo />

The **Drag Rotate** checkbox toggles mouse rotation. With MapLibre GL JS 6.15+,
you can also pass `dragRotate={{ around: 'pointer' }}` to rotate around the point where
the drag starts. For linear rotation around the map center, use
`dragRotate={{ around: 'center', movement: 'linear' }}`.

With MapLibre GL JS 6.23+, `zoomSnap={1}` and `zoomSnapOffset={0.5}` snap zoom levels to
0.5, 1.5, 2.5 and so on. You can change the offset while the map is mounted.
Setting it back to `undefined` restores the default offset of 0.

With MapLibre GL JS 5.20+ or 6.x, pass `boxZoom={{ boxZoomEnd }}` to handle Shift-drag
selections yourself. The callback receives the map, start and end points in pixels, and the
original mouse event. You can replace it while the map is mounted. Use `boxZoom={true}`
to restore the default zoom or `boxZoom={false}` to disable the gesture.

<CodeBlock content={demoRaw} {shiki} />
