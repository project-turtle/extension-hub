import { drizzle } from 'drizzle-orm/libsql';
import * as schema from './schema.ts';
import { DATABASE_URL, DATABASE_AUTH_TOKEN } from '$app/env/private';

if (!DATABASE_URL) throw new Error('DATABASE_URL is not set');

// One driver for both hosts: a local file needs the native libSQL client
// (dev, self-hosted); Turso uses the pure HTTP one (serverless-friendly, no
// native code on Vercel).
const { createClient } = DATABASE_URL.startsWith('file:')
	? await import('@libsql/client')
	: await import('@libsql/client/web');

const client = createClient({ url: DATABASE_URL, authToken: DATABASE_AUTH_TOKEN });

export const db = drizzle(client, { schema });
