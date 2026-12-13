<script lang="ts">
	import { Button } from '#lib/components/ui/button/index.ts';
	import * as Card from '#lib/components/ui/card/index.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
</script>

<svelte:head><title>Sign in - Turtle Extensions</title></svelte:head>

<Card.Root class="mx-auto mt-10 max-w-sm">
	<Card.Header>
		<Card.Title>Sign in</Card.Title>
		<Card.Description>
			Extensions are published from GitHub, so you sign in with GitHub. We only read your public
			profile and email.
		</Card.Description>
	</Card.Header>
	<Card.Content>
		<form method="POST" action="?/signIn">
			<input type="hidden" name="redirect" value={data.redirect} />
			<Button type="submit" class="w-full">Continue with GitHub</Button>
		</form>
		{#if form?.message}<p class="mt-3 text-sm text-destructive">{form.message}</p>{/if}
	</Card.Content>
</Card.Root>
