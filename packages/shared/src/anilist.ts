// What both apps need to know about AniList's own values.
import { MEDIA_TYPES, type MediaType } from "./constants.ts";
import type { SourceCandidate } from "./api.ts";
import type { EntrySource } from "./entry.ts";

/** AniList's `format` values that fit each of our media types. "other" has none: AniList only lists anime. */
export const ANILIST_FORMATS_BY_MEDIA_TYPE: Record<MediaType, readonly string[]> = {
	tv: ["TV", "TV_SHORT"],
	film: ["MOVIE"],
	ova: ["OVA", "ONA"],
	special: ["SPECIAL", "MUSIC"],
	other: [],
};

/** The media type an AniList `format` belongs to, or null for a format we don't know (or none). */
export const mediaTypeForAnilistFormat = (format: string | null): MediaType | null =>
	MEDIA_TYPES.find((mediaType) => format !== null && ANILIST_FORMATS_BY_MEDIA_TYPE[mediaType].includes(format)) ?? null;

/** A search result as it's saved on an entry, format included, so a refetch can set the media type from it. */
export const toEntrySource = (candidate: SourceCandidate): EntrySource => ({ ...candidate });

/** The media type a source's AniList format calls for, or null when it has none (or one we don't know). */
export const mediaTypeForSource = (source: EntrySource): MediaType | null => mediaTypeForAnilistFormat(source.format ?? null);

/**
 * AniList relation types that keep within a franchise, followed when looking for what a franchise is missing.
 * Character appearances and "other" links are left out: they join unrelated shows that share a character.
 */
export const ANILIST_FRANCHISE_RELATION_TYPES: readonly string[] = ["SEQUEL", "PREQUEL", "SIDE_STORY", "PARENT", "SPIN_OFF", "ALTERNATIVE", "SUMMARY", "COMPILATION"];

/** How a found anime relates to the one it was reached from: "Sequel" of it, "Main story" of it, ... */
export const ANILIST_RELATION_TYPE_LABELS: Record<string, string> = {
	SEQUEL: "Sequel",
	PREQUEL: "Prequel",
	SIDE_STORY: "Side story",
	PARENT: "Main story",
	SPIN_OFF: "Spin-off",
	ALTERNATIVE: "Alternative version",
	SUMMARY: "Recap",
	COMPILATION: "Compilation",
};

/** An anime AniList links to a franchise, found by POST /sources/franchise. */
export type FranchiseAnilistFind = {
	candidate: SourceCandidate;
	/** AniList's relation type, read from `linkedFromAnilistId`'s side: the find is its SEQUEL, PREQUEL, ... */
	relationType: string;
	linkedFromAnilistId: string;
	/** 1 when linked to one of the franchise's own anime, 2 when linked to a find, and so on. */
	step: number;
};
