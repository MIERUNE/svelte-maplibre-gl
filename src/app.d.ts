import type { ResolvedPathname } from '$app/types';

// See https://svelte.dev/docs/kit/types#app.d.ts
// for information about these interfaces
declare global {
	namespace App {
		// interface Error {}
		// interface Locals {}
		// interface PageData {}
		// interface PageState {}
		// interface Platform {}
	}
}

export {};

// These documentation URLs are served by the dynamic content routes.
declare module '$app/paths' {
	function resolve(pathname: '/docs/quickstart' | '/examples/plain'): ResolvedPathname;
}
