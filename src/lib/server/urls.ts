/** A file in a repo at a commit, served by GitHub with its real content type and CORS. */
export function rawUrl(fullName: string, sha: string, path: string): string {
	return `https://raw.githubusercontent.com/${fullName}/${sha}/${path
		.split('/')
		.map(encodeURIComponent)
		.join('/')}`;
}
