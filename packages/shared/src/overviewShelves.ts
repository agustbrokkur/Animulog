// The shelves on the Overview page, as chosen on the Settings page: which show, in what order, whether each
// starts on its own order or a random pick, and custom shelves made from filters and a sort.
import type { EntrySort } from "./constants.ts";
import { type EntryFilters, withFilterDefaults } from "./filters.ts";

export type BuiltInShelfId = "continueWatching" | "upNextInFranchises" | "highlyRated" | "backlogFilms" | "recentlyAdded" | "sections";

/** In their default order. "sections" is every section's shelf, grouped like the sidebar. */
export const BUILT_IN_SHELF_IDS: readonly BuiltInShelfId[] = ["continueWatching", "upNextInFranchises", "highlyRated", "backlogFilms", "recentlyAdded", "sections"];

export const BUILT_IN_SHELVES: Record<BuiltInShelfId, { title: string; description: string; startRandom: boolean }> = {
	continueWatching: { title: "Continue watching", description: "Watching and on hold, with a +1 episode button", startRandom: false },
	upNextInFranchises: { title: "Up next in your franchises", description: "The next entry where you've watched the one before", startRandom: true },
	highlyRated: { title: "Highly rated in your backlog", description: "Backlog entries by AniList score", startRandom: true },
	backlogFilms: { title: "Films in your backlog", description: "Backlog films by AniList score", startRandom: true },
	recentlyAdded: { title: "Recently added", description: "Newest first", startRandom: false },
	sections: { title: "Your sections", description: "A shelf for every section, grouped like the sidebar", startRandom: false },
};

export type BuiltInShelf = { kind: "builtIn"; id: BuiltInShelfId; visible: boolean; startRandom: boolean };

/** A shelf of the entries matching `filter`, in `sort` order. `sort` is never "custom", which only means something for a section. */
export type CustomShelf = { kind: "custom"; id: string; title: string; filter: EntryFilters; sort: EntrySort; visible: boolean; startRandom: boolean };

export type OverviewShelf = BuiltInShelf | CustomShelf;

export const CUSTOM_SHELF_ID_PATTERN = /^shelf_[a-z0-9]{1,32}$/;
export const MAX_SHELF_TITLE_LENGTH = 80;
export const MAX_OVERVIEW_SHELVES = 50;

export const DEFAULT_OVERVIEW_SHELVES: OverviewShelf[] = BUILT_IN_SHELF_IDS.map((id) => ({ kind: "builtIn", id, visible: true, startRandom: BUILT_IN_SHELVES[id].startRandom }));

/**
 * The stored shelves with anything missing filled in: a built-in shelf added after the list was saved goes in at
 * its default place, and a custom shelf's filter gains any filter fields added since it was saved.
 */
export const withOverviewShelfDefaults = (storedShelves: OverviewShelf[] | undefined): OverviewShelf[] => {
	if (!Array.isArray(storedShelves)) return DEFAULT_OVERVIEW_SHELVES;
	const shelves: OverviewShelf[] = storedShelves
		.filter((shelf) => shelf.kind === "custom" || BUILT_IN_SHELF_IDS.includes(shelf.id))
		.map((shelf) => (shelf.kind === "custom" ? { ...shelf, filter: withFilterDefaults(shelf.filter) } : shelf));
	for (const [defaultIndex, builtInId] of BUILT_IN_SHELF_IDS.entries()) {
		if (shelves.some((shelf) => shelf.kind === "builtIn" && shelf.id === builtInId)) continue;
		shelves.splice(Math.min(defaultIndex, shelves.length), 0, DEFAULT_OVERVIEW_SHELVES[defaultIndex]);
	}
	return shelves;
};

/** A new custom shelf's id, unlike any in `existingShelves`. */
export const newCustomShelfId = (existingShelves: OverviewShelf[], random: () => number = Math.random): string => {
	let shelfId: string;
	do shelfId = `shelf_${Math.floor(random() * 36 ** 8).toString(36)}`;
	while (existingShelves.some((shelf) => shelf.id === shelfId));
	return shelfId;
};
