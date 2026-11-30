// The library file's structure (animu.json): entries, and the sections, franchises and relations that group them.
// Containers own membership: sections and franchises store their entries' ids, and entries don't store
// which sections or franchise they're in. Reverse lookups are worked out by `buildIndex`, never saved.
import type { EntrySort, GroupType, MediaType, Status } from "./constants.ts";
import type { Entry } from "./entry.ts";
import type { EntryId, FranchiseId, SectionId } from "./ids.ts";

// ---- Sections ----

/** The rule a smart section fills itself from (F6). Not evaluated anywhere yet. */
export type SmartSectionFilter = {
	status?: Status[];
	mediaType?: MediaType[];
	favorite?: boolean;
	genres?: string[];
	studios?: string[];
	airedFrom?: number;
	airedTo?: number;
	unsectioned?: boolean;
};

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
/** Fills itself from `filter` (F6). */
export type SmartSection = SectionBase & { kind: "smart"; filter: SmartSectionFilter; sort: EntrySort };
export type Section = ManualSection | SmartSection;

export const isManualSection = (section: Section): section is ManualSection => section.kind === "manual";
export const isSmartSection = (section: Section): section is SmartSection => section.kind === "smart";

/** Body of POST /sections. `system` is left out: only the server creates system sections. */
export type CreateManualSection = Omit<ManualSection, "id" | "order" | "entryIds" | "system">;
export type CreateSmartSection = Omit<SmartSection, "id" | "order" | "system">;
export type CreateSection = CreateManualSection | CreateSmartSection;

// label/description/group are shared by both branches, so Pick over the Section union is safe here —
// unlike entryIds/filter/sort, which only exist on one branch and would collapse the discriminant.
/** Body of PUT /sections/:id. */
export type UpdateSection = Pick<Section, "label" | "description" | "group">;

/** Body of PUT /sections/:id/entries. */
export type SectionEntries = { entryIds: EntryId[] };

/** A section's entries. Smart sections aren't worked out yet (F6), so they're treated as empty. */
export const sectionEntryIds = (section: Section): EntryId[] => (isManualSection(section) ? section.entryIds : []);

/** Sections in display order. The library stores them keyed by id; this is the one place that turns them into an ordered list. */
export const sortedSections = (sections: Record<SectionId, Section>): Section[] => Object.values(sections).sort((earlier, later) => earlier.order - later.order);

// ---- Franchises ----

export type Franchise = {
	id: FranchiseId;
	title: string;
	coverUrl: string | null;
	/** Watch order — must be stored, not derivable. An entry is in at most one franchise. */
	entryIds: EntryId[];
};

/** Body of PUT /franchises/:id. */
export type UpdateFranchise = Pick<Franchise, "title" | "coverUrl">;
/** Body of PUT /franchises/:id/entries. */
export type FranchiseEntries = { entryIds: EntryId[] };

// ---- Relations ----

export type RelationKind = "sequel" | "side_story" | "spin_off" | "adaptation" | "alternative" | "related";
export const RELATION_KINDS: readonly RelationKind[] = ["sequel", "side_story", "spin_off", "adaptation", "alternative", "related"];

/** What a relation is called when read from its `to` end, e.g. the entry a sequel points back to is its "prequel". */
export const INVERSE_LABEL: Record<RelationKind, string> = {
	sequel: "prequel",
	side_story: "main_story",
	spin_off: "parent",
	adaptation: "source",
	alternative: "alternative",
	related: "related",
};

/** Stored once, in one direction only. Identified by (from, to, kind) — no id of its own. The reverse edge is generated when the index is built, never persisted. */
export type Relation = {
	from: EntryId;
	to: EntryId;
	kind: RelationKind;
};

// ---- The library ----

export type Animu = {
	entries: Record<EntryId, Entry>;
	sections: Record<SectionId, Section>;
	franchises: Record<FranchiseId, Franchise>;
	relations: Relation[];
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
