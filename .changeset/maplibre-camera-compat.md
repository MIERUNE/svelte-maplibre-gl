---
'svelte-maplibre-gl': patch
'@svelte-maplibre-gl/contour': patch
'@svelte-maplibre-gl/pmtiles': patch
'@svelte-maplibre-gl/terradraw': patch
---

Support MapLibre GL JS 6.19 and later in the 6.x series. Keep reactive camera bindings working after the legacy camera transform was removed.

Image sources can start without a URL on supported MapLibre versions. Initial global state also stays in sync when it changes before the first style has loaded.
