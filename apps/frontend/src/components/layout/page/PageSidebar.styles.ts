// components/layout/page/PageSidebar.styles.ts
import styled from "styled-components";

export const SIDEBAR_WIDTH = 320;
/** The widest the page's main content gets, the same with the side column shown or hidden. */
export const MAIN_MAX_WIDTH = 1320;

/**
 * The page's main content next to its side column. `$withSidebar` keeps the column's room on wide windows even
 * while it's hidden, so hiding or showing it never changes the main content's width or moves anything in it.
 */
export const SidebarLayout = styled.div<{ $withSidebar: boolean }>`
	display: grid;
	grid-template-columns: ${({ $withSidebar }) => ($withSidebar ? `minmax(0, ${MAIN_MAX_WIDTH}px) ${SIDEBAR_WIDTH}px` : "minmax(0, 1fr)")};
	gap: 32px;
	align-items: start;
`;

// ---- Cards inside the column ----

export const SidebarCard = styled.section`
	display: flex;
	flex-direction: column;
	gap: 12px;
	padding: 16px;
	background: var(--bg-2);
	border: 1px solid var(--border);
	border-radius: var(--radius-lg);
`;

export const SidebarCardTitle = styled.h3`
	font-size: var(--font-size-xs);
	font-weight: 700;
	letter-spacing: 1.2px;
	text-transform: uppercase;
	color: var(--text-dim);
`;

/** The card's headline figure, e.g. "12 h 30 min". */
export const SidebarLead = styled.p`
	display: flex;
	align-items: baseline;
	flex-wrap: wrap;
	gap: 4px 8px;
	font-family: var(--font-display);
	font-size: var(--font-size-xl);
	font-weight: 400;
	letter-spacing: 0.02em;
	line-height: 1;
	color: var(--text);

	small {
		font-family: var(--font-body);
		font-size: var(--font-size-sm);
		letter-spacing: 0;
		color: var(--text-dim);
	}
`;

/** Label and value rows. */
export const DetailList = styled.dl`
	display: grid;
	grid-template-columns: auto minmax(0, 1fr);
	gap: 8px 16px;
	font-size: var(--font-size-sm);

	dt {
		color: var(--text-dim);
	}

	dd {
		margin: 0;
		color: var(--text);
		text-align: right;
		overflow-wrap: anywhere;
	}
`;

/** A row of a DetailList given the full width, its value under its label: for an entry's title and a figure. */
export const DetailWideLabel = styled.dt`
	grid-column: 1 / -1;
	margin-bottom: -4px;
`;

export const DetailWideValue = styled.dd`
	grid-column: 1 / -1;
	display: flex;
	justify-content: space-between;
	align-items: baseline;
	gap: 12px;

	&& {
		text-align: left;
	}

	> :first-child {
		min-width: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
`;

export const SidebarNote = styled.p`
	font-size: var(--font-size-sm);
	color: var(--text-dim);
`;
