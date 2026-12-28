---
title: Migrating from 2.x to 3.0
description: Update your Svelte dependencies, CSS imports, feature queries and map bindings.
---

## Upgrade dependencies

Upgrade Svelte to 5.40.0 or later and update the core library and any official extensions together.
MapLibre GL JS 5.19+ in the 5.x series and 6.x are supported. The Vite worker setup for 6.x is unchanged.

## Load CSS locally

Remove `autoloadGlobalCss`. Import the stylesheet once in your app entry or root layout.
Skip this step if you already provide the stylesheet.

```js
import 'maplibre-gl/dist/maplibre-gl.css';
```

## Check feature lists

Both queries preserve MapLibre's order and duplicate features by default.
`QueryRenderedFeatures` leaves missing IDs undefined, including when a feature has a property named `id`.
Use `promoteId` on the source for stable IDs. Tile fragments and different layers can still repeat IDs.
When rendering children, the query components handle duplicate keys internally.
For a separate list using `bind:features`, avoid keying by ID alone.

To recover the 2.x source list behavior, pass `deduplicate` and a comparator.
Deduplication keeps the first feature per source, source layer, rendered layer and ID.
Features without IDs are always retained.

```svelte
<QuerySourceFeatures bind:features deduplicate sort={(a, b) => String(a.id).localeCompare(String(b.id))} />
```

Queries run when mounted, when their inputs change and on each render by default.
Use `updateOn="idle"` to wait for the map to settle between updates. This can leave results unchanged during continuous animation.

## Check identity and state

Generated layer and source IDs now use Svelte component IDs. Set explicit IDs for external references.
Changing a construction option such as `tileSize`, `scheme`, `lineMetrics` or the canvas element replaces the source.
With the same source ID, the wrapper restores all referencing style layers in order, including siblings.
Changing the ID remounts the source and its children.
Keep application state outside this subtree. Update layers outside the subtree that refer to a renamed source.
Managed `FeatureState` components reapply their state. Imperative state on a removed source is lost.

Changing marker color, element, anchor, scale or click tolerance remounts the marker subtree.
Popup anchor, occlusion opacity, close and focus options also remount the popup subtree.
Use `bind:marker`, `bind:popup` and `bind:source` to follow replacement instances.
Map, marker, popup and custom control classes accept strings, arrays and objects.

## Camera and events

Existing individual camera bindings still work. To bind the whole view, initialize a `CameraState` object, for example
`let camera = $state<CameraState>({ zoom: 3, center: [0, 0] })`, and use `<MapLibre bind:camera />`.
You can also start with `let camera = $state<CameraState>()` and receive the first move.
After movement the binding contains center as a longitude/latitude pair, zoom, bearing, pitch, roll, elevation and padding.
Grouped values take precedence over the corresponding individual props. Prefer one binding style per map.

Use `onstyleload` for `style.load`. The previous dotted callback still works.
Inside a layer, `getLayerContext().id` exposes its current ID.

## URL synchronization

Use either the map's native `hash` option or the `Hash` component.
The component leaves the fragment in place when unmounted. Use `<Hash name="map" />` to keep other fragment parameters.
For SvelteKit, import `replaceState` from `$app/navigation` and `page` from `$app/state`, then use
`<Hash name="map" replace={(url) => replaceState(url, page.state)} />`.
