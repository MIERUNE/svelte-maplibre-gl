---
title: Change Base Style
description: This library efficiently preserves dynamic user contents even when the base style changes.
---

<script lang="ts">
  import Demo from "./BaseStyle.svelte";
  import demoRaw from "./BaseStyle.svelte?raw";
  import CodeBlock from "../../CodeBlock.svelte";
  let { shiki } = $props();
</script>

<Demo />

To customize each incoming base style, pass a `transformStyle(previous, next)` callback to
`MapLibre`. Return the modified style. The component then restores your child sources and layers.
MapLibre GL JS 6.16+ also applies the callback to the initial style.

To listen for `style.load`, define `const events = { 'onstyle.load': handleStyleLoad }`
and spread it onto the component with `<MapLibre {style} {...events}>`.

<CodeBlock content={demoRaw} {shiki} />
