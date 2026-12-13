---
'svelte-maplibre-gl': patch
---

Read camera bindings through MapLibre's public getters on every supported version. A partial `padding` binding is no longer replaced with all four edges on MapLibre 6.18 and earlier when the omitted edges are zero, matching 6.19 and later.
