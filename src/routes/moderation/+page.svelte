<script lang="ts">
	import { enhance } from '$app/forms';
	import ExtensionIcon from '#lib/components/ExtensionIcon.svelte';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { timeAgo } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>Moderation · Turtle Extensions</title></svelte:head>

<h1 class="mb-6 text-2xl font-bold">Moderation</h1>

<section class="mb-10">
	<h2 class="mb-3 text-lg font-semibold">Waiting for review ({data.pending.length})</h2>
	{#if data.pending.length}
		<div class="divide-y rounded-xl border">
			{#each data.pending as ext (ext.id)}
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
							<span class="font-mono text-xs text-muted-foreground">{ext.id}</span>
						</div>
						<p class="truncate text-sm text-muted-foreground">
							{ext.repo} · by @{ext.owner} · {ext.description}
						</p>
						{#if ext.warnings.length}<p class="text-xs text-warning">
								{ext.warnings.join(' · ')}
							</p>{/if}
					</div>
					<span class="text-xs text-muted-foreground">{timeAgo(ext.submittedAt)}</span>
				</a>
			{/each}
		</div>
	{:else}
		<p class="text-muted-foreground">Nothing to review.</p>
	{/if}
</section>

<section class="mb-10">
	<h2 class="mb-3 text-lg font-semibold">Open reports ({data.reports.length})</h2>
	{#if data.reports.length}
		<div class="divide-y rounded-xl border">
			{#each data.reports as r (r.id)}
				<div class="flex items-start gap-4 p-4">
					<div class="min-w-0 flex-1">
						<div class="flex items-center gap-2">
							<a class="font-medium hover:underline" href="/extensions/{r.extensionId}">
								{r.extensionName}
							</a>
							<Badge variant="outline">{r.reason}</Badge>
							<span class="text-xs text-muted-foreground">
								by @{r.reporter} · {timeAgo(r.createdAt)}
							</span>
						</div>
						{#if r.details}<p class="mt-1 text-sm whitespace-pre-wrap">{r.details}</p>{/if}
					</div>
					<form method="POST" action="?/resolveReport" use:enhance>
						<input type="hidden" name="id" value={r.id} />
						<Button type="submit" variant="outline" size="sm">Resolve</Button>
					</form>
				</div>
			{/each}
		</div>
	{:else}
		<p class="text-muted-foreground">No open reports.</p>
	{/if}
</section>

<section>
	<h2 class="mb-3 text-lg font-semibold">Listed with problems ({data.problems.length})</h2>
	{#if data.problems.length}
		<div class="divide-y rounded-xl border">
			{#each data.problems as ext (ext.id)}
				<a href="/extensions/{ext.id}" class="block p-4 hover:bg-accent/40">
					<span class="font-medium">{ext.name}</span>
					{#if ext.holdUpdates}<Badge variant="outline" class="ml-2">Updates held</Badge>{/if}
					{#if ext.syncError}<p class="text-sm text-destructive">{ext.syncError}</p>{/if}
				</a>
			{/each}
		</div>
	{:else}
		<p class="text-muted-foreground">All listed extensions sync fine.</p>
	{/if}
</section>
