import { MEDIA_TYPES, STATUSES, type MediaType, type Status } from "../models/animu.model.ts";
import type { Entry } from "../models/entry.model.ts";

// The text log: a lightweight, human-readable subset of the library (title/status/mediaType/progress/note/favorite),
// not full fidelity. Full-fidelity restore is what the JSON backups are for.
//
// Format: a `-----Status-----:` header per status, then one line per entry with tab-separated fields:
//   [mediaType]  title  progress/total  note  favorite("1" or empty)
// Tabs (not " - ") separate the fields so titles containing " - " can't break parsing. Tabs, newlines and
// backslashes inside a field are escaped (\t, \n, \r, \\) so a title or note can never split a line or a field.

export const STATUS_LABELS: Record<Status, string> = {
	unsorted: "Unsorted",
	backlog: "Backlog",
	watching: "Watching",
	on_hold: "On Hold",
	watched: "Watched",
	dropped: "Dropped",
};

const LABEL_TO_STATUS: Record<string, Status> = Object.fromEntries(STATUSES.map((status) => [STATUS_LABELS[status].toLowerCase(), status]));

const HEADER_PATTERN = /^-----(.+)-----:$/;

const ESCAPED_CHARACTERS: Record<string, string> = { "\\": "\\\\", "\t": "\\t", "\n": "\\n", "\r": "\\r" };
const UNESCAPED_CHARACTERS: Record<string, string> = { "\\": "\\", t: "\t", n: "\n", r: "\r" };

/** One previewed import line. `matchedEntryId` is the existing entry it updates, or null for a new entry. */
export type ImportRow = {
	title: string;
	status: Status;
	mediaType: MediaType;
	progress: number | null;
	totalEpisodesOverride: number | null;
	note: string | null;
	favorite: boolean;
	matchedEntryId: string | null;
};

export const escapeLogField = (fieldText: string): string => fieldText.replace(/[\\\t\n\r]/g, (character) => ESCAPED_CHARACTERS[character]);

/** Reverses `escapeLogField` in a single pass. A backslash before any other character is kept as it is. */
export const unescapeLogField = (fieldText: string): string =>
	fieldText.replace(/\\([\\tnr])/g, (_escapeSequence, escapedCharacter: string) => UNESCAPED_CHARACTERS[escapedCharacter]);

export const formatLog = (entries: Entry[]): string => {
	const lines: string[] = [];
	for (const status of STATUSES) {
		lines.push(`-----${STATUS_LABELS[status]}-----:`);

		for (const entry of entries.filter((candidate) => candidate.status === status)) {
			const totalEpisodes = entry.totalEpisodesOverride ?? entry.source?.totalEpisodes ?? null;
			lines.push(
				[
					`[${entry.mediaType}]`,
					escapeLogField(entry.title),
					`${entry.progress ?? "?"}/${totalEpisodes ?? "?"}`,
					escapeLogField(entry.note ?? ""),
					entry.favorite ? "1" : "",
				].join("\t"),
			);
		}

		lines.push("");
	}
	return lines.join("\n");
};

const parseOptionalCount = (countText: string | undefined): number | null => {
	if (!countText || countText === "?") return null;
	const count = Number(countText);
	return Number.isFinite(count) ? count : null;
};

/** Parses a log back into rows, matching each to an existing entry by title (case-insensitive). Writes nothing. */
export const parseLog = (text: string, entries: Entry[]): ImportRow[] => {
	const rows: ImportRow[] = [];
	let currentStatus: Status = "unsorted";

	for (const rawLine of text.split(/\r?\n/)) {
		const line = rawLine.trim();
		if (!line) continue;

		const header = line.match(HEADER_PATTERN);
		if (header) {
			currentStatus = LABEL_TO_STATUS[header[1].trim().toLowerCase()] ?? currentStatus;
			continue;
		}

		const [mediaTypeTag, escapedTitle, progressAndTotal, escapedNote, favoriteFlag] = rawLine.split("\t");
		const title = unescapeLogField(escapedTitle ?? "").trim();
		if (!title) continue;

		const mediaType = (mediaTypeTag ?? "").replace(/[[\]]/g, "").trim() as MediaType;
		const [progressText, totalText] = (progressAndTotal ?? "").split("/");
		const matchedEntry = entries.find((entry) => entry.title.toLowerCase() === title.toLowerCase());

		rows.push({
			title,
			status: currentStatus,
			mediaType: MEDIA_TYPES.includes(mediaType) ? mediaType : "other",
			progress: parseOptionalCount(progressText?.trim()),
			totalEpisodesOverride: parseOptionalCount(totalText?.trim()),
			note: unescapeLogField(escapedNote ?? "").trim() || null,
			favorite: favoriteFlag?.trim() === "1",
			matchedEntryId: matchedEntry?.id ?? null,
		});
	}

	return rows;
};
