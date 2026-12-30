# @svelte-maplibre-gl/terradraw

## 3.0.0

### Major Changes

- 664286a: Require Svelte 5.40.0 or later for the library and its extensions. Upgrade Svelte before updating these packages.

### Patch Changes

- Updated dependencies [314d7ad]
- Updated dependencies [ab3711d]
- Updated dependencies [20efd80]
- Updated dependencies [83dc67a]
- Updated dependencies [e658b11]
- Updated dependencies [6a4f44d]
- Updated dependencies [664286a]
  - svelte-maplibre-gl@3.0.0

## 2.1.2

### Patch Changes

- 2d82ea5: Support MapLibre GL JS 6.19 and later in the 6.x series. Keep reactive camera bindings working after the legacy camera transform was removed.

  Image sources can start without a URL on supported MapLibre versions. Initial global state also stays in sync when it changes before the first style has loaded.

## 2.1.1

### Patch Changes

- abe96c5: Restrict the `maplibre-gl` peer dependency to `<6.19.0`, since MapLibre GL JS 6.19.0 breaks this library.

## 2.1.0

### Minor Changes

- 5ca5132: Add undo/redo support to the TerraDraw component with configurable mode-level, session-level, and keyboard shortcut options. Expose TerraDraw history events through the `onhistory` callback for updating custom undo/redo controls.

## 2.0.0

### Minor Changes

- 14842b3: feat: track maplibre-gl 5.10+/5.18+/5.19+ features

### Patch Changes

- Updated dependencies [717a771]
- Updated dependencies [14842b3]
- Updated dependencies [2cf585c]
  - svelte-maplibre-gl@2.0.0

## 1.0.3

### Patch Changes

- Updated dependencies [6b3cd54]
  - svelte-maplibre-gl@1.0.3

## 1.0.2

### Patch Changes

- Updated dependencies [608c2b5]
  - svelte-maplibre-gl@1.0.2

## 1.0.1

### Patch Changes

- Updated dependencies [a5cc3ef]
  - svelte-maplibre-gl@1.0.1
