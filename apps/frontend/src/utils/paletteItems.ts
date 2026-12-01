// utils/paletteItems.ts
// What the command palette (Ctrl+K) can find, and how it ranks it. Pure, so it's testable; the palette
// component decides what running an item does.
import Fuse from "fuse.js";
import { type Animu, type Entry, type EntryId, GROUP_TYPE_LABELS, isSmartSection, MEDIA_TYPE_LABELS, resolveEntry, sortedSections, STATUS_LABELS } from "@animulog/shared";
import { APP_PAGES } from "../types/pages";

export type PaletteCommandId = "addEntry" | "fetchMissingSources" | "backUpNow" | "showShortcuts";
export type PaletteItemKind = "command" | "page" | "section" | "franchise" | "entry";

export type PaletteAction = { type: "command"; commandId: PaletteCommandId } | { type: "navigate"; path: string } | { type: "openEntry"; entryId: EntryId };

export interface PaletteItem {
	/** Unique across all items. */
	key: string;
	kind: PaletteItemKind;
	label: string;
	/** Shown dimmed after the label, e.g. an entry's type and status. */
	detail: string | null;
	/** Other text the item is found by, such as an entry's English and Japanese titles. */
	searchTerms: string[];
	action: PaletteAction;
}

export interface PaletteGroup {
	kind: PaletteItemKind;
	label: string;
	items: PaletteItem[];
}

export const PALETTE_COMMANDS: { commandId: PaletteCommandId; label: string; searchTerms: string[] }[] = [
	{ commandId: "addEntry", label: "Add entry", searchTerms: ["new entry", "create"] },
	{ commandId: "fetchMissingSources", label: "Fetch missing sources", searchTerms: ["anilist", "metadata"] },
	{ commandId: "backUpNow", label: "Back up now", searchTerms: ["backup"] },
	{ commandId: "showShortcuts", label: "Keyboard shortcuts", searchTerms: ["keys", "help"] },
];

/** Groups in the order they're shown when nothing has been typed, and when two groups match equally well. */
const GROUP_ORDER: PaletteItemKind[] = ["command", "page", "section", "franchise", "entry"];

const GROUP_LABELS: Record<PaletteItemKind, string> = {
	command: "Commands",
	page: "Pages",
	section: "Sections",
	franchise: "Franchises",
	entry: "Entries",
};

/** The most a group shows, so a common word in entry titles can't push everything else out of view. */
const GROUP_LIMITS: Record<PaletteItemKind, number> = {
	command: Infinity,
	page: Infinity,
	section: 6,
	franchise: 6,
	entry: 8,
};

const entryDetail = (entry: Entry): string => {
	const airedFrom = entry.source?.airedFrom;
	const airedYear = airedFrom != null ? String(new Date(airedFrom).getUTCFullYear()) : null;
	return [MEDIA_TYPE_LABELS[entry.mediaType], airedYear, STATUS_LABELS[entry.status]].filter((part) => part !== null).join(" · ");
};

/** Every item the palette can find: commands and pages, plus the library's sections, franchises and entries once it has loaded. */
export const buildPaletteItems = (library: Animu | undefined): PaletteItem[] => {
	const commandItems: PaletteItem[] = PALETTE_COMMANDS.map(({ commandId, label, searchTerms }) => ({
		key: `command:${commandId}`,
		kind: "command",
		label,
		detail: null,
		searchTerms,
		action: { type: "command", commandId },
	}));

	const pageItems: PaletteItem[] = APP_PAGES.map((page) => ({
		key: `page:${page.path}`,
		kind: "page",
		label: page.label,
		detail: null,
		searchTerms: [],
		action: { type: "navigate", path: page.path },
	}));

	if (!library) return [...commandItems, ...pageItems];

	const sectionItems: PaletteItem[] = sortedSections(library.sections).map((section) => ({
		key: `section:${section.id}`,
		kind: "section",
		label: section.label,
		detail: isSmartSection(section) ? `${GROUP_TYPE_LABELS[section.group]} · Smart` : GROUP_TYPE_LABELS[section.group],
		searchTerms: [],
		action: { type: "navigate", path: `/sections/${section.id}` },
	}));

	const franchiseItems: PaletteItem[] = Object.values(library.franchises)
		.sort((first, second) => first.title.localeCompare(second.title))
		.map((franchise) => {
			const entryCount = franchise.entryIds.filter((entryId) => library.entries[entryId] != null).length;
			return {
				key: `franchise:${franchise.id}`,
				kind: "franchise",
				label: franchise.title,
				detail: entryCount === 1 ? "1 entry" : `${entryCount} entries`,
				searchTerms: [],
				action: { type: "navigate", path: `/franchises/${franchise.id}` },
			};
		});

	const entryItems: PaletteItem[] = Object.values(library.entries).map((entry) => ({
		key: `entry:${entry.id}`,
		kind: "entry",
		label: resolveEntry(entry).displayTitle,
		detail: entryDetail(entry),
		searchTerms: [entry.source?.englishTitle, entry.source?.japaneseTitle].filter((title): title is string => Boolean(title)),
		action: { type: "openEntry", entryId: entry.id },
	}));

	return [...commandItems, ...pageItems, ...sectionItems, ...franchiseItems, ...entryItems];
};

interface ScoredItem {
	item: PaletteItem;
	/** 0 is a perfect match, 1 the worst, as in Fuse. */
	score: number;
}

// One or two characters are too few for fuzzy matching to mean anything, so they're matched as plain text:
// items starting with them first, then items containing them.
const matchShortQuery = (items: PaletteItem[], query: string): ScoredItem[] => {
	const lowerQuery = query.toLowerCase();
	return items.flatMap((item) => {
		const lowerLabel = item.label.toLowerCase();
		if (lowerLabel.startsWith(lowerQuery)) return [{ item, score: 0 }];
		const containsQuery = lowerLabel.includes(lowerQuery) || item.searchTerms.some((term) => term.toLowerCase().includes(lowerQuery));
		return containsQuery ? [{ item, score: 0.5 }] : [];
	});
};

// Splits matches into their groups (best match first in each), cuts each group to its limit, and orders the
// groups by their best match, so typing a title puts Entries first and typing "sett" puts Pages first.
const groupMatches = (scoredItems: ScoredItem[]): PaletteGroup[] => {
	const groups = GROUP_ORDER.map((kind) => {
		const groupMatchesSorted = scoredItems.filter((scoredItem) => scoredItem.item.kind === kind).sort((first, second) => first.score - second.score);
		return {
			kind,
			bestScore: groupMatchesSorted[0]?.score ?? Infinity,
			items: groupMatchesSorted.slice(0, GROUP_LIMITS[kind]).map((scoredItem) => scoredItem.item),
		};
	});

	return groups
		.filter((group) => group.items.length > 0)
		.sort((first, second) => first.bestScore - second.bestScore || GROUP_ORDER.indexOf(first.kind) - GROUP_ORDER.indexOf(second.kind))
		.map(({ kind, items }) => ({ kind, label: GROUP_LABELS[kind], items }));
};

/** Returns a search over `items`. With nothing typed it lists the commands and pages. Build it once per item list: building indexes every item. */
export const createPaletteSearch = (items: PaletteItem[]) => {
	const fuse = new Fuse(items, {
		keys: [
			{ name: "label", weight: 0.7 },
			{ name: "searchTerms", weight: 0.3 },
		],
		threshold: 0.35,
		ignoreLocation: true,
		includeScore: true,
	});

	return (query: string): PaletteGroup[] => {
		const trimmedQuery = query.trim();
		if (!trimmedQuery) return groupMatches(items.filter((item) => item.kind === "command" || item.kind === "page").map((item) => ({ item, score: 0 })));
		if (trimmedQuery.length < 3) return groupMatches(matchShortQuery(items, trimmedQuery));

		// Fuse favours shorter labels, which would put "Kuutei Dragons" before "Dragon Ball Super" for "dragon".
		// Labels that start with what was typed come first, as they do for short queries.
		const lowerQuery = trimmedQuery.toLowerCase();
		return groupMatches(
			fuse.search(trimmedQuery).map((result) => ({
				item: result.item,
				score: (result.score ?? 1) + (result.item.label.toLowerCase().startsWith(lowerQuery) ? 0 : 1),
			})),
		);
	};
};
