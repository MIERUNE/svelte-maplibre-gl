import { expect, test } from '@playwright/test';
import type { Map as MapLibreMap } from 'maplibre-gl';

type TestWindow = Window & { __map?: MapLibreMap };

test('applies accessor props passed on initial mount', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));

	await page.goto('/test/show-padding-initial/', { waitUntil: 'domcontentloaded' });
	await page.waitForFunction(() => Boolean((window as unknown as TestWindow).__map));

	await expect
		.poll(() =>
			page.evaluate(() => {
				const map = (window as unknown as TestWindow).__map!;
				return {
					showTileBoundaries: map.showTileBoundaries,
					showPadding: map.showPadding,
					showCollisionBoxes: map.showCollisionBoxes,
					showOverdrawInspector: map.showOverdrawInspector,
					repaint: map.repaint,
					vertices: map.vertices
				};
			})
		)
		.toEqual({
			showTileBoundaries: true,
			showPadding: true,
			showCollisionBoxes: true,
			showOverdrawInspector: true,
			repaint: true,
			vertices: true
		});
	expect(errors).toEqual([]);
});
