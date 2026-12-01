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
