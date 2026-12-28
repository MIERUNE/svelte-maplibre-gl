<script lang="ts">
	import type { ComponentProps } from 'svelte';
	import { prepareLayerPositions } from '../contexts.svelte.js';
	import Instance from './SourceInstance.svelte';
	let { source = $bindable(), id, ...options }: ComponentProps<typeof Instance> = $props();
	const uid = $props.id();
	let sourceId = $derived(id ?? `svmlgl-source-${uid}`);
	prepareLayerPositions();
</script>

{#key sourceId}
	<Instance {...options} id={sourceId} bind:source />
{/key}
