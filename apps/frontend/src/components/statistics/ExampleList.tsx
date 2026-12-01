// components/statistics/ExampleList.tsx
import styled from "styled-components";
import type { ExampleEntry } from "../../utils/statistics/common";
import { useEntryPanel } from "../../hooks/useEntryPanel";
import { SubHeading } from "./StatisticsCard.styles";
import { PHONE_LAYOUT } from "../../styles/breakpoints";

const List = styled.ol`
	display: flex;
	flex-direction: column;
	list-style: none;
	counter-reset: example;
`;

const Item = styled.li<{ $numbered: boolean }>`
	display: grid;
	grid-template-columns: ${({ $numbered }) => ($numbered ? "22px minmax(0, 1fr) auto" : "minmax(0, 1fr) auto")};
	align-items: baseline;
	gap: 12px;
	padding: 4px 0;
	font-size: var(--font-size-sm);
	counter-increment: example;

	@media ${PHONE_LAYOUT} {
		grid-template-columns: ${({ $numbered }) => ($numbered ? "22px minmax(0, 1fr)" : "minmax(0, 1fr)")};
		row-gap: 0;

		> :last-child {
			grid-column: -2;
		}
	}

	&::before {
		display: ${({ $numbered }) => ($numbered ? "block" : "none")};
		content: counter(example);
		color: var(--text-dim);
		font-variant-numeric: tabular-nums;
		text-align: right;
	}
`;

const TitleButton = styled.button`
	min-width: 0;
	padding: 0;
	border: none;
	background: none;
	font: inherit;
	color: var(--text);
	text-align: left;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
	cursor: pointer;

	&:hover {
		text-decoration: underline;
	}
`;

const Detail = styled.span`
	color: var(--text-dim);
	font-size: var(--font-size-xs);
	white-space: nowrap;
	font-variant-numeric: tabular-nums;
`;

interface ExampleListProps {
	heading?: string;
	examples: { entryId: ExampleEntry["entryId"]; title: string; detail: string }[];
	numbered?: boolean;
}

/** Entries listed under a statistic as examples of it. Each title opens the entry in the side panel. */
export const ExampleList = ({ heading, examples, numbered = false }: ExampleListProps) => {
	const { openPanel } = useEntryPanel();
	if (examples.length === 0) return null;

	return (
		<div>
			{heading && <SubHeading>{heading}</SubHeading>}
			<List>
				{examples.map((example) => (
					<Item key={example.entryId} $numbered={numbered}>
						<TitleButton type="button" onClick={() => openPanel(example.entryId)} title={example.title}>
							{example.title}
						</TitleButton>
						<Detail>{example.detail}</Detail>
					</Item>
				))}
			</List>
		</div>
	);
};
