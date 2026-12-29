---
title: Custom Protocols
description: Add a custom resource loading function to handle a custom URL scheme.
---

<script lang="ts">
  import Demo from "./CustomProtocol.svelte";
  import demoRaw from "./CustomProtocol.svelte?raw";
  import CodeBlock from "../../CodeBlock.svelte";
  let { shiki } = $props();
</script>

<Demo />

Keep the default alpha premultiplication for translucent imagery like the checkerboard below.
If your tiles encode data in RGBA channels, use `premultiplyAlpha={false}` on `RasterTileSource`
to preserve the channel values. Changing this prop reloads tiles on the same source.
MapLibre versions without `setPremultiplyAlpha` ignore the prop.

<CodeBlock content={demoRaw} {shiki} />
