import { asEntryId, type Entry, type EntryId, needsSourceFetch, type SourceJob, type SourceJobMode, type SourceJobOutcome } from "@animulog/shared";
import { readAnimuData, writeAnimuData } from "../utils/fileUtils.ts";
import { UserFacingError, userFacingMessage } from "../utils/errorUtils.ts";
import { pickBestMatch, searchAnilist, toEntrySource } from "./anilist.ts";

/** A job as the server tracks it: what the API returns, plus a flag the cancel route sets. */
type TrackedSourceJob = SourceJob & { cancelRequested: boolean };

const jobs = new Map<string, TrackedSourceJob>();
let activeJobId: string | null = null;

export function getJob(id: string): TrackedSourceJob | undefined {
	return jobs.get(id);
}

export function isJobRunning(): boolean {
	return activeJobId !== null;
}

export function cancelJob(id: string): boolean {
	const job = jobs.get(id);
	if (!job || job.jobStatus !== "running") return false;
	job.cancelRequested = true;
	return true;
}

export function startBatchJob(mode: SourceJobMode, rawEntryIds: string[] | null): TrackedSourceJob {
	if (activeJobId) {
		throw new UserFacingError("A source-fetch job is already running", 409);
	}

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
}

function record(job: TrackedSourceJob, entryId: EntryId, title: string, outcome: SourceJobOutcome, message?: string): void {
	job.log.push({ entryId, title, outcome, message });
	job.processed++;
	job.current = null;
	if (outcome === "updated") job.updated++;
	else if (outcome === "skipped") job.skipped++;
	else job.failed++;
}

async function runJob(job: TrackedSourceJob, targets: Entry[]): Promise<void> {
	for (const entry of targets) {
		if (job.cancelRequested) {
			job.jobStatus = "cancelled";
			break;
		}

		job.current = { entryId: entry.id, title: entry.title };

		// AniList only indexes anime — custom/VN/western entries have nothing to match against.
		if (entry.mediaType === "other") {
			record(job, entry.id, entry.title, "skipped", "Not an anime title");
			continue;
		}

		try {
			const candidates = await searchAnilist(entry.title);
			const best = pickBestMatch(candidates, entry.mediaType);
			if (!best) {
				record(job, entry.id, entry.title, "skipped", "No AniList results");
				continue;
			}

			const data = readAnimuData();
			const existing = data.entries[entry.id];
			if (!existing) {
				record(job, entry.id, entry.title, "skipped", "Entry no longer exists");
				continue;
			}

			existing.source = toEntrySource(best);
			existing.timestamps.updated = Date.now();
			writeAnimuData(data);

			record(job, entry.id, entry.title, "updated");
		} catch (error: unknown) {
			// The job log is shown in the Source Manager, so only messages written for the user go into it
			console.error(`[sourceJobs] fetching a source for "${entry.title}" failed:`, error);
			record(job, entry.id, entry.title, "error", userFacingMessage(error, "Unexpected error (details are in the server log)"));
		}
	}

	job.current = null;
	if (job.jobStatus === "running") job.jobStatus = "done";
	job.finishedAt = Date.now();
	activeJobId = null;
}
