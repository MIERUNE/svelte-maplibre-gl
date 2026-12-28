import { expect, test } from '@playwright/test';
import type { Map as MapLibreMap } from 'maplibre-gl';

type TestWindow = Window & { __map?: MapLibreMap };

test('applies accessor props on mount and after toggling them', async ({ page }) => {
	const errors: string[] = [];
	page.on('pageerror', (error) => errors.push(error.message));

	await page.goto('/test/show-padding-initial/', { waitUntil: 'domcontentloaded' });
	await page.waitForFunction(() => Boolean((window as unknown as TestWindow).__map));

	const check = (enabled: boolean) =>
		expect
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
				showTileBoundaries: enabled,
				showPadding: enabled,
				showCollisionBoxes: enabled,
				showOverdrawInspector: enabled,
				repaint: enabled,
				vertices: enabled
			});
	await check(true);
	const toggle = page.getByRole('button', { name: 'Toggle options' });
	await toggle.click();
	await check(false);
	await toggle.click();
	await check(true);
	expect(errors).toEqual([]);
});
