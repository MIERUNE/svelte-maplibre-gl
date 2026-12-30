# svelte-maplibre-gl

## 3.0.0

### Major Changes

- 314d7ad: Import `maplibre-gl/dist/maplibre-gl.css` in your application. Remove `autoloadGlobalCss`. Generated layer and source IDs have changed. Hash keeps the URL on unmount.

  Add camera, marker and popup bindings, class arrays and objects, reactive construction options, a style load callback and layer context access.

- 20efd80: Queries now preserve MapLibre order, duplicate features and missing IDs by default. Pass `deduplicate` or a `sort` comparator to opt into processing. Use `updateOn="idle"` to refresh when movement settles.
- 664286a: Require Svelte 5.40.0 or later for the library and its extensions. Upgrade Svelte before updating these packages.

### Minor Changes

- ab3711d: Add reactive Glyphs and FontFaces components and support changing zoomSnapOffset on MapLibre GL JS 6.23+. Allow replacing or clearing boxZoomEnd after the map mounts.
- 83dc67a: Add a reactive `premultiplyAlpha` prop to `RasterTileSource` for tiles that encode data in RGBA channels.

### Patch Changes

- e658b11: Restore managed images and feature state when a style rebuild replaces the map's runtime data.
- 6a4f44d: Keep loaded images across style rebuilds, ignore stale image and style requests, and share render listeners across feature queries. Apply pending source options when the style loads, preserve layer order on rename, and clean up remounted custom layers.

## 2.4.2

### Patch Changes

- 26f2972: Apply accessor props such as `showPadding` when they are set on initial mount.

## 2.4.1

### Patch Changes

- 6b07167: Preserve `transformStyle` when changing the map style, forward updated `dragRotate` options, and expose the `style.load` event as a component callback.
- ae3e4fd: Read camera bindings through MapLibre's public getters on every supported version. A partial `padding` binding is no longer replaced with all four edges on MapLibre 6.18 and earlier when the omitted edges are zero, matching 6.19 and later.
- a6abd8f: Add a `missingStyleImageResolver` prop to `MapLibre` for resolving missing style images on MapLibre GL JS 6.0 and later.
- 2da9a07: Apply in-place updates to layer paint, layout, and filters. Render source query results even when features have no IDs.
- 8571a60: Skip redundant updates in `QuerySourceFeatures`. While the map moves, unchanged query results no longer replace `features` or re-render every child, and unchanged features keep their object identity when the result changes.
- 3150a23: Preserve `globalState` overrides across style changes and reconnect source bindings when MapLibre rebuilds the style.
- 47cb890: Fix `QueryRenderedFeatures` children when a query returns the same feature more than once, such as a polygon that crosses tile boundaries or a feature drawn by several layers.

## 2.4.0

### Minor Changes

- 9bfc739: Add a reactive `touchRotate` prop to `MapLibre` to control touch rotation independently of touch zoom.

### Patch Changes

- 2d82ea5: Support MapLibre GL JS 6.19 and later in the 6.x series. Keep reactive camera bindings working after the legacy camera transform was removed.

  Image sources can start without a URL on supported MapLibre versions. Initial global state also stays in sync when it changes before the first style has loaded.

- 6e799f1: Skip redundant camera jumps when a partial `padding` update leaves all specified edges unchanged.

## 2.3.0

### Minor Changes

- fa27cf6: Add a reactive `warp` prop to `ImageSource` for MapLibre GL JS 6.5 and later.

### Patch Changes

- abe96c5: Restrict the `maplibre-gl` peer dependency to `<6.19.0`, since MapLibre GL JS 6.19.0 breaks this library.

## 2.2.1

### Patch Changes

- b52559e: Remove the previous custom control from the map when the `control` prop changes.
- 32454f7: Preserve fullscreen event listeners when the FullScreenControl is recreated after its options change.

## 2.2.0

### Minor Changes

- 3c60689: Add a Vite entry point that configures the MapLibre GL JS v6 worker.

## 2.1.1

### Patch Changes

- deece96: Make MapLibre GL JS v6 the default while preserving compatibility with v5.

## 2.1.0

### Minor Changes

- 461e3f7: Add MapLibre GL JS 6.x camera compatibility while preserving MapLibre GL JS 5.x support.

## 2.0.1

### Patch Changes

- b6b4a8c: fix(ImageLoader): pass `tasks` directly to `Promise.allSettled` instead of wrapping it in another array. Previously the wrapped form resolved immediately, flipping `loading` to `false` and rendering children before any image had actually loaded; rejected loads were also silently swallowed.

  fix(ImageLoader): when the same id is reassigned to a different url before its previous load resolves, the stale resolution no longer overwrites the newer image. The async task now compares the captured url against the current `loadedImages` entry before adding.

- b6b4a8c: perf(Marker, Popup): apply only the className delta on `class` prop changes instead of removing every previous class and re-adding every new class. Avoids redundant DOM mutations when the class list is partially updated (e.g. toggling a single class in a multi-class string).
- b6b4a8c: feat(Popup): add `trackPointer` prop. When `true`, the popup follows the cursor instead of being pinned to `lnglat`, mirroring `Popup.trackPointer()` upstream. Toggling the prop reactively switches between cursor-tracking and anchored modes.
- b6b4a8c: fix(RawLayer): clearing `beforeId` (changing it from a layer id back to `undefined`) now moves the layer to the top via `map.moveLayer(id)`, instead of leaving it at its previous position.
- b6b4a8c: fix(Sprite): capture `id`/`url` at effect-run time so cleanup removes the sprite that was actually added, preventing the previous sprite from leaking when these props change.

  fix(Image): when `id` changes (without dimension changes), `addImage` is now called for the new id instead of `updateImage`, which previously fired an upstream error for the missing id.

## 2.0.0

### Minor Changes

- 14842b3: feat: track maplibre-gl 5.10+/5.18+/5.19+ features

### Patch Changes

- 717a771: fix(MapLibre): make `padding` bindable and sync it from the transform on `move` so user-driven `easeTo({ padding })` calls are no longer cancelled by the reactive update. `padding={undefined}` now means "library does not control padding" (consistent with `center`/`zoom`); to clear the map's padding, pass an explicit zero-valued padding object instead.
- 2cf585c: Handle sources and layers within Svelte key blocks that specify a fixed source/layer id

## 1.0.3

### Patch Changes

- 6b3cd54: Handle feature.id being undefined in QueryRenderedFeatures.svelte

## 1.0.2

### Patch Changes

- 608c2b5: Fix: add missing source prop to CircleLayer

## 1.0.1

### Patch Changes

- a5cc3ef: Fix: GeolocationControl causes infinite $effect loop with latest Svelte
