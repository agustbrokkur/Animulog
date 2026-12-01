// components/statistics/StackedBar.tsx
import styled from "styled-components";
import { Link } from "react-router";

export interface StackedBarSegment {
	key: string;
	label: string;
	count: number;
	color: string;
	/** Where the legend item leads, e.g. the Library filtered to this status. */
	to: string;
}

const Wrap = styled.div`
	display: flex;
	flex-direction: column;
	gap: 10px;
`;

const Label = styled.span`
	font-size: var(--font-size-xs);
	font-weight: 600;
	color: var(--text-dim);
`;

const Bar = styled.div`
	display: flex;
	gap: 2px;
	height: 14px;
	border-radius: var(--radius-pill);
	overflow: hidden;
	background: var(--bg-3);
`;

/** Grows in proportion to its count, so the gaps between segments never push the bar past its end. */
const Segment = styled.span<{ $color: string; $count: number }>`
	flex: ${({ $count }) => $count} 1 0;
	min-width: 3px;
	background: ${({ $color }) => $color};
`;

const LegendLinks = styled.div`
	display: flex;
	flex-wrap: wrap;
	gap: 2px 10px;
	font-size: var(--font-size-sm);
`;

const LegendLink = styled(Link)`
	display: inline-flex;
	align-items: center;
	gap: 7px;
	padding: 3px 6px;
	margin-left: -6px;
	border-radius: var(--radius);
	color: var(--text-dim);
	text-decoration: none;

	&:hover {
		background: var(--bg-3);
		color: var(--text);
	}

	strong {
		color: var(--text);
		font-weight: 600;
	}
`;

const Swatch = styled.span<{ $color: string }>`
	width: 10px;
	height: 10px;
	border-radius: var(--radius-sm);
	background: ${({ $color }) => $color};
`;

interface StackedBarProps {
	label: string;
	segments: StackedBarSegment[];
}

/** One bar split into parts, with a legend whose items open those entries. Says what a donut chart would in a fifth of the space. */
export const StackedBar = ({ label, segments }: StackedBarProps) => {
	return (
		<Wrap>
			<Label>{label}</Label>
			<Bar role="img" aria-label={`${label}: ${segments.map((segment) => `${segment.label} ${segment.count}`).join(", ")}`}>
				{segments.map((segment) => (
					<Segment key={segment.key} $color={segment.color} $count={segment.count} title={`${segment.label}: ${segment.count.toLocaleString()}`} />
				))}
			</Bar>
			<LegendLinks>
				{segments.map((segment) => (
					<LegendLink key={segment.key} to={segment.to}>
						<Swatch $color={segment.color} aria-hidden="true" />
						{segment.label}
						<strong>{segment.count.toLocaleString()}</strong>
					</LegendLink>
				))}
			</LegendLinks>
		</Wrap>
	);
};
