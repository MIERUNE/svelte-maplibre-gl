# Svelte MapLibre GL

[![CI](https://github.com/MIERUNE/svelte-maplibre-gl/actions/workflows/ci.yml/badge.svg)](https://github.com/MIERUNE/svelte-maplibre-gl/actions/workflows/ci.yml)
![NPM Version](https://img.shields.io/npm/v/svelte-maplibre-gl)
![NPM License](https://img.shields.io/npm/l/svelte-maplibre-gl?color=96C902)

:world_map: Build interactive web maps effortlessly with [MapLibre GL JS](https://maplibre.org/maplibre-gl-js/docs/) and [Svelte](https://svelte.dev/).

:point_right: **Documentaion and Live Demos:** https://svelte-maplibre-gl.mierune.dev/examples/

**Features:**

- The most declarative and reactive MapLibre GL JS experience, powered by Svelte 5
- A flexible, minimally opinionated API design that is suitable for both beginners and experienced MapLibre users
- Freedom preserved — Traditional imperative MapLibre GL JS usage remains fully supported

License: MIT or Apache 2.0

<img alt="hero image" src="./docs/src/lib/assets/hero.svg" width="100%">

## Installation

`svelte-maplibre-gl` and its extensions require Svelte 5.40.0 or later.

```bash
npm install --save-dev svelte-maplibre-gl
```

Import the stylesheet once in your app entry or root layout.

```js
import 'maplibre-gl/dist/maplibre-gl.css';
```

## MapLibre compatibility

The packages support MapLibre GL JS 5.19 and later in the 5.x series, and MapLibre GL JS 6.x.
Starting with MapLibre GL JS 6.7, an image source can start without a URL
and receive one later through its reactive `url` prop.

## License

Licensed under the [MIT License](./LICENSE-MIT.txt) or the [Apache License 2.0](./LICENSE-APACHE.txt), at your option.

## Acknowledgements

This project `svelte-maplibre-gl` is built from scratch, while drawing strong inspiration from the work of the following libraries:

- [`dimfeld/svelte-maplibre`](https://github.com/dimfeld/svelte-maplibre) &mdash; A library offering idiomatic Svelte support for the MapLibre GL mapping software
- [`visgl/react-map-gl`](https://visgl.github.io/react-map-gl/) and [`visgl/react-maplibre`](https://visgl.github.io/react-maplibre/) &mdash; React friendly API wrapper around Mapbox/MapLibre GL JS

## Contributing

Everyone is welcome to contribute to this project! There are many ways to support it, such as:

- Trying it out and reporting any issues or missing features
- Expanding, improving, or suggesting new examples
- Any other ideas you might have!

Your contributions are greatly appreciated.

### Local development

Run `pnpm install` and `pnpm dev` from the repository root. The SvelteKit app in
`docs/` serves the documentation, examples, and test pages in `docs/src/routes/test/`.
Run `pnpm test:e2e` from the root to build the app and run the Playwright tests in `e2e/`.

### Authors

[All contributors](https://github.com/MIERUNE/svelte-maplibre-gl/graphs/contributors)!
