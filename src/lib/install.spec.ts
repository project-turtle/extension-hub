import { describe, expect, it } from 'vitest';
import { installUrl } from './install.ts';

describe('installUrl', () => {
	it('links to the latest release of a repo', () => {
		const url = new URL(installUrl('rylydou/turtle-pomodoro'));
		expect(url.protocol).toBe('turtle-ext:');
		expect(url.host).toBe('install');
		expect(url.searchParams.get('repo')).toBe('rylydou/turtle-pomodoro');
		expect([...url.searchParams.keys()]).toEqual(['repo']);
	});
});
