// components/section/SectionDialog.tsx
import { useDeferredValue, useMemo, useState } from "react";
import styled from "styled-components";
import { EMPTY_FILTERS, type EntryFilters, type EntrySort, type GroupType, type Section, withFilterDefaults } from "@animulog/shared";
import { useAnimu, useCreateSection, useUpdateSection } from "../../hooks/useAnime";
import { applyEntryFilters } from "../../utils/applyEntryFilters";
import { EditLabel, EditRow, Input, NoteTextarea } from "../entry/EntryDetailBody.styles";
import { Chip, TagWrap } from "../layout/actions/FilterMenu/FilterMenu.styles";
import { FilterFields } from "../layout/actions/FilterMenu/FilterFields";
import { GroupMenu } from "../layout/entry/GroupMenu";
import { RuleSortPicker } from "../layout/actions/RuleSortPicker";
import { FormDialog } from "../ui/FormDialog";

type SectionKind = Section["kind"];

const DEFAULT_SMART_SORT: EntrySort = { key: "title", direction: "asc" };

const KIND_HINTS: Record<SectionKind, string> = {
	manual: "You choose its entries and their order, by moving entries into it.",
	smart: "It fills itself with every entry that matches the rules below, and keeps up as entries change.",
};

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

interface SectionDialogProps {
	/** The section to edit. Leave out to create a new one. */
	section?: Section;
	onClose: () => void;
}

/** Creates or edits a section. A new section can be manual or smart; a smart section's rules are edited here too. */
export const SectionDialog = ({ section, onClose }: SectionDialogProps) => {
	const { data: animu } = useAnimu();
	const { mutate: createSection } = useCreateSection();
	const { mutate: updateSection } = useUpdateSection();

	const [kind, setKind] = useState<SectionKind>(section?.kind ?? "manual");
	const [labelInput, setLabelInput] = useState(section?.label ?? "");
	const [descriptionInput, setDescriptionInput] = useState(section?.description ?? "");
	const [groupInput, setGroupInput] = useState<GroupType>(section?.group ?? "watching");
	const [filter, setFilter] = useState<EntryFilters>(section?.kind === "smart" ? withFilterDefaults(section.filter) : EMPTY_FILTERS);
	const [sort, setSort] = useState<EntrySort>(section?.kind === "smart" ? section.sort : DEFAULT_SMART_SORT);

	const allEntries = useMemo(() => (animu ? Object.values(animu.entries) : []), [animu]);
	// Deferred so ticking a filter stays responsive while the count catches up
	const deferredFilter = useDeferredValue(filter);
	const matchCount = useMemo(() => (animu ? applyEntryFilters(allEntries, deferredFilter, animu).length : 0), [allEntries, deferredFilter, animu]);

	const isSmart = kind === "smart";

	const handleSubmit = () => {
		const label = labelInput.trim();
		if (!label) return;
		const details = { label, description: descriptionInput.trim() || null, group: groupInput };

		if (!section) {
			createSection(isSmart ? { ...details, kind: "smart", filter, sort } : { ...details, kind: "manual" });
		} else {
			updateSection({ sectionId: section.id, patch: isSmart ? { ...details, filter, sort } : details });
		}
		onClose();
	};

	return (
		<FormDialog title={section ? "Edit Section" : "Create Section"} confirmLabel="Save" onSubmit={handleSubmit} onCancel={onClose} submitDisabled={!labelInput.trim()} wide={isSmart ? "large" : false}>
			{/* A section's kind is chosen when it's made: a manual section's entries would be lost by turning it smart */}
			{!section && (
				<EditRow>
					<EditLabel as="span">Kind</EditLabel>
					<TagWrap>
						{(["manual", "smart"] as const).map((sectionKind) => (
							<Chip key={sectionKind} type="button" $checked={kind === sectionKind} aria-pressed={kind === sectionKind} onClick={() => setKind(sectionKind)}>
								{sectionKind === "manual" ? "Manual" : "Smart"}
							</Chip>
						))}
					</TagWrap>
					<Hint>{KIND_HINTS[kind]}</Hint>
				</EditRow>
			)}
			<EditRow>
				<EditLabel>Label</EditLabel>
				<Input type="text" value={labelInput} onChange={(event) => setLabelInput(event.target.value)} placeholder={isSmart ? "e.g. Favourite films" : "e.g. Currently Watching"} autoFocus />
			</EditRow>
			<EditRow>
				<EditLabel>Description</EditLabel>
				<NoteTextarea value={descriptionInput} onChange={(event) => setDescriptionInput(event.target.value)} placeholder="What is this section for?" />
			</EditRow>
			<EditRow>
				<EditLabel as="span">Group</EditLabel>
				<GroupMenu group={groupInput} onChange={setGroupInput} />
			</EditRow>

			{isSmart && (
				<>
					<EditRow>
						<EditLabel as="span">Sort</EditLabel>
						<RuleSortPicker sort={sort} onChange={setSort} />
					</EditRow>
					<EditRow>
						<EditLabel as="span">Rules</EditLabel>
						<Hint>An entry is shown when it matches every rule you set. Within a rule, any of the chosen values will do.</Hint>
						{/* Above the rules, so it stays in view while ticking them */}
						<MatchCount aria-live="polite">
							{matchCount} {matchCount === 1 ? "entry matches" : "entries match"}
						</MatchCount>
						<RulesBox>
							<FilterFields entries={allEntries} filters={filter} onChange={setFilter} />
						</RulesBox>
					</EditRow>
				</>
			)}
		</FormDialog>
	);
};
