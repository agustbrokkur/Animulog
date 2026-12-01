// components/layout/actions/RuleSortPicker.tsx
import styled from "styled-components";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { EntrySort, SortKey } from "@animulog/shared";
import { SORT_DEFAULT_DIRECTION, SORT_OPTIONS } from "../../../types/sort";
import { SelectMenu, type SelectOption } from "../entry/SelectMenu";

/** A rule (smart section or custom shelf) has no order of its own, so "Custom order" isn't offered. */
const RULE_SORT_OPTIONS: SelectOption<SortKey>[] = SORT_OPTIONS.filter(({ key }) => key !== "custom").map(({ key, label }) => ({ id: key, label }));

const SortRow = styled.div`
	display: flex;
	align-items: center;
	gap: 8px;
`;

const DirectionButton = styled.button`
	display: flex;
	align-items: center;
	gap: 4px;
	padding: 6px 8px;
	border-radius: var(--radius);
	border: 1px solid var(--border);
	background: var(--bg-2);
	color: var(--text-dim);
	font-size: var(--font-size-xs);
	font-weight: 600;
	cursor: pointer;

	&:hover {
		border-color: var(--border-bright);
		color: var(--text);
	}
`;

interface RuleSortPickerProps {
	sort: EntrySort;
	onChange: (sort: EntrySort) => void;
}

/** The sort of a smart section or custom shelf: what to sort by, and which way. */
export const RuleSortPicker = ({ sort, onChange }: RuleSortPickerProps) => {
	const DirectionIcon = sort.direction === "asc" ? ArrowUp : ArrowDown;
	return (
		<SortRow>
			<SelectMenu
				label="Sort by"
				options={RULE_SORT_OPTIONS}
				selectedId={sort.key}
				onSelect={(sortKey) => onChange({ key: sortKey, direction: SORT_DEFAULT_DIRECTION[sortKey] })}
			/>
			<DirectionButton type="button" onClick={() => onChange({ ...sort, direction: sort.direction === "asc" ? "desc" : "asc" })}>
				<DirectionIcon size={12} />
				{sort.direction === "asc" ? "Ascending" : "Descending"}
			</DirectionButton>
		</SortRow>
	);
};
