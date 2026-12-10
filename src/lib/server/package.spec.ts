import { describe, expect, it } from 'vitest';
import { strToU8, zipSync, type Zippable } from 'fflate';
import { inspectPackage } from './package.ts';

const manifest = {
	id: 'com.example.pomodoro',
	name: 'Pomodoro Timer',
	version: '1.0.0',
	apiVersion: 1,
	description: 'Focus timer in the top bar and quick settings.',
	license: 'GPL-2.0-or-later',
	icon: 'icons/pomodoro-symbolic.svg'
};

const files = (m: object = manifest): Zippable => ({
	'manifest.json': strToU8(JSON.stringify(m)),
	'extension.js': strToU8('export default class {}'),
	icons: { 'pomodoro-symbolic.svg': strToU8('<svg/>') }
});

// Sets the Unix mode of one central directory entry (made on Unix).
function setMode(zip: Uint8Array, name: string, mode: number) {
	const view = new DataView(zip.buffer);
	const target = new TextEncoder().encode(name);
	for (let i = 0; i < zip.length - 4; i++) {
		if (view.getUint32(i, true) !== 0x02014b50) continue;
		const nameLen = view.getUint16(i + 28, true);
		const entry = zip.subarray(i + 46, i + 46 + nameLen);
		if (entry.length === target.length && entry.every((b, j) => b === target[j])) {
			view.setUint16(i + 4, (3 << 8) | 20, true);
			view.setUint32(i + 38, mode << 16, true);
		}
	}
	return zip;
}

describe('inspectPackage', () => {
	it('reads a flat package', async () => {
		const pkg = await inspectPackage(zipSync(files()));
		expect(pkg.manifest.id).toBe('com.example.pomodoro');
		expect(pkg.sha256).toMatch(/^[0-9a-f]{64}$/);
		expect(pkg.files.has('icons/pomodoro-symbolic.svg')).toBe(true);
		expect(pkg.warnings).toEqual([]);
	});

	it('reads a package with one top folder', async () => {
		const pkg = await inspectPackage(zipSync({ pomodoro: files() }));
		expect(pkg.manifest.id).toBe('com.example.pomodoro');
		expect(pkg.files.has('extension.js')).toBe(true);
	});

	it('refuses a package without manifest.json', async () => {
		await expect(inspectPackage(zipSync({ 'README.md': strToU8('hi') }))).rejects.toThrow(
			/no manifest\.json/
		);
	});

	it('refuses a missing entry', async () => {
		const { 'extension.js': _, ...rest } = files() as Record<string, Uint8Array>;
		await expect(inspectPackage(zipSync(rest))).rejects.toThrow(/entry extension\.js/);
	});

	it('refuses symlinks', async () => {
		const zip = setMode(zipSync(files()), 'extension.js', 0o120777);
		await expect(inspectPackage(zip)).rejects.toThrow(/link/);
	});

	it('refuses .. paths', async () => {
		const zip = zipSync({ ...files(), 'xx/evil.js': strToU8('') });
		// Same length, so offsets stay valid.
		const bytes = new TextEncoder().encode('xx/evil.js');
		const evil = new TextEncoder().encode('../evil.js');
		for (let i = 0; i < zip.length - bytes.length; i++)
			if (bytes.every((b, j) => zip[i + j] === b)) zip.set(evil, i);
		await expect(inspectPackage(zip)).rejects.toThrow(/unsafe path/);
	});

	it('refuses something that is not a ZIP', async () => {
		await expect(inspectPackage(strToU8('not a zip'))).rejects.toThrow(/isn't a ZIP/);
	});

	it('warns about a missing icon and description', async () => {
		const { description: _, ...m } = manifest;
		const zip = zipSync({ ...files(m), icons: {} });
		const pkg = await inspectPackage(zip);
		expect(pkg.warnings.join('\n')).toMatch(/description/);
		expect(pkg.warnings.join('\n')).toMatch(/icon .* isn't in the package/);
	});
});
