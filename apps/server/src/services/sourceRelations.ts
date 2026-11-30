// Turning AniList's links between anime into the library's own relations. Pure, so it's easy to test.
// AniList only suggests: the relations are stored locally and keep working if AniList goes away.
import type { Animu, EntryId, Relation, RelationKind } from "@animulog/shared";

/**
 * What each AniList relation type becomes. A link on anime A of type T to anime B reads "B is A's T".
 * Not reversed, that's stored as `{ from: A, to: B, kind }`. Reversed, it's stored from B's side: B is A's
 * prequel means A is B's sequel, so it's `{ from: B, to: A, kind: "sequel" }`. Any other type becomes "related".
 */
const ANILIST_RELATION_KINDS: Record<string, { kind: RelationKind; reversed: boolean }> = {
	SEQUEL: { kind: "sequel", reversed: false },
	PREQUEL: { kind: "sequel", reversed: true },
	SIDE_STORY: { kind: "side_story", reversed: false },
	SPIN_OFF: { kind: "spin_off", reversed: false },
	ADAPTATION: { kind: "adaptation", reversed: false },
	SOURCE: { kind: "adaptation", reversed: true },
	ALTERNATIVE: { kind: "alternative", reversed: false },
};

/** The relation for an AniList link of `relationType` on `linkingEntryId`'s anime, pointing at `linkedEntryId`'s. */
export const relationFromAnilistLink = (linkingEntryId: EntryId, relationType: string, linkedEntryId: EntryId): Relation => {
	const mapping = ANILIST_RELATION_KINDS[relationType] ?? { kind: "related", reversed: false };
	return mapping.reversed ? { from: linkedEntryId, to: linkingEntryId, kind: mapping.kind } : { from: linkingEntryId, to: linkedEntryId, kind: mapping.kind };
};

const sameEntryPair = (relation: Relation, otherRelation: Relation): boolean =>
	(relation.from === otherRelation.from && relation.to === otherRelation.to) || (relation.from === otherRelation.to && relation.to === otherRelation.from);

/**
 * Adds `relation` unless the two entries are already related, keeping one relation per pair. A specific kind
 * replaces a plain "related" (AniList's types aren't always the same from both ends); any other existing
 * relation is kept, so one the user set is never overwritten. True if anything changed.
 */
export const addRelation = (relations: Relation[], relation: Relation): boolean => {
	if (relation.from === relation.to) return false;
	const existingIndex = relations.findIndex((existingRelation) => sameEntryPair(existingRelation, relation));
	if (existingIndex === -1) {
		relations.push(relation);
		return true;
	}
	if (relations[existingIndex].kind === "related" && relation.kind !== "related") {
		relations[existingIndex] = relation;
		return true;
	}
	return false;
};

/**
 * Adds relations between `entryId` and the library's other AniList-matched entries, from the links in both
 * directions: the ones its own source lists, and the ones other entries' sources list to it. So it doesn't
 * matter which of two related entries is fetched first. Never removes a relation. Changes `library.relations`
 * in place and returns how many relations were added or changed.
 */
export const syncSourceRelations = (library: Animu, entryId: EntryId): number => {
	const syncedEntry = library.entries[entryId];
	if (syncedEntry?.source?.provider !== "anilist") return 0;
	const syncedAnilistId = syncedEntry.source.externalId;

	const entryIdsByAnilistId = new Map<string, EntryId[]>();
	for (const libraryEntry of Object.values(library.entries)) {
		if (libraryEntry.source?.provider !== "anilist") continue;
		const matchingEntryIds = entryIdsByAnilistId.get(libraryEntry.source.externalId);
		if (matchingEntryIds) matchingEntryIds.push(libraryEntry.id);
		else entryIdsByAnilistId.set(libraryEntry.source.externalId, [libraryEntry.id]);
	}

	const foundRelations: Relation[] = [];
	for (const link of syncedEntry.source.relations ?? []) {
		for (const linkedEntryId of entryIdsByAnilistId.get(link.externalId) ?? []) {
			foundRelations.push(relationFromAnilistLink(entryId, link.relationType, linkedEntryId));
		}
	}
	for (const libraryEntry of Object.values(library.entries)) {
		if (libraryEntry.id === entryId || libraryEntry.source?.provider !== "anilist") continue;
		for (const link of libraryEntry.source.relations ?? []) {
			if (link.externalId === syncedAnilistId) foundRelations.push(relationFromAnilistLink(libraryEntry.id, link.relationType, entryId));
		}
	}

	let changedCount = 0;
	for (const relation of foundRelations) {
		if (addRelation(library.relations, relation)) changedCount++;
	}
	return changedCount;
};
