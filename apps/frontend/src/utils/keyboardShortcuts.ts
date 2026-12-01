// utils/keyboardShortcuts.ts
// Matching keyboard events to shortcuts. Works from the character a key types (`event.key`), never the key's
// position (`event.code`), so `/` matches however a layout types it (on Icelandic it's Shift+7).

/** A shortcut's keys. `key` is the character typed; `ctrl` adds Ctrl (⌘ on a Mac). */
export interface KeyCombo {
	key: string;
	ctrl?: boolean;
}

/** The parts of a `KeyboardEvent` the matching reads, so tests can pass plain objects. */
export type KeyEventLike = Pick<KeyboardEvent, "key" | "ctrlKey" | "metaKey" | "altKey" | "shiftKey" | "isComposing">;

export const matchesKeyCombo = (event: KeyEventLike, keyCombo: KeyCombo): boolean => {
	// Still composing a character: an input method, or a dead key such as ´ waiting for its letter
	if (event.isComposing || event.key === "Dead") return false;
	// Windows sends AltGr as Ctrl+Alt, so anything with Alt is someone typing a character such as @ or {
	if (event.altKey) return false;

	if (keyCombo.ctrl) {
		// Shift is left out: Ctrl+Shift+K opens Firefox's console
		return (event.ctrlKey || event.metaKey) && !event.shiftKey && event.key.toLowerCase() === keyCombo.key;
	}
	// Shift is allowed, since `/`, `?` and `+` need it on many layouts
	return !event.ctrlKey && !event.metaKey && event.key === keyCombo.key;
};

// Input types that hold no typed text, so a single-key shortcut can fire while one has focus
const NON_TEXT_INPUT_TYPES = new Set(["button", "checkbox", "color", "file", "image", "radio", "range", "reset", "submit"]);

interface ElementLike {
	tagName?: string;
	type?: string;
	isContentEditable?: boolean;
}

/** Whether keys pressed in `target` type text, so single-key shortcuts should leave them alone. */
export const isTypingTarget = (target: EventTarget | null): boolean => {
	if (!target || typeof target !== "object") return false;
	const element = target as ElementLike;
	if (element.isContentEditable) return true;
	if (element.tagName === "TEXTAREA" || element.tagName === "SELECT") return true;
	return element.tagName === "INPUT" && !NON_TEXT_INPUT_TYPES.has(element.type ?? "text");
};

export const isMacPlatform = (): boolean => typeof navigator !== "undefined" && /Mac|iPhone|iPad/.test(navigator.platform);

/** The keys to show for a combo, one string per key cap, e.g. `["Ctrl", "K"]`. */
export const keyCapsFor = (keyCombo: KeyCombo, isMac: boolean): string[] => {
	const keyCap = keyCombo.key === "-" ? "−" : keyCombo.key.toUpperCase();
	return keyCombo.ctrl ? [isMac ? "⌘" : "Ctrl", keyCap] : [keyCap];
};
