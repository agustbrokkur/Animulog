// components/statistics/CalendarHeatmap.tsx
import styled from "styled-components";
import { localDayKey } from "../../utils/statistics/habitsStatistics";

const Wrap = styled.div`
	overflow-x: auto;
`;

const Grid = styled.div`
	display: grid;
	grid-template-rows: repeat(7, 12px);
	grid-auto-flow: column;
	grid-auto-columns: 12px;
	gap: 3px;
	width: max-content;
`;

const Day = styled.span<{ $level: number; $outside: boolean }>`
	border-radius: var(--radius-sm);
	visibility: ${({ $outside }) => ($outside ? "hidden" : "visible")};
	background: ${({ $level }) => ($level === 0 ? "var(--bg-3)" : `color-mix(in srgb, var(--color-status-watched) ${25 + $level * 25}%, var(--bg-3))`)};
`;

interface CalendarHeatmapProps {
	/** Finishes per local day ("2026-07-14"). */
	days: Map<string, number>;
	firstDay: Date;
	lastDay: Date;
	label: string;
}

/** Each square is a day, a column per week from Monday. Brighter means more finished that day. */
export const CalendarHeatmap = ({ days, firstDay, lastDay, label }: CalendarHeatmapProps) => {
	const gridStart = new Date(firstDay.getFullYear(), firstDay.getMonth(), firstDay.getDate() - ((firstDay.getDay() + 6) % 7));
	const lastDayTime = new Date(lastDay.getFullYear(), lastDay.getMonth(), lastDay.getDate()).getTime();
	const firstDayTime = new Date(firstDay.getFullYear(), firstDay.getMonth(), firstDay.getDate()).getTime();
	const busiestDay = Math.max(1, ...days.values());

	const cells: { key: string; count: number; outside: boolean }[] = [];
	for (let day = new Date(gridStart); day.getTime() <= lastDayTime; day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)) {
		const dayKey = localDayKey(day.getTime());
		cells.push({ key: dayKey, count: days.get(dayKey) ?? 0, outside: day.getTime() < firstDayTime });
	}

	return (
		<Wrap>
			<Grid role="img" aria-label={label}>
				{cells.map((cell) => (
					<Day
						key={cell.key}
						$outside={cell.outside}
						$level={cell.count === 0 ? 0 : Math.ceil((cell.count / busiestDay) * 3)}
						title={`${new Date(cell.key + "T12:00").toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" })}: ${cell.count} finished`}
					/>
				))}
			</Grid>
		</Wrap>
	);
};
