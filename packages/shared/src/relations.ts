// Working things out from the library's relations: how a relation reads from each end, a franchise's watch
// order, the next entry to watch, and franchise suggestions. Pure, so both apps can use them and tests are easy.
import type { Entry } from "./entry.ts";
import type { EntryId, FranchiseId } from "./ids.ts";
import type { Animu, EntryPair, Franchise, Relation, RelationKind } from "./library.ts";

// ---- Reading a relation from either end ----

/**
 * What the entry at the other end of a relation is called, seen from this entry. `inverse` is false when this
 * entry is the relation's `from` end: in `{ from: A, to: B, kind: "sequel" }`, B is A's "Sequel" and A is B's "Prequel".
 */
export const relationLabel = (kind: RelationKind, inverse: boolean): string => (inverse ? INVERSE_RELATION_LABELS[kind] : RELATION_LABELS[kind]);

const RELATION_LABELS: Record<RelationKind, string> = {
	sequel: "Sequel",
	side_story: "Side story",
	spin_off: "Spin-off",
	adaptation: "Adaptation",
	alternative: "Alternative version",
	related: "Related",
};

const INVERSE_RELATION_LABELS: Record<RelationKind, string> = {
	sequel: "Prequel",
	side_story: "Main story",
	spin_off: "Parent story",
	adaptation: "Source",
	alternative: "Alternative version",
	related: "Related",
};

/** One way another entry can relate to this one, e.g. "is its prequel". Alternative and Related read the same from both ends, so they appear once. */
export type RelationRole = { kind: RelationKind; inverse: boolean; label: string };

/** Every role, in the order a picker lists them. */
export const RELATION_ROLES: readonly RelationRole[] = (
	[
	{ kind: "sequel", inverse: false },
	{ kind: "sequel", inverse: true },
	{ kind: "side_story", inverse: false },
	{ kind: "side_story", inverse: true },
	{ kind: "spin_off", inverse: false },
	{ kind: "spin_off", inverse: true },
	{ kind: "adaptation", inverse: false },
	{ kind: "adaptation", inverse: true },
	{ kind: "alternative", inverse: false },
	{ kind: "related", inverse: false },
	] satisfies Omit<RelationRole, "label">[]
).map((role) => ({ ...role, label: relationLabel(role.kind, role.inverse) }));

/** The relation that makes `otherEntryId` this entry's `role`, e.g. its prequel. */
export const relationForRole = (entryId: EntryId, role: Pick<RelationRole, "kind" | "inverse">, otherEntryId: EntryId): Relation =>
	role.inverse ? { from: otherEntryId, to: entryId, kind: role.kind } : { from: entryId, to: otherEntryId, kind: role.kind };

/** True when both name the same two entries, whichever way round. */
export const isSamePair = (pair: EntryPair, otherPair: EntryPair): boolean =>
	(pair.from === otherPair.from && pair.to === otherPair.to) || (pair.from === otherPair.to && pair.to === otherPair.from);

// ---- Watch order ----

/** Earliest air date first; entries with no air date go last. */
const airDate = (entry: Entry | undefined): number => entry?.source?.airedFrom ?? Number.POSITIVE_INFINITY;

/**
 * The order to watch `entryIds` in: every sequel after the entry it follows, and otherwise by air date, so
 * side stories and films land where they aired. Entries with the same air date (or none) keep their order in
 * `entryIds`. A loop of sequels, which shouldn't happen, is broken at its earliest-aired entry.
 */
export const franchiseWatchOrder = (entryIds: EntryId[], library: Pick<Animu, "entries" | "relations">): EntryId[] => {
	const memberIds = [...new Set(entryIds)];
	const memberIdSet = new Set(memberIds);
	const storedPosition = new Map(memberIds.map((entryId, index) => [entryId, index]));

	const sequelsOf = new Map<EntryId, EntryId[]>();
	const unplacedPrequelCount = new Map<EntryId, number>(memberIds.map((entryId) => [entryId, 0]));
	for (const relation of library.relations) {
		if (relation.kind !== "sequel" || relation.from === relation.to || !memberIdSet.has(relation.from) || !memberIdSet.has(relation.to)) continue;
		sequelsOf.set(relation.from, [...(sequelsOf.get(relation.from) ?? []), relation.to]);
		unplacedPrequelCount.set(relation.to, (unplacedPrequelCount.get(relation.to) ?? 0) + 1);
	}

	const watchesFirst = (entryId: EntryId, otherEntryId: EntryId): number =>
		airDate(library.entries[entryId]) - airDate(library.entries[otherEntryId]) || (storedPosition.get(entryId) ?? 0) - (storedPosition.get(otherEntryId) ?? 0);
	const earliest = (candidateIds: Iterable<EntryId>): EntryId => [...candidateIds].sort(watchesFirst)[0];

	const watchOrder: EntryId[] = [];
	const unplacedIds = new Set(memberIds);
	while (unplacedIds.size > 0) {
		const readyIds = [...unplacedIds].filter((entryId) => unplacedPrequelCount.get(entryId) === 0);
		const nextId = earliest(readyIds.length > 0 ? readyIds : unplacedIds);
		watchOrder.push(nextId);
		unplacedIds.delete(nextId);
		for (const sequelId of sequelsOf.get(nextId) ?? []) {
			unplacedPrequelCount.set(sequelId, (unplacedPrequelCount.get(sequelId) ?? 1) - 1);
		}
	}
	return watchOrder;
};

/** A franchise's entries in the order it's shown: the user's own order if they set one, otherwise its watch order. */
export const franchiseDisplayOrder = (franchise: Franchise, library: Pick<Animu, "entries" | "relations">): EntryId[] => {
	const existingIds = franchise.entryIds.filter((entryId) => library.entries[entryId] !== undefined);
	return franchise.customOrder ? existingIds : franchiseWatchOrder(existingIds, library);
};

// ---- Next up ----

/**
 * The entries you could watch next after `entryId`, best first; empty when there's none. They're the entries
 * reachable through its sequels that aren't Watched and don't follow another unwatched one, so where the chain
 * branches, each branch offers its first unwatched entry. They're in watch order (`franchiseWatchOrder`), so the
 * first one agrees with the order a franchise is shown in.
 */
export const nextUpEntryIds = (entryId: EntryId, library: Pick<Animu, "entries" | "relations">): EntryId[] => {
	const laterIds = new Set<EntryId>();
	const pendingIds: EntryId[] = [entryId];
	while (pendingIds.length > 0) {
		const currentId = pendingIds.pop() as EntryId;
		for (const relation of library.relations) {
			if (relation.kind !== "sequel" || relation.from !== currentId || relation.to === entryId || laterIds.has(relation.to) || !library.entries[relation.to]) continue;
			laterIds.add(relation.to);
			pendingIds.push(relation.to);
		}
	}

	const unwatchedIds = franchiseWatchOrder([...laterIds], library).filter((laterId) => library.entries[laterId].status !== "watched");
	const unwatchedIdSet = new Set(unwatchedIds);
	const followsUnwatched = (candidateId: EntryId) =>
		library.relations.some((relation) => relation.kind === "sequel" && relation.to === candidateId && unwatchedIdSet.has(relation.from));
	const readyIds = unwatchedIds.filter((unwatchedId) => !followsUnwatched(unwatchedId));
	// Only a loop of sequels leaves nothing ready; then the watch order alone decides
	return readyIds.length > 0 ? readyIds : unwatchedIds.slice(0, 1);
};

// ---- Franchise suggestions ----

/**
 * The kinds that make two entries part of the same franchise. "related" is left out: AniList uses it for
 * links as loose as two shows sharing a character, which would join e.g. One Piece and Dragon Ball.
 */
export const FRANCHISE_RELATION_KINDS: readonly RelationKind[] = ["sequel", "side_story", "spin_off", "adaptation", "alternative"];

export type FranchiseSuggestion = {
	/** Identifies the suggestion: its entry ids, sorted and joined. */
	key: string;
	/** The entries to add, in watch order. */
	entryIds: EntryId[];
	/** The franchise to add them to, or null for a new franchise. */
	franchiseId: FranchiseId | null;
	/** The existing franchise's title, or a suggested title for a new one. */
	title: string;
};

/** The suggestion's identity: its entry ids, sorted and joined, so the same group always gets the same key. */
export const franchiseSuggestionKey = (entryIds: EntryId[]): string => [...entryIds].sort().join(",");

const TITLES_TOO_GENERIC = new Set(["the", "a", "an", "my", "no", "new"]);
/** Words that only join others, so a shared start never ends on one ("Hajime no", "Tales of"). */
const JOINING_WORDS = new Set(["no", "of", "the", "and", "to", "wa", "ga", "a", "an", "-", "–", "—", "&"]);
const TRAILING_PUNCTUATION = /[\s:;,.!?\-–—/]+$/u;

/** A word as titles are compared: lower case, without trailing punctuation, so "Ippo:" and "ippo" match. */
const comparableWord = (word: string | undefined): string | undefined => word?.replace(TRAILING_PUNCTUATION, "").toLowerCase();

/**
 * The words every title starts with, e.g. "Dragon Ball" for "Dragon Ball Z" and "Dragon Ball Super", as the
 * first title writes them, without trailing punctuation or joining words. Null when they share nothing more
 * useful than a word like "The".
 */
export const sharedTitleStart = (titles: string[]): string | null => {
	if (titles.length === 0) return null;
	const wordsPerTitle = titles.map((title) => title.trim().split(/\s+/));
	const sharedWords: string[] = [];
	for (const [wordIndex, word] of wordsPerTitle[0].entries()) {
		if (!wordsPerTitle.every((titleWords) => comparableWord(titleWords[wordIndex]) === comparableWord(word))) break;
		sharedWords.push(word);
	}
	while (sharedWords.length > 0 && JOINING_WORDS.has(comparableWord(sharedWords[sharedWords.length - 1]) ?? "")) sharedWords.pop();

	const sharedStart = sharedWords.join(" ").replace(TRAILING_PUNCTUATION, "").trim();
	if (sharedStart.length < 3 || TITLES_TOO_GENERIC.has(sharedStart.toLowerCase())) return null;
	return sharedStart;
};

/**
 * Groups of related entries that could be a franchise. Entries are grouped by the `FRANCHISE_RELATION_KINDS`
 * relations between them. A group where nobody is in a franchise yet is suggested as a new franchise; a group
 * where some entries are in exactly one franchise suggests adding the rest to it. Groups spread over more than
 * one franchise are left alone. A suggestion is hidden while all its entries are in one dismissed suggestion.
 * Biggest groups first.
 */
export const franchiseSuggestions = (library: Animu): FranchiseSuggestion[] => {
	const groupRoot = new Map<EntryId, EntryId>();
	const findRoot = (entryId: EntryId): EntryId => {
		let rootId = entryId;
		while (groupRoot.get(rootId) !== rootId) rootId = groupRoot.get(rootId) as EntryId;
		groupRoot.set(entryId, rootId);
		return rootId;
	};
	for (const relation of library.relations) {
		if (!FRANCHISE_RELATION_KINDS.includes(relation.kind) || !library.entries[relation.from] || !library.entries[relation.to]) continue;
		for (const entryId of [relation.from, relation.to]) if (!groupRoot.has(entryId)) groupRoot.set(entryId, entryId);
		groupRoot.set(findRoot(relation.from), findRoot(relation.to));
	}

	const groups = new Map<EntryId, EntryId[]>();
	for (const entryId of groupRoot.keys()) {
		const rootId = findRoot(entryId);
		groups.set(rootId, [...(groups.get(rootId) ?? []), entryId]);
	}

	const franchiseByEntry = new Map<EntryId, FranchiseId>();
	for (const franchise of Object.values(library.franchises)) {
		for (const entryId of franchise.entryIds) franchiseByEntry.set(entryId, franchise.id);
	}
	const dismissedGroups = library.dismissedFranchiseSuggestions.map((dismissedIds) => new Set(dismissedIds));
	const isDismissed = (entryIds: EntryId[]) => dismissedGroups.some((dismissedIds) => entryIds.every((entryId) => dismissedIds.has(entryId)));

	const suggestions: FranchiseSuggestion[] = [];
	for (const groupIds of groups.values()) {
		const franchiseIds = new Set(groupIds.map((entryId) => franchiseByEntry.get(entryId)).filter((franchiseId) => franchiseId !== undefined));
		const unfranchisedIds = groupIds.filter((entryId) => !franchiseByEntry.has(entryId));
		if (franchiseIds.size > 1 || unfranchisedIds.length === 0) continue;

		const existingFranchiseId = franchiseIds.size === 1 ? [...franchiseIds][0] : null;
		if (existingFranchiseId === null && unfranchisedIds.length < 2) continue;
		if (isDismissed(unfranchisedIds)) continue;

		const orderedIds = franchiseWatchOrder(unfranchisedIds, library);
		const title = existingFranchiseId
			? library.franchises[existingFranchiseId].title
			: (sharedTitleStart(orderedIds.map((entryId) => library.entries[entryId].title)) ?? library.entries[orderedIds[0]].title);
		suggestions.push({ key: franchiseSuggestionKey(orderedIds), entryIds: orderedIds, franchiseId: existingFranchiseId, title });
	}

	return suggestions.sort((suggestion, otherSuggestion) => otherSuggestion.entryIds.length - suggestion.entryIds.length || suggestion.title.localeCompare(otherSuggestion.title));
};
