// Shapes sent between the server and the frontend that aren't part of the library itself.
import type { MediaType, Status } from "./constants.ts";
import type { EntrySource } from "./entry.ts";
import type { EntryId, SectionId } from "./ids.ts";

// ---- AniList source fetching ----

/** One AniList search result. `format` is AniList's raw value (e.g. "TV", "MOVIE"), shown as a badge but never saved. */
export type SourceCandidate = EntrySource & { format: string | null };

export type SourceJobMode = "all" | "missing";
export type SourceJobOutcome = "updated" | "skipped" | "error";
export type SourceJobLogEntry = { entryId: EntryId; title: string; outcome: SourceJobOutcome; message?: string };

/** A batch source-fetch job, as GET /sources/batch/:jobId returns it. */
export type SourceJob = {
	id: string;
	mode: SourceJobMode;
	/** Restricts the batch to these entries (a section, a group of sections, ...), or null for the whole library. */
	entryIds: EntryId[] | null;
	jobStatus: "running" | "done" | "cancelled" | "error";
	total: number;
	processed: number;
	updated: number;
	skipped: number;
	failed: number;
	/** The entry being searched right now, so the UI can show a live "fetching" row. */
	current: { entryId: EntryId; title: string } | null;
	log: SourceJobLogEntry[];
	startedAt: number;
	finishedAt: number | null;
};

// ---- Text import ----

/** One previewed import line. `matchedEntryId` is the existing entry it updates, or null for a new entry. */
export type ImportRow = {
	title: string;
	status: Status;
	mediaType: MediaType;
	progress: number | null;
	totalEpisodesOverride: number | null;
	note: string | null;
	favorite: boolean;
	matchedEntryId: EntryId | null;
};

// ---- Backups ----

/**
 * Who made a backup: the auto-backup timer, the Backup Now button, or Restore (a copy of the library it replaced).
 * Only automatic backups are ever deleted automatically (see `Settings.autoBackup.keepCount`).
 */
export const BACKUP_KINDS = ["auto", "manual", "safety"] as const;
export type BackupKind = (typeof BACKUP_KINDS)[number];

export const BACKUP_KIND_LABELS: Record<BackupKind, string> = {
	auto: "Automatic",
	manual: "Manual",
	safety: "Safety",
};

/**
 * A backup file. `createdAt` is its modified time. The name holds the creation time in UTC and the kind:
 * `animu-YYYYMMDDHHMMSSmmm-auto.json`, `…-safety.json`, or no suffix for a manual backup.
 */
export type BackupInfo = { filename: string; kind: BackupKind; createdAt: number; sizeBytes: number };

// ---- Bulk entry actions ----

/** One change applied to many entries at once by POST /entries/bulk. */
export type BulkEntryAction =
	| { type: "move"; targetSectionId: SectionId }
	| { type: "setStatus"; status: Status }
	| { type: "setMediaType"; mediaType: MediaType }
	| { type: "setFavorite"; favorite: boolean }
	| { type: "delete" };

export type BulkEntryRequest = { entryIds: EntryId[]; action: BulkEntryAction };
