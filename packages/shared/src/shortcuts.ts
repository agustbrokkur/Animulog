// Keyboard shortcuts: their ids, default keys, and the rules for keys a shortcut can be changed to.
// Shared because rebinds are stored in settings.json and checked by the server as well as the Settings page.

export const SHORTCUT_IDS = ["openPalette", "showShortcuts", "focusSearch", "nextEpisode", "previousEpisode"] as const;
export type ShortcutId = (typeof SHORTCUT_IDS)[number];

/**
 * A shortcut's keys. `key` is the character the key types (`KeyboardEvent.key`), not its position, so `/` matches
 * however a layout types it. With `ctrl`, `key` is a lowercase letter and Ctrl (⌘ on a Mac) is held.
 */
export type KeyCombo = { key: string; ctrl: boolean };

/** Shortcuts changed in Settings. A shortcut that isn't listed uses its default. */
export type ShortcutKeys = Partial<Record<ShortcutId, KeyCombo>>;

export const DEFAULT_SHORTCUT_KEYS: Record<ShortcutId, KeyCombo> = {
	openPalette: { key: "k", ctrl: true },
	showShortcuts: { key: "?", ctrl: false },
	focusSearch: { key: "/", ctrl: false },
	nextEpisode: { key: "+", ctrl: false },
	previousEpisode: { key: "-", ctrl: false },
};

/** Ctrl+letter combinations browsers already use (Chrome and Edge on Windows), with what they do. */
const BROWSER_CTRL_SHORTCUTS: Record<string, string> = {
	a: "Select all",
	c: "Copy",
	d: "Bookmark",
	e: "Search the web",
	f: "Find",
	g: "Find next",
	h: "History",
	j: "Downloads",
	l: "Address bar",
	n: "New window",
	o: "Open file",
	p: "Print",
	r: "Reload",
	s: "Save page",
	t: "New tab",
	u: "View source",
	v: "Paste",
	w: "Close tab",
	x: "Cut",
	y: "Redo",
	z: "Undo",
};

export const sameKeyCombo = (first: KeyCombo, second: KeyCombo): boolean => first.key === second.key && first.ctrl === second.ctrl;

/** Every shortcut's keys: the changed ones from Settings, the defaults for the rest. */
export const resolveShortcutKeys = (shortcutKeys: ShortcutKeys | undefined): Record<ShortcutId, KeyCombo> => ({ ...DEFAULT_SHORTCUT_KEYS, ...shortcutKeys });

/**
 * Why `keyCombo` can't be a shortcut, or null when it can. Single keys must type one visible character
 * (Enter, arrows and Space are left for moving around). With Ctrl, only letters the browser doesn't already use.
 */
export const keyComboProblem = (keyCombo: unknown): string | null => {
	if (!keyCombo || typeof keyCombo !== "object" || Array.isArray(keyCombo)) return "Invalid keys";
	const { key, ctrl } = keyCombo as Record<string, unknown>;
	if (typeof key !== "string" || typeof ctrl !== "boolean") return "Invalid keys";

	if (ctrl) {
		if (!/^[a-z]$/.test(key)) return "With Ctrl, use a letter from A to Z";
		const browserUse = BROWSER_CTRL_SHORTCUTS[key];
		return browserUse ? `Ctrl+${key.toUpperCase()} is the browser's ${browserUse}` : null;
	}
	// Counted in characters, not UTF-16 units, so a letter like ð or 𝔸 counts as one
	if ([...key].length !== 1 || key.trim() === "") return "Use a key that types a single character, such as / or ?";
	return null;
};

/** Why a stored set of changed shortcuts is invalid, or null when it's fine. Two shortcuts can't share keys. */
export const shortcutKeysProblem = (shortcutKeys: unknown): string | null => {
	if (!shortcutKeys || typeof shortcutKeys !== "object" || Array.isArray(shortcutKeys)) return "Invalid shortcutKeys";

	for (const [shortcutId, keyCombo] of Object.entries(shortcutKeys)) {
		if (!(SHORTCUT_IDS as readonly string[]).includes(shortcutId)) return `Unknown shortcut "${shortcutId}"`;
		const problem = keyComboProblem(keyCombo);
		if (problem) return `${shortcutId}: ${problem}`;
	}

	const resolvedKeys = resolveShortcutKeys(shortcutKeys as ShortcutKeys);
	for (const [index, shortcutId] of SHORTCUT_IDS.entries()) {
		const clashingId = SHORTCUT_IDS.slice(index + 1).find((laterId) => sameKeyCombo(resolvedKeys[shortcutId], resolvedKeys[laterId]));
		if (clashingId) return `"${shortcutId}" and "${clashingId}" use the same keys`;
	}
	return null;
};
