import { type Request, type Response, Router } from "express";
import { asEntryId, asFranchiseId, type CreateFranchise, type Franchise, type FranchiseEntries, type UpdateFranchise } from "@animulog/shared";
import { isValidId, validateCreateFranchise, validateDismissedSuggestion, validateFranchiseEntries, validateUpdateFranchise } from "../utils/validators.ts";
import { handleError } from "../utils/errorUtils.ts";
import { readAnimuData, writeAnimuData } from "../utils/fileUtils.ts";
import { newFranchiseId } from "../models/ids.ts";
import { removeFromOtherFranchises, unknownEntryIds } from "../services/franchiseMembership.ts";

const franchiseRouter = Router();

// POST /api/animu/franchises
// Creates a franchise with its entries in one write. The entries leave any franchise they were in.
franchiseRouter.post("/", (req: Request<any, any, CreateFranchise>, res: Response) => {
	try {
		const createdFranchise = req.body;
		const validationMessage = validateCreateFranchise(createdFranchise);
		if (validationMessage) {
			return res.status(400).json({
				message: validationMessage,
			});
		}

		const data = readAnimuData();
		const title = createdFranchise.title.trim();
		if (Object.values(data.franchises).some((franchise) => franchise.title.toLowerCase() === title.toLowerCase())) {
			return res.status(400).json({
				message: `Franchise "${title}" already exists`,
			});
		}
		const missingEntryIds = unknownEntryIds(data, createdFranchise.entryIds);
		if (missingEntryIds.length > 0) {
			return res.status(400).json({
				message: `Unknown entry ids: ${missingEntryIds.join(", ")}`,
			});
		}

		const entryIds = [...new Set(createdFranchise.entryIds.map(asEntryId))];
		removeFromOtherFranchises(data, entryIds);

		const firstEntry = data.entries[entryIds[0]];
		const newFranchise: Franchise = {
			id: newFranchiseId(Object.keys(data.franchises)),
			title,
			coverUrl: firstEntry.coverOverride ?? firstEntry.source?.coverUrl ?? null,
			entryIds,
			customOrder: false,
		};
		data.franchises[newFranchise.id] = newFranchise;
		writeAnimuData(data);

		res.status(201).json({
			message: `Franchise "${title}" created`,
			ok: true,
			id: newFranchise.id,
		});
	} catch (error: unknown) {
		handleError(res, error, "Error creating franchise");
	}
});

// POST /api/animu/franchises/suggestions/dismiss
// Hides a franchise suggestion while it has no entries besides these.
franchiseRouter.post("/suggestions/dismiss", (req: Request<any, any, FranchiseEntries>, res: Response) => {
	try {
		const validationMessage = validateDismissedSuggestion(req.body);
		if (validationMessage) {
			return res.status(400).json({
				message: validationMessage,
			});
		}

		const data = readAnimuData();
		data.dismissedFranchiseSuggestions.push([...new Set(req.body.entryIds.map(asEntryId))].sort());
		writeAnimuData(data);

		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error dismissing franchise suggestion");
	}
});

// GET /api/animu/franchises
// list all franchises
franchiseRouter.get("/", (_: Request, res: Response) => {
	try {
		const data = readAnimuData();
		const franchises = Object.values(data.franchises);

		res.status(200).json(franchises);
	} catch (error: unknown) {
		handleError(res, error, "Error fetching franchises");
	}
});

// GET /api/animu/franchises/:id
// Get franchise
franchiseRouter.get("/:id", (req: Request<{ id: string }>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid franchise id",
			});
		}

		const data = readAnimuData();
		const franchise = data.franchises[asFranchiseId(id)];

		if (!franchise) {
			return res.status(404).json({
				message: `Franchise id "${id}" not found`,
			});
		}

		res.status(200).json(franchise);
	} catch (error: unknown) {
		handleError(res, error, "Error fetching franchise");
	}
});

// PUT /api/animu/franchises/:id
// Update franchise title/cover
franchiseRouter.put("/:id", (req: Request<{ id: string }, any, UpdateFranchise>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid franchise id",
			});
		}

		const updatedFranchise = req.body;
		const validated = validateUpdateFranchise(updatedFranchise);
		if (validated) {
			return res.status(400).json({
				message: validated,
			});
		}

		const data = readAnimuData();
		const existingFranchise = data.franchises[asFranchiseId(id)];

		if (!existingFranchise) {
			return res.status(404).json({
				message: `Franchise id "${id}" not found`,
			});
		}

		if (Object.values(data.franchises).some((f) => f.id !== id && f.title.toLowerCase() === updatedFranchise.title.toLowerCase())) {
			return res.status(400).json({
				message: `Franchise "${updatedFranchise.title}" already exists`,
			});
		}

		const oldFranchiseTitle = existingFranchise.title;
		const newFranchiseTitle = updatedFranchise.title;

		existingFranchise.title = newFranchiseTitle;
		existingFranchise.coverUrl = updatedFranchise.coverUrl;
		writeAnimuData(data);

		const returnMessage =
			oldFranchiseTitle === newFranchiseTitle ? `Updated franchise ${newFranchiseTitle}` : `Updated franchise ${newFranchiseTitle} (previously "${oldFranchiseTitle}")`;

		res.status(200).json({
			message: returnMessage,
			ok: true,
		});
	} catch (error: unknown) {
		handleError(res, error, "Error renaming franchise");
	}
});

// DELETE /api/animu/franchises/:id
// Delete franchise
franchiseRouter.delete("/:id", (req: Request<{ id: string }>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid franchise id",
			});
		}

		const data = readAnimuData();
		const existingFranchise = data.franchises[asFranchiseId(id)];

		if (!existingFranchise) {
			return res.status(404).json({
				message: `Franchise id "${id}" not found`,
			});
		}

		delete data.franchises[asFranchiseId(id)];
		writeAnimuData(data);

		res.status(200).json({
			message: `Franchise "${existingFranchise.title}" (${existingFranchise.id}) was deleted`,
			ok: true,
		});
	} catch (error: unknown) {
		handleError(res, error, "Error deleting franchise");
	}
});

// PUT /api/animu/franchises/:id/entries
// Sets the franchise's entries in an order the user chose, which it's shown in from then on (`customOrder`).
// Entries that were in another franchise leave it.
franchiseRouter.put("/:id/entries", (req: Request<{ id: string }, any, FranchiseEntries>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid franchise id",
			});
		}

		const franchiseEntries = req.body;
		const validated = validateFranchiseEntries(franchiseEntries?.entryIds);
		if (validated) {
			return res.status(400).json({
				message: validated,
			});
		}

		const data = readAnimuData();
		const existingFranchise = data.franchises[asFranchiseId(id)];

		if (!existingFranchise) {
			return res.status(404).json({
				message: `Franchise id "${id}" not found`,
			});
		}
		const missingEntryIds = unknownEntryIds(data, franchiseEntries.entryIds);
		if (missingEntryIds.length > 0) {
			return res.status(400).json({
				message: `Unknown entry ids: ${missingEntryIds.join(", ")}`,
			});
		}

		existingFranchise.entryIds = [...new Set(franchiseEntries.entryIds.map(asEntryId))];
		existingFranchise.customOrder = true;
		removeFromOtherFranchises(data, existingFranchise.entryIds, existingFranchise.id);
		writeAnimuData(data);

		res.status(200).json(existingFranchise.entryIds);
	} catch (error: unknown) {
		handleError(res, error, "Error reordering franchise entries");
	}
});

// POST /api/animu/franchises/:id/entries
// Adds entries to the end of the franchise. They leave any franchise they were in.
franchiseRouter.post("/:id/entries", (req: Request<{ id: string }, any, FranchiseEntries>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid franchise id",
			});
		}

		const franchiseEntries = req.body;
		const validated = validateFranchiseEntries(franchiseEntries?.entryIds);
		if (validated) {
			return res.status(400).json({
				message: validated,
			});
		}

		const data = readAnimuData();
		const existingFranchise = data.franchises[asFranchiseId(id)];

		if (!existingFranchise) {
			return res.status(404).json({
				message: `Franchise id "${id}" not found`,
			});
		}
		const missingEntryIds = unknownEntryIds(data, franchiseEntries.entryIds);
		if (missingEntryIds.length > 0) {
			return res.status(400).json({
				message: `Unknown entry ids: ${missingEntryIds.join(", ")}`,
			});
		}

		const addedEntryIds = franchiseEntries.entryIds.map(asEntryId);
		removeFromOtherFranchises(data, addedEntryIds, existingFranchise.id);
		existingFranchise.entryIds = [...new Set([...existingFranchise.entryIds, ...addedEntryIds])];
		writeAnimuData(data);

		res.status(200).json(existingFranchise.entryIds);
	} catch (error: unknown) {
		handleError(res, error, "Error adding entries to franchise");
	}
});

// POST /api/animu/franchises/:id/reset-order
// Drops the user's own order, so the franchise is shown in its watch order again.
franchiseRouter.post("/:id/reset-order", (req: Request<{ id: string }>, res: Response) => {
	try {
		const { id } = req.params;
		if (!isValidId(id)) {
			return res.status(400).json({
				message: "Invalid franchise id",
			});
		}

		const data = readAnimuData();
		const existingFranchise = data.franchises[asFranchiseId(id)];

		if (!existingFranchise) {
			return res.status(404).json({
				message: `Franchise id "${id}" not found`,
			});
		}

		existingFranchise.customOrder = false;
		writeAnimuData(data);

		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error resetting franchise order");
	}
});

export { franchiseRouter };
