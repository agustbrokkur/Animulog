import { describe, expect, it } from "vitest";
import { DEFAULT_SHORTCUT_KEYS, keyComboProblem, resolveShortcutKeys, shortcutKeysProblem } from "./shortcuts.ts";

describe("keyComboProblem", () => {
	it("accepts one typed character, or Ctrl with a letter the browser doesn't use", () => {
		expect(keyComboProblem({ key: "/", ctrl: false })).toBeNull();
		expect(keyComboProblem({ key: "ð", ctrl: false })).toBeNull();
		expect(keyComboProblem({ key: "N", ctrl: false })).toBeNull();
		expect(keyComboProblem({ key: "k", ctrl: true })).toBeNull();
		expect(keyComboProblem({ key: "m", ctrl: true })).toBeNull();
	});

	it("refuses named keys, spaces, and Ctrl with anything but a free lowercase letter", () => {
		expect(keyComboProblem({ key: "Enter", ctrl: false })).toMatch(/single character/);
		expect(keyComboProblem({ key: " ", ctrl: false })).toMatch(/single character/);
		expect(keyComboProblem({ key: "", ctrl: false })).toMatch(/single character/);
		expect(keyComboProblem({ key: "K", ctrl: true })).toBe("With Ctrl, use a letter from A to Z");
		expect(keyComboProblem({ key: "f", ctrl: true })).toBe("Ctrl+F is the browser's Find");
	});

	it("refuses anything that isn't a key combo", () => {
		expect(keyComboProblem(null)).toBe("Invalid keys");
		expect(keyComboProblem({ key: "/" })).toBe("Invalid keys");
		expect(keyComboProblem({ key: 7, ctrl: false })).toBe("Invalid keys");
	});
});

describe("shortcutKeysProblem", () => {
	it("accepts no changes, or changes to free keys", () => {
		expect(shortcutKeysProblem({})).toBeNull();
		expect(shortcutKeysProblem({ focusSearch: { key: "s", ctrl: false }, openPalette: { key: "m", ctrl: true } })).toBeNull();
	});

	it("refuses unknown shortcuts and invalid keys", () => {
		expect(shortcutKeysProblem({ fly: { key: "f", ctrl: false } })).toBe('Unknown shortcut "fly"');
		expect(shortcutKeysProblem({ focusSearch: { key: "p", ctrl: true } })).toBe("focusSearch: Ctrl+P is the browser's Print");
		expect(shortcutKeysProblem([])).toBe("Invalid shortcutKeys");
	});

	it("refuses two shortcuts on the same keys, counting the defaults", () => {
		expect(shortcutKeysProblem({ focusSearch: { key: "?", ctrl: false } })).toBe('"showShortcuts" and "focusSearch" use the same keys');
		// Swapping two shortcuts' keys is fine once both are changed
		expect(shortcutKeysProblem({ focusSearch: { key: "?", ctrl: false }, showShortcuts: { key: "/", ctrl: false } })).toBeNull();
	});
});

describe("resolveShortcutKeys", () => {
	it("uses the changed keys where there are some, and the defaults elsewhere", () => {
		const resolvedKeys = resolveShortcutKeys({ nextEpisode: { key: "]", ctrl: false } });
		expect(resolvedKeys.nextEpisode).toEqual({ key: "]", ctrl: false });
		expect(resolvedKeys.openPalette).toEqual(DEFAULT_SHORTCUT_KEYS.openPalette);
		expect(resolveShortcutKeys(undefined)).toEqual(DEFAULT_SHORTCUT_KEYS);
	});
});
