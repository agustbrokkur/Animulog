import { type Request, type Response, Router } from "express";
import { asEntryId, asSectionId, type CreateEntry, type Entry, type EntryPatch, type EntrySource, isManualSection } from "@animulog/shared";
import { newFranchiseId, newEntryId } from "../models/ids.ts";
import { isValidId, isValidString, validateCreateEntry, validateEntryPatch, validateEntrySource } from "../utils/validators.ts";
import { applyStatusChange, editsWatchHistory, forgetRecentStatusChange, timestampsForNewEntry } from "../services/statusHistory.ts";
import { syncSourceRelations } from "../services/sourceRelations.ts";
import { removeFromOtherFranchises } from "../services/franchiseMembership.ts";
import { handleError } from "../utils/errorUtils.ts";
import { readAnimuData, readSettings, writeAnimuData } from "../utils/fileUtils.ts";

const entryRouter = Router();

/** The source to store, with its fields copied by name so extra keys sent by the browser are never saved. */
const storedSource = (source: EntrySource): EntrySource => ({
	provider: source.provider,
	externalId: source.externalId,
	fetchedAt: source.fetchedAt,
	englishTitle: source.englishTitle,
	japaneseTitle: source.japaneseTitle,
	synopsis: source.synopsis,
	studios: source.studios,
	genres: source.genres,
	coverUrl: source.coverUrl,
	totalEpisodes: source.totalEpisodes,
	communityRating: source.communityRating,
	airedFrom: source.airedFrom,
	airedTo: source.airedTo,
	episodeDuration: source.episodeDuration ?? null,
	relations: source.relations?.map((relation) => ({ externalId: relation.externalId, relationType: relation.relationType })) ?? [],
});

// GET /api/animu/entries
// List all entries
entryRouter.get("/", (_: Request, res: Response) => {
	try {
		const data = readAnimuData();
		const entries = Object.values(data.entries);

		res.status(200).json(entries);
	} catch (error: unknown) {
		handleError(res, error, "Error fetching entries");
	}
});

// POST /api/animu/entries
// Create entry
entryRouter.post("/", (req: Request<any, any, CreateEntry>, res: Response) => {
	try {
		const createdEntry = req.body;
		const validated = validateCreateEntry(createdEntry);
		if (validated) {
			return res.status(400).json({
				message: validated,
			});
		}

		const data = readAnimuData();
		const newId = newEntryId(Object.keys(data.entries));
		const now = Date.now();
		const status = createdEntry.status ?? readSettings().defaultEntryStatus;
		const newEntry: Entry = {
			id: newId,
			mediaType: createdEntry.mediaType,
			title: createdEntry.title,
			status,
			favorite: createdEntry.favorite,
			note: createdEntry.note,
			score: createdEntry.score,
			progress: createdEntry.progress,
			coverOverride: createdEntry.coverOverride,
			totalEpisodesOverride: createdEntry.totalEpisodesOverride,
			tags: createdEntry.tags,
			source: createdEntry.source ? storedSource(createdEntry.source) : null,
			timestamps: timestampsForNewEntry(status, now),
		};

		data.entries[newId] = newEntry;
		syncSourceRelations(data, newId);
		writeAnimuData(data);

		res.status(201).json({
			message: `Entry with id ${newEntry.id} created`,
			ok: true,
			id: newEntry.id,
		});
	} catch (error: unknown) {
		handleError(res, error, "Error creating entry");
	}
});

// GET /api/animu/entries/:id
// get single entry
entryRouter.get("/:id", (req: Request<{ id: string }>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid entry id",
			});
		}

		const data = readAnimuData();
		const entry = data.entries[asEntryId(id)];

		if (!entry) {
			return res.status(404).json({
				message: `Entry id "${id}" not found`,
			});
		}

		res.status(200).json(entry);
	} catch (error: unknown) {
		handleError(res, error, "Error fetching entry");
	}
});

// PATCH /api/animu/entries/:id
// Changes only the fields sent. The server always sets timestamps.updated.
entryRouter.patch("/:id", (req: Request<{ id: string }, any, EntryPatch>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid entry id",
			});
		}

		const patch = req.body;
		const validationMessage = validateEntryPatch(patch);
		if (validationMessage) {
			return res.status(400).json({
				message: validationMessage,
			});
		}

		const data = readAnimuData();
		const existingEntry = data.entries[asEntryId(id)];

		if (!existingEntry) {
			return res.status(404).json({
				message: `Entry id "${id}" not found`,
			});
		}

		const now = Date.now();
		const { timestamps: timestampChanges, status: newStatus, ...fieldChanges } = patch;
		const entryWithFieldChanges: Entry = { ...existingEntry, ...fieldChanges };
		const entryWithNewStatus = newStatus === undefined ? entryWithFieldChanges : applyStatusChange(entryWithFieldChanges, newStatus, now);

		// Watch history edited by hand is saved as sent, without the status rules, and ends the undo window
		if (editsWatchHistory(timestampChanges)) forgetRecentStatusChange(entryWithNewStatus.id);

		data.entries[asEntryId(id)] = {
			...entryWithNewStatus,
			timestamps: { ...entryWithNewStatus.timestamps, ...timestampChanges, updated: now },
		};

		writeAnimuData(data);
		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error updating entry");
	}
});

// DELETE /api/animu/entries/:id
// Delete entry
entryRouter.delete("/:id", (req: Request<{ id: string }>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid entry id",
			});
		}

		const data = readAnimuData();
		const existingEntry = data.entries[asEntryId(id)];

		if (!existingEntry) {
			return res.status(404).json({
				message: `Entry id "${id}" not found`,
			});
		}

		const deletedEntryId = asEntryId(id);
		delete data.entries[deletedEntryId];
		forgetRecentStatusChange(deletedEntryId);

		// Nothing may keep pointing at the deleted entry: section and franchise lists, relations, or the
		// dismissed relations and suggestions. A franchise left with no entries is deleted, the same as when
		// an entry's franchise changes.
		for (const section of Object.values(data.sections)) {
			if (isManualSection(section)) section.entryIds = section.entryIds.filter((memberId) => memberId !== deletedEntryId);
		}
		removeFromOtherFranchises(data, [deletedEntryId]);
		data.relations = data.relations.filter((relation) => relation.from !== deletedEntryId && relation.to !== deletedEntryId);
		data.dismissedRelations = data.dismissedRelations.filter((dismissedPair) => dismissedPair.from !== deletedEntryId && dismissedPair.to !== deletedEntryId);
		data.dismissedFranchiseSuggestions = data.dismissedFranchiseSuggestions
			.map((dismissedIds) => dismissedIds.filter((memberId) => memberId !== deletedEntryId))
			.filter((dismissedIds) => dismissedIds.length > 0);

		writeAnimuData(data);

		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error deleting entry");
	}
});

// POST /api/animu/entries/:id/move
// Puts the entry in `targetSectionId` and takes it out of every other manual section, in one write.
entryRouter.post("/:id/move", (req: Request<{ id: string }, any, { targetSectionId: string }>, res: Response) => {
	try {
		const { id } = req.params;
		const targetSectionId = req.body?.targetSectionId;
		if (!isValidId(id) || !isValidId(targetSectionId)) {
			return res.status(400).json({
				message: "Invalid entry or section id",
			});
		}

		const data = readAnimuData();
		const entryId = asEntryId(id);
		const targetSection = data.sections[asSectionId(targetSectionId)];

		if (!data.entries[entryId]) {
			return res.status(404).json({
				message: `Entry id "${id}" not found`,
			});
		}
		if (!targetSection) {
			return res.status(404).json({
				message: `Section id "${targetSectionId}" not found`,
			});
		}
		if (!isManualSection(targetSection)) {
			return res.status(400).json({
				message: `Section "${targetSection.label}" is a smart section; entries can't be moved into it`,
			});
		}

		// Reads the stored data, not the Unsorted fallback, so an entry that only appears in Unsorted
		// has nothing to be removed from.
		for (const section of Object.values(data.sections)) {
			if (!isManualSection(section) || section.id === targetSection.id) continue;
			section.entryIds = section.entryIds.filter((memberId) => memberId !== entryId);
		}
		if (!targetSection.entryIds.includes(entryId)) targetSection.entryIds.push(entryId);

		writeAnimuData(data);
		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error moving entry");
	}
});

// PUT /api/animu/entries/:id/franchise
// Assigns the entry to the franchise matching `title` (case-insensitive), creating one if none matches.
// Passing title: null clears the entry's franchise membership. The entry is always removed from
// whatever franchise it previously belonged to first; a franchise left with no entries is deleted.
entryRouter.put("/:id/franchise", (req: Request<{ id: string }, any, { title: string | null }>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid entry id",
			});
		}

		const { title } = req.body;
		if (title !== null && !isValidString(title)) {
			return res.status(400).json({
				message: "Invalid franchise title",
			});
		}

		const data = readAnimuData();
		const entryId = asEntryId(id);
		const existingEntry = data.entries[entryId];

		if (!existingEntry) {
			return res.status(404).json({
				message: `Entry id "${id}" not found`,
			});
		}

		const trimmedTitle = title?.trim() ?? null;
		const existingTarget = trimmedTitle === null ? undefined : Object.values(data.franchises).find((franchise) => franchise.title.toLowerCase() === trimmedTitle.toLowerCase());
		removeFromOtherFranchises(data, [entryId], existingTarget?.id ?? null);

		if (trimmedTitle !== null) {
			let target = existingTarget;
			if (!target) {
				const newId = newFranchiseId(Object.keys(data.franchises));
				target = { id: newId, title: trimmedTitle, coverUrl: existingEntry.coverOverride ?? existingEntry.source?.coverUrl ?? null, entryIds: [], customOrder: false };
				data.franchises[newId] = target;
			}
			if (!target.entryIds.includes(entryId)) target.entryIds.push(entryId);
		}

		writeAnimuData(data);
		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error updating entry franchise");
	}
});

// PUT /api/animu/entries/:id/source
// Applies a chosen provider match (from manual search or the picker) as the entry's source cache,
// and links the entry to the library entries the provider says it's related to.
entryRouter.put("/:id/source", (req: Request<{ id: string }, any, EntrySource>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid entry id",
			});
		}

		const source = req.body;
		const validated = validateEntrySource(source);
		if (validated) {
			return res.status(400).json({
				message: validated,
			});
		}

		const data = readAnimuData();
		const existingEntry = data.entries[asEntryId(id)];

		if (!existingEntry) {
			return res.status(404).json({
				message: `Entry id "${id}" not found`,
			});
		}

		existingEntry.source = storedSource(source);
		existingEntry.timestamps.updated = Date.now();
		syncSourceRelations(data, existingEntry.id);

		writeAnimuData(data);
		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error updating entry source");
	}
});

export { entryRouter };
