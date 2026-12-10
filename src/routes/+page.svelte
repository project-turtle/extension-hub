<script lang="ts">
	import ExtensionCard from '#lib/components/ExtensionCard.svelte';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { CATEGORIES } from '#lib/manifest.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();

	const sections = $derived([
		{ title: 'Recently updated', items: data.updated, href: '/extensions?sort=updated' },
		{ title: 'New', items: data.newest, href: '/extensions?sort=new' },
		{ title: 'Most downloaded', items: data.popular, href: '/extensions?sort=downloads' }
	]);
</script>

<section class="mb-12 space-y-4 py-6 text-center">
	<h1 class="text-3xl font-bold tracking-tight sm:text-4xl">Extensions for Turtle Shell</h1>
	<p class="mx-auto max-w-xl text-muted-foreground">
		Controls for your top bar and quick settings, published by their authors on GitHub and reviewed
		before they're listed.
	</p>
	<div class="flex flex-wrap justify-center gap-2 pt-2">
		<Button href="/extensions">Browse {data.total} extension{data.total === 1 ? '' : 's'}</Button>
		<Button variant="outline" href="/submit">Submit yours</Button>
	</div>
	<div class="flex flex-wrap justify-center gap-2 pt-4">
		{#each CATEGORIES as c (c.id)}
			<a
				href="/extensions?category={c.id}"
				class="rounded-full border px-3 py-1 text-sm hover:bg-accent"
			>
				{c.name}
			</a>
		{/each}
	</div>
</section>

{#if data.total === 0}
	<p class="text-center text-muted-foreground">
		No extensions are listed yet. Be the first to submit one.
	</p>
{:else}
	{#each sections as s (s.title)}
		<section class="mb-10">
			<div class="mb-3 flex items-baseline justify-between">
				<h2 class="text-lg font-semibold">{s.title}</h2>
				<a href={s.href} class="text-sm text-muted-foreground hover:underline">See all</a>
			</div>
			<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
				{#each s.items as ext (ext.id)}<ExtensionCard {ext} />{/each}
			</div>
		</section>
	{/each}
{/if}
