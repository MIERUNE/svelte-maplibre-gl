<script lang="ts">
	import type { MarkerProps } from './props.js';
	import Instance from './MarkerInstance.svelte';

	let { marker = $bindable(), lnglat = $bindable(), ...options }: MarkerProps = $props();
</script>

{#key JSON.stringify([options.color, options.anchor, options.scale, options.clickTolerance])}
	{#key options.element}
		{#key !!options.content}
			<Instance {...options} bind:marker bind:lnglat />
		{/key}
	{/key}
{/key}
