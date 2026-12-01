// utils/keyboardShortcuts.ts
// Matching keyboard events to shortcuts. Works from the character a key types (`event.key`), never the key's
// position (`event.code`), so `/` matches however a layout types it (on Icelandic it's Shift+7).
import { type KeyCombo, keyComboProblem } from "@animulog/shared";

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

// Keys pressed on their own while a combination is being held down
const MODIFIER_KEYS = new Set(["Shift", "Control", "Alt", "AltGraph", "Meta", "CapsLock", "OS"]);

export const isModifierKey = (key: string): boolean => MODIFIER_KEYS.has(key);

/** What a key press would be as a shortcut, for changing one in Settings: its keys, or why it can't be used. */
export const keyComboFromEvent = (event: KeyEventLike): { keyCombo: KeyCombo; problem: null } | { keyCombo: null; problem: string } => {
	if (event.isComposing || event.key === "Dead") return { keyCombo: null, problem: "That key waits for another to make a character. Pick another key." };
	if (event.altKey) return { keyCombo: null, problem: "Alt and AltGr combinations can't be used: AltGr types characters such as @ and {." };

	const holdsCtrl = event.ctrlKey || event.metaKey;
	if (holdsCtrl && event.shiftKey) return { keyCombo: null, problem: "Ctrl+Shift combinations can't be used." };

	const keyCombo: KeyCombo = holdsCtrl ? { key: event.key.toLowerCase(), ctrl: true } : { key: event.key, ctrl: false };
	const problem = keyComboProblem(keyCombo);
	return problem ? { keyCombo: null, problem } : { keyCombo, problem: null };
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

/**
 * The keys to show for a combo, one string per key cap, e.g. `["Ctrl", "K"]`. A single key is shown as the
 * character it types, so `n` and `N` (Shift+N) look different, as they behave.
 */
export const keyCapsFor = (keyCombo: KeyCombo, isMac: boolean): string[] => {
	if (keyCombo.ctrl) return [isMac ? "⌘" : "Ctrl", keyCombo.key.toUpperCase()];
	return [keyCombo.key === "-" ? "−" : keyCombo.key];
};

/** The combo in `aria-keyshortcuts` form, e.g. `Control+K`. `+` is that attribute's separator, so it's written `Plus`. */
export const ariaKeyShortcutsFor = (keyCombo: KeyCombo, isMac: boolean): string => {
	if (keyCombo.ctrl) return `${isMac ? "Meta" : "Control"}+${keyCombo.key.toUpperCase()}`;
	return keyCombo.key === "+" ? "Plus" : keyCombo.key;
};
