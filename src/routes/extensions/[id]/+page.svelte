<script lang="ts">
	import { enhance } from '$app/forms';
	import { toast } from 'svelte-sonner';
	import DownloadIcon from '@lucide/svelte/icons/download';
	import ExternalLinkIcon from '@lucide/svelte/icons/external-link';
	import StarIcon from '@lucide/svelte/icons/star';
	import FlagIcon from '@lucide/svelte/icons/flag';
	import ChevronRightIcon from '@lucide/svelte/icons/chevron-right';
	import PackagePlusIcon from '@lucide/svelte/icons/package-plus';
	import ExtensionIcon from '#lib/components/ExtensionIcon.svelte';
	import CopyCommand from '#lib/components/CopyCommand.svelte';
	import { Badge } from '#lib/components/ui/badge/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import * as Alert from '#lib/components/ui/alert/index.ts';
	import * as Card from '#lib/components/ui/card/index.ts';
	import * as Dialog from '#lib/components/ui/dialog/index.ts';
	import * as Tabs from '#lib/components/ui/tabs/index.ts';
	import { Textarea } from '#lib/components/ui/textarea/index.ts';
	import { installUrl } from '#lib/install.ts';
	import { CATEGORIES, SHELL_API_VERSION, isApiCompatible, newestRunnable } from '#lib/manifest.ts';
	import { formatBytes, formatCount, formatDate, timeAgo } from '#lib/format.ts';
	import type { PageProps } from './$types';

	let { data, form }: PageProps = $props();
	const ext = $derived(data.ext);
	const categories = $derived(CATEGORIES.filter((c) => ext.categories.includes(c.id)));
	// What Turtle Shell installs when the latest release needs a newer API.
	const runnable = $derived(ext.compatible ? null : newestRunnable(data.releases));
	let reportOpen = $state(false);
	let busy = $state(false);

	const REASONS = [
		['malicious', 'Malicious or harmful'],
		['broken', "Broken or doesn't install"],
		['impersonation', 'Impersonates someone else'],
		['inappropriate', 'Inappropriate content'],
		['other', 'Something else']
	];

	// Run an action, then show a toast.
	const act = (done: string) => () => {
		busy = true;
		return async ({
			result,
			update
		}: {
			result: { type: string };
			update: () => Promise<void>;
		}) => {
			busy = false;
			await update();
			if (result.type === 'success') toast.success(done);
			else if (result.type === 'failure') toast.error('That didn’t work');
		};
	};
</script>

<svelte:head>
	<title>{ext.name} · Turtle Extensions</title>
	<meta name="description" content={ext.description} />
</svelte:head>

{#if ext.status !== 'approved'}
	<Alert.Root class="mb-6" variant={ext.status === 'rejected' ? 'destructive' : 'warning'}>
		<Alert.Title>
			{#if ext.status === 'pending'}Waiting for review: only you and moderators can see this page
			{:else if ext.status === 'rejected'}Not approved
			{:else}Not listed{/if}
		</Alert.Title>
		{#if ext.moderationNote}<Alert.Description>{ext.moderationNote}</Alert.Description>{/if}
		{#if ext.status === 'rejected' && data.isOwner}
			<Alert.Description>
				Fix the issue, publish a new release, then <a
					class="underline"
					href="/submit?repo={ext.repo}"
				>
					submit it again
				</a>.
			</Alert.Description>
		{/if}
	</Alert.Root>
{/if}

<div class="grid gap-8 lg:grid-cols-[1fr_20rem]">
	<div class="min-w-0">
		<header class="mb-6 flex gap-4">
			<ExtensionIcon
				url={ext.iconUrl}
				symbolic={ext.iconSymbolic}
				name={ext.name}
				class="size-16"
			/>
			<div class="min-w-0">
				<h1 class="text-2xl font-bold">{ext.name}</h1>
				<p class="text-sm text-muted-foreground">
					{ext.author || ext.repo.split('/')[0]}
					{#if data.owner.login}
						· <a class="hover:underline" href="/u/{data.owner.login}">@{data.owner.login}</a>
					{/if}
				</p>
				<p class="mt-2">{ext.description}</p>
				<div class="mt-3 flex flex-wrap gap-1.5">
					{#if !ext.compatible}<Badge variant="outline" class="text-warning">
							Needs extension API {ext.apiVersion}
						</Badge>{/if}
					{#each categories as c (c.id)}
						<a href="/extensions?category={c.id}"><Badge variant="secondary">{c.name}</Badge></a>
					{/each}
				</div>
			</div>
		</header>

		{#if ext.screenshots.length}
			<div class="mb-6 flex snap-x gap-3 overflow-x-auto pb-2">
				{#each ext.screenshots as src, i (src)}
					<a href={src} target="_blank" rel="noopener noreferrer" class="shrink-0 snap-start">
						<img
							{src}
							alt="Screenshot {i + 1} of {ext.name}"
							loading="lazy"
							class="h-56 rounded-lg border object-cover"
						/>
					</a>
				{/each}
			</div>
		{/if}

		<Tabs.Root value="readme">
			<Tabs.List>
				<Tabs.Trigger value="readme">Overview</Tabs.Trigger>
				<Tabs.Trigger value="versions">Versions ({data.releases.length})</Tabs.Trigger>
			</Tabs.List>
			<Tabs.Content value="readme" class="pt-4 select-text">
				{#if ext.readmeHtml}
					<!-- Sanitized when indexed (src/lib/server/markdown.ts). -->
					<article
						class="prose max-w-none prose-zinc dark:prose-invert prose-img:my-0 prose-img:inline"
					>
						<!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized when indexed (src/lib/server/markdown.ts) -->
						{@html ext.readmeHtml}
					</article>
				{:else}
					<p class="text-muted-foreground">This extension has no README.</p>
				{/if}
			</Tabs.Content>
			<Tabs.Content value="versions" class="space-y-4 pt-4">
				{#each data.releases as r (r.tag)}
					<div class="rounded-lg border p-4">
						<div class="flex flex-wrap items-baseline gap-2">
							<a
								href={r.url}
								target="_blank"
								rel="noopener noreferrer"
								class="font-semibold hover:underline"
							>
								{r.name || r.tag}
							</a>
							<span class="text-xs text-muted-foreground">
								{r.tag} · {formatDate(r.publishedAt)}
							</span>
							{#if r.prerelease}<Badge variant="outline">Pre-release</Badge>{/if}
							{#if r.tag === ext.releaseTag}<Badge>Current</Badge>{/if}
							{#if r.tag === runnable?.tag}<Badge>Newest for Turtle Shell today</Badge>{/if}
							{#if r.apiVersion}
								<Badge
									variant="outline"
									class={isApiCompatible(r.apiVersion) ? '' : 'text-warning'}
									title="The extension API it needs (Turtle Shell has {SHELL_API_VERSION})"
								>
									API {r.apiVersion}
								</Badge>
							{/if}
							{#if r.assetUrl}<span class="ml-auto text-xs text-muted-foreground">
									{formatCount(r.downloads)} downloads
								</span>{/if}
						</div>
						{#if r.notesHtml}
							<div class="prose prose-sm mt-2 max-w-none prose-zinc dark:prose-invert">
								<!-- eslint-disable-next-line svelte/no-at-html-tags -- sanitized when indexed (src/lib/server/markdown.ts) -->
								{@html r.notesHtml}
							</div>
						{/if}
						{#if !r.assetUrl}<p class="mt-2 text-xs text-muted-foreground">
								No .turtle-ext file in this release.
							</p>{/if}
					</div>
				{/each}
			</Tabs.Content>
		</Tabs.Root>
	</div>

	<aside class="space-y-4">
		{#if data.isModerator}
			<Card.Root class="border-warning/50">
				<Card.Header><Card.Title class="text-base">Moderation</Card.Title></Card.Header>
				<Card.Content>
					<form method="POST" action="?/moderate" use:enhance={act('Done')} class="space-y-2">
						<Textarea
							name="note"
							placeholder="Reason for the author (needed to reject or delist)"
							rows={3}
						/>
						{#if form?.moderation}<p class="text-sm text-destructive">{form.moderation}</p>{/if}
						<div class="grid grid-cols-2 gap-2">
							{#if ext.status !== 'approved'}
								<Button type="submit" name="action" value="approve" disabled={busy}>Approve</Button>
							{/if}
							{#if ext.status === 'pending'}
								<Button
									type="submit"
									name="action"
									value="reject"
									variant="destructive"
									disabled={busy}
								>
									Reject
								</Button>
							{/if}
							{#if ext.status === 'approved'}
								<Button
									type="submit"
									name="action"
									value="delist"
									variant="destructive"
									disabled={busy}
								>
									Delist
								</Button>
							{/if}
							<Button
								type="submit"
								name="action"
								value={ext.holdUpdates ? 'release' : 'hold'}
								variant="outline"
								disabled={busy}
							>
								{ext.holdUpdates ? 'Allow updates' : 'Hold updates'}
							</Button>
						</div>
						<p class="text-xs text-muted-foreground">
							Submitted {formatDate(ext.submittedAt)}{ext.reviewedBy
								? ` · last reviewed by @${ext.reviewedBy}`
								: ''}.
						</p>
					</form>
				</Card.Content>
			</Card.Root>
		{/if}

		<Card.Root>
			<Card.Header><Card.Title class="text-base">Install</Card.Title></Card.Header>
			<Card.Content class="space-y-3">
				{#if ext.compatible || runnable}
					<div class="space-y-1.5">
						<Button class="w-full" href={installUrl(ext.repo)}>
							<PackagePlusIcon class="size-4" /> Install
						</Button>
						{#if runnable}
							<p class="text-xs text-muted-foreground">
								The latest release needs extension API {ext.apiVersion}. Turtle Shell installs
								{runnable.tag}, the newest release it can run.
							</p>
						{/if}
					</div>
				{:else}
					<Button class="w-full" disabled>Needs a newer Turtle Shell</Button>
				{/if}
				<Button variant="outline" class="w-full" href={ext.assetUrl}>
					<DownloadIcon class="size-4" /> Download
				</Button>
				<CopyCommand command="turtle-ext install github:{ext.repo}" label="Install with CLI" />
			</Card.Content>
		</Card.Root>

		<Card.Root>
			<Card.Content class="space-y-2 text-sm">
				<dl class="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5">
					<dt class="text-muted-foreground">Version</dt>
					<dd>{ext.version}</dd>
					<dt class="text-muted-foreground">Updated</dt>
					<dd>{formatDate(ext.publishedAt)}</dd>
					<dt class="text-muted-foreground">Downloads</dt>
					<dd class="flex items-center gap-1">
						<DownloadIcon class="size-3" />{formatCount(ext.downloads)}
					</dd>
					<dt class="text-muted-foreground">Stars</dt>
					<dd class="flex items-center gap-1">
						<StarIcon class="size-3" />{formatCount(ext.stars)}
					</dd>
					<dt class="text-muted-foreground">License</dt>
					<dd>{ext.license || '—'}</dd>
					<dt class="text-muted-foreground">Extension API</dt>
					<dd>{ext.apiVersion} or newer</dd>
					<dt class="text-muted-foreground">ID</dt>
					<dd class="truncate font-mono text-xs leading-5">{ext.id}</dd>
				</dl>
				<div class="flex flex-col gap-1 pt-2">
					<a
						class="flex items-center gap-1 hover:underline"
						href="https://github.com/{ext.repo}"
						target="_blank"
						rel="noopener noreferrer"
					>
						<ExternalLinkIcon class="size-3" />Source on GitHub
					</a>
					{#if ext.homepage}<a
							class="flex items-center gap-1 hover:underline"
							href={ext.homepage}
							target="_blank"
							rel="noopener noreferrer nofollow"
						>
							<ExternalLinkIcon class="size-3" />Homepage
						</a>{/if}
					<a
						class="flex items-center gap-1 hover:underline"
						href="https://github.com/{ext.repo}/issues"
						target="_blank"
						rel="noopener noreferrer"
					>
						<ExternalLinkIcon class="size-3" />Issues
					</a>
				</div>
			</Card.Content>
		</Card.Root>

		{#if data.canManage}
			<Card.Root>
				<Card.Header>
					<Card.Title class="text-base">{data.isOwner ? 'Your extension' : 'Manage'}</Card.Title>
				</Card.Header>
				<Card.Content class="space-y-3 text-sm">
					<p class="text-muted-foreground">Last synced with GitHub {timeAgo(ext.lastSyncedAt)}.</p>
					{#if ext.syncError}<p class="text-destructive">{ext.syncError}</p>{/if}
					{#if ext.warnings.length}
						<ul class="list-disc space-y-1 pl-4 text-warning">
							{#each ext.warnings as w (w)}<li>{w}</li>{/each}
						</ul>
					{/if}
					<form method="POST" action="?/refresh" use:enhance={act('Refreshed from GitHub')}>
						<Button type="submit" variant="outline" class="w-full" disabled={busy}>
							Refresh now
						</Button>
					</form>
					{#if data.isOwner && ext.status === 'approved'}
						<form method="POST" action="?/unlist" use:enhance={act('Unlisted')}>
							<Button type="submit" variant="ghost" class="w-full" disabled={busy}>Unlist</Button>
						</form>
					{:else if data.isOwner && ext.status === 'delisted' && ext.moderationNote === 'Unlisted by the author'}
						<form method="POST" action="?/relist" use:enhance={act('Sent for review')}>
							<Button type="submit" variant="ghost" class="w-full" disabled={busy}>
								List again (goes to review)
							</Button>
						</form>
					{/if}
				</Card.Content>
			</Card.Root>
		{/if}

		{#if ext.status === 'approved'}
			<Dialog.Root bind:open={reportOpen}>
				<Dialog.Trigger
					class="flex items-center gap-1 text-xs text-muted-foreground hover:underline"
				>
					<FlagIcon class="size-3" /> Report this extension
				</Dialog.Trigger>
				<Dialog.Content>
					<Dialog.Header>
						<Dialog.Title>Report {ext.name}</Dialog.Title>
						<Dialog.Description>
							Moderators review every report. For bugs, open an issue on GitHub instead.
						</Dialog.Description>
					</Dialog.Header>
					{#if !data.signedIn}
						<Button href="/login?redirect=/extensions/{ext.id}">Sign in to report</Button>
					{:else if form?.reported}
						<p class="text-sm">Thanks, a moderator will look at it.</p>
					{:else}
						<form
							method="POST"
							action="?/report"
							use:enhance={act('Report sent')}
							class="space-y-3"
						>
							<div class="space-y-1.5">
								{#each REASONS as [value, label] (value)}
									<label class="flex items-center gap-2 text-sm">
										<input type="radio" name="reason" {value} required />
										{label}
									</label>
								{/each}
							</div>
							<Textarea
								name="details"
								placeholder="What's wrong? (optional)"
								rows={3}
								maxlength={2000}
							/>
							<Button type="submit" disabled={busy}>Send report</Button>
						</form>
					{/if}
				</Dialog.Content>
			</Dialog.Root>
		{/if}
	</aside>
</div>
