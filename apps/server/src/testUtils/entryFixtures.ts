// Builders for test data. Only tests import this file.
import type { Entry, EntryTimestamps } from "../models/entry.model.ts";
import { asEntryId } from "../models/ids.ts";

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
