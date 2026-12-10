<script lang="ts">
	import ExtensionCard from '#lib/components/ExtensionCard.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { CATEGORIES } from '#lib/manifest.ts';
	import { page } from '$app/state';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	// A link to this page with some parameters changed (page resets to 1).
	function withParams(changes: Record<string, string | null>) {
		// A throwaway copy, not state.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const params = new URLSearchParams(page.url.search);
		params.delete('page');
		for (const [k, v] of Object.entries(changes)) {
			if (v === null || v === '') params.delete(k);
			else params.set(k, v);
		}
		const s = params.toString();
		return `/extensions${s ? `?${s}` : ''}`;
	}

	function pageHref(n: number) {
		// A throwaway copy, not state.
		// eslint-disable-next-line svelte/prefer-svelte-reactivity
		const params = new URLSearchParams(page.url.search);
		params.set('page', String(n));
		return `/extensions?${params}`;
	}

	const categoryName = $derived(CATEGORIES.find((c) => c.id === data.category)?.name);
</script>

<svelte:head><title>Browse · Turtle Extensions</title></svelte:head>

<div class="grid gap-8 md:grid-cols-[13rem_1fr]">
	<aside class="space-y-6">
		<div>
			<h2 class="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
				Categories
			</h2>
			<ul class="space-y-0.5 text-sm">
				<li>
					<a
						href={withParams({ category: null })}
						class="block rounded-md px-2 py-1 hover:bg-accent"
						class:bg-accent={!data.category}
					>
						All
					</a>
				</li>
				{#each CATEGORIES as c (c.id)}
					<li>
						<a
							href={withParams({ category: c.id })}
							class="block rounded-md px-2 py-1 hover:bg-accent"
							class:bg-accent={data.category === c.id}
						>
							{c.name}
						</a>
					</li>
				{/each}
			</ul>
		</div>
		<div>
			<h2 class="mb-2 text-xs font-semibold tracking-wide text-muted-foreground uppercase">Sort</h2>
			<ul class="space-y-0.5 text-sm">
				{#each data.sorts as s (s.value)}
					<li>
						<a
							href={withParams({ sort: s.value === 'updated' ? null : s.value })}
							class="block rounded-md px-2 py-1 hover:bg-accent"
							class:bg-accent={data.sort === s.value}
						>
							{s.label}
						</a>
					</li>
				{/each}
			</ul>
		</div>
		<a
			href={withParams({ compatible: data.compatibleOnly ? null : '1' })}
			class="flex items-center gap-2 text-sm"
		>
			<span class="flex size-4 items-center justify-center rounded border text-[10px]">
				{data.compatibleOnly ? '✓' : ''}
			</span>
			Compatible only
		</a>
	</aside>

	<section>
		<h1 class="mb-1 text-2xl font-bold">
			{#if data.q}Results for “{data.q}”{:else}{categoryName ?? 'All extensions'}{/if}
		</h1>
		<p class="mb-5 text-sm text-muted-foreground">
			{data.total} extension{data.total === 1 ? '' : 's'}
		</p>

		{#if data.items.length}
			<div class="grid gap-3 lg:grid-cols-2">
				{#each data.items as ext (ext.id)}<ExtensionCard {ext} />{/each}
			</div>
		{:else}
			<p class="rounded-xl border border-dashed p-10 text-center text-muted-foreground">
				Nothing matches. Try another search or category.
			</p>
		{/if}

		{#if data.pages > 1}
			<nav class="mt-6 flex items-center justify-center gap-2">
				<Button
					variant="outline"
					size="sm"
					disabled={data.page <= 1}
					href={data.page > 1 ? pageHref(data.page - 1) : undefined}
				>
					Previous
				</Button>
				<span class="text-sm text-muted-foreground">Page {data.page} of {data.pages}</span>
				<Button
					variant="outline"
					size="sm"
					disabled={data.page >= data.pages}
					href={data.page < data.pages ? pageHref(data.page + 1) : undefined}
				>
					Next
				</Button>
			</nav>
		{/if}
	</section>
</div>
