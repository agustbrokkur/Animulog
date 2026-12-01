// hooks/useShortcut.ts
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { DEFAULT_SETTINGS, type KeyCombo, resolveShortcutKeys, type ShortcutId } from "@animulog/shared";
import { isTypingTarget, matchesKeyCombo } from "../utils/keyboardShortcuts";
import { frontLayerKind } from "./useModalLayer";
import { useSettings } from "./useSettings";

/**
 * What has to be in front for a shortcut to fire (see `frontLayerKind`):
 * - `page`: nothing covers the page (dropdowns, dialogs and the side panel all block it).
 * - `entryPanel`: the side panel, with nothing open on top of it.
 * - `pageOrEntryPanel`: either of those; for shortcuts that work anywhere. A dialog still blocks them,
 *   so leaving the page can't throw away a half-filled form.
 */
export type ShortcutContext = "page" | "entryPanel" | "pageOrEntryPanel";

const isContextInFront = (context: ShortcutContext): boolean => {
	const frontKind = frontLayerKind();
	if (context === "page") return frontKind === null;
	if (context === "entryPanel") return frontKind === "entryPanel";
	return frontKind === null || frontKind === "entryPanel";
};

/** Whether keyboard shortcuts are switched on in Settings. On until Settings have loaded. */
export const useKeyboardShortcutsEnabled = (): boolean => {
	const { data: settings } = useSettings();
	return settings?.keyboardShortcuts ?? DEFAULT_SETTINGS.keyboardShortcuts;
};

/** Every shortcut's keys: as changed in Settings, otherwise the defaults. */
export const useShortcutKeys = (): Record<ShortcutId, KeyCombo> => {
	const { data: settings } = useSettings();
	const shortcutKeys = settings?.shortcutKeys;
	return useMemo(() => resolveShortcutKeys(shortcutKeys), [shortcutKeys]);
};

interface UseShortcutOptions {
	context?: ShortcutContext;
	/** Off while the shortcut has nothing to do, e.g. no search box to focus. */
	enabled?: boolean;
}

/**
 * Runs `onShortcut` when the shortcut's keys (`useShortcutKeys()`) are pressed and `context` is in front.
 * Single-key shortcuts are ignored while typing in a field; Ctrl ones aren't. A key a component already
 * handled (`event.preventDefault()`), or one held down and repeating, is ignored.
 */
export const useShortcut = (shortcutId: ShortcutId, onShortcut: () => void, { context = "page", enabled = true }: UseShortcutOptions = {}) => {
	const shortcutsEnabled = useKeyboardShortcutsEnabled();
	const { key, ctrl } = useShortcutKeys()[shortcutId];
	// Callers pass inline arrows; the listener reads the latest one instead of re-registering on every render
	const onShortcutRef = useRef(onShortcut);

	useLayoutEffect(() => {
		onShortcutRef.current = onShortcut;
	});

	useEffect(() => {
		if (!shortcutsEnabled || !enabled) return;
		const keyCombo: KeyCombo = { key, ctrl };

		const handleKeyDown = (event: KeyboardEvent) => {
			if (event.defaultPrevented || event.repeat) return;
			if (!matchesKeyCombo(event, keyCombo)) return;
			if (!keyCombo.ctrl && isTypingTarget(event.target)) return;
			if (!isContextInFront(context)) return;

			event.preventDefault();
			onShortcutRef.current();
		};

		document.addEventListener("keydown", handleKeyDown);
		return () => document.removeEventListener("keydown", handleKeyDown);
	}, [shortcutsEnabled, enabled, key, ctrl, context]);
};
