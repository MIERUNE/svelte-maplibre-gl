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

<CodeBlock content={demoRaw} {shiki} />
