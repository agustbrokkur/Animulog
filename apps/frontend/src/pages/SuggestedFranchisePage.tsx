import { useState } from "react";
import { Navigate, useNavigate, useParams } from "react-router";
import { EyeOff, FolderPlus, FolderX } from "lucide-react";
import { asEntryId } from "@animulog/shared";
import { ToolbarButton } from "../components/layout/actions/ToolbarButton";
import { EmptyState } from "../components/layout/page/EmptyState";
import { LibraryLoadState } from "../components/layout/page/LibraryLoadState";
import { PageHeader, PageScroll } from "../components/layout/page/PageHeader";
import { FormDialog } from "../components/ui/FormDialog";
import { FranchiseDetail } from "../components/franchise/FranchiseDetail";
import { EditLabel, EditRow, Input } from "../components/entry/EntryDetailBody.styles";
import { useAnimu, useCreateFranchise, useDismissFranchiseSuggestion } from "../hooks/useAnime";
import { suggestionForEntry } from "../utils/franchiseLinks";

/**
 * A suggested franchise: entries linked by sequels, side stories, spin-offs, adaptations or alternative versions,
 * not saved as a franchise yet. Shown in watch order. Any of its entries' ids finds it, so links keep working
 * when the group grows.
 */
export const SuggestedFranchiseView = () => {
	const { entryId } = useParams();
	const navigate = useNavigate();
	const libraryQuery = useAnimu();
	const { data: animu } = libraryQuery;
	const { mutate: createFranchise, isPending: isCreating } = useCreateFranchise();
	const { mutate: dismissSuggestion } = useDismissFranchiseSuggestion();
	const [creatingTitle, setCreatingTitle] = useState<string | null>(null);

	const memberEntryId = entryId ? asEntryId(entryId) : undefined;
	const suggestion = animu && memberEntryId ? suggestionForEntry(animu, memberEntryId) : undefined;

	if (!animu) {
		return (
			<PageScroll>
				<LibraryLoadState libraryQuery={libraryQuery} />
			</PageScroll>
		);
	}

	// Saved since the link was made, or suggested as an addition to a saved franchise: that franchise's page has it
	const savedFranchise = memberEntryId ? Object.values(animu.franchises).find((franchise) => franchise.entryIds.includes(memberEntryId)) : undefined;
	const targetFranchiseId = savedFranchise?.id ?? suggestion?.franchiseId;
	if (targetFranchiseId) return <Navigate to={`/franchises/${targetFranchiseId}`} replace />;

	if (!suggestion) {
		return (
			<PageScroll>
				<PageHeader icon={FolderX} title="Suggestion not found" />
				<EmptyState title="This franchise suggestion isn't there any more" hint="It may have been dismissed, or its entries' relations changed." />
			</PageScroll>
		);
	}

	const saveFranchise = () => {
		if (creatingTitle === null || creatingTitle.trim() === "") return;
		createFranchise({ title: creatingTitle.trim(), entryIds: suggestion.entryIds }, { onSuccess: (franchiseId) => navigate(`/franchises/${franchiseId}`, { replace: true }) });
	};

	return (
		<PageScroll>
			<FranchiseDetail
				library={animu}
				title={suggestion.title}
				kindLabel="Suggested franchise"
				orderedIds={suggestion.entryIds}
				onAddEntries={(entryIds) =>
					createFranchise(
						{ title: suggestion.title, entryIds: [...suggestion.entryIds, ...entryIds] },
						{ onSuccess: (franchiseId) => navigate(`/franchises/${franchiseId}`, { replace: true }) },
					)
				}
				addNote="Adding an entry saves this franchise under its suggested name, with the entry in it."
				description="Found from the sequel, side story, spin-off, adaptation and alternative version links between these entries, in watch order. Save it to rename it, set your own order and add other entries."
				actions={
					<>
						<ToolbarButton
							icon={EyeOff}
							label="Dismiss"
							title="Hide this suggestion until another related entry joins the group"
							onClick={() => {
								dismissSuggestion(suggestion.entryIds);
								navigate("/franchises");
							}}
						/>
						<ToolbarButton icon={FolderPlus} label="Save as franchise" onClick={() => setCreatingTitle(suggestion.title)} />
					</>
				}
			/>

			{creatingTitle !== null && (
				<FormDialog
					title="Save as Franchise"
					confirmLabel="Save"
					submitDisabled={creatingTitle.trim() === "" || isCreating}
					onSubmit={saveFranchise}
					onCancel={() => setCreatingTitle(null)}
				>
					<EditRow>
						<EditLabel htmlFor="suggested-franchise-title">Title</EditLabel>
						<Input id="suggested-franchise-title" type="text" value={creatingTitle} onChange={(event) => setCreatingTitle(event.target.value)} autoFocus />
					</EditRow>
				</FormDialog>
			)}
		</PageScroll>
	);
};
