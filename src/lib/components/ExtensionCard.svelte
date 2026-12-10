<script lang="ts">
	import DownloadIcon from '@lucide/svelte/icons/download';
	import StarIcon from '@lucide/svelte/icons/star';
	import ExtensionIcon from './ExtensionIcon.svelte';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { formatCount } from '#lib/format.ts';
	import type { ExtensionCard } from '#lib/server/extensions.ts';

	let { ext }: { ext: ExtensionCard } = $props();
</script>

<a
	href="/extensions/{ext.id}"
	class="group flex gap-4 rounded-xl border bg-card p-4 text-card-foreground transition-colors hover:border-ring/60 hover:bg-accent/40"
>
	<ExtensionIcon url={ext.iconUrl} symbolic={ext.iconSymbolic} name={ext.name} />
	<div class="min-w-0 flex-1">
		<div class="flex items-center gap-2">
			<h3 class="truncate font-semibold group-hover:underline">{ext.name}</h3>
			{#if !ext.compatible}
				<Badge variant="outline" class="shrink-0 text-warning">Incompatible</Badge>
			{/if}
		</div>
		<p class="truncate text-xs text-muted-foreground">{ext.author || ext.repo.split('/')[0]}</p>
		<p class="mt-1 line-clamp-2 text-sm text-muted-foreground">{ext.description}</p>
		<div class="mt-2 flex items-center gap-3 text-xs text-muted-foreground">
			<span class="flex items-center gap-1">
				<DownloadIcon class="size-3" />{formatCount(ext.downloads)}
			</span>
			<span class="flex items-center gap-1">
				<StarIcon class="size-3" />{formatCount(ext.stars)}
			</span>
			<span>v{ext.version}</span>
		</div>
	</div>
</a>
