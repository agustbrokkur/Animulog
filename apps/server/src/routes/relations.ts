import { type Request, type Response, Router } from "express";
import { asEntryId, type CreateRelation, type EntryPair, isSamePair } from "@animulog/shared";
import { isValidId, validateRelation } from "../utils/validators.ts";
import { handleError } from "../utils/errorUtils.ts";
import { readAnimuData, writeAnimuData } from "../utils/fileUtils.ts";
import { unknownEntryIds } from "../services/franchiseMembership.ts";

const relationRouter = Router();

// POST /api/animu/relations
// Relates two entries by hand, replacing whatever relation they had. Takes the pair off the dismissed list,
// so a relation the user removed and then added back is kept up to date by AniList again.
relationRouter.post("/", (req: Request<any, any, CreateRelation>, res: Response) => {
	try {
		const relation = req.body;
		const validationMessage = validateRelation(relation);
		if (validationMessage) {
			return res.status(400).json({
				message: validationMessage,
			});
		}

		const data = readAnimuData();
		const missingEntryIds = unknownEntryIds(data, [relation.from, relation.to]);
		if (missingEntryIds.length > 0) {
			return res.status(400).json({
				message: `Unknown entry ids: ${missingEntryIds.join(", ")}`,
			});
		}

		const storedRelation = { from: asEntryId(relation.from), to: asEntryId(relation.to), kind: relation.kind };
		data.relations = [...data.relations.filter((existingRelation) => !isSamePair(existingRelation, storedRelation)), storedRelation];
		data.dismissedRelations = data.dismissedRelations.filter((dismissedPair) => !isSamePair(dismissedPair, storedRelation));
		writeAnimuData(data);

		res.status(201).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error adding relation");
	}
});

// DELETE /api/animu/relations
// Body: { from, to }, either way round. Removes the two entries' relation and remembers the pair,
// so fetching their sources from AniList doesn't relate them again.
relationRouter.delete("/", (req: Request<any, any, EntryPair>, res: Response) => {
	try {
		const pair = req.body;
		if (!isValidId(pair?.from) || !isValidId(pair?.to)) {
			return res.status(400).json({
				message: "Invalid relation entry ids",
			});
		}

		const data = readAnimuData();
		const removedPair = { from: asEntryId(pair.from), to: asEntryId(pair.to) };
		const remainingRelations = data.relations.filter((existingRelation) => !isSamePair(existingRelation, removedPair));
		if (remainingRelations.length === data.relations.length) {
			return res.status(404).json({
				message: "These entries aren't related",
			});
		}

		data.relations = remainingRelations;
		if (!data.dismissedRelations.some((dismissedPair) => isSamePair(dismissedPair, removedPair))) data.dismissedRelations.push(removedPair);
		writeAnimuData(data);

		res.status(200).json({ ok: true });
	} catch (error: unknown) {
		handleError(res, error, "Error removing relation");
	}
});

export { relationRouter };
