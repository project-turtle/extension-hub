<script lang="ts">
	import CheckIcon from '@lucide/svelte/icons/check';
	import CopyIcon from '@lucide/svelte/icons/copy';
	import { Button } from '#lib/components/ui/button/index.ts';

	let { command, label = '' }: { command: string; label?: string } = $props();
	let copied = $state(false);

	async function copy() {
		await navigator.clipboard.writeText(command);
		copied = true;
		setTimeout(() => (copied = false), 1500);
	}
</script>

<div class="space-y-1">
	{#if label}<p class="text-xs font-medium text-muted-foreground">{label}</p>{/if}
	<div class="flex items-center gap-2 rounded-lg border bg-muted/60 py-1 pr-1 pl-3">
		<code
			class="min-w-0 flex-1 scroll-fade-r overflow-x-hidden font-mono text-xs whitespace-nowrap select-all"
		>
			{command}
		</code>
		<Button variant="ghost" size="icon" class="size-7 shrink-0" onclick={copy} aria-label="Copy">
			{#if copied}<CheckIcon class="size-3.5" />{:else}<CopyIcon class="size-3.5" />{/if}
		</Button>
	</div>
</div>
