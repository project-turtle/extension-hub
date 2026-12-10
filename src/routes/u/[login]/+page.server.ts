import { error } from '@sveltejs/kit';
import { sql } from 'drizzle-orm';
import { db } from '#lib/server/db/index.ts';
import { user } from '#lib/server/db/schema.ts';
import { extensionsByOwner } from '#lib/server/extensions.ts';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ params }) => {
	const [author] = await db
		.select({ id: user.id, name: user.name, image: user.image, login: user.githubLogin })
		.from(user)
		.where(sql`lower(${user.githubLogin}) = ${params.login.toLowerCase()}`);
	if (!author) error(404, 'No such author');
	return {
		author: { name: author.name, image: author.image, login: author.login },
		extensions: await extensionsByOwner(author.id)
	};
};
