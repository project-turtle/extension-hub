<script lang="ts">
	import ExtensionCard from '#lib/components/ExtensionCard.svelte';
	import * as Avatar from '#lib/components/ui/avatar/index.ts';
	import type { PageProps } from './$types';

	let { data }: PageProps = $props();
</script>

<svelte:head><title>{data.author.name} - Turtle Extensions</title></svelte:head>

<header class="mb-8 flex items-center gap-4">
	<Avatar.Root class="size-16">
		<Avatar.Image src={data.author.image} alt={data.author.name} />
		<Avatar.Fallback>{data.author.name.slice(0, 1)}</Avatar.Fallback>
	</Avatar.Root>
	<div>
		<h1 class="text-2xl font-bold">{data.author.name}</h1>
		<a
			class="text-sm text-muted-foreground hover:underline"
			href="https://github.com/{data.author.login}"
			target="_blank"
			rel="noopener noreferrer"
		>
			@{data.author.login} on GitHub
		</a>
	</div>
</header>

{#if data.extensions.length}
	<div class="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
		{#each data.extensions as ext (ext.id)}<ExtensionCard {ext} />{/each}
	</div>
{:else}
	<p class="text-muted-foreground">No listed extensions yet.</p>
{/if}
