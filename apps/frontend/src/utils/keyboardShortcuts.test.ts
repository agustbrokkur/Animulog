import { describe, expect, it } from "vitest";
import { ariaKeyShortcutsFor, isTypingTarget, keyCapsFor, keyComboFromEvent, matchesKeyCombo, type KeyEventLike } from "./keyboardShortcuts";

const keyEvent = (key: string, modifiers: Partial<KeyEventLike> = {}): KeyEventLike => ({
	key,
	ctrlKey: false,
	metaKey: false,
	altKey: false,
	shiftKey: false,
	isComposing: false,
	...modifiers,
});

describe("matchesKeyCombo", () => {
	it("matches on the character typed, so Shift+7 on an Icelandic layout is still /", () => {
		expect(matchesKeyCombo(keyEvent("/", { shiftKey: true }), { key: "/", ctrl: false })).toBe(true);
		expect(matchesKeyCombo(keyEvent("7", { shiftKey: true }), { key: "/", ctrl: false })).toBe(false);
	});

	it("ignores AltGr, which Windows sends as Ctrl+Alt", () => {
		expect(matchesKeyCombo(keyEvent("{", { ctrlKey: true, altKey: true }), { key: "{", ctrl: false })).toBe(false);
		expect(matchesKeyCombo(keyEvent("k", { ctrlKey: true, altKey: true }), { key: "k", ctrl: true })).toBe(false);
	});

	it("ignores a character that is still being composed", () => {
		expect(matchesKeyCombo(keyEvent("/", { isComposing: true }), { key: "/", ctrl: false })).toBe(false);
		expect(matchesKeyCombo(keyEvent("Dead"), { key: "Dead", ctrl: false })).toBe(false);
	});

	it("needs Ctrl or ⌘ for a Ctrl combo, and refuses one with Shift", () => {
		expect(matchesKeyCombo(keyEvent("k", { ctrlKey: true }), { key: "k", ctrl: true })).toBe(true);
		expect(matchesKeyCombo(keyEvent("k", { metaKey: true }), { key: "k", ctrl: true })).toBe(true);
		expect(matchesKeyCombo(keyEvent("K", { ctrlKey: true, shiftKey: true }), { key: "k", ctrl: true })).toBe(false);
		expect(matchesKeyCombo(keyEvent("k"), { key: "k", ctrl: true })).toBe(false);
	});

	it("doesn't fire a single-key shortcut when Ctrl or ⌘ is held", () => {
		expect(matchesKeyCombo(keyEvent("+", { ctrlKey: true }), { key: "+", ctrl: false })).toBe(false);
		expect(matchesKeyCombo(keyEvent("+", { metaKey: true }), { key: "+", ctrl: false })).toBe(false);
	});
});

describe("isTypingTarget", () => {
	it("counts text fields, text areas, selects and editable content as typing", () => {
		expect(isTypingTarget({ tagName: "INPUT", type: "text" } as unknown as EventTarget)).toBe(true);
		expect(isTypingTarget({ tagName: "INPUT", type: "number" } as unknown as EventTarget)).toBe(true);
		expect(isTypingTarget({ tagName: "TEXTAREA" } as unknown as EventTarget)).toBe(true);
		expect(isTypingTarget({ tagName: "SELECT" } as unknown as EventTarget)).toBe(true);
		expect(isTypingTarget({ tagName: "DIV", isContentEditable: true } as unknown as EventTarget)).toBe(true);
	});

	it("doesn't count buttons, checkboxes or the page itself", () => {
		expect(isTypingTarget({ tagName: "BUTTON" } as unknown as EventTarget)).toBe(false);
		expect(isTypingTarget({ tagName: "INPUT", type: "checkbox" } as unknown as EventTarget)).toBe(false);
		expect(isTypingTarget({ tagName: "BODY" } as unknown as EventTarget)).toBe(false);
		expect(isTypingTarget(null)).toBe(false);
	});
});

describe("keyCapsFor", () => {
	it("shows Ctrl, or ⌘ on a Mac", () => {
		expect(keyCapsFor({ key: "k", ctrl: true }, false)).toEqual(["Ctrl", "K"]);
		expect(keyCapsFor({ key: "k", ctrl: true }, true)).toEqual(["⌘", "K"]);
		expect(keyCapsFor({ key: "-", ctrl: false }, false)).toEqual(["−"]);
	});

	it("shows a single letter as typed, so n and Shift+N look different", () => {
		expect(keyCapsFor({ key: "n", ctrl: false }, false)).toEqual(["n"]);
		expect(keyCapsFor({ key: "N", ctrl: false }, false)).toEqual(["N"]);
	});
});

describe("ariaKeyShortcutsFor", () => {
	it("writes Ctrl as Control (Meta on a Mac), and + as Plus", () => {
		expect(ariaKeyShortcutsFor({ key: "k", ctrl: true }, false)).toBe("Control+K");
		expect(ariaKeyShortcutsFor({ key: "k", ctrl: true }, true)).toBe("Meta+K");
		expect(ariaKeyShortcutsFor({ key: "+", ctrl: false }, false)).toBe("Plus");
		expect(ariaKeyShortcutsFor({ key: "/", ctrl: false }, false)).toBe("/");
	});
});

describe("keyComboFromEvent (changing a shortcut in Settings)", () => {
	it("records a character as typed, Shift included, and Ctrl+letter in lowercase", () => {
		expect(keyComboFromEvent(keyEvent("/", { shiftKey: true })).keyCombo).toEqual({ key: "/", ctrl: false });
		expect(keyComboFromEvent(keyEvent("ð")).keyCombo).toEqual({ key: "ð", ctrl: false });
		expect(keyComboFromEvent(keyEvent("M", { ctrlKey: true, shiftKey: true })).problem).toBe("Ctrl+Shift combinations can't be used.");
		expect(keyComboFromEvent(keyEvent("m", { ctrlKey: true })).keyCombo).toEqual({ key: "m", ctrl: true });
		expect(keyComboFromEvent(keyEvent("m", { metaKey: true })).keyCombo).toEqual({ key: "m", ctrl: true });
	});

	it("refuses AltGr, dead keys, keys that type nothing, and the browser's Ctrl shortcuts", () => {
		expect(keyComboFromEvent(keyEvent("@", { ctrlKey: true, altKey: true })).problem).toMatch(/AltGr/);
		expect(keyComboFromEvent(keyEvent("Dead")).problem).toMatch(/another key/);
		expect(keyComboFromEvent(keyEvent("Enter")).problem).toMatch(/single character/);
		expect(keyComboFromEvent(keyEvent(" ")).problem).toMatch(/single character/);
		expect(keyComboFromEvent(keyEvent("p", { ctrlKey: true })).problem).toBe("Ctrl+P is the browser's Print");
		expect(keyComboFromEvent(keyEvent("1", { ctrlKey: true })).problem).toBe("With Ctrl, use a letter from A to Z");
	});
});
