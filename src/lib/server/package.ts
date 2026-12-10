// Checks a .turtle-ext package (a renamed ZIP) the way Turtle Shell's
// installer does (inspectZip() + findRoot() + manifest.load() in
// turtle-shell/js/ui/turtle/extensions/), so the site only lists packages
// that install.

import { unzipSync } from 'fflate';
import {
	ICON_EXTENSIONS,
	ManifestError,
	manifestWarnings,
	validate,
	type Manifest
} from '#lib/manifest.ts';

export const MAX_ARCHIVE_BYTES = 20 * 1024 * 1024;
export const MAX_UNPACKED_BYTES = 50 * 1024 * 1024;
export const MAX_FILES = 1000;

export class PackageError extends Error {
	constructor(message: string) {
		super(message);
		this.name = 'PackageError';
	}
}

interface ZipEntry {
	name: string;
	size: number;
	isDir: boolean;
}

/** Reads the central directory and refuses what the shell refuses. */
export function inspectZip(bytes: Uint8Array): ZipEntry[] {
	if (bytes.byteLength > MAX_ARCHIVE_BYTES)
		throw new PackageError(`The package is larger than ${MAX_ARCHIVE_BYTES / 1048576} MiB`);
	const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
	const len = bytes.byteLength;
	let eocd = -1;
	for (let i = len - 22; i >= Math.max(0, len - 22 - 65535); i--) {
		if (view.getUint32(i, true) === 0x06054b50) {
			eocd = i;
			break;
		}
	}
	if (eocd < 0) throw new PackageError("The package isn't a ZIP file");
	const count = view.getUint16(eocd + 10, true);
	const cdSize = view.getUint32(eocd + 12, true);
	const cdOffset = view.getUint32(eocd + 16, true);
	if (count === 0xffff || cdOffset === 0xffffffff)
		throw new PackageError("ZIP64 archives aren't supported");
	if (count > MAX_FILES) throw new PackageError(`The package has more than ${MAX_FILES} files`);
	if (cdOffset + cdSize > len) throw new PackageError('The package is damaged');

	const decoder = new TextDecoder();
	const entries: ZipEntry[] = [];
	let total = 0;
	let pos = cdOffset;
	for (let n = 0; n < count; n++) {
		if (pos + 46 > len || view.getUint32(pos, true) !== 0x02014b50)
			throw new PackageError('The package is damaged');
		const madeBy = view.getUint16(pos + 4, true) >> 8;
		const flags = view.getUint16(pos + 8, true);
		const size = view.getUint32(pos + 24, true);
		const nameLen = view.getUint16(pos + 28, true);
		const extraLen = view.getUint16(pos + 30, true);
		const commentLen = view.getUint16(pos + 32, true);
		const external = view.getUint32(pos + 38, true);
		const name = decoder.decode(bytes.subarray(pos + 46, pos + 46 + nameLen));
		pos += 46 + nameLen + extraLen + commentLen;
		if (flags & 1) throw new PackageError("Encrypted archives aren't supported");
		if (size === 0xffffffff) throw new PackageError("ZIP64 archives aren't supported");
		const parts = name.replace(/\\/g, '/').split('/');
		if (name.startsWith('/') || /^[A-Za-z]:/.test(name) || parts.includes('..'))
			throw new PackageError(`The package has an unsafe path (${name})`);
		const mode = external >>> 16;
		if (madeBy === 3 && mode) {
			const type = mode & 0o170000;
			if (type === 0o120000) throw new PackageError(`The package contains a link (${name})`);
			if (type && type !== 0o100000 && type !== 0o040000)
				throw new PackageError(`The package contains a special file (${name})`);
		}
		total += size;
		if (total > MAX_UNPACKED_BYTES)
			throw new PackageError(
				`The package unpacks to more than ${MAX_UNPACKED_BYTES / 1048576} MiB`
			);
		entries.push({ name: name.replace(/\\/g, '/'), size, isDir: name.endsWith('/') });
	}
	return entries;
}

/** The folder holding manifest.json: '' (flat) or its only top folder ("name/"). */
export function findRoot(entries: ZipEntry[]): string {
	const names = entries.map((e) => e.name).filter((n) => !n.startsWith('__MACOSX'));
	if (names.includes('manifest.json')) return '';
	const tops = new Set(names.map((n) => n.split('/')[0]));
	if (tops.size === 1) {
		const [top] = tops;
		if (names.includes(`${top}/manifest.json`)) return `${top}/`;
	}
	throw new PackageError('The package has no manifest.json (at its top or in its only folder)');
}

export interface InspectedPackage {
	manifest: Manifest;
	sha256: string;
	size: number;
	warnings: string[];
	/** The paths inside the package (relative to the extension folder). */
	files: Set<string>;
}

export async function sha256Hex(bytes: Uint8Array): Promise<string> {
	const digest = await crypto.subtle.digest('SHA-256', bytes as Uint8Array<ArrayBuffer>);
	return [...new Uint8Array(digest)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/** Everything the site needs from a .turtle-ext: its manifest, hash and file list. */
export async function inspectPackage(bytes: Uint8Array): Promise<InspectedPackage> {
	const entries = inspectZip(bytes);
	const root = findRoot(entries);
	const files = new Set(
		entries.filter((e) => !e.isDir && e.name.startsWith(root)).map((e) => e.name.slice(root.length))
	);
	let raw: Uint8Array | undefined;
	try {
		raw = unzipSync(bytes, { filter: (f) => f.name === `${root}manifest.json` })[
			`${root}manifest.json`
		];
	} catch (e) {
		throw new PackageError(`Can't unpack the package: ${(e as Error).message}`);
	}
	let json: unknown;
	try {
		json = JSON.parse(new TextDecoder().decode(raw));
	} catch (e) {
		throw new PackageError(`manifest.json isn't valid JSON: ${(e as Error).message}`);
	}
	let manifest: Manifest;
	try {
		manifest = validate(json);
	} catch (e) {
		if (e instanceof ManifestError) throw new PackageError(e.message);
		throw e;
	}
	if (!files.has(manifest.entry))
		throw new PackageError(`The entry ${manifest.entry} isn't in the package`);

	const warnings = manifestWarnings(manifest);
	if (manifest.icon && !files.has(manifest.icon))
		warnings.push(`The icon ${manifest.icon} isn't in the package`);
	if (manifest.icon && !ICON_EXTENSIONS.some((e) => manifest.icon!.toLowerCase().endsWith(e)))
		manifest.icon = null;
	return { manifest, sha256: await sha256Hex(bytes), size: bytes.byteLength, warnings, files };
}
