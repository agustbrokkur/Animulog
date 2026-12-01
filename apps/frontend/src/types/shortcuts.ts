// types/shortcuts.ts
import type { KeyCombo } from "../utils/keyboardShortcuts";

export type ShortcutId = "openPalette" | "showShortcuts" | "focusSearch" | "nextEpisode" | "previousEpisode";

/** Where a shortcut works, for the shortcuts list. */
export type ShortcutPlace = "anywhere" | "listPages" | "entry";

export interface ShortcutDefinition {
	keyCombos: KeyCombo[];
	label: string;
	place: ShortcutPlace;
}

/** Every keyboard shortcut. `useShortcut` reads the keys from here, and the `?` list shows them, so the two can't disagree. */
export const SHORTCUTS: Record<ShortcutId, ShortcutDefinition> = {
	openPalette: { keyCombos: [{ key: "k", ctrl: true }], label: "Open the command palette", place: "anywhere" },
	showShortcuts: { keyCombos: [{ key: "?" }], label: "Show keyboard shortcuts", place: "anywhere" },
	focusSearch: { keyCombos: [{ key: "/" }], label: "Jump to the search box", place: "listPages" },
	nextEpisode: { keyCombos: [{ key: "+" }], label: "Add an episode", place: "entry" },
	previousEpisode: { keyCombos: [{ key: "-" }], label: "Take an episode off", place: "entry" },
};

export const SHORTCUT_PLACE_LABELS: Record<ShortcutPlace, string> = {
	anywhere: "Anywhere",
	listPages: "List pages",
	entry: "Side panel and entry page",
};
