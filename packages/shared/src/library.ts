// The library file's structure (animu.json): entries, and the sections, franchises and relations that group them.
// Containers own membership: sections and franchises store their entries' ids, and entries don't store
// which sections or franchise they're in. Reverse lookups are worked out by `buildIndex`, never saved.
import type { EntrySort, GroupType } from "./constants.ts";
import type { Entry } from "./entry.ts";
import type { EntryFilters } from "./filters.ts";
import { type EntryId, type FranchiseId, type SectionId, UNSORTED_SECTION_ID } from "./ids.ts";

// ---- Sections ----

type SectionBase = {
	id: SectionId;
	label: string;
	description: string | null;
	group: GroupType;
	/** System sections (e.g. Unsorted) can be renamed but not deleted. Only the server creates them. */
	system: boolean;
	/** Position across all sections. */
	order: number;
};

/** Lists its entries in `entryIds`, in display order. An entry is in at most one manual section. */
export type ManualSection = SectionBase & { kind: "manual"; entryIds: EntryId[] };
/**
 * Fills itself with every entry that matches `filter`, in `sort` order. Its entries are worked out when shown
 * (the frontend's `sectionEntryIds`), never stored. `sort` is never "custom": a smart section has no order of its own.
 */
export type SmartSection = SectionBase & { kind: "smart"; filter: EntryFilters; sort: EntrySort };
/** What decides a smart section's entries. */
export type SmartSectionRule = Pick<SmartSection, "filter" | "sort">;
export type Section = ManualSection | SmartSection;

export const isManualSection = (section: Section): section is ManualSection => section.kind === "manual";
export const isSmartSection = (section: Section): section is SmartSection => section.kind === "smart";

/** Body of POST /sections. `system` is left out: only the server creates system sections. */
export type CreateManualSection = Omit<ManualSection, "id" | "order" | "entryIds" | "system">;
export type CreateSmartSection = Omit<SmartSection, "id" | "order" | "system">;
export type CreateSection = CreateManualSection | CreateSmartSection;

// label/description/group are shared by both branches, so Pick over the Section union is safe here —
// unlike entryIds/filter/sort, which only exist on one branch and would collapse the discriminant.
/** Body of PUT /sections/:id. `filter` and `sort` change a smart section's rule; send both or neither. */
export type UpdateSection = Pick<Section, "label" | "description" | "group"> & Partial<SmartSectionRule>;

/** Body of PUT /sections/:id/entries. */
export type SectionEntries = { entryIds: EntryId[] };

/**
 * Entries that are in a manual section other than Unsorted. Every other entry shows up in Unsorted,
 * whether it's stored there or not, and counts as "not in a section".
 */
export const sectionedEntryIds = (sections: Record<SectionId, Section>): Set<EntryId> => {
	const sectionedIds = new Set<EntryId>();
	for (const section of Object.values(sections)) {
		if (!isManualSection(section) || section.id === UNSORTED_SECTION_ID) continue;
		for (const entryId of section.entryIds) sectionedIds.add(entryId);
	}
	return sectionedIds;
};

/** Sections in display order. The library stores them keyed by id; this is the one place that turns them into an ordered list. */
export const sortedSections = (sections: Record<SectionId, Section>): Section[] => Object.values(sections).sort((earlier, later) => earlier.order - later.order);

// ---- Franchises ----

export type Franchise = {
	id: FranchiseId;
	title: string;
	coverUrl: string | null;
	/** Its entries. An entry is in at most one franchise. The order only counts when `customOrder` is on. */
	entryIds: EntryId[];
	/**
	 * On once the user has reordered the franchise by hand: it's then shown in `entryIds` order. Off (or missing,
	 * on franchises from before this existed), it's shown in its watch order, worked out from its sequels and air
	 * dates by `franchiseWatchOrder`.
	 */
	customOrder?: boolean;
};

/** Body of POST /franchises: a new franchise and its first entries, which leave any franchise they were in. */
export type CreateFranchise = { title: string; entryIds: EntryId[] };
/** Body of PUT /franchises/:id. */
export type UpdateFranchise = Pick<Franchise, "title" | "coverUrl">;
/** Body of PUT /franchises/:id/entries (a hand-set order) and POST /franchises/:id/entries (entries to add). */
export type FranchiseEntries = { entryIds: EntryId[] };

// ---- Relations ----

export type RelationKind = "sequel" | "side_story" | "spin_off" | "adaptation" | "alternative" | "related";
export const RELATION_KINDS: readonly RelationKind[] = ["sequel", "side_story", "spin_off", "adaptation", "alternative", "related"];

/** Stored once, in one direction only. One relation at most per pair of entries. The reverse edge is generated when the index is built, never persisted. */
export type Relation = {
	from: EntryId;
	to: EntryId;
	kind: RelationKind;
};

/** Two entries, in no particular order. */
export type EntryPair = { from: EntryId; to: EntryId };

/** Body of POST /relations: adds the relation, replacing any the two entries already had. */
export type CreateRelation = Relation;

// ---- The library ----

export type Animu = {
	entries: Record<EntryId, Entry>;
	sections: Record<SectionId, Section>;
	franchises: Record<FranchiseId, Franchise>;
	relations: Relation[];
	/** Pairs whose relation the user removed. AniList never relates them again; adding the relation by hand takes the pair off this list. */
	dismissedRelations: EntryPair[];
	/** Franchise suggestions the user dismissed, as their entry ids. A suggestion stays hidden while all its entries are in one of these. */
	dismissedFranchiseSuggestions: EntryId[][];
};

export type Neighbour = { id: EntryId; kind: RelationKind; inverse: boolean };

export type AnimuIndex = {
	sectionsByEntry: Map<EntryId, SectionId[]>;
	franchiseByEntry: Map<EntryId, FranchiseId>;
	neighbours: Map<EntryId, Neighbour[]>;
};

/** The reverse lookups: each entry's sections, franchise and related entries. Derived, never persisted. */
export const buildIndex = (library: Animu): AnimuIndex => {
	const sectionsByEntry = new Map<EntryId, SectionId[]>();
	for (const section of Object.values(library.sections)) {
		if (!isManualSection(section)) continue;
		for (const entryId of section.entryIds) {
			const entrySectionIds = sectionsByEntry.get(entryId);
			if (entrySectionIds) entrySectionIds.push(section.id);
			else sectionsByEntry.set(entryId, [section.id]);
		}
	}

	const franchiseByEntry = new Map<EntryId, FranchiseId>();
	for (const franchise of Object.values(library.franchises)) {
		for (const entryId of franchise.entryIds) {
			franchiseByEntry.set(entryId, franchise.id);
		}
	}

	const neighbours = new Map<EntryId, Neighbour[]>();
	const addNeighbour = (entryId: EntryId, neighbour: Neighbour) => {
		const entryNeighbours = neighbours.get(entryId);
		if (entryNeighbours) entryNeighbours.push(neighbour);
		else neighbours.set(entryId, [neighbour]);
	};
	for (const relation of library.relations) {
		addNeighbour(relation.from, { id: relation.to, kind: relation.kind, inverse: false });
		addNeighbour(relation.to, { id: relation.from, kind: relation.kind, inverse: true });
	}

	return { sectionsByEntry, franchiseByEntry, neighbours };
};
