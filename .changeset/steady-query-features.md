---
'svelte-maplibre-gl': patch
---

Skip redundant updates in `QuerySourceFeatures` and `QueryRenderedFeatures`. While the map moves, unchanged query results no longer replace `features` or re-render every child, and unchanged features keep their object identity when the result changes.
