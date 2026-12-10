/**
 * A 1-click install link. Turtle Shell opens `turtle-ext://` links with `turtle-ext open`
 * (data/org.gnome.Shell.Turtle.Extensions.desktop in turtle-shell), which installs the latest
 * release from GitHub, with automatic updates, after the shell's Install dialog says yes.
 * The shell also takes `&tag=` (pins it, updates off) and `&sha256=`.
 */
export function installUrl(repo: string): string {
	return `turtle-ext://install?${new URLSearchParams({ repo })}`;
}
