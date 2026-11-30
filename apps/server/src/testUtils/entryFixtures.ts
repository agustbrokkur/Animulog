// Builders for test data. Only tests import this file.
import { asEntryId, type Entry, type EntrySource, type EntryTimestamps } from "@animulog/shared";

type EntryOverrides = Partial<Omit<Entry, "id" | "timestamps">> & { id?: string; timestamps?: Partial<EntryTimestamps> };

let generatedEntryCount = 0;

/** A valid entry with neutral defaults. Every call gets a new id unless one is given. */
export const makeEntry = ({ id, timestamps, ...fieldOverrides }: EntryOverrides = {}): Entry => {
	generatedEntryCount += 1;
	return {
		id: asEntryId(id ?? `ent_TEST${String(generatedEntryCount).padStart(12, "0")}`),
		mediaType: "tv",
		title: `Test entry ${generatedEntryCount}`,
		status: "backlog",
		favorite: false,
		note: null,
		score: null,
		progress: null,
		coverOverride: null,
		totalEpisodesOverride: null,
		tags: [],
		source: null,
		...fieldOverrides,
		timestamps: {
			added: 1,
			updated: 1,
			firstStarted: null,
			lastStarted: null,
			firstFinished: null,
			lastFinished: null,
			finishedCount: 0,
			lastDropped: null,
			...timestamps,
		},
	};
};

/** A valid AniList source for anime `externalId`, with neutral defaults. */
export const makeAnilistSource = (externalId: string, overrides: Partial<EntrySource> = {}): EntrySource => ({
	provider: "anilist",
	externalId,
	fetchedAt: 1,
	englishTitle: `AniList ${externalId}`,
	japaneseTitle: "",
	synopsis: "",
	studios: [],
	genres: [],
	coverUrl: null,
	totalEpisodes: null,
	communityRating: null,
	airedFrom: null,
	airedTo: null,
	...overrides,
});
