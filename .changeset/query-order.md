---
'svelte-maplibre-gl': major
---

Queries now preserve MapLibre order, duplicate features and missing IDs by default. Pass `deduplicate` or a `sort` comparator to opt into processing. Use `updateOn="idle"` to refresh when movement settles.
