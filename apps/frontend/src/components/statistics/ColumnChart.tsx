// components/statistics/ColumnChart.tsx
import styled, { css } from "styled-components";
import { Link } from "react-router";

export interface ColumnStackPart {
	/** Height as a share of the chart, 0 to 1. */
	fraction: number;
	color: string;
}

export interface Column {
	key: string;
	/** Under the column; "" leaves the axis blank there. */
	axisLabel: string;
	/** Above the column, e.g. its count. */
	valueLabel?: string;
	/** One stacked bar, or several side by side (e.g. watched next to backlog). Parts stack bottom up. */
	stacks: ColumnStackPart[][];
	/** Read out and shown on hover. */
	description: string;
	to?: string;
}

const Chart = styled.div<{ $height: number }>`
	display: flex;
	align-items: flex-end;
	gap: 3px;
	height: ${({ $height }) => $height}px;
	padding-top: 20px;
	border-bottom: 1px solid var(--border);
`;

const columnLayout = css`
	position: relative;
	display: flex;
	align-items: flex-end;
	justify-content: center;
	gap: 2px;
	flex: 1;
	min-width: 0;
	height: 100%;
	border-radius: var(--radius-sm) var(--radius-sm) 0 0;
	text-decoration: none;
`;

const LinkColumn = styled(Link)`
	${columnLayout}

	&:hover {
		background: var(--bg-3);
	}
`;

const PlainColumn = styled.div`
	${columnLayout}
`;

const Stack = styled.span`
	display: flex;
	flex-direction: column-reverse;
	justify-content: flex-start;
	flex: 1;
	max-width: 40px;
	height: 100%;
`;

const StackPart = styled.span<{ $fraction: number; $color: string }>`
	flex-shrink: 0;
	height: ${({ $fraction }) => Math.max(0, Math.min(1, $fraction)) * 100}%;
	min-height: ${({ $fraction }) => ($fraction > 0 ? "2px" : "0")};
	background: ${({ $color }) => $color};

	&:last-child {
		border-radius: var(--radius-sm) var(--radius-sm) 0 0;
	}
`;

const ValueLabel = styled.span<{ $bottom: number }>`
	position: absolute;
	bottom: calc(${({ $bottom }) => Math.min(1, $bottom) * 100}% + 2px);
	font-size: var(--font-size-xs);
	font-weight: 600;
	color: var(--text);
	white-space: nowrap;
`;

const Axis = styled.div`
	display: flex;
	gap: 3px;
	margin-top: 6px;
	font-size: var(--font-size-xs);
	color: var(--text-dim);
`;

const AxisLabel = styled.span`
	flex: 1;
	min-width: 0;
	text-align: center;
	white-space: nowrap;
`;

interface ColumnChartProps {
	columns: Column[];
	height?: number;
	/** What the chart shows, for screen readers. */
	label: string;
}

/** Vertical columns along an axis. Columns with a `to` are links. */
export const ColumnChart = ({ columns, height = 160, label }: ColumnChartProps) => (
	<div>
		<Chart $height={height} role="list" aria-label={label}>
			{columns.map((column) => {
				const tallest = Math.max(0, ...column.stacks.map((stack) => stack.reduce((sum, part) => sum + part.fraction, 0)));
				const content = (
					<>
						{column.stacks.map((stack, stackIndex) => (
							<Stack key={stackIndex}>
								{stack.map((part, partIndex) => (
									<StackPart key={partIndex} $fraction={part.fraction} $color={part.color} />
								))}
							</Stack>
						))}
						{column.valueLabel && <ValueLabel $bottom={tallest}>{column.valueLabel}</ValueLabel>}
					</>
				);
				return column.to ? (
					<LinkColumn key={column.key} to={column.to} title={column.description} aria-label={column.description} role="listitem">
						{content}
					</LinkColumn>
				) : (
					<PlainColumn key={column.key} title={column.description} aria-label={column.description} role="listitem">
						{content}
					</PlainColumn>
				);
			})}
		</Chart>
		<Axis aria-hidden="true">
			{columns.map((column) => (
				<AxisLabel key={column.key}>{column.axisLabel}</AxisLabel>
			))}
		</Axis>
	</div>
);
