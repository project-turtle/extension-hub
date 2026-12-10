<script lang="ts">
	import PuzzleIcon from '@lucide/svelte/icons/puzzle';
	import { cn } from '#lib/utils.ts';

	// Icons load from GitHub. Symbolic icons (*-symbolic.svg, GNOME's
	// one-color icons) are drawn as a mask in the text color, so they show in
	// dark mode too; raw.githubusercontent.com allows the CORS this needs.
	let {
		url,
		symbolic = false,
		name = '',
		class: className = ''
	}: { url: string | null; symbolic?: boolean; name?: string; class?: string } = $props();

	let failed = $state(false);
</script>

<div
	class={cn(
		'flex size-12 shrink-0 items-center justify-center rounded-xl bg-muted text-foreground',
		className
	)}
>
	{#if url && !failed && symbolic}
		<span
			role="img"
			aria-label={name}
			class="block size-[60%] bg-current"
			style:mask-image="url({JSON.stringify(url)})"
			style:-webkit-mask-image="url({JSON.stringify(url)})"
			style:mask-size="contain"
			style:mask-repeat="no-repeat"
			style:mask-position="center"
		></span>
	{:else if url && !failed}
		<img
			src={url}
			alt={name}
			class="size-[75%] object-contain"
			loading="lazy"
			onerror={() => (failed = true)}
		/>
	{:else}
		<PuzzleIcon class="size-[55%] text-muted-foreground" aria-label={name} />
	{/if}
</div>
