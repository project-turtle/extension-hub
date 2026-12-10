const compact = new Intl.NumberFormat('en', { notation: 'compact', maximumFractionDigits: 1 });
const dateFmt = new Intl.DateTimeFormat('en', { dateStyle: 'medium' });

export const formatCount = (n: number) => compact.format(n);

export const formatDate = (d: Date | string | null | undefined) =>
	d ? dateFmt.format(new Date(d)) : '—';

export function formatBytes(n: number | null | undefined) {
	if (!n) return '—';
	if (n < 1024) return `${n} B`;
	if (n < 1048576) return `${(n / 1024).toFixed(1)} KB`;
	return `${(n / 1048576).toFixed(1)} MB`;
}

export function timeAgo(d: Date | string | null | undefined) {
	if (!d) return 'never';
	const s = (Date.now() - new Date(d).getTime()) / 1000;
	if (s < 60) return 'just now';
	const units: [number, string][] = [
		[60, 'minute'],
		[3600, 'hour'],
		[86400, 'day'],
		[2592000, 'month'],
		[31536000, 'year']
	];
	let [div, name] = units[0];
	for (const u of units) if (s >= u[0]) [div, name] = u;
	const n = Math.floor(s / div);
	return `${n} ${name}${n === 1 ? '' : 's'} ago`;
}
