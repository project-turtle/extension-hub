import { describe, expect, it } from 'vitest';
import {
	compareVersions,
	isApiCompatible,
	newestRunnable,
	parseRepo,
	SHELL_API_VERSION,
	validate
} from './manifest.ts';

const base = { id: 'com.example.pomodoro', version: '1.0.0', apiVersion: 1 };

describe('validate', () => {
	it('accepts the pomodoro example and fills defaults', () => {
		const m = validate({ ...base, name: 'Pomodoro Timer', icon: 'icons/pomodoro-symbolic.svg' });
		expect(m).toMatchObject({
			id: 'com.example.pomodoro',
			entry: 'extension.js',
			compatible: true,
			screenshots: [],
			categories: []
		});
	});

	it.each([
		[{ ...base, id: 'Com.Example' }, /valid extension id/],
		[{ ...base, id: 'a..b' }, /valid extension id/],
		[{ ...base, version: 'one' }, /"version"/],
		[{ ...base, apiVersion: '1' }, /"apiVersion"/],
		[{ ...base, apiVersion: '1.1.0' }, /"apiVersion"/],
		[{ ...base, apiVersion: 1.5 }, /"apiVersion"/],
		[{ ...base, entry: '../x.js' }, /"entry"/],
		[{ ...base, entry: 'main.ts' }, /"entry"/],
		[{ ...base, icon: '/etc/passwd' }, /"icon"/],
		[{ ...base, repository: 'not a repo' }, /"repository"/],
		[{ ...base, screenshots: ['../a.png'] }, /"screenshots"/],
		[{ ...base, screenshots: ['notes.txt'] }, /"screenshots"/],
		[[], /JSON object/]
	])('refuses %j', (json, message) => {
		expect(() => validate(json)).toThrow(message);
	});

	it('marks unknown API versions incompatible instead of refusing them', () => {
		expect(validate({ ...base, apiVersion: 2 }).compatible).toBe(false);
		expect(validate({ ...base, apiVersion: '1.9' }).compatible).toBe(false);
	});

	it('reads API versions as "major.minor" (the integer 1 is "1.0")', () => {
		expect(SHELL_API_VERSION).toBe('1.1');
		expect(validate(base)).toMatchObject({ apiVersion: '1.0', compatible: true });
		expect(validate({ ...base, apiVersion: '1.1' })).toMatchObject({ compatible: true });
		expect(isApiCompatible('1.0', '1.5')).toBe(true);
		expect(isApiCompatible('1.5', '1.3')).toBe(false);
		expect(isApiCompatible('1.10', '1.9')).toBe(false);
		expect(isApiCompatible('2.0', '1.9')).toBe(false);
		expect(isApiCompatible(null)).toBe(false);
	});

	it('finds the newest release a shell runs', () => {
		const r = (tag: string, apiVersion: string | null, extra = {}) => ({
			tag,
			apiVersion,
			prerelease: false,
			assetUrl: 'https://x',
			...extra
		});
		const releases = [
			r('v3', '1.2'),
			r('v2.1', '1.1', { prerelease: true }),
			r('v2', '1.1', { assetUrl: null }),
			r('v1.1', '1.1'),
			r('v1', '1.0')
		];
		expect(newestRunnable(releases)?.tag).toBe('v1.1');
		expect(newestRunnable(releases, '1.0')?.tag).toBe('v1');
		expect(newestRunnable(releases, '1.2')?.tag).toBe('v3');
		expect(newestRunnable([r('v9', '2.0')])).toBeNull();
	});

	it('keeps only known categories, once, in order', () => {
		expect(validate({ ...base, categories: ['fun', 'nope', 'system', 'fun'] }).categories).toEqual([
			'fun',
			'system'
		]);
	});

	it('reads the categories of earlier releases as today’s', () => {
		expect(
			validate({ ...base, categories: ['productivity', 'media', 'appearance', 'network'] })
				.categories
		).toEqual(['utilities', 'sound-display', 'connectivity']);
	});
});

describe('compareVersions', () => {
	it('orders like the shell', () => {
		expect(compareVersions('1.2.10', '1.2.9')).toBeGreaterThan(0);
		expect(compareVersions('1.0.0-beta', '1.0.0')).toBeLessThan(0);
		expect(compareVersions('v2', '2.0.0')).toBe(0);
	});
});

describe('parseRepo', () => {
	it.each([
		['owner/repo', 'owner/repo'],
		['github:owner/repo', 'owner/repo'],
		['https://github.com/owner/repo.git', 'owner/repo'],
		['https://github.com/owner/repo/', 'owner/repo'],
		['owner/repo/extra', null],
		['../x', null]
	])('%s → %s', (input, expected) => {
		expect(parseRepo(input)).toBe(expected);
	});
});
