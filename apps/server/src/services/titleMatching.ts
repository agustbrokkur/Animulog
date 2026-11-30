// Deciding which AniList search result (if any) is the entry the user means. Pure, so it's easy to test.
import type { MediaType } from "@animulog/shared";

/** AniList's `format` values that fit each of our media types. "other" has none: AniList only lists anime. */
export const ANILIST_FORMATS_BY_MEDIA_TYPE: Record<MediaType, readonly string[]> = {
	tv: ["TV", "TV_SHORT"],
	film: ["MOVIE"],
	ova: ["OVA", "ONA"],
	special: ["SPECIAL", "MUSIC"],
	other: [],
};

/**
 * Below this title similarity a result is a guess, so the batch job skips the entry instead of saving it.
 * Set high on purpose: a skipped entry costs one manual pick, a wrong match is saved silently. For example
 * "Monogatari" vs "Bakemonogatari" scores 0.82 and must not pass; "Mushishi" is found as AniList's own
 * romaji title (1.0), and "JoJo no Kimyou na Bouken [6] (1993)" vs "JoJo no Kimyou na Bouken (1993)" scores 0.97.
 */
export const MIN_TITLE_SIMILARITY = 0.85;

/** Added to a result whose format fits the entry's media type, so a film entry prefers the film over a same-named TV series. */
const FORMAT_MATCH_BONUS = 0.1;

/** Lowercase, accents and width variants folded (é → e, Ｊ → J), punctuation turned into single spaces. Keeps letters of any script. */
export const normalizeTitle = (title: string): string =>
	title
		.normalize("NFKD")
		.replace(/\p{M}/gu, "")
		.toLowerCase()
		.replace(/[^\p{L}\p{N}]+/gu, " ")
		.trim();

const characterPairs = (text: string): string[] => {
	const pairs: string[] = [];
	for (let pairStart = 0; pairStart < text.length - 1; pairStart++) pairs.push(text.slice(pairStart, pairStart + 2));
	return pairs;
};

/**
 * How alike two titles are, from 0 (nothing in common) to 1 (the same after normalising).
 * Sørensen–Dice over character pairs: forgiving of small differences like "Kimyou"/"Kimyō",
 * a missing year or season suffix, or a different word order.
 */
export const titleSimilarity = (firstTitle: string, secondTitle: string): number => {
	const firstNormalized = normalizeTitle(firstTitle);
	const secondNormalized = normalizeTitle(secondTitle);
	if (!firstNormalized || !secondNormalized) return 0;
	if (firstNormalized === secondNormalized) return 1;

	const firstPairs = characterPairs(firstNormalized);
	const secondPairs = characterPairs(secondNormalized);
	if (firstPairs.length === 0 || secondPairs.length === 0) return 0;

	const unmatchedSecondPairCounts = new Map<string, number>();
	for (const pair of secondPairs) unmatchedSecondPairCounts.set(pair, (unmatchedSecondPairCounts.get(pair) ?? 0) + 1);

	let sharedPairCount = 0;
	for (const pair of firstPairs) {
		const unmatchedCount = unmatchedSecondPairCounts.get(pair) ?? 0;
		if (unmatchedCount === 0) continue;
		sharedPairCount++;
		unmatchedSecondPairCounts.set(pair, unmatchedCount - 1);
	}
	return (2 * sharedPairCount) / (firstPairs.length + secondPairs.length);
};

/** A search result to rank: every title it's known by (English, romaji, native, synonyms) and its AniList format. */
export type MatchCandidate<Item> = { item: Item; titles: string[]; format: string | null };

export type RankedMatch<Item> = {
	item: Item;
	/** The best similarity between the entry's title and any of the result's titles. */
	titleSimilarity: number;
	/** The result's title that came closest. */
	closestTitle: string;
	formatMatches: boolean;
	/** What results are ranked by: title similarity, plus a bonus when the format fits. */
	score: number;
};

/** Search results ranked best first. Ties keep AniList's own order (its search relevance). */
export const rankMatches = <Item,>(entryTitle: string, mediaType: MediaType, candidates: MatchCandidate<Item>[]): RankedMatch<Item>[] => {
	const preferredFormats = ANILIST_FORMATS_BY_MEDIA_TYPE[mediaType];

	const rankedMatches = candidates.map(({ item, titles, format }): RankedMatch<Item> => {
		let bestSimilarity = 0;
		let closestTitle = titles[0] ?? "";
		for (const candidateTitle of titles) {
			const similarity = titleSimilarity(entryTitle, candidateTitle);
			if (similarity > bestSimilarity) {
				bestSimilarity = similarity;
				closestTitle = candidateTitle;
			}
		}
		const formatMatches = format !== null && preferredFormats.includes(format);
		return { item, titleSimilarity: bestSimilarity, closestTitle, formatMatches, score: bestSimilarity + (formatMatches ? FORMAT_MATCH_BONUS : 0) };
	});

	// Array.prototype.sort is stable, so equal scores stay in AniList's order
	return rankedMatches.sort((better, worse) => worse.score - better.score);
};

/** The best-ranked match if its title is similar enough to trust without a human looking at it, otherwise null. */
export const confidentMatch = <Item,>(rankedMatches: RankedMatch<Item>[]): RankedMatch<Item> | null => {
	const [bestMatch] = rankedMatches;
	return bestMatch && bestMatch.titleSimilarity >= MIN_TITLE_SIMILARITY ? bestMatch : null;
};
