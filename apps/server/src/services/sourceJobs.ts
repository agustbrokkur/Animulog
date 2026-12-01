import {
	asEntryId,
	type Entry,
	type EntryId,
	type EntrySource,
	needsSourceFetch,
	type SourceCandidate,
	type SourceJob,
	type SourceJobMode,
	type SourceJobOutcome,
	mediaTypeForSource,
	toEntrySource,
} from "@animulog/shared";
import { readAnimuData, writeAnimuData } from "../utils/fileUtils.ts";
import { UserFacingError, userFacingMessage } from "../utils/errorUtils.ts";
import { ANILIST_IDS_PER_REQUEST, fetchAnilistByIds, findAnilistMatch } from "./anilist.ts";
import { syncSourceRelations } from "./sourceRelations.ts";

/** A job as the server tracks it: what the API returns, plus a flag the cancel route sets. */
type TrackedSourceJob = SourceJob & { cancelRequested: boolean };

/** How long a finished job stays available, so the Source Manager can still show its log. */
const FINISHED_JOB_RETENTION_MS = 60 * 60 * 1000;

const jobs = new Map<string, TrackedSourceJob>();
let activeJobId: string | null = null;

/** Drops jobs that finished more than `FINISHED_JOB_RETENTION_MS` ago, so the map doesn't grow for as long as the server runs. */
const forgetOldJobs = (now: number): void => {
	for (const [jobId, job] of jobs) {
		if (job.finishedAt !== null && now - job.finishedAt > FINISHED_JOB_RETENTION_MS) jobs.delete(jobId);
	}
};

export const getJob = (id: string): TrackedSourceJob | undefined => {
	return jobs.get(id);
};

export const isJobRunning = (): boolean => {
	return activeJobId !== null;
};

export const cancelJob = (id: string): boolean => {
	const job = jobs.get(id);
	if (!job || job.jobStatus !== "running") return false;
	job.cancelRequested = true;
	return true;
};

export const startBatchJob = (mode: SourceJobMode, rawEntryIds: string[] | null): TrackedSourceJob => {
	if (activeJobId) {
		throw new UserFacingError("A source-fetch job is already running", 409);
	}
	forgetOldJobs(Date.now());

	// Walk in the caller's order (its top-to-bottom on-screen order), not object insertion order —
	// falling back to insertion order only if no explicit scope/order was given at all.
	const data = readAnimuData();
	const entryIds = rawEntryIds?.map(asEntryId) ?? null;
	const orderedIds = entryIds ?? (Object.keys(data.entries) as EntryId[]);
	const targets: Entry[] = [];
	for (const entryId of orderedIds) {
		const entry = data.entries[entryId];
		if (!entry) continue;
		if (mode === "missing" && !needsSourceFetch(entry)) continue;
		targets.push(entry);
	}

	const job: TrackedSourceJob = {
		id: crypto.randomUUID(),
		mode,
		entryIds,
		jobStatus: "running",
		total: targets.length,
		processed: 0,
		updated: 0,
		skipped: 0,
		failed: 0,
		current: null,
		log: [],
		startedAt: Date.now(),
		finishedAt: null,
		cancelRequested: false,
	};
	jobs.set(job.id, job);
	activeJobId = job.id;
	console.log(`[sourceJobs] started job "${job.id}" (${mode}, ${targets.length} targets)`);

	void runJob(job, targets);

	return job;
};

const record = (job: TrackedSourceJob, entryId: EntryId, title: string, outcome: SourceJobOutcome, message?: string): void => {
	job.log.push({ entryId, title, outcome, message });
	job.processed++;
	job.current = null;
	if (outcome === "updated") job.updated++;
	else if (outcome === "skipped") job.skipped++;
	else job.failed++;
};

type AnilistMatchedEntry = Entry & { source: EntrySource & { provider: "anilist" } };
const isAnilistMatched = (entry: Entry): entry is AnilistMatchedEntry => entry.source?.provider === "anilist";

const recordError = (job: TrackedSourceJob, entry: Entry, error: unknown): void => {
	// The job log is shown in the Source Manager, so only messages written for the user go into it
	console.error(`[sourceJobs] fetching a source for "${entry.title}" failed:`, error);
	record(job, entry.id, entry.title, "error", userFacingMessage(error, "Unexpected error (details are in the server log)"));
};

/** Saves `candidate` as the entry's source, and links it to the entries AniList says it's related to. False if the entry was deleted while the job ran. */
const saveSource = (entryId: EntryId, candidate: SourceCandidate): boolean => {
	const data = readAnimuData();
	const storedEntry = data.entries[entryId];
	if (!storedEntry) return false;

	storedEntry.source = toEntrySource(candidate);
	storedEntry.mediaType = mediaTypeForSource(storedEntry.source) ?? storedEntry.mediaType;
	storedEntry.timestamps.updated = Date.now();
	syncSourceRelations(data, entryId);
	writeAnimuData(data);
	return true;
};

/** Entries already matched to AniList: fresh data by their AniList id, up to 50 per request, so the match itself never changes. */
const refreshMatchedEntries = async (job: TrackedSourceJob, matchedEntries: AnilistMatchedEntry[]): Promise<void> => {
	for (let batchStart = 0; batchStart < matchedEntries.length; batchStart += ANILIST_IDS_PER_REQUEST) {
		if (job.cancelRequested) return;
		const batch = matchedEntries.slice(batchStart, batchStart + ANILIST_IDS_PER_REQUEST);
		job.current = { entryId: batch[0].id, title: batch[0].title };

		let candidatesByAnilistId: Map<string, SourceCandidate>;
		try {
			candidatesByAnilistId = await fetchAnilistByIds(batch.map((entry) => entry.source.externalId));
		} catch (error: unknown) {
			for (const entry of batch) recordError(job, entry, error);
			continue;
		}

		for (const entry of batch) {
			const candidate = candidatesByAnilistId.get(entry.source.externalId);
			if (!candidate) record(job, entry.id, entry.title, "skipped", `AniList no longer lists id ${entry.source.externalId}`);
			else if (!saveSource(entry.id, candidate)) record(job, entry.id, entry.title, "skipped", "Entry no longer exists");
			else record(job, entry.id, entry.title, "updated");
		}
	}
};

/** Entries without an AniList match: searched by title, and saved only when the result is clearly the same anime. */
const searchUnmatchedEntries = async (job: TrackedSourceJob, unmatchedEntries: Entry[]): Promise<void> => {
	for (const entry of unmatchedEntries) {
		if (job.cancelRequested) return;
		job.current = { entryId: entry.id, title: entry.title };

		// AniList only indexes anime — custom/VN/western entries have nothing to match against.
		if (entry.mediaType === "other") {
			record(job, entry.id, entry.title, "skipped", "Not an anime title");
			continue;
		}

		try {
			const searchResult = await findAnilistMatch(entry.title, entry.mediaType);
			if (searchResult.outcome === "no-results") {
				record(job, entry.id, entry.title, "skipped", "No AniList results");
			} else if (searchResult.outcome === "low-confidence") {
				const similarityPercent = Math.round(searchResult.titleSimilarity * 100);
				record(job, entry.id, entry.title, "skipped", `Low confidence — closest was "${searchResult.closestTitle}" (${similarityPercent}% similar). Pick a match manually.`);
			} else if (!saveSource(entry.id, searchResult.candidate)) {
				record(job, entry.id, entry.title, "skipped", "Entry no longer exists");
			} else {
				record(job, entry.id, entry.title, "updated");
			}
		} catch (error: unknown) {
			recordError(job, entry, error);
		}
	}
};

const runJob = async (job: TrackedSourceJob, targets: Entry[]): Promise<void> => {
	// Refreshes first: they're batched, so they finish quickly however many there are
	await refreshMatchedEntries(job, targets.filter(isAnilistMatched));
	await searchUnmatchedEntries(job, targets.filter((entry) => !isAnilistMatched(entry)));

	job.current = null;
	job.jobStatus = job.cancelRequested ? "cancelled" : "done";
	job.finishedAt = Date.now();
	activeJobId = null;
};
