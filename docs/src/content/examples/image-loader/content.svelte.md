---
title: Load Images from URLs
description: Utility for loading images from URLs
original: https://maplibre.org/maplibre-gl-js/docs/examples/add-a-stretchable-image-to-the-map/
---

<script lang="ts">
  import Demo from "./Images.svelte";
  import demoRaw from "./Images.svelte?raw";
  import CodeBlock from "../../CodeBlock.svelte";
  let { shiki } = $props();
</script>

<Demo />

Here `ImageLoader` loads all the icons before adding the symbol layer. If the icon IDs
come from your data and you want to load them on demand, pass `missingStyleImageResolver`
to `MapLibre` (MapLibre GL JS 6.0+). The callback receives the missing ID. Use `bind:map`
and call `map.addImage(id, image)` before the callback or its promise completes.

Use `bind:loading` to track outstanding requests for the current set of URLs. Changing
a URL while it loads discards the earlier result. Loaded images are restored after a
style rebuild without fetching them again.

<CodeBlock content={demoRaw} {shiki} />
