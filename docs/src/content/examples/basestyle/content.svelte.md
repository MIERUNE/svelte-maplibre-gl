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

To override the base style's fonts, add `<Glyphs url={glyphsUrl} />` or
`<FontFaces value={fontFaces} />` inside `MapLibre`. Both components are exported by
`svelte-maplibre-gl`. Use a URL template containing `{fontstack}` and `{range}` for
`glyphsUrl`. For `fontFaces`, pass the style's
[font-faces](https://maplibre.org/maplibre-style-spec/root/#font-faces) object.
`FontFaces` requires a MapLibre version with `setFontFaces()`.

Overrides follow changes to the base style. Removing a component restores the current
base style's setting.

<CodeBlock content={demoRaw} {shiki} />
