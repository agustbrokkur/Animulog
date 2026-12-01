// utils/franchiseCandidates.ts
// Entries in the library that might belong to a franchise but aren't in it: ones linked to a member by any
// relation (including the loose "related" links suggestions leave out), or whose title starts like the franchise's.
import { type Animu, type Entry, type EntryId, relationLabel, resolveEntry, sharedTitleStart } from "@animulog/shared";

export interface FranchiseCandidate {
	entry: Entry;
	/** Why it's offered, e.g. "Related to Haikyuu!!" or "Similar title". */
	reason: string;
}

const MAX_CANDIDATES = 24;
const MIN_TITLE_START_LENGTH = 4;

/** A title as compared here: lower case, with punctuation turned into spaces. */
const comparableTitle = (title: string): string =>
	title
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim();

/** Titles an entry goes by: yours, and AniList's English and Japanese ones. */
const titlesOf = (entry: Entry): string[] => [entry.title, entry.source?.englishTitle ?? "", resolveEntry(entry).displayTitle].filter(Boolean).map(comparableTitle);

export const franchiseCandidates = (memberIds: EntryId[], franchiseTitle: string, library: Pick<Animu, "entries" | "relations">): FranchiseCandidate[] => {
	const memberIdSet = new Set(memberIds);
	const members = memberIds.map((memberId) => library.entries[memberId]).filter((member): member is Entry => member !== undefined);
	const candidates = new Map<EntryId, FranchiseCandidate>();

	// Linked to a member, by any kind of relation
	for (const relation of library.relations) {
		const fromMember = memberIdSet.has(relation.from);
		const toMember = memberIdSet.has(relation.to);
		if (fromMember === toMember) continue;
		const outsiderId = fromMember ? relation.to : relation.from;
		const outsider = library.entries[outsiderId];
		const member = library.entries[fromMember ? relation.from : relation.to];
		if (!outsider || candidates.has(outsiderId)) continue;
		// Read from the member's side: the outsider is the member's sequel, side story, ...
		const label = relationLabel(relation.kind, !fromMember);
		candidates.set(outsiderId, { entry: outsider, reason: `${label} ${relation.kind === "related" ? "to" : "of"} ${resolveEntry(member).displayTitle}` });
	}

	// A title that starts like the franchise's, e.g. "Haikyuu!! To the Top" for "Haikyuu"
	const titleStarts = [comparableTitle(franchiseTitle), comparableTitle(sharedTitleStart(members.map((member) => member.title)) ?? "")].filter(
		(titleStart) => titleStart.length >= MIN_TITLE_START_LENGTH,
	);
	if (titleStarts.length > 0) {
		for (const entry of Object.values(library.entries)) {
			if (memberIdSet.has(entry.id) || candidates.has(entry.id)) continue;
			const matches = titlesOf(entry).some((title) => titleStarts.some((titleStart) => title === titleStart || title.startsWith(`${titleStart} `)));
			if (matches) candidates.set(entry.id, { entry, reason: "Similar title" });
		}
	}

	return [...candidates.values()].sort((earlier, later) => (earlier.entry.source?.airedFrom ?? Infinity) - (later.entry.source?.airedFrom ?? Infinity)).slice(0, MAX_CANDIDATES);
};
