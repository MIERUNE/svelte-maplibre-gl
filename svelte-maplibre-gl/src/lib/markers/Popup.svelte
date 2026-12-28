<script lang="ts">
	import type { PopupProps } from './props.js';
	import Instance from './PopupInstance.svelte';

	let { popup = $bindable(), open = $bindable(), ...options }: PopupProps = $props();
</script>

{#key JSON.stringify( [options.anchor, options.locationOccludedOpacity, options.closeButton, options.closeOnClick, options.closeOnMove, options.focusAfterOpen] )}
	<Instance {...options} bind:popup bind:open />
{/key}
