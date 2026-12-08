---
'svelte-maplibre-gl': patch
---

- Read camera bindings from public getters when the legacy transform is unavailable.
- Support image sources that start without a URL.
- Pass initial global state to the map constructor on supported versions.
- Update the custom protocol example for the current response type.
- Reconcile constructor-provided global state when keys change before an asynchronous style finishes loading.
- Isolate Playwright browser caches by operating system version and architecture.
- Keep camera E2E coverage on MapLibre v5 while limiting URL-less image-source tests to MapLibre 6.7 and later.
