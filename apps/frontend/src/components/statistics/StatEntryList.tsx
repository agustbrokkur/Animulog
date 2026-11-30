// components/statistics/StatEntryList.tsx
import styled from "styled-components";
import type { EntryId } from "@animulog/shared";
import { useEntryPanel } from "../../hooks/useEntryPanel";

const List = styled.div`
	display: flex;
	flex-direction: column;
	gap: 4px;
`;

const Row = styled.button`
	display: grid;
	grid-template-columns: auto 1fr auto;
	align-items: baseline;
	gap: 10px;
	padding: 6px 8px;
	margin: 0 -8px;
	border: none;
	border-radius: var(--radius);
	background: none;
	text-align: left;
	cursor: pointer;

	&:hover,
	&:focus-visible {
		background: var(--bg-4);
	}
`;

const RowLabel = styled.span`
	font-size: 12px;
	color: var(--text-dimmer);
`;

const RowTitle = styled.span`
	font-size: 13px;
	color: var(--text);
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
`;

const RowValue = styled.span`
	font-size: 13px;
	font-variant-numeric: tabular-nums;
	font-weight: 600;
	color: var(--text-dim);
`;

const Empty = styled.p`
	font-size: 13px;
	color: var(--text-dimmer);
	padding: 8px 0;
`;

export interface StatEntryListItem {
	entryId: EntryId;
	title: string;
	/** Shown at the right, e.g. a score or a date. */
	value: string;
	/** Shown before the title, e.g. "First". */
	label?: string;
}

interface StatEntryListProps {
	items: StatEntryListItem[];
	emptyLabel: string;
}

/** A short list of entries with a value each. Clicking one opens it in the side panel. */
export const StatEntryList = ({ items, emptyLabel }: StatEntryListProps) => {
	const { openPanel } = useEntryPanel();
	if (items.length === 0) return <Empty>{emptyLabel}</Empty>;

	return (
		<List>
			{items.map((item) => (
				<Row key={`${item.label ?? ""}${item.entryId}`} type="button" title={item.title} onClick={() => openPanel(item.entryId)}>
					<RowLabel>{item.label}</RowLabel>
					<RowTitle>{item.title}</RowTitle>
					<RowValue>{item.value}</RowValue>
				</Row>
			))}
		</List>
	);
};
