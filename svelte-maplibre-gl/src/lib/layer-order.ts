import type { LayerSpecification } from 'maplibre-gl';

export function mergeUserLayers(
	previousLayers: LayerSpecification[],
	nextLayers: LayerSpecification[],
	managedIds: ReadonlySet<string>
) {
	const userLayerIds = new Set(previousLayers.filter((layer) => managedIds.has(layer.id)).map((layer) => layer.id));
	if (userLayerIds.size === 0) {
		return nextLayers;
	}

	// User layer IDs are owned by Svelte components. If the next base style
	// contains the same ID, keep the user layer to avoid duplicate layer IDs.
	const baseLayers = nextLayers.filter((layer) => !userLayerIds.has(layer.id));
	const baseLayerIds = new Set(baseLayers.map((layer) => layer.id));
	const userLayersByAnchor = new Map<string, LayerSpecification[]>();
	const trailingUserLayers: LayerSpecification[] = [];
	const anchorByUserLayerId = new Map<string, string>();

	// addLayer(layer, beforeId) puts the user layer before the target in
	// the style array, so the target is the following non-user layer.
	let followingBaseLayerId: string | undefined;
	for (let i = previousLayers.length - 1; i >= 0; i--) {
		const layer = previousLayers[i];
		if (userLayerIds.has(layer.id)) {
			if (followingBaseLayerId) {
				anchorByUserLayerId.set(layer.id, followingBaseLayerId);
			}
		} else if (baseLayerIds.has(layer.id)) {
			followingBaseLayerId = layer.id;
		}
	}

	for (const layer of previousLayers) {
		if (!userLayerIds.has(layer.id)) {
			continue;
		}

		const anchorId = anchorByUserLayerId.get(layer.id);

		if (anchorId) {
			const layers = userLayersByAnchor.get(anchorId) ?? [];
			layers.push(layer);
			userLayersByAnchor.set(anchorId, layers);
		} else {
			trailingUserLayers.push(layer);
		}
	}

	const layers: LayerSpecification[] = [];
	for (const layer of baseLayers) {
		const userLayers = userLayersByAnchor.get(layer.id);
		if (userLayers) {
			layers.push(...userLayers);
		}
		layers.push(layer);
	}
	layers.push(...trailingUserLayers);

	return layers;
}
