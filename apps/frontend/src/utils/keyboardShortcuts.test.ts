import { describe, expect, it } from "vitest";
import { isTypingTarget, keyCapsFor, matchesKeyCombo, type KeyEventLike } from "./keyboardShortcuts";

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
		expect(matchesKeyCombo(keyEvent("/", { shiftKey: true }), { key: "/" })).toBe(true);
		expect(matchesKeyCombo(keyEvent("7", { shiftKey: true }), { key: "/" })).toBe(false);
	});

	it("ignores AltGr, which Windows sends as Ctrl+Alt", () => {
		expect(matchesKeyCombo(keyEvent("{", { ctrlKey: true, altKey: true }), { key: "{" })).toBe(false);
		expect(matchesKeyCombo(keyEvent("k", { ctrlKey: true, altKey: true }), { key: "k", ctrl: true })).toBe(false);
	});

	it("ignores a character that is still being composed", () => {
		expect(matchesKeyCombo(keyEvent("/", { isComposing: true }), { key: "/" })).toBe(false);
		expect(matchesKeyCombo(keyEvent("Dead"), { key: "Dead" })).toBe(false);
	});

	it("needs Ctrl or ⌘ for a Ctrl combo, and refuses one with Shift", () => {
		expect(matchesKeyCombo(keyEvent("k", { ctrlKey: true }), { key: "k", ctrl: true })).toBe(true);
		expect(matchesKeyCombo(keyEvent("k", { metaKey: true }), { key: "k", ctrl: true })).toBe(true);
		expect(matchesKeyCombo(keyEvent("K", { ctrlKey: true, shiftKey: true }), { key: "k", ctrl: true })).toBe(false);
		expect(matchesKeyCombo(keyEvent("k"), { key: "k", ctrl: true })).toBe(false);
	});

	it("doesn't fire a single-key shortcut when Ctrl or ⌘ is held", () => {
		expect(matchesKeyCombo(keyEvent("+", { ctrlKey: true }), { key: "+" })).toBe(false);
		expect(matchesKeyCombo(keyEvent("+", { metaKey: true }), { key: "+" })).toBe(false);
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
		expect(keyCapsFor({ key: "-" }, false)).toEqual(["−"]);
	});
});
