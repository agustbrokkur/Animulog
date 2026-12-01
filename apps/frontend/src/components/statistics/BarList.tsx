// components/statistics/BarList.tsx
import type { ReactNode } from "react";
import styled, { css } from "styled-components";
import { Link } from "react-router";
import { PHONE_LAYOUT } from "../../styles/breakpoints";

export interface BarPart {
	/** Share of the track, 0 to 1. */
	fraction: number;
	color: string;
}

export interface BarTrack {
	/** How much of the row the track takes, 0 to 1; 1 when left out. */
	width?: number;
	parts: BarPart[];
}

export interface BarRow {
	key: string;
	label: ReactNode;
	/** Where clicking the row leads, e.g. the Library filtered to this genre. */
	to?: string;
	/** One track, or several stacked under each other (e.g. share of entries and share of hours). */
	tracks: BarTrack[];
	value: ReactNode;
	/** Read out and shown on hover. */
	description?: string;
}

interface RowLayoutProps {
	$labelWidth: number;
	$valueWidth: number;
}

const rowLayout = css<RowLayoutProps>`
	display: grid;
	/* Fixed label and value widths, so every row's bar starts and ends at the same place */
	grid-template-columns: minmax(0, ${({ $labelWidth }) => $labelWidth}px) minmax(0, 1fr) ${({ $valueWidth }) => $valueWidth}px;
	align-items: center;
	gap: 14px;
	padding: 6px 8px;
	margin: 0 -8px;
	border-radius: var(--radius);
	font-size: var(--font-size-sm);
	color: var(--text);
	text-decoration: none;

	/* On a phone the bar goes under the label and value, so it keeps a usable width */
	@media ${PHONE_LAYOUT} {
		grid-template-columns: minmax(0, 1fr) auto;
		grid-template-areas:
			"label value"
			"bars bars";
		row-gap: 4px;

		> :nth-child(1) {
			grid-area: label;
		}
		> :nth-child(2) {
			grid-area: bars;
		}
		> :nth-child(3) {
			grid-area: value;
		}
	}
`;

const LinkRow = styled(Link)<RowLayoutProps>`
	${rowLayout}

	&:hover {
		background: var(--bg-3);
	}
`;

const PlainRow = styled.div<RowLayoutProps>`
	${rowLayout}
`;

const RowLabel = styled.span`
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
`;

const Tracks = styled.span`
	display: flex;
	flex-direction: column;
	gap: 3px;
`;

const Track = styled.span<{ $width: number; $thin: boolean }>`
	display: flex;
	width: ${({ $width }) => Math.max(0, Math.min(1, $width)) * 100}%;
	min-width: 2px;
	height: ${({ $thin }) => ($thin ? "8px" : "12px")};
	background: var(--bg-4);
	border-radius: var(--radius-sm);
	overflow: hidden;
`;

const Part = styled.span<{ $fraction: number; $color: string }>`
	width: ${({ $fraction }) => Math.max(0, Math.min(1, $fraction)) * 100}%;
	height: 100%;
	background: ${({ $color }) => $color};
`;

const RowValue = styled.span`
	overflow: hidden;
	text-overflow: ellipsis;
	text-align: right;
	font-variant-numeric: tabular-nums;
	white-space: nowrap;
	color: var(--text-dim);

	strong {
		color: var(--text);
		font-weight: 600;
	}
`;

interface BarListProps {
	rows: BarRow[];
	labelWidth?: number;
	valueWidth?: number;
}

/** Labelled horizontal bars, one per row. Rows with a `to` are links. */
export const BarList = ({ rows, labelWidth = 170, valueWidth = 90 }: BarListProps) => (
	<>
		{rows.map((row) => {
			const content = (
				<>
					<RowLabel>{row.label}</RowLabel>
					<Tracks aria-hidden="true">
						{row.tracks.map((track, trackIndex) => (
							<Track key={trackIndex} $width={track.width ?? 1} $thin={row.tracks.length > 1}>
								{track.parts.map((part, partIndex) => (
									<Part key={partIndex} $fraction={part.fraction} $color={part.color} />
								))}
							</Track>
						))}
					</Tracks>
					<RowValue>{row.value}</RowValue>
				</>
			);
			return row.to ? (
				<LinkRow key={row.key} to={row.to} $labelWidth={labelWidth} $valueWidth={valueWidth} title={row.description} aria-label={row.description}>
					{content}
				</LinkRow>
			) : (
				<PlainRow key={row.key} $labelWidth={labelWidth} $valueWidth={valueWidth} title={row.description} aria-label={row.description} role="group">
					{content}
				</PlainRow>
			);
		})}
	</>
);
