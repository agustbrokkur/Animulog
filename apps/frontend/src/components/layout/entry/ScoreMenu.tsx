import { Star } from "lucide-react";
import { SelectMenu, type SelectOption } from "./SelectMenu";

const NO_SCORE = "none";

/** 10 down to 1 in half steps, the same steps the edit form allows. */
const HALF_STEP_SCORES = Array.from({ length: 19 }, (_, stepIndex) => 10 - stepIndex * 0.5);

const scoreOption = (score: number): SelectOption<string> => ({ id: String(score), label: String(score), icon: Star, color: "var(--color-accent)" });

interface ScoreMenuProps {
	score: number | null;
	onChange: (score: number | null) => void;
}

/** Your own score for an entry, picked from a list. A score typed in the edit form that isn't a half step is listed too. */
export const ScoreMenu = ({ score, onChange }: ScoreMenuProps) => {
	const scores = score !== null && !HALF_STEP_SCORES.includes(score) ? [...HALF_STEP_SCORES, score].sort((higher, lower) => lower - higher) : HALF_STEP_SCORES;
	const options: SelectOption<string>[] = [{ id: NO_SCORE, label: "No score" }, ...scores.map(scoreOption)];

	return (
		<SelectMenu
			label="Your score"
			options={options}
			selectedId={score === null ? NO_SCORE : String(score)}
			onSelect={(optionId) => onChange(optionId === NO_SCORE ? null : Number(optionId))}
		/>
	);
};
