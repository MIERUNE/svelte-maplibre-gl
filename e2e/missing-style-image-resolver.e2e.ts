import { createRequire } from 'node:module';
import { expect, test } from '@playwright/test';
import type { Map } from 'maplibre-gl';

const require = createRequire(import.meta.url);
const { version }: { version: string } = require('maplibre-gl/package.json');
const [major] = version.split('.').map(Number);

type TestWindow = Window & { __map: Map; __resolved: string[] };

test('missingStyleImageResolver supplies images and follows prop changes', async ({ page }) => {
	test.skip(major < 6, 'setMissingStyleImageResolver requires MapLibre GL JS 6.0 or later');
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));
	await page.goto('/test/missing-style-image-resolver/');
	await page.waitForFunction(() => (window as unknown as TestWindow).__map);
	const resolved = () => page.evaluate(() => [...(window as unknown as TestWindow).__resolved]);

	await expect.poll(resolved).toContain('first:first-icon');
	await page.getByRole('button', { name: 'Use second resolver' }).click();
	await expect.poll(resolved).toContain('second:second-icon');
	expect(await page.evaluate(() => (window as unknown as TestWindow).__map.hasImage('second-icon'))).toBe(true);
	expect(errors).toEqual([]);
});
