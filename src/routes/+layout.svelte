<script lang="ts">
	import './layout.css';
	import { ModeWatcher } from 'mode-watcher';
	import SearchIcon from '@lucide/svelte/icons/search';
	import favicon from '#lib/assets/favicon.svg';
	import { page } from '$app/state';
	import { Toaster } from '#lib/components/ui/sonner/index.ts';
	import { Button } from '#lib/components/ui/button/index.ts';
	import * as Avatar from '#lib/components/ui/avatar/index.ts';
	import * as DropdownMenu from '#lib/components/ui/dropdown-menu/index.ts';
	import type { LayoutProps } from './$types';

	let { children, data }: LayoutProps = $props();
	let signOutForm: HTMLFormElement | undefined = $state();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<title>Turtle Extensions</title>
</svelte:head>

<ModeWatcher />
<Toaster />

<div class="flex min-h-dvh flex-col select-none">
	<header class="sticky top-0 z-40 border-b bg-background/85 backdrop-blur">
		<div class="mx-auto flex h-14 max-w-6xl items-center gap-4 px-4">
			<a href="/" class="flex items-center gap-2 font-semibold whitespace-nowrap">
				<span aria-hidden="true" class="text-lg">
					<img src={favicon} alt="Turtle Extensions" class="inline-block h-4 w-4" />
				</span>
				<span class="hidden sm:inline">Turtle Extensions</span>
			</a>
			<form action="/extensions" class="relative max-w-sm flex-1">
				<SearchIcon
					class="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground"
				/>
				<input
					name="q"
					type="search"
					placeholder="Search extensions"
					value={page.url.pathname === '/extensions' ? (page.url.searchParams.get('q') ?? '') : ''}
					class="h-9 w-full rounded-md border bg-transparent pr-3 pl-8 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring/50"
				/>
			</form>
			<nav class="ml-auto flex items-center gap-1">
				<Button variant="ghost" size="sm" href="/extensions" class="hidden sm:inline-flex">
					Browse
				</Button>
				<Button variant="ghost" size="sm" href="/submit">Submit</Button>
				{#if data.user}
					<DropdownMenu.Root>
						<DropdownMenu.Trigger class="rounded-full" aria-label="Account">
							<Avatar.Root class="size-8">
								<Avatar.Image src={data.user.image} alt={data.user.name} />
								<Avatar.Fallback>{data.user.name.slice(0, 1)}</Avatar.Fallback>
							</Avatar.Root>
						</DropdownMenu.Trigger>
						<DropdownMenu.Content align="end" class="w-48">
							<DropdownMenu.Label class="flex flex-col">
								<span class="truncate text-foreground">{data.user.name}</span>
								{#if data.user.githubLogin}
									<span class="truncate font-normal text-muted-foreground">
										@{data.user.githubLogin}
									</span>
								{/if}
							</DropdownMenu.Label>
							<DropdownMenu.Separator />
							<DropdownMenu.Item onSelect={() => (location.href = '/dashboard')}>
								My extensions
							</DropdownMenu.Item>
							{#if data.user.githubLogin}
								<DropdownMenu.Item
									onSelect={() => (location.href = `/u/${data.user?.githubLogin}`)}
								>
									Public profile
								</DropdownMenu.Item>
							{/if}
							{#if data.user.isModerator}
								<DropdownMenu.Item onSelect={() => (location.href = '/moderation')}>
									Moderation
								</DropdownMenu.Item>
							{/if}
							<DropdownMenu.Separator />
							<DropdownMenu.Item onSelect={() => signOutForm?.requestSubmit()}>
								Sign out
							</DropdownMenu.Item>
						</DropdownMenu.Content>
					</DropdownMenu.Root>
					<form
						method="POST"
						action="/login?/signOut"
						bind:this={signOutForm}
						class="hidden"
					></form>
				{:else}
					<Button size="sm" href="/login?redirect={encodeURIComponent(page.url.pathname)}">
						Sign in
					</Button>
				{/if}
			</nav>
		</div>
	</header>

	<main class="mx-auto w-full max-w-6xl flex-1 px-4 py-8">
		{@render children()}
	</main>

	<footer class="border-t py-6 text-center text-xs text-muted-foreground">
		Extensions for <a class="underline" href="https://github.com/project-turtle/turtle-shell">
			Turtle Shell
		</a>. Packages are hosted on their authors' GitHub repositories; only install extensions you
		trust.
	</footer>
</div>
