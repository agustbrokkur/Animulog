// FranchiseSuggestions.tsx — groups of related entries offered as franchises on the Franchises page.
import styled from "styled-components";
import { useState } from "react";
import { ArrowRight, FolderPlus, Sparkles, X } from "lucide-react";
import { Link } from "react-router";
import { suggestedFranchisePath } from "../../utils/franchiseLinks";
import { type Animu, type FranchiseSuggestion, resolveEntry } from "@animulog/shared";
import { useAddFranchiseEntries, useCreateFranchise, useDismissFranchiseSuggestion } from "../../hooks/useAnime";
import { useEntryPanel } from "../../hooks/useEntryPanel";
import { ActionButton, Input } from "../entry/EntryDetailBody.styles";

const Wrap = styled.section`
	display: flex;
	flex-direction: column;
	gap: 12px;
	padding: 20px 24px 24px;
`;

const Heading = styled.h2`
	display: flex;
	align-items: center;
	gap: 8px;
	margin: 0;
	font-size: var(--font-size-md);
	font-weight: 700;
	color: var(--text);
`;

const HeadingCount = styled.span`
	font-size: var(--font-size-sm);
	font-weight: 600;
	color: var(--text-dim);
`;

const Hint = styled.p`
	margin: 0;
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

const CardsGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
	gap: 14px;
`;

const Card = styled.div`
	display: flex;
	flex-direction: column;
	gap: 10px;
	padding: 14px 16px;
	background: var(--bg-3);
	border: 1px dashed var(--border-bright);
	border-radius: var(--radius-lg);
`;

const AddingTo = styled.span`
	font-size: var(--font-size-md);
	font-weight: 700;
	color: var(--text);
`;

const EntryList = styled.ul`
	display: flex;
	flex-direction: column;
	gap: 2px;
	margin: 0;
	padding: 0;
	list-style: none;
`;

const EntryRow = styled.li<{ $excluded: boolean }>`
	display: flex;
	align-items: center;
	gap: 8px;
	opacity: ${({ $excluded }) => ($excluded ? 0.4 : 1)};
`;

const EntryButton = styled.button<{ $excluded: boolean }>`
	display: flex;
	align-items: center;
	gap: 8px;
	flex: 1;
	min-width: 0;
	padding: 3px 0;
	border: none;
	background: none;
	color: var(--text-dim);
	font-family: inherit;
	font-size: var(--font-size-sm);
	text-align: left;
	text-decoration: ${({ $excluded }) => ($excluded ? "line-through" : "none")};
	cursor: pointer;

	&:hover {
		color: var(--text);
	}

	> span {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
`;

const Thumb = styled.img`
	width: 26px;
	height: 26px;
	border-radius: var(--radius-sm);
	object-fit: cover;
	flex-shrink: 0;
`;

const ThumbFallback = styled.span`
	width: 26px;
	height: 26px;
	border-radius: var(--radius-sm);
	background: var(--bg-4);
	flex-shrink: 0;
`;

const ToggleButton = styled.button`
	display: flex;
	padding: 4px;
	border: none;
	background: none;
	color: var(--text-dim);
	cursor: pointer;

	&:hover {
		color: var(--text);
	}
`;

const CardActions = styled.div`
	display: flex;
	gap: 8px;
	margin-top: auto;
`;

const CardHeader = styled.div`
	display: flex;
	align-items: center;
	gap: 8px;

	> :first-child {
		flex: 1;
		min-width: 0;
	}
`;

const PageLink = styled(Link)`
	display: inline-flex;
	align-items: center;
	gap: 4px;
	flex-shrink: 0;
	padding: 6px 8px;
	border: 1px solid var(--border);
	border-radius: var(--radius);
	font-size: var(--font-size-xs);
	font-weight: 600;
	color: var(--text-dim);
	text-decoration: none;

	&:hover {
		border-color: var(--border-bright);
		color: var(--text);
	}
`;

const AcceptButton = styled(ActionButton)`
	&:disabled {
		opacity: 0.5;
		cursor: default;
	}
`;

interface FranchiseSuggestionsProps {
	suggestions: FranchiseSuggestion[];
	library: Animu;
}

export const FranchiseSuggestions = ({ suggestions, library }: FranchiseSuggestionsProps) => {
	if (suggestions.length === 0) return null;

	return (
		<Wrap aria-labelledby="franchise-suggestions-heading">
			<Heading id="franchise-suggestions-heading">
				<Sparkles size={16} /> Suggested franchises <HeadingCount>{suggestions.length}</HeadingCount>
			</Heading>
			<Hint>Entries linked as sequels, side stories, spin-offs, adaptations or alternative versions. Click a title to check it, or leave out entries that don't belong.</Hint>
			<CardsGrid>
				{suggestions.map((suggestion) => (
					<SuggestionCard key={suggestion.key} suggestion={suggestion} library={library} />
				))}
			</CardsGrid>
		</Wrap>
	);
};

const SuggestionCard = ({ suggestion, library }: { suggestion: FranchiseSuggestion; library: Animu }) => {
	const { openPanel } = useEntryPanel();
	const { mutate: createFranchise, isPending: isCreating } = useCreateFranchise();
	const { mutate: addFranchiseEntries, isPending: isAdding } = useAddFranchiseEntries();
	const { mutate: dismissSuggestion } = useDismissFranchiseSuggestion();
	const [titleInput, setTitleInput] = useState(suggestion.title);
	const [excludedIds, setExcludedIds] = useState<Set<string>>(new Set());

	const includedIds = suggestion.entryIds.filter((entryId) => !excludedIds.has(entryId));
	const existingFranchise = suggestion.franchiseId ? library.franchises[suggestion.franchiseId] : undefined;
	const canAccept = existingFranchise ? includedIds.length > 0 : includedIds.length >= 2 && titleInput.trim() !== "";

	const toggleExcluded = (entryId: string) =>
		setExcludedIds((currentIds) => {
			const updatedIds = new Set(currentIds);
			if (!updatedIds.delete(entryId)) updatedIds.add(entryId);
			return updatedIds;
		});

	const accept = () => {
		if (existingFranchise) addFranchiseEntries({ franchiseId: existingFranchise.id, entryIds: includedIds });
		else createFranchise({ title: titleInput.trim(), entryIds: includedIds });
	};

	return (
		<Card>
			<CardHeader>
				{existingFranchise ? (
					<AddingTo>Add to {existingFranchise.title}</AddingTo>
				) : (
					<Input type="text" value={titleInput} onChange={(event) => setTitleInput(event.target.value)} aria-label="Franchise title" />
				)}
				<PageLink
					to={existingFranchise ? `/franchises/${existingFranchise.id}` : suggestedFranchisePath(suggestion)}
					title={existingFranchise ? `Open ${existingFranchise.title}` : "Open this suggested franchise's page"}
				>
					Open <ArrowRight size={12} />
				</PageLink>
			</CardHeader>
			<EntryList>
				{suggestion.entryIds.map((entryId) => {
					const entry = library.entries[entryId];
					if (!entry) return null;
					const { displayTitle, displayCover } = resolveEntry(entry);
					const excluded = excludedIds.has(entryId);
					return (
						<EntryRow key={entryId} $excluded={excluded}>
							<EntryButton type="button" $excluded={excluded} onClick={() => openPanel(entry.id)}>
								{displayCover ? <Thumb src={displayCover} alt="" loading="lazy" decoding="async" /> : <ThumbFallback />}
								<span>{displayTitle}</span>
							</EntryButton>
							<ToggleButton
								type="button"
								aria-pressed={!excluded}
								aria-label={excluded ? `Put ${displayTitle} back` : `Leave ${displayTitle} out`}
								title={excluded ? "Put back" : "Leave out"}
								onClick={() => toggleExcluded(entryId)}
							>
								{excluded ? <FolderPlus size={14} /> : <X size={14} />}
							</ToggleButton>
						</EntryRow>
					);
				})}
			</EntryList>
			<CardActions>
				<AcceptButton type="button" disabled={!canAccept || isCreating || isAdding} onClick={accept}>
					<FolderPlus size={13} /> {existingFranchise ? "Add" : "Create franchise"}
				</AcceptButton>
				<ActionButton type="button" onClick={() => dismissSuggestion(suggestion.entryIds)} title="Hide this suggestion until another related entry joins the group">
					Dismiss
				</ActionButton>
			</CardActions>
		</Card>
	);
};
