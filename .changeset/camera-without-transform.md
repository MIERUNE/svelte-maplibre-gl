---
'svelte-maplibre-gl': patch
'@svelte-maplibre-gl/deckgl': patch
---

Support MapLibre GL JS 6.19 and later, whose camera no longer has a `transform`. Camera bindings (`center`, `zoom`, ...) stopped following gestures and threw on every `move`.
