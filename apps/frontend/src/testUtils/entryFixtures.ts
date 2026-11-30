// Builders for test data. Only tests import this file.
import { asEntryId, type Entry, type EntrySource, type EntryTimestamps } from "@animulog/shared";

type EntryOverrides = Partial<Omit<Entry, "timestamps" | "source">> & { timestamps?: Partial<EntryTimestamps>; source?: Partial<EntrySource> | null };

let generatedEntryCount = 0;

/** A valid AniList source with neutral defaults. */
export const makeSource = (overrides: Partial<EntrySource> = {}): EntrySource => ({
	provider: "anilist",
	externalId: "1",
	fetchedAt: 1,
	englishTitle: "Source title",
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

/** A valid entry with neutral defaults. Every call gets a new id unless one is given. Pass `source: {}` for a default source. */
export const makeEntry = ({ timestamps, source = null, ...fieldOverrides }: EntryOverrides = {}): Entry => {
	generatedEntryCount += 1;
	return {
		id: asEntryId(`ent_TEST${String(generatedEntryCount).padStart(12, "0")}`),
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
		...fieldOverrides,
		source: source === null ? null : makeSource(source),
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
