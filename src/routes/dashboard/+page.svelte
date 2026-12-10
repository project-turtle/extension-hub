<script lang="ts">
	import ExtensionIcon from '#lib/components/ExtensionIcon.svelte';
	import StatusBadge from '#lib/components/StatusBadge.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { timeAgo } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>My extensions · Turtle Extensions</title></svelte:head>

<div class="mb-6 flex items-center justify-between">
	<h1 class="text-2xl font-bold">My extensions</h1>
	<Button href="/submit">Submit another</Button>
</div>

{#if data.extensions.length === 0}
	<p class="rounded-xl border border-dashed p-10 text-center text-muted-foreground">
		You haven't submitted anything yet. <a class="underline" href="/submit">Submit an extension</a>.
	</p>
{:else}
	<div class="divide-y rounded-xl border">
		{#each data.extensions as ext (ext.id)}
			<a href="/extensions/{ext.id}" class="flex items-center gap-4 p-4 hover:bg-accent/40">
				<ExtensionIcon
					url={ext.iconUrl}
					symbolic={ext.iconSymbolic}
					name={ext.name}
					class="size-10"
				/>
				<div class="min-w-0 flex-1">
					<div class="flex items-center gap-2">
						<span class="font-medium">{ext.name}</span>
						<span class="text-xs text-muted-foreground">v{ext.version}</span>
						<StatusBadge status={ext.status} />
					</div>
					{#if ext.syncError}
						<p class="truncate text-sm text-destructive">{ext.syncError}</p>
					{:else if ext.moderationNote}
						<p class="truncate text-sm text-muted-foreground">{ext.moderationNote}</p>
					{:else if ext.warnings.length}
						<p class="truncate text-sm text-warning">
							{ext.warnings.length} warning{ext.warnings.length === 1 ? '' : 's'}: {ext.warnings[0]}
						</p>
					{/if}
				</div>
				<span class="hidden text-xs text-muted-foreground sm:block">
					Synced {timeAgo(ext.lastSyncedAt)}
				</span>
			</a>
		{/each}
	</div>
{/if}
