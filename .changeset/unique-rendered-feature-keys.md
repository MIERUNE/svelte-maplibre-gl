---
'svelte-maplibre-gl': patch
---

Fix `QueryRenderedFeatures` children when a query returns the same feature more than once, such as a polygon that crosses tile boundaries or a feature drawn by several layers.
