import { type QueryClient, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
	addFranchiseEntries,
	bulkUpdateEntries,
	createEntry,
	createFranchise,
	createRelation,
	createSection,
	deleteEntry,
	deleteFranchise,
	deleteRelation,
	deleteSection,
	dismissFranchiseSuggestion,
	getAnimu,
	moveEntryToSection,
	patchEntry,
	reorderSections,
	resetFranchiseOrder,
	updateEntryFranchise,
	updateFranchise,
	updateFranchiseEntries,
	updateSection,
	updateSectionEntries,
} from "../services/animuService";
import { episodesSeen } from "../utils/episodes";
import {
	type Animu,
	type BulkEntryRequest,
	type CreateEntry,
	type CreateFranchise,
	type CreateSection,
	type Entry,
	type EntryId,
	type EntryPair,
	type EntryPatch,
	type FranchiseId,
	isManualSection,
	isSamePair,
	type MediaType,
	type Relation,
	resolveEntry,
	type Section,
	type SectionId,
	type Status,
	type UpdateFranchise,
	type UpdateSection,
} from "@animulog/shared";

export const useAnimu = () => {
	return useQuery({
		queryKey: ["animu"],
		queryFn: getAnimu,
	});
};

/**
 * The handlers for a mutation whose effect on the cached library is known up front: the change shows at
 * once, is undone if the request fails, and is replaced by the server's data either way.
 */
const optimisticLibraryHandlers = <Variables>(queryClient: QueryClient, updateLibrary: (library: Animu, variables: Variables) => Animu) => ({
	onMutate: async (variables: Variables) => {
		await queryClient.cancelQueries({ queryKey: ["animu"] });
		const previous = queryClient.getQueryData<Animu>(["animu"]);
		if (previous) queryClient.setQueryData<Animu>(["animu"], updateLibrary(previous, variables));
		return { previous };
	},
	onError: (_error: unknown, _variables: Variables, context: { previous: Animu | undefined } | undefined) => {
		if (context?.previous) queryClient.setQueryData(["animu"], context.previous);
	},
	onSettled: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
});

/** Sets a manual section's entries, in order. Optimistic, so an entry dragged to a new place stays where it was dropped. */
export const useReorderSectionEntries = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ sectionId, entryIds }: { sectionId: SectionId; entryIds: EntryId[] }) => updateSectionEntries(sectionId, entryIds),
		...optimisticLibraryHandlers(queryClient, (library, { sectionId, entryIds }: { sectionId: SectionId; entryIds: EntryId[] }) => {
			const section = library.sections[sectionId];
			if (!section || !isManualSection(section)) return library;
			return { ...library, sections: { ...library.sections, [sectionId]: { ...section, entryIds } } };
		}),
	});
};

/** Creates a new library entry. Resolves with the new entry's id, e.g. so a caller can add it to a section right after. */
export const useCreateEntry = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (entry: CreateEntry) => createEntry(entry),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

// The sections after moving `entryId` into `targetSectionId`, mirroring the server's move route.
const sectionsAfterMove = (sections: Record<SectionId, Section>, entryId: EntryId, targetSectionId: SectionId): Record<SectionId, Section> => {
	const targetSection = sections[targetSectionId];
	if (!targetSection || !isManualSection(targetSection)) return sections;

	const updatedSections = Object.values(sections).map((section): [SectionId, Section] => {
		if (!isManualSection(section)) return [section.id, section];
		if (section.id === targetSectionId) {
			return [section.id, section.entryIds.includes(entryId) ? section : { ...section, entryIds: [...section.entryIds, entryId] }];
		}
		return [section.id, { ...section, entryIds: section.entryIds.filter((memberId) => memberId !== entryId) }];
	});
	return Object.fromEntries(updatedSections) as Record<SectionId, Section>;
};

/** Moves an entry into `targetSectionId` and out of every other manual section, in one request. */
export const useMoveEntryToSection = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ entryId, targetSectionId }: { entryId: EntryId; targetSectionId: SectionId }) => moveEntryToSection(entryId, targetSectionId),
		onMutate: async ({ entryId, targetSectionId }) => {
			await queryClient.cancelQueries({ queryKey: ["animu"] });
			const previous = queryClient.getQueryData<Animu>(["animu"]);

			if (previous) {
				queryClient.setQueryData<Animu>(["animu"], { ...previous, sections: sectionsAfterMove(previous.sections, entryId, targetSectionId) });
			}

			return { previous };
		},
		onError: (_error, _vars, context) => {
			if (context?.previous) queryClient.setQueryData(["animu"], context.previous);
		},
		onSettled: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

// The library after a bulk action, as far as it's known before the server answers. Watch dates and
// franchise clean-up come with the refetch.
const libraryAfterBulkAction = (library: Animu, { entryIds, action }: BulkEntryRequest): Animu => {
	const updateEntries = (update: (entry: Entry) => Entry): Animu => {
		const entries = { ...library.entries };
		for (const entryId of entryIds) {
			const existingEntry = entries[entryId];
			if (existingEntry) entries[entryId] = update(existingEntry);
		}
		return { ...library, entries };
	};

	switch (action.type) {
		case "move":
			return { ...library, sections: entryIds.reduce((sections, entryId) => sectionsAfterMove(sections, entryId, action.targetSectionId), library.sections) };
		case "setStatus":
			return updateEntries((entry) => ({ ...entry, status: action.status }));
		case "setMediaType":
			return updateEntries((entry) => ({ ...entry, mediaType: action.mediaType }));
		case "setFavorite":
			return updateEntries((entry) => ({ ...entry, favorite: action.favorite }));
		case "delete": {
			const deletedIds = new Set(entryIds);
			const entries = Object.fromEntries(Object.entries(library.entries).filter(([entryId]) => !deletedIds.has(entryId as EntryId))) as Animu["entries"];
			const sections = Object.fromEntries(
				Object.values(library.sections).map((section): [SectionId, Section] => [
					section.id,
					isManualSection(section) ? { ...section, entryIds: section.entryIds.filter((memberId) => !deletedIds.has(memberId)) } : section,
				]),
			) as Record<SectionId, Section>;
			return { ...library, entries, sections };
		}
	}
};

/** Moves, sets the status, type or favorite of, or deletes many entries in one request. Resolves with how many it changed. */
export const useBulkEntryAction = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (bulkRequest: BulkEntryRequest) => bulkUpdateEntries(bulkRequest),
		...optimisticLibraryHandlers(queryClient, libraryAfterBulkAction),
	});
};

/** Creates a new manual or smart section. */
export const useCreateSection = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (section: CreateSection) => createSection(section),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

/** Renames a section, changes its description or group, and changes a smart section's rule. */
export const useUpdateSection = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ sectionId, patch }: { sectionId: SectionId; patch: UpdateSection }) => updateSection(sectionId, patch),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

/** Permanently deletes a section. Entries that belonged to it simply lose that membership. */
export const useDeleteSection = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (sectionId: SectionId) => deleteSection(sectionId),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

/** Reassigns every section's `order` to its index in `sectionIds` — callers pass the full, reordered id list. */
export const useReorderSections = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (sectionIds: SectionId[]) => reorderSections(sectionIds),
		// Optimistic, so a section dragged to a new place stays where it was dropped
		...optimisticLibraryHandlers(queryClient, (library, sectionIds: SectionId[]) => {
			const reorderedSections = { ...library.sections };
			sectionIds.forEach((sectionId, index) => {
				const section = reorderedSections[sectionId];
				if (section) reorderedSections[sectionId] = { ...section, order: index };
			});
			return { ...library, sections: reorderedSections };
		}),
	});
};

/** Renames a franchise and/or changes its cover. */
export const useUpdateFranchise = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ franchiseId, patch }: { franchiseId: FranchiseId; patch: UpdateFranchise }) => updateFranchise(franchiseId, patch),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

/** Permanently deletes a franchise. Member entries simply lose that membership. */
export const useDeleteFranchise = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (franchiseId: FranchiseId) => deleteFranchise(franchiseId),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

/** Sets a franchise's entries in an order the user chose; it's shown in that order from then on, until reset. */
export const useReorderFranchiseEntries = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ franchiseId, entryIds }: { franchiseId: FranchiseId; entryIds: EntryId[] }) => updateFranchiseEntries(franchiseId, entryIds),
		...optimisticLibraryHandlers(queryClient, (library, { franchiseId, entryIds }: { franchiseId: FranchiseId; entryIds: EntryId[] }) => {
			const franchise = library.franchises[franchiseId];
			if (!franchise) return library;
			return { ...library, franchises: { ...library.franchises, [franchiseId]: { ...franchise, entryIds, customOrder: true } } };
		}),
	});
};

/** Drops a franchise's hand-set order, so it's shown in its watch order again. */
export const useResetFranchiseOrder = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (franchiseId: FranchiseId) => resetFranchiseOrder(franchiseId),
		...optimisticLibraryHandlers(queryClient, (library, franchiseId: FranchiseId) => {
			const franchise = library.franchises[franchiseId];
			if (!franchise) return library;
			return { ...library, franchises: { ...library.franchises, [franchiseId]: { ...franchise, customOrder: false } } };
		}),
	});
};

/** Creates a franchise holding `entryIds`, in one request. Resolves with the new franchise's id. */
export const useCreateFranchise = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (franchise: CreateFranchise) => createFranchise(franchise),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

/** Adds entries to the end of a franchise; they leave any franchise they were in. */
export const useAddFranchiseEntries = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ franchiseId, entryIds }: { franchiseId: FranchiseId; entryIds: EntryId[] }) => addFranchiseEntries(franchiseId, entryIds),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

/** Hides a franchise suggestion until its group gains another entry. */
export const useDismissFranchiseSuggestion = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (entryIds: EntryId[]) => dismissFranchiseSuggestion(entryIds),
		...optimisticLibraryHandlers(queryClient, (library, entryIds: EntryId[]) => ({
			...library,
			dismissedFranchiseSuggestions: [...library.dismissedFranchiseSuggestions, entryIds],
		})),
	});
};

/** Relates two entries, replacing any relation they had. */
export const useCreateRelation = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (relation: Relation) => createRelation(relation),
		...optimisticLibraryHandlers(queryClient, (library, relation: Relation) => ({
			...library,
			relations: [...library.relations.filter((existingRelation) => !isSamePair(existingRelation, relation)), relation],
			dismissedRelations: library.dismissedRelations.filter((dismissedPair) => !isSamePair(dismissedPair, relation)),
		})),
	});
};

/** Removes two entries' relation; AniList won't add it back. */
export const useDeleteRelation = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (pair: EntryPair) => deleteRelation(pair),
		...optimisticLibraryHandlers(queryClient, (library, pair: EntryPair) => ({
			...library,
			relations: library.relations.filter((existingRelation) => !isSamePair(existingRelation, pair)),
			dismissedRelations: [...library.dismissedRelations, pair],
		})),
	});
};

// Progress after a +/- step from the episodes seen (so a finished entry with no progress steps down from its total), never below 0, and never above the episode total when it's known.
export const progressAfterStep = (entry: Entry, delta: number): number => {
	const steppedProgress = Math.max(0, episodesSeen(entry) + delta);
	const totalEpisodes = resolveEntry(entry).displayTotalEpisodes;
	return totalEpisodes != null ? Math.min(totalEpisodes, steppedProgress) : steppedProgress;
};

/** Adjusts an entry's episode progress by `delta`. Missing progress starts from 0, so incrementing lands on 1; progress never drops below 0. */
export const useAdjustEntryProgress = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ entry, delta }: { entry: Entry; delta: number }) => patchEntry(entry.id, { progress: progressAfterStep(entry, delta) }),
		onMutate: async ({ entry, delta }) => {
			await queryClient.cancelQueries({ queryKey: ["animu"] });
			const previous = queryClient.getQueryData<Animu>(["animu"]);

			if (previous?.entries[entry.id]) {
				const progress = progressAfterStep(entry, delta);
				queryClient.setQueryData<Animu>(["animu"], {
					...previous,
					entries: {
						...previous.entries,
						[entry.id]: { ...previous.entries[entry.id], progress },
					},
				});
			}

			return { previous };
		},
		onError: (_error, _vars, context) => {
			if (context?.previous) queryClient.setQueryData(["animu"], context.previous);
		},
		onSettled: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

/** Changes an entry's media type. */
export const useUpdateEntryMediaType = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ entry, mediaType }: { entry: Entry; mediaType: MediaType }) => patchEntry(entry.id, { mediaType }),
		onMutate: async ({ entry, mediaType }) => {
			await queryClient.cancelQueries({ queryKey: ["animu"] });
			const previous = queryClient.getQueryData<Animu>(["animu"]);

			if (previous?.entries[entry.id]) {
				queryClient.setQueryData<Animu>(["animu"], {
					...previous,
					entries: { ...previous.entries, [entry.id]: { ...previous.entries[entry.id], mediaType } },
				});
			}

			return { previous };
		},
		onError: (_error, _vars, context) => {
			if (context?.previous) queryClient.setQueryData(["animu"], context.previous);
		},
		onSettled: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

/** Generic field patch — merges `patch` onto `entry` and sends the whole entry back (the API is a full replace, not a partial patch). Bumps `timestamps.updated` unless the caller already set it. */
export const useUpdateEntry = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ entryId, patch }: { entryId: EntryId; patch: EntryPatch }) => patchEntry(entryId, patch),
		onMutate: async ({ entryId, patch }) => {
			await queryClient.cancelQueries({ queryKey: ["animu"] });
			const previous = queryClient.getQueryData<Animu>(["animu"]);
			const existingEntry = previous?.entries[entryId];

			if (previous && existingEntry) {
				queryClient.setQueryData<Animu>(["animu"], {
					...previous,
					entries: {
						...previous.entries,
						[entryId]: { ...existingEntry, ...patch, timestamps: { ...existingEntry.timestamps, ...patch.timestamps } },
					},
				});
			}

			return { previous };
		},
		onError: (_error, _vars, context) => {
			if (context?.previous) queryClient.setQueryData(["animu"], context.previous);
		},
		onSettled: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

/** Permanently deletes an entry. The server also removes it from sections, franchises (deleting any left empty) and relations; the refetch picks that up. */
export const useDeleteEntry = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: (entryId: EntryId) => deleteEntry(entryId),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

/** Assigns an entry to the franchise matching `title` (case-insensitive), creating one if needed; pass `null` to clear membership. Franchise membership lives outside `entries`, so this always refetches rather than patching optimistically. */
export const useUpdateEntryFranchise = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ entryId, title }: { entryId: EntryId; title: string | null }) => updateEntryFranchise(entryId, title),
		onSuccess: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};

/** Changes an entry's status. */
export const useUpdateEntryStatus = () => {
	const queryClient = useQueryClient();

	return useMutation({
		mutationFn: ({ entry, status }: { entry: Entry; status: Status }) => patchEntry(entry.id, { status }),
		onMutate: async ({ entry, status }) => {
			await queryClient.cancelQueries({ queryKey: ["animu"] });
			const previous = queryClient.getQueryData<Animu>(["animu"]);

			if (previous?.entries[entry.id]) {
				queryClient.setQueryData<Animu>(["animu"], {
					...previous,
					entries: { ...previous.entries, [entry.id]: { ...previous.entries[entry.id], status } },
				});
			}

			return { previous };
		},
		onError: (_error, _vars, context) => {
			if (context?.previous) queryClient.setQueryData(["animu"], context.previous);
		},
		onSettled: () => queryClient.invalidateQueries({ queryKey: ["animu"] }),
	});
};
