// Turtle Extension manifests (manifest.json), checked the way Turtle Shell
// checks them: js/ui/turtle/extensions/manifest.js in turtle-shell. Keep the
// two in step: a package this site accepts must install.
//
// Fields only the site reads (the shell ignores keys it doesn't know):
//   "screenshots": ["docs/shot.png", ...]   paths inside the extension folder
//   "categories":  ["utilities", ...]       ids from CATEGORIES, the first
//                                           one first: Turtle Shell lists the
//                                           extension's controls under it in
//                                           Edit Mode's Controls Palette

// The newest extension API Turtle Shell has (manifest.js API_VERSION in
// turtle-shell: keep them in step). Versions are "major.minor": a new minor
// only adds things, a new major breaks extensions. A shell runs an
// extension of its own major whose minor isn't newer ("1.0" runs on a 1.1
// shell, "1.2" doesn't). The integer 1 of the first manifests is "1.0".
export const SHELL_API_VERSION = '1.1';
export const PACKAGE_SUFFIX = '.turtle-ext';
// Icons the shell can show (ExtensionContext.icon()).
export const ICON_EXTENSIONS = ['.svg', '.png'];
export const SCREENSHOT_EXTENSIONS = ['.png', '.jpg', '.jpeg', '.webp', '.gif'];
export const MAX_SCREENSHOTS = 8;

// The same categories, in the same order, as Turtle Shell's Controls Palette
// (js/ui/turtle/controls/categories.js in turtle-shell: keep them in step).
export const CATEGORIES = [
	{
		id: 'connectivity',
		name: 'Connectivity',
		description: 'Networks, VPNs, Bluetooth, and the devices you connect: phones, drives, printers.'
	},
	{
		id: 'sound-display',
		name: 'Sound & Display',
		description:
			'Volume, microphone, music and video playback, brightness, night light, themes and wallpapers, screen rotation.'
	},
	{
		id: 'system',
		name: 'System & Hardware',
		description:
			'The computer itself: battery and power, keyboard, touchpad and mouse, accessibility, updates, system monitors, settings, locking and shutting down.'
	},
	{
		id: 'utilities',
		name: 'Utilities',
		description:
			'Tools and live info: timers, clipboard, screenshots, keeping awake, Do Not Disturb, weather.'
	},
	{ id: 'fun', name: 'Fun', description: 'Just for fun: games, pets, jokes.' },
	{ id: 'other', name: 'Other', description: 'Anything else, like tweaks to the shell itself.' }
] as const;
export type CategoryId = (typeof CATEGORIES)[number]['id'];
const CATEGORY_IDS = new Set<string>(CATEGORIES.map((c) => c.id));

// When more than one category seems to fit (also on /submit).
export const CATEGORY_RULES = [
	'Only shows readings: where what it measures is (CPU and temperatures: System & Hardware; network speed: Connectivity).',
	'Something you connect, and its battery: Connectivity. The computer’s own parts: System & Hardware.',
	'An online service (cloud sync, mail, chat): Utilities. Connectivity is for the connection itself.',
	'Looks (themes, wallpapers, window effects): Sound & Display. Fun is for things with no practical use.',
	'About the shell itself (workspaces, tray icons): Other.'
];

// Categories of earlier releases (until 2026-12): read as today's.
const OLD_CATEGORIES: Record<string, CategoryId> = {
	network: 'connectivity',
	media: 'sound-display',
	appearance: 'sound-display',
	productivity: 'utilities',
	developer: 'utilities'
};

const ID_RE = /^[a-z0-9][a-z0-9.-]*[a-z0-9]$/;
const ID_MAX = 80;
const REPO_RE = /^[A-Za-z0-9-]+\/[A-Za-z0-9._-]+$/;
const VERSION_RE = /^\d+(\.\d+){0,3}([-+][0-9A-Za-z.-]+)?$/;
const API_RE = /^(\d{1,4})\.(\d{1,4})$/;

/** "1.1" or an integer (1 is "1.0") → its parts; null when it isn't one. */
export function parseApiVersion(v: unknown): { major: number; minor: number } | null {
	if (typeof v === 'number' && Number.isInteger(v) && v >= 0) return { major: v, minor: 0 };
	const m = typeof v === 'string' ? API_RE.exec(v) : null;
	return m ? { major: Number(m[1]), minor: Number(m[2]) } : null;
}

/** Always "major.minor" (null when it isn't an API version). */
export function formatApiVersion(v: unknown): string | null {
	const p = parseApiVersion(v);
	return p ? `${p.major}.${p.minor}` : null;
}

/** Whether a shell with the API `shell` runs an extension that needs `need`. */
export function isApiCompatible(need: unknown, shell: unknown = SHELL_API_VERSION): boolean {
	const n = parseApiVersion(need);
	const s = parseApiVersion(shell);
	return !!n && !!s && n.major === s.major && n.minor <= s.minor;
}

export class ManifestError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'ManifestError';
	}
}

export interface Manifest {
	id: string;
	name: string;
	version: string;
	apiVersion: string;
	description: string;
	author: string;
	license: string;
	homepage: string;
	repository: string | null;
	entry: string;
	icon: string | null;
	compatible: boolean;
	// Site-only.
	screenshots: string[];
	categories: CategoryId[];
}

export function isValidId(id: unknown): id is string {
	return typeof id === 'string' && id.length <= ID_MAX && ID_RE.test(id) && !id.includes('..');
}

export function isValidRepo(repo: unknown): repo is string {
	return (
		typeof repo === 'string' &&
		REPO_RE.test(repo) &&
		!repo.split('/').some((p) => p === '.' || p === '..')
	);
}

export function isSafeRelativePath(path: unknown): path is string {
	if (typeof path !== 'string' || !path || path.startsWith('/') || path.includes('\\'))
		return false;
	return !path.split('/').some((p) => p === '..' || p === '');
}

/**
 * The newest release a shell with that API runs (releases newest first):
 * what Turtle Shell installs when the latest needs a newer API.
 */
export function newestRunnable<
	R extends { apiVersion: string | null; prerelease: boolean; assetUrl: string | null }
>(releases: R[], shell: string = SHELL_API_VERSION): R | null {
	return (
		releases.find((r) => !r.prerelease && !!r.assetUrl && isApiCompatible(r.apiVersion, shell)) ??
		null
	);
}

const hasExtension = (path: string, exts: string[]) =>
	exts.some((e) => path.toLowerCase().endsWith(e));

/** Checks a parsed manifest.json; throws ManifestError with a message for the author. */
export function validate(json: unknown): Manifest {
	if (!json || typeof json !== 'object' || Array.isArray(json))
		throw new ManifestError("manifest.json isn't a JSON object");
	const obj = json as Record<string, unknown>;
	const str = (key: string): string | null => {
		const v = obj[key];
		if (v === undefined || v === null) return null;
		if (typeof v !== 'string') throw new ManifestError(`"${key}" must be a string`);
		return v;
	};

	const id = str('id');
	if (!isValidId(id))
		throw new ManifestError(
			`"${id}" isn't a valid extension id (lowercase letters, digits, dots and dashes)`
		);
	const name = str('name') || id;
	const version = str('version');
	if (!version || !VERSION_RE.test(version))
		throw new ManifestError(`"version" must look like 1.2.3 (got ${JSON.stringify(obj.version)})`);
	const apiVersion = formatApiVersion(obj.apiVersion);
	if (!apiVersion)
		throw new ManifestError(
			`"apiVersion" must look like "1.1" (got ${JSON.stringify(obj.apiVersion)})`
		);
	const entry = str('entry') ?? 'extension.js';
	if (!isSafeRelativePath(entry) || !entry.endsWith('.js'))
		throw new ManifestError(`"entry" must be a .js file inside the extension (got ${entry})`);
	const icon = str('icon');
	if (icon !== null && !isSafeRelativePath(icon))
		throw new ManifestError('"icon" must be a path inside the extension');
	const repository = str('repository');
	if (repository !== null && !isValidRepo(repository))
		throw new ManifestError('"repository" must look like owner/repo');

	return {
		id,
		name,
		version,
		apiVersion,
		description: str('description') ?? '',
		author: str('author') ?? '',
		license: str('license') ?? '',
		homepage: str('homepage') ?? '',
		repository,
		entry,
		icon,
		compatible: isApiCompatible(apiVersion),
		screenshots: siteList(obj.screenshots, 'screenshots')
			.filter((p) => {
				if (!isSafeRelativePath(p) || !hasExtension(p, SCREENSHOT_EXTENSIONS))
					throw new ManifestError(
						`"screenshots" entries must be image paths inside the extension (got ${p})`
					);
				return true;
			})
			.slice(0, MAX_SCREENSHOTS),
		categories: [
			...new Set(
				siteList(obj.categories, 'categories')
					.map((c) => OLD_CATEGORIES[c] ?? c)
					.filter((c): c is CategoryId => CATEGORY_IDS.has(c))
			)
		]
	};
}

function siteList(value: unknown, key: string): string[] {
	if (value === undefined || value === null) return [];
	if (!Array.isArray(value) || value.some((v) => typeof v !== 'string'))
		throw new ManifestError(`"${key}" must be a list of strings`);
	return [...new Set(value as string[])];
}

/** Warnings that don't block a listing but that the author should fix. */
export function manifestWarnings(m: Manifest): string[] {
	const w: string[] = [];
	if (!m.compatible)
		w.push(
			`It needs extension API ${m.apiVersion}; Turtle Shell has ${SHELL_API_VERSION}: it installs an older release that runs, if there is one`
		);
	if (!m.description) w.push('No "description": listings show it under the name');
	if (!m.icon) w.push('No "icon": a placeholder is shown');
	else if (!hasExtension(m.icon, ICON_EXTENSIONS))
		w.push('"icon" should be an .svg or .png (what the shell can show)');
	if (!m.license) w.push('No "license"');
	return w;
}

/** 1.2.10 > 1.2.9; a pre-release is lower. Same order as the shell. */
export function compareVersions(a: string, b: string): number {
	const parse = (v: string) => {
		const [main, pre = null] = String(v).replace(/^v/i, '').split(/-(.*)/s);
		return {
			nums: main
				.split('+')[0]
				.split('.')
				.map((n) => parseInt(n, 10) || 0),
			pre
		};
	};
	const pa = parse(a),
		pb = parse(b);
	for (let i = 0; i < Math.max(pa.nums.length, pb.nums.length); i++) {
		const d = (pa.nums[i] ?? 0) - (pb.nums[i] ?? 0);
		if (d) return d;
	}
	if (pa.pre === pb.pre) return 0;
	if (pa.pre === null) return 1;
	if (pb.pre === null) return -1;
	return pa.pre < pb.pre ? -1 : 1;
}

/** Parses "owner/repo", "github:owner/repo" or a github.com URL. */
export function parseRepo(input: string): string | null {
	const s = String(input ?? '')
		.trim()
		.replace(/^github:/, '')
		.replace(/^https?:\/\/(www\.)?github\.com\//, '')
		.replace(/\.git$/, '')
		.replace(/\/+$/, '');
	return isValidRepo(s) ? s : null;
}
