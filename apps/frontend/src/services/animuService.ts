import { request } from "./api";
import type { Animu, BulkEntryRequest, CreateEntry, CreateFranchise, CreateRelation, CreateSection, EntryId, EntryPair, EntryPatch, FranchiseId, SectionId, UpdateFranchise, UpdateSection } from "@animulog/shared";

export const getAnimu = () => request<Animu>("/animu", "Couldn't load your library");

export const createEntry = async (entry: CreateEntry): Promise<EntryId> => {
	const { id } = await request<{ id: EntryId }>("/animu/entries", "Couldn't create the entry", {
		method: "POST",
		body: entry,
	});
	return id;
};

export const patchEntry = (id: string, patch: EntryPatch) => request(`/animu/entries/${id}`, "Couldn't save the entry", { method: "PATCH", body: patch });

export const deleteEntry = (id: string) => request(`/animu/entries/${id}`, "Couldn't delete the entry", { method: "DELETE" });

export const updateEntryFranchise = (id: string, title: string | null) =>
	request(`/animu/entries/${id}/franchise`, "Couldn't add entry to Franchise", { method: "PUT", body: { title } });

/** Applies one action to many entries in one request. Resolves with how many entries it changed. */
export const bulkUpdateEntries = async (bulkRequest: BulkEntryRequest): Promise<number> => {
	const { changedCount } = await request<{ changedCount: number }>("/animu/entries/bulk", "Couldn't change the selected entries", { method: "POST", body: bulkRequest });
	return changedCount;
};

export const moveEntryToSection = (entryId: string, targetSectionId: string) =>
	request(`/animu/entries/${entryId}/move`, "Couldn't move the entry", { method: "POST", body: { targetSectionId } });

export const updateSectionEntries =(sectionId: string, entryIds: string[]) =>
	request<string[]>(`/animu/sections/${sectionId}/entries`, "Couldn't update section's entries", {
		method: "PUT",
		body: { entryIds },
	});

export const createSection = async (section: CreateSection): Promise<SectionId> => {
	const { id } = await request<{ id: SectionId }>(`/animu/sections`, "Couldn't add the section", { method: "POST", body: section });
	return id;
};

export const updateSection = (id: string, section: UpdateSection) => request(`/animu/sections/${id}`, "Couldn't update the section", { method: "PUT", body: section });

export const deleteSection = (id: string) => request(`/animu/sections/${id}`, "Couldn't delete the section", { method: "DELETE" });

export const reorderSections = (sectionIds: string[]) => request<string[]>("/animu/sections/reorder", "Couldn't reorder the sections", { method: "PUT", body: { sectionIds } });

export const updateFranchise = (id: string, franchise: UpdateFranchise) => request(`/animu/franchises/${id}`, "Couldn't update the Franchise", { method: "PUT", body: franchise });

export const deleteFranchise = (id: string) => request(`/animu/franchises/${id}`, "Couldn't delete the Franchise", { method: "DELETE" });

export const updateFranchiseEntries = (franchiseId: string, entryIds: string[]) =>
	request<string[]>(`/animu/franchises/${franchiseId}/entries`, "Couldn't update the Franchise entries", { method: "PUT", body: { entryIds } });

export const createFranchise = async (franchise: CreateFranchise): Promise<FranchiseId> => {
	const { id } = await request<{ id: FranchiseId }>("/animu/franchises", "Couldn't create the Franchise", { method: "POST", body: franchise });
	return id;
};

export const addFranchiseEntries = (franchiseId: string, entryIds: string[]) =>
	request<string[]>(`/animu/franchises/${franchiseId}/entries`, "Couldn't add entries to the Franchise", { method: "POST", body: { entryIds } });

export const resetFranchiseOrder = (franchiseId: string) => request(`/animu/franchises/${franchiseId}/reset-order`, "Couldn't reset the Franchise's order", { method: "POST" });

export const dismissFranchiseSuggestion = (entryIds: string[]) =>
	request("/animu/franchises/suggestions/dismiss", "Couldn't dismiss the suggestion", { method: "POST", body: { entryIds } });

export const createRelation = (relation: CreateRelation) => request("/animu/relations", "Couldn't add the relation", { method: "POST", body: relation });

export const deleteRelation = (pair: EntryPair) => request("/animu/relations", "Couldn't remove the relation", { method: "DELETE", body: pair });
