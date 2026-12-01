// types/shortcuts.ts
import type { ShortcutId } from "@animulog/shared";

/** Where a shortcut works, for the shortcuts list. */
export type ShortcutPlace = "anywhere" | "listPages" | "entry";

export interface ShortcutDefinition {
	label: string;
	place: ShortcutPlace;
}

/**
 * What each keyboard shortcut does and where, in the order they're listed. Their keys are `DEFAULT_SHORTCUT_KEYS`
 * (shared), unless changed in Settings; `useShortcutKeys()` gives the keys in use.
 */
export const SHORTCUTS: Record<ShortcutId, ShortcutDefinition> = {
	openPalette: { label: "Open the command palette", place: "anywhere" },
	showShortcuts: { label: "Show keyboard shortcuts", place: "anywhere" },
	focusSearch: { label: "Jump to the search box", place: "listPages" },
	nextEpisode: { label: "Add an episode", place: "entry" },
	previousEpisode: { label: "Take an episode off", place: "entry" },
};

export const SHORTCUT_PLACES: ShortcutPlace[] = ["anywhere", "listPages", "entry"];

export const SHORTCUT_PLACE_LABELS: Record<ShortcutPlace, string> = {
	anywhere: "Anywhere",
	listPages: "List pages",
	entry: "Side panel and entry page",
};
