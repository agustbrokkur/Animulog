// hooks/useEntryEditor.ts
import { useState } from "react";
import { useDeleteEntry, useUpdateEntry, useUpdateEntryFranchise } from "./useAnime";
import { useConfirm } from "./useConfirm";
import type { Entry, EntryPatch, EntryTimestamps } from "@animulog/shared";

const toDateInputValue = (ms: number) => new Date(ms).toISOString().slice(0, 10);
const toOptionalDateInputValue = (ms: number | null) => (ms == null ? "" : toDateInputValue(ms));

/** The watch dates the "Watch history" section of the edit panel shows, in display order. */
export const WATCH_HISTORY_DATE_FIELDS = ["firstStarted", "lastStarted", "firstFinished", "lastFinished", "lastDropped"] as const;
export type WatchHistoryDateField = (typeof WATCH_HISTORY_DATE_FIELDS)[number];
export type WatchHistoryInputs = Record<WatchHistoryDateField, string> & { finishedCount: string };

const EMPTY_WATCH_HISTORY_INPUTS: WatchHistoryInputs = { firstStarted: "", lastStarted: "", firstFinished: "", lastFinished: "", lastDropped: "", finishedCount: "" };

const watchHistoryInputsFor = (timestamps: EntryTimestamps): WatchHistoryInputs => ({
	firstStarted: toOptionalDateInputValue(timestamps.firstStarted),
	lastStarted: toOptionalDateInputValue(timestamps.lastStarted),
	firstFinished: toOptionalDateInputValue(timestamps.firstFinished),
	lastFinished: toOptionalDateInputValue(timestamps.lastFinished),
	lastDropped: toOptionalDateInputValue(timestamps.lastDropped),
	finishedCount: String(timestamps.finishedCount),
});

/**
 * Only the watch-history fields the user actually changed. Unchanged dates aren't sent, so saving
 * other edits doesn't round the stored times down to midnight. An empty date means "Unknown" (null).
 */
const changedWatchHistory = (timestamps: EntryTimestamps, watchHistoryInputs: WatchHistoryInputs): NonNullable<EntryPatch["timestamps"]> => {
	const watchHistoryChanges: NonNullable<EntryPatch["timestamps"]> = {};

	for (const fieldName of WATCH_HISTORY_DATE_FIELDS) {
		const dateInput = watchHistoryInputs[fieldName];
		if (dateInput === toOptionalDateInputValue(timestamps[fieldName])) continue;
		watchHistoryChanges[fieldName] = dateInput ? new Date(dateInput).getTime() : null;
	}

	const finishedCount = Number(watchHistoryInputs.finishedCount);
	if (watchHistoryInputs.finishedCount.trim() !== "" && Number.isFinite(finishedCount)) {
		const wholeFinishedCount = Math.max(0, Math.round(finishedCount));
		if (wholeFinishedCount !== timestamps.finishedCount) watchHistoryChanges.finishedCount = wholeFinishedCount;
	}

	return watchHistoryChanges;
};

/**
 * Shared edit-form, notes, and delete-confirmation state for an entry — used by both the side panel and the full detail page so they stay in sync.
 * Callers render `EntryDetailBody` with `key={entry.id}`, so switching to another entry starts with fresh state (not editing).
 */
export const useEntryEditor = (entry: Entry, currentFranchiseTitle: string | null) => {
	const { mutate: updateEntryMutate } = useUpdateEntry();
	const { mutate: updateFranchiseMutate } = useUpdateEntryFranchise();
	const { mutate: deleteEntryMutate } = useDeleteEntry();
	const { confirm, confirmUI } = useConfirm();

	const [editing, setEditing] = useState(false);
	const [titleInput, setTitleInput] = useState("");
	const [progressInput, setProgressInput] = useState("");
	const [totalEpisodesInput, setTotalEpisodesInput] = useState("");
	const [ratingInput, setRatingInput] = useState("");
	const [dateAddedInput, setDateAddedInput] = useState("");
	const [coverInput, setCoverInput] = useState("");
	const [franchiseInput, setFranchiseInput] = useState("");
	const [tagsState, setTagsState] = useState<string[]>([]);
	const [tagDraft, setTagDraft] = useState("");
	const [watchHistoryInputs, setWatchHistoryInputs] = useState<WatchHistoryInputs>(EMPTY_WATCH_HISTORY_INPUTS);

	const [notesEditing, setNotesEditing] = useState(false);
	const [notesValue, setNotesValue] = useState("");

	const openEdit = () => {
		setTitleInput(entry.title);
		setProgressInput(entry.progress != null ? String(entry.progress) : "");
		setTotalEpisodesInput(entry.totalEpisodesOverride != null ? String(entry.totalEpisodesOverride) : "");
		setRatingInput(entry.score != null ? String(entry.score) : "");
		setDateAddedInput(toDateInputValue(entry.timestamps.added));
		setCoverInput(entry.coverOverride ?? "");
		setFranchiseInput(currentFranchiseTitle ?? "");
		setTagsState(entry.tags ?? []);
		setTagDraft("");
		setWatchHistoryInputs(watchHistoryInputsFor(entry.timestamps));
		setEditing(true);
	};

	const setWatchHistoryInput = (fieldName: keyof WatchHistoryInputs, value: string) =>
		setWatchHistoryInputs((currentInputs) => ({ ...currentInputs, [fieldName]: value }));

	const handleAddTag = () => {
		const t = tagDraft.trim();
		if (!t || tagsState.includes(t)) {
			setTagDraft("");
			return;
		}
		setTagsState([...tagsState, t]);
		setTagDraft("");
	};

	const removeTag = (t: string) => setTagsState(tagsState.filter((existing) => existing !== t));

	const handleSave = () => {
		const progress = progressInput.trim() === "" ? null : Number(progressInput);
		const totalEpisodes = totalEpisodesInput.trim() === "" ? null : Number(totalEpisodesInput);
		const score = ratingInput.trim() === "" ? null : Number(ratingInput);
		const addedMs = dateAddedInput ? new Date(dateAddedInput).getTime() : entry.timestamps.added;

		updateEntryMutate({
			entryId: entry.id,
			patch: {
				title: titleInput.trim() ? titleInput.trim() : entry.title,
				coverOverride: coverInput.trim() ? coverInput.trim() : null,
				progress: progress != null && Number.isFinite(progress) ? Math.max(0, Math.round(progress)) : null,
				totalEpisodesOverride: totalEpisodes != null && Number.isFinite(totalEpisodes) ? Math.max(0, Math.round(totalEpisodes)) : null,
				score: score != null && Number.isFinite(score) ? Math.min(10, Math.max(1, score)) : null,
				tags: tagsState,
				// Watch history edited here is saved as it is; the server doesn't apply the status rules to it
				timestamps: { added: addedMs, ...changedWatchHistory(entry.timestamps, watchHistoryInputs) },
			},
		});

		const trimmedFranchise = franchiseInput.trim();
		if (trimmedFranchise !== (currentFranchiseTitle ?? "")) {
			updateFranchiseMutate({ entryId: entry.id, title: trimmedFranchise ? trimmedFranchise : null });
		}

		setEditing(false);
	};

	const startNotesEdit = () => {
		setNotesValue(entry.note ?? "");
		setNotesEditing(true);
	};

	const saveNotes = () => {
		const trimmed = notesValue.trim();
		updateEntryMutate({ entryId: entry.id, patch: { note: trimmed ? trimmed : null } });
		setNotesEditing(false);
	};

	const handleDeleteClick = async (onDeleted: () => void) => {
		const ok = await confirm({
			title: "Delete entry?",
			message: `Are you sure you want to delete "${entry.title}"? This can't be undone.`,
			confirmLabel: "Delete",
			danger: true,
		});
		if (!ok) return;
		deleteEntryMutate(entry.id, { onSuccess: onDeleted });
	};

	return {
		editing,
		setEditing,
		titleInput,
		setTitleInput,
		progressInput,
		setProgressInput,
		totalEpisodesInput,
		setTotalEpisodesInput,
		ratingInput,
		setRatingInput,
		dateAddedInput,
		setDateAddedInput,
		coverInput,
		setCoverInput,
		franchiseInput,
		setFranchiseInput,
		tagsState,
		tagDraft,
		setTagDraft,
		watchHistoryInputs,
		setWatchHistoryInput,
		openEdit,
		handleAddTag,
		removeTag,
		handleSave,
		notesEditing,
		setNotesEditing,
		notesValue,
		setNotesValue,
		startNotesEdit,
		saveNotes,
		handleDeleteClick,
		confirmUI,
	};
};
