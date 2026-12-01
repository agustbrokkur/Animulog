// components/settings/CustomShelfDialog.tsx
import { useDeferredValue, useMemo, useState } from "react";
import styled from "styled-components";
import { type CustomShelf, EMPTY_FILTERS, type EntryFilters, type EntrySort, MAX_SHELF_TITLE_LENGTH } from "@animulog/shared";
import { useAnimu } from "../../hooks/useAnime";
import { applyEntryFilters } from "../../utils/applyEntryFilters";
import { EditLabel, EditRow, Input } from "../entry/EntryDetailBody.styles";
import { Chip, TagWrap } from "../layout/actions/FilterMenu/FilterMenu.styles";
import { FilterFields } from "../layout/actions/FilterMenu/FilterFields";
import { RuleSortPicker } from "../layout/actions/RuleSortPicker";
import { FormDialog } from "../ui/FormDialog";

const DEFAULT_SHELF_SORT: EntrySort = { key: "communityRating", direction: "desc" };

const Hint = styled.p`
	font-size: var(--font-size-sm);
	line-height: 1.4;
	color: var(--text-dim);
`;

const RulesBox = styled.div`
	display: flex;
	flex-direction: column;
	gap: 18px;
	padding: 16px;
	border: 1px solid var(--border);
	border-radius: var(--radius-lg);
	background: var(--bg-3);
`;

const MatchCount = styled.p`
	font-size: var(--font-size-sm);
	font-weight: 600;
	color: var(--text);
`;

export type CustomShelfDraft = Pick<CustomShelf, "title" | "filter" | "sort" | "startRandom">;

interface CustomShelfDialogProps {
	/** The shelf to edit. Leave out to make a new one. */
	shelf?: CustomShelf;
	onSave: (draft: CustomShelfDraft) => void;
	onCancel: () => void;
}

/** Makes or edits a custom Overview shelf: the entries matching its filters, in its sort order. */
export const CustomShelfDialog = ({ shelf, onSave, onCancel }: CustomShelfDialogProps) => {
	const { data: animu } = useAnimu();
	const [title, setTitle] = useState(shelf?.title ?? "");
	const [filter, setFilter] = useState<EntryFilters>(shelf?.filter ?? EMPTY_FILTERS);
	const [sort, setSort] = useState<EntrySort>(shelf?.sort ?? DEFAULT_SHELF_SORT);
	const [startRandom, setStartRandom] = useState(shelf?.startRandom ?? false);

	const allEntries = useMemo(() => (animu ? Object.values(animu.entries) : []), [animu]);
	// Deferred so ticking a filter stays responsive while the count catches up
	const deferredFilter = useDeferredValue(filter);
	const matchCount = useMemo(() => (animu ? applyEntryFilters(allEntries, deferredFilter, animu).length : 0), [allEntries, deferredFilter, animu]);

	return (
		<FormDialog
			title={shelf ? "Edit Shelf" : "Add a Shelf"}
			confirmLabel="Save"
			wide="large"
			submitDisabled={title.trim() === ""}
			onSubmit={() => onSave({ title: title.trim(), filter, sort, startRandom })}
			onCancel={onCancel}
		>
			<EditRow>
				<EditLabel htmlFor="custom-shelf-title">Title</EditLabel>
				<Input
					id="custom-shelf-title"
					type="text"
					value={title}
					maxLength={MAX_SHELF_TITLE_LENGTH}
					onChange={(event) => setTitle(event.target.value)}
					placeholder="e.g. Comfy slice of life"
					autoFocus
				/>
			</EditRow>
			<EditRow>
				<EditLabel as="span">Sort</EditLabel>
				<RuleSortPicker sort={sort} onChange={setSort} />
			</EditRow>
			<EditRow>
				<EditLabel as="span">Starts on</EditLabel>
				<TagWrap>
					<Chip type="button" $checked={!startRandom} aria-pressed={!startRandom} onClick={() => setStartRandom(false)}>
						Top, in this sort
					</Chip>
					<Chip type="button" $checked={startRandom} aria-pressed={startRandom} onClick={() => setStartRandom(true)}>
						A random pick each visit
					</Chip>
				</TagWrap>
			</EditRow>
			<EditRow>
				<EditLabel as="span">Filters</EditLabel>
				<Hint>An entry is shown when it matches every filter you set. Within a filter, any of the chosen values will do.</Hint>
				<MatchCount aria-live="polite">
					{matchCount} {matchCount === 1 ? "entry matches" : "entries match"}
				</MatchCount>
				<RulesBox>
					<FilterFields entries={allEntries} filters={filter} onChange={setFilter} />
				</RulesBox>
			</EditRow>
		</FormDialog>
	);
};
