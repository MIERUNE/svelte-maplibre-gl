// Preserve the browser export used by the header during the Kit 3 migration.
declare module '$app/environment' {
	export { browser } from '$app/env';
}
