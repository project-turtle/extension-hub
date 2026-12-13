import { describe, expect, it } from 'vitest';
import { compareVersions, parseRepo, validate } from './manifest.ts';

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
