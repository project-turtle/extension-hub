<script lang="ts">
	import { enhance } from '$app/forms';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { Input } from '#lib/components/ui/input/index.ts';
	import { Label } from '#lib/components/ui/label/index.ts';
	import * as Alert from '#lib/components/ui/alert/index.ts';
	import * as Card from '#lib/components/ui/card/index.ts';
	import { CATEGORIES, CATEGORY_RULES } from '#lib/manifest.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	let submitting = $state(false);

	const example = `{
  "id": "io.github.you.my-extension",
  "name": "My Extension",
  "version": "1.0.0",
  "apiVersion": "1.1",
  "description": "One line about what it does.",
  "author": "Your Name",
  "license": "GPL-2.0-or-later",
  "icon": "icons/my-extension-symbolic.svg",
  "screenshots": ["docs/screenshot.png"],
  "categories": ["utilities"]
}`;
</script>

<svelte:head><title>Submit - Turtle Extensions</title></svelte:head>

<div class="mx-auto max-w-2xl space-y-6">
	<div>
		<h1 class="text-2xl font-bold">Submit an extension</h1>
		<p class="mt-1 text-muted-foreground">
			Listings come straight from your GitHub repository. A moderator reviews each new extension
			before it's listed; after that, new releases show up here on their own.
		</p>
	</div>

	<Card.Root>
		<Card.Content class="pt-6">
			{#if !data.signedIn}
				<Button href="/login?redirect=/submit">Sign in with GitHub to submit</Button>
			{:else}
				<form
					method="POST"
					class="space-y-3"
					use:enhance={() => {
						submitting = true;
						return async ({ update }) => {
							await update({ reset: false });
							submitting = false;
						};
					}}
				>
					<Label for="repo">GitHub repository</Label>
					<div class="flex gap-2">
						<Input
							id="repo"
							name="repo"
							placeholder="owner/repo"
							required
							value={form?.repo ?? data.repo}
							autocomplete="off"
						/>
						<Button type="submit" disabled={submitting}>
							{submitting ? 'Checking…' : 'Submit'}
						</Button>
					</div>
					<p class="text-xs text-muted-foreground">
						You need push access to it. Checking downloads and validates your latest release, which
						takes a few seconds.
					</p>
					{#if form?.error}
						<Alert.Root variant="destructive">
							<Alert.Title>Can't submit yet</Alert.Title><Alert.Description>
								{form.error}
							</Alert.Description>
						</Alert.Root>
					{/if}
				</form>
			{/if}
		</Card.Content>
	</Card.Root>

	<section class="space-y-3 text-sm">
		<h2 class="text-lg font-semibold">What your repository needs</h2>
		<ol class="list-decimal space-y-2 pl-5">
			<li>A <strong>public GitHub repository</strong> with one extension in it.</li>
			<li>
				A <strong>published release</strong> (GitHub's "latest") with a <code>.turtle-ext</code>
				file attached:
				<code>cd my-extension && zip -r ../my-extension.turtle-ext .</code>. This is what
				<code>turtle-ext install github:owner/repo</code> installs.
			</li>
			<li>
				The extension's <strong>manifest.json committed</strong> in the repo (at the top or in a folder),
				with the icon and screenshots next to it. The site loads them from GitHub at the release's commit,
				so to change them you publish a new release; nothing is uploaded here.
			</li>
			<li>A README: it becomes the listing's overview.</li>
		</ol>
		<p>Optional manifest fields for your listing:</p>
		<pre class="overflow-x-auto rounded-lg border bg-muted/60 p-3 text-xs">{example}</pre>
		<ul class="list-disc space-y-1 pl-5">
			<li>
				<code>icon</code>: an <code>.svg</code> or <code>.png</code>. Name one-color SVGs
				<code>*-symbolic.svg</code> and they're tinted to match light and dark mode.
			</li>
			<li>
				<code>screenshots</code>: up to 8 images (png, jpg, webp, gif), paths relative to
				manifest.json.
			</li>
			<li>
				<code>categories</code>: one or more of the ids below, the best fit first. Turtle Shell
				lists your controls under the first one when people arrange their top bar and quick settings
				(a control can pick its own with <code>category</code> in
				<code>registerControl()</code>).
			</li>
		</ul>
		<dl class="space-y-2 text-sm">
			{#each CATEGORIES as c (c.id)}
				<div>
					<dt><code>{c.id}</code> · <span class="font-medium">{c.name}</span></dt>
					<dd class="text-muted-foreground">{c.description}</dd>
				</div>
			{/each}
		</dl>
		<p class="text-sm">When more than one seems to fit:</p>
		<ul class="list-disc space-y-1 pl-5 text-sm">
			{#each CATEGORY_RULES as rule (rule)}
				<li>{rule}</li>
			{/each}
		</ul>
	</section>
</div>
