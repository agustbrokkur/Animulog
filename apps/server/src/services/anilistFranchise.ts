// Anime AniList links to a franchise that the franchise doesn't have: its missing sequels, prequels, side stories,
// spin-offs, alternative versions and recaps. Only looked up when asked for, from the franchise's page.
import { ANILIST_FRANCHISE_RELATION_TYPES, type FranchiseAnilistFind, type SourceCandidate } from "@animulog/shared";
import { ANILIST_IDS_PER_REQUEST, fetchAnilistByIds } from "./anilist.ts";

/** How many steps out from the franchise's own anime to follow links, e.g. 2 finds a missing season's sequel. */
const MAX_STEPS = 3;
/** The most anime looked up in one search, so a sprawling franchise can't keep AniList busy for minutes. */
const MAX_LOOKUPS = 150;

const inChunks = <Item>(items: Item[], chunkSize: number): Item[][] =>
	Array.from({ length: Math.ceil(items.length / chunkSize) }, (_, chunkIndex) => items.slice(chunkIndex * chunkSize, (chunkIndex + 1) * chunkSize));

/**
 * Follows AniList's franchise links outward from `memberAnilistIds`, step by step, and returns every anime found
 * that isn't one of them, nearest first. Each find says how it's linked: the anime it was reached from, and how.
 */
export const findFranchiseOnAnilist = async (memberAnilistIds: string[]): Promise<FranchiseAnilistFind[]> => {
	const seenIds = new Set(memberAnilistIds);
	// A find's details arrive in the step after it's found, when it's looked up
	const finds = new Map<string, Omit<FranchiseAnilistFind, "candidate"> & { candidate: SourceCandidate | null }>();
	let idsToLookUp = memberAnilistIds;
	let lookupCount = 0;

	for (let step = 0; step <= MAX_STEPS && idsToLookUp.length > 0 && lookupCount < MAX_LOOKUPS; step++) {
		const lookedUpIds = idsToLookUp.slice(0, MAX_LOOKUPS - lookupCount);
		lookupCount += lookedUpIds.length;
		const nextIds: string[] = [];

		for (const idChunk of inChunks(lookedUpIds, ANILIST_IDS_PER_REQUEST)) {
			const candidatesById = await fetchAnilistByIds(idChunk);
			for (const [anilistId, candidate] of candidatesById) {
				// The franchise's own anime are only looked up for their links
				const find = finds.get(anilistId);
				if (find) find.candidate = candidate;
				// Links from the last step's finds aren't followed, since nothing would look them up
				if (step === MAX_STEPS) continue;
				for (const relation of candidate.relations ?? []) {
					if (!ANILIST_FRANCHISE_RELATION_TYPES.includes(relation.relationType) || seenIds.has(relation.externalId)) continue;
					seenIds.add(relation.externalId);
					nextIds.push(relation.externalId);
					finds.set(relation.externalId, { candidate: null, relationType: relation.relationType, linkedFromAnilistId: anilistId, step: step + 1 });
				}
			}
		}
		idsToLookUp = nextIds;
	}

	// Finds past the lookup limit were never looked up, so there's nothing to show for them
	return [...finds.values()].filter((find): find is FranchiseAnilistFind => find.candidate !== null).sort((nearer, further) => nearer.step - further.step);
};
