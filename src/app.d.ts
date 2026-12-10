import type { auth } from '#lib/server/auth.ts';

type Session = typeof auth.$Infer.Session;

// See https://svelte.dev/docs/kit/types#app.d.ts
declare global {
	namespace App {
		interface Locals {
			user?: Session['user'];
			session?: Session['session'];
		}
	}
}

export {};
