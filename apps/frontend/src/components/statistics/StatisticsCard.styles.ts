// components/statistics/StatisticsCard.styles.ts
// The building blocks of the Statistics cards. Cards side by side stretch to the row's height and push their
// footer to the bottom, so a row never leaves a gap under the shorter card.
import styled from "styled-components";
import { Link } from "react-router";
import { PHONE_LAYOUT } from "../../styles/breakpoints";

/** Two cards per row on wide screens. A card with no partner of similar size uses `FullWidth` instead. */
export const CardRow = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(420px, 100%), 1fr));
	gap: 16px;
`;

export const TabStack = styled.div`
	display: flex;
	flex-direction: column;
	gap: 16px;
`;

export const Card = styled.section<{ $dashed?: boolean }>`
	display: flex;
	flex-direction: column;
	gap: 16px;
	min-width: 0;
	padding: 20px 22px;
	background: var(--bg-2);
	border: 1px ${({ $dashed }) => ($dashed ? "dashed var(--border-bright)" : "solid var(--border)")};
	border-radius: var(--radius-lg);

	@media ${PHONE_LAYOUT} {
		padding: 16px;
	}
`;

export const CardHeader = styled.div`
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 8px 16px;
`;

export const CardHeading = styled.div`
	display: flex;
	flex-direction: column;
	gap: 2px;
	min-width: 0;
	flex: 1 1 260px;
`;

export const CardTitle = styled.h2`
	font-size: var(--font-size-md);
	font-weight: 600;
`;

export const CardCaption = styled.p`
	font-size: var(--font-size-sm);
	color: var(--text-dim);

	strong {
		color: var(--text);
		font-weight: 600;
	}
`;

/** Grows to fill the card, spreading its rows evenly when the card is taller than they need. */
export const SpreadRows = styled.div`
	display: flex;
	flex-direction: column;
	justify-content: space-evenly;
	gap: 2px;
	flex: 1;
`;

/** Sits at the bottom of the card, whatever the height of what's above it. */
export const CardFooter = styled.div`
	display: flex;
	flex-direction: column;
	gap: 8px;
	margin-top: auto;
	padding-top: 12px;
	border-top: 1px solid var(--border);
`;

export const SubHeading = styled.h3`
	font-size: var(--font-size-xs);
	font-weight: 700;
	text-transform: uppercase;
	letter-spacing: 0.05em;
	color: var(--text-dim);
`;

export const Note = styled.p`
	font-size: var(--font-size-xs);
	color: var(--text-dim);
`;

export const BigNumber = styled.span<{ $color?: string }>`
	font-family: var(--font-display);
	font-size: var(--font-size-display-large);
	font-weight: 400;
	line-height: 1;
	letter-spacing: 0.01em;
	color: ${({ $color }) => $color ?? "var(--text)"};
`;

export const MediumNumber = styled.span<{ $color?: string }>`
	font-family: var(--font-display);
	font-size: var(--font-size-xl);
	font-weight: 400;
	line-height: 1;
	color: ${({ $color }) => $color ?? "var(--text)"};
`;

/** A small boxed figure inside a card, e.g. "43 of 62 are 13 episodes or fewer". */
export const MiniStat = styled.div`
	display: flex;
	flex-direction: column;
	gap: 4px;
	padding: 12px 14px;
	background: var(--bg-3);
	border: 1px solid var(--border);
	border-radius: var(--radius);
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;

export const MiniStatGrid = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
	gap: 12px;
`;

export const Legend = styled.div`
	display: flex;
	flex-wrap: wrap;
	gap: 6px 16px;
	font-size: var(--font-size-xs);
	color: var(--text-dim);
`;

export const LegendItem = styled.span`
	display: inline-flex;
	align-items: center;
	gap: 6px;
`;

export const Swatch = styled.span<{ $color: string }>`
	width: 10px;
	height: 10px;
	border-radius: var(--radius-sm);
	background: ${({ $color }) => $color};
	flex-shrink: 0;
`;

/** A quiet link button in a card header, e.g. "Open all 62 in the Library". */
export const CardLink = styled(Link)`
	display: inline-flex;
	align-items: center;
	gap: 4px;
	flex-shrink: 0;
	padding: 5px 10px;
	border: 1px solid var(--border-bright);
	border-radius: var(--radius);
	font-size: var(--font-size-xs);
	font-weight: 600;
	color: var(--text);
	text-decoration: none;
	white-space: nowrap;

	&:hover {
		background: var(--bg-4);
	}
`;
