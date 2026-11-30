import type { MediaType, SourceCandidate, SourceRelation } from "@animulog/shared";
import { readSettings } from "../utils/fileUtils.ts";
import { UserFacingError } from "../utils/errorUtils.ts";
import { confidentMatch, rankMatches } from "./titleMatching.ts";

const ANILIST_ENDPOINT = "https://graphql.anilist.co";

type AniListDate = { year: number | null; month: number | null; day: number | null };

type AniListMedia = {
	id: number;
	title: { romaji: string | null; english: string | null; native: string | null };
	/** Other names AniList knows the anime by. Only used for matching, never saved. */
	synonyms: string[] | null;
	format: string | null;
	episodes: number | null;
	coverImage: { extraLarge: string | null; large: string | null } | null;
	studios: { nodes: { name: string }[] } | null;
	genres: string[] | null;
	averageScore: number | null;
	startDate: AniListDate | null;
	endDate: AniListDate | null;
	description: string | null;
	/** Minutes per episode. */
	duration: number | null;
	relations: { edges: { relationType: string | null; node: { id: number; type: string | null } | null }[] } | null;
};

const MEDIA_FIELDS = `
            id
            title { romaji english native }
            synonyms
            format
            episodes
            coverImage { extraLarge large }
            studios(isMain: true) { nodes { name } }
            genres
            averageScore
            startDate { year month day }
            endDate { year month day }
            description(asHtml: false)
            duration
            relations { edges { relationType node { id type } } }`;

const SEARCH_QUERY = `
query ($search: String) {
    Page(perPage: 40) {
        media(search: $search, type: ANIME, sort: SEARCH_MATCH) {${MEDIA_FIELDS}
        }
    }
}`;

/** AniList's largest page size. Also the most ids one lookup can ask for. */
export const ANILIST_IDS_PER_REQUEST = 50;

const BY_IDS_QUERY = `
query ($ids: [Int]) {
    Page(perPage: ${ANILIST_IDS_PER_REQUEST}) {
        media(id_in: $ids, type: ANIME) {${MEDIA_FIELDS}
        }
    }
}`;

const sleep = (ms: number): Promise<void> => {
	return new Promise((resolve) => setTimeout(resolve, ms));
};

// Every AniList call funnels through this one promise chain so manual search and batch jobs
// share a single throttle and never combine into a burst against AniList's rate limit.
let queue: Promise<void> = Promise.resolve();
let lastCallAt = 0;

const enqueue = <T>(task: () => Promise<T>): Promise<T> => {
	const run = queue.then(async () => {
		const intervalMs = 60000 / Math.max(1, readSettings().anilistRequestsPerMinute);
		const wait = lastCallAt + intervalMs - Date.now();
		if (wait > 0) await sleep(wait);
		lastCallAt = Date.now();
		return task();
	});
	queue = run.then(
		() => undefined,
		() => undefined, // keep the chain alive even if a task throws
	);
	return run;
};

const request = async <T>(query: string, variables: Record<string, unknown>, attempt = 0): Promise<T> => {
	const res = await fetch(ANILIST_ENDPOINT, {
		method: "POST",
		headers: { "Content-Type": "application/json", Accept: "application/json" },
		body: JSON.stringify({ query, variables }),
	}).catch((networkError: unknown) => {
		// fetch only rejects when no response arrived at all (offline, DNS, refused); its own message is just "fetch failed"
		console.error(networkError);
		throw new UserFacingError("Couldn't reach AniList. Check your internet connection.", 502);
	});

	if (res.status === 429 && attempt < 1) {
		const retryAfterSeconds = Number(res.headers.get("retry-after")) || 60;
		await sleep(retryAfterSeconds * 1000);
		return request<T>(query, variables, attempt + 1);
	}

	if (!res.ok) {
		throw new UserFacingError(`AniList request failed with status ${res.status}`, 502);
	}

	// Back off further if we're about to exhaust the current rate-limit window.
	const remaining = Number(res.headers.get("x-ratelimit-remaining"));
	if (Number.isFinite(remaining) && remaining <= 1) {
		await sleep((60000 / Math.max(1, readSettings().anilistRequestsPerMinute)) * 5);
	}

	const json = (await res.json()) as { data: T; errors?: { message: string }[] };
	if (json.errors) {
		throw new UserFacingError(json.errors[0]?.message ?? "AniList GraphQL error", 502);
	}
	return json.data;
};

const stripHtml = (text: string): string => {
	return text.replace(/<[^>]*>/g, "").trim();
};

const toEpoch = (date: AniListDate | null): number | null => {
	if (!date || date.year == null) return null;
	return Date.UTC(date.year, (date.month ?? 1) - 1, date.day ?? 1);
};

/** Links to other anime only: AniList also lists the manga and novels an anime is based on, which a library of anime never holds. */
const animeRelations = (media: AniListMedia): SourceRelation[] =>
	(media.relations?.edges ?? []).flatMap((edge) =>
		edge.node?.type === "ANIME" && edge.relationType ? [{ externalId: String(edge.node.id), relationType: edge.relationType }] : [],
	);

const mapToCandidate = (media: AniListMedia): SourceCandidate => {
	return {
		provider: "anilist",
		externalId: String(media.id),
		fetchedAt: Date.now(),
		englishTitle: media.title.english ?? media.title.romaji ?? "",
		japaneseTitle: media.title.native ?? "",
		synopsis: stripHtml(media.description ?? ""),
		studios: media.studios?.nodes.map((n) => n.name) ?? [],
		genres: media.genres ?? [],
		coverUrl: media.coverImage?.extraLarge ?? media.coverImage?.large ?? null,
		totalEpisodes: media.episodes ?? null,
		communityRating: media.averageScore != null ? media.averageScore / 10 : null,
		airedFrom: toEpoch(media.startDate),
		airedTo: toEpoch(media.endDate),
		episodeDuration: media.duration ?? null,
		relations: animeRelations(media),
		format: media.format ?? null,
	};
};

const searchAnilistMedia = async (query: string): Promise<AniListMedia[]> => {
	if (!query.trim()) return [];
	const data = await enqueue(() => request<{ Page: { media: AniListMedia[] } }>(SEARCH_QUERY, { search: query }));
	return data.Page.media;
};

/** Search results for the match picker, in AniList's own relevance order. */
export const searchAnilist = async (query: string): Promise<SourceCandidate[]> => {
	return (await searchAnilistMedia(query)).map(mapToCandidate);
};

/**
 * Fresh data for entries already matched to AniList, looked up by id so a refresh can never swap in a
 * different show. Takes up to `ANILIST_IDS_PER_REQUEST` ids per call. An id AniList no longer lists
 * is simply missing from the result.
 */
export const fetchAnilistByIds = async (anilistIds: string[]): Promise<Map<string, SourceCandidate>> => {
	if (anilistIds.length > ANILIST_IDS_PER_REQUEST) throw new Error(`At most ${ANILIST_IDS_PER_REQUEST} ids per request, got ${anilistIds.length}`);
	const numericIds = anilistIds.map(Number).filter(Number.isInteger);
	if (numericIds.length === 0) return new Map();

	const data = await enqueue(() => request<{ Page: { media: AniListMedia[] } }>(BY_IDS_QUERY, { ids: numericIds }));
	return new Map(data.Page.media.map((media) => [String(media.id), mapToCandidate(media)]));
};

/** Every name a result is known by, for matching. */
const titlesOf = (media: AniListMedia): string[] =>
	[media.title.english, media.title.romaji, media.title.native, ...(media.synonyms ?? [])].filter((title): title is string => Boolean(title));

export type TitleSearchResult =
	| { outcome: "matched"; candidate: SourceCandidate; titleSimilarity: number }
	| { outcome: "low-confidence"; closestTitle: string; titleSimilarity: number }
	| { outcome: "no-results" };

/** Searches AniList by title and returns the result only if it's clearly the same anime (see `MIN_TITLE_SIMILARITY`). */
export const findAnilistMatch = async (entryTitle: string, mediaType: MediaType): Promise<TitleSearchResult> => {
	const searchResults = await searchAnilistMedia(entryTitle);
	const rankedMatches = rankMatches(
		entryTitle,
		mediaType,
		searchResults.map((media) => ({ item: media, titles: titlesOf(media), format: media.format })),
	);

	const [bestMatch] = rankedMatches;
	if (!bestMatch) return { outcome: "no-results" };

	const trustedMatch = confidentMatch(rankedMatches);
	return trustedMatch
		? { outcome: "matched", candidate: mapToCandidate(trustedMatch.item), titleSimilarity: trustedMatch.titleSimilarity }
		: { outcome: "low-confidence", closestTitle: bestMatch.closestTitle, titleSimilarity: bestMatch.titleSimilarity };
};
