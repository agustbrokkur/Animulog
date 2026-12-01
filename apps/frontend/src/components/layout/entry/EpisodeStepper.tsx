import styled from "styled-components";
import { Minus, Plus } from "lucide-react";

const Wrap = styled.div<{ $transparent?: boolean }>`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 4px;
	border-radius: var(--radius);
	padding: 4px 6px;

	${({ $transparent }) =>
		$transparent
			? `
        background: var(--glass);
        border: none;
      `
			: `
        background: var(--bg-2);
        border: 1px solid var(--border);
      `}
`;

const Btn = styled.button`
	padding: 4px;
	color: var(--text-dim);
	background: none;
	border: none;
	cursor: pointer;

	&:hover {
		color: var(--text);
	}
`;

const Count = styled.span`
	font-size: var(--font-size-sm);
	font-weight: 600;
	color: var(--text);
	min-width: 40px;
	text-align: center;
`;

interface EpisodeStepperProps {
	current: number;
	total?: number;
	onChange?: (delta: number) => void;
	transparent?: boolean;
}

export const EpisodeStepper = ({ current, total, onChange, transparent }: EpisodeStepperProps) => (
	<Wrap $transparent={transparent}>
		<Btn type="button" aria-label="One episode less" onClick={() => onChange?.(-1)}>
			<Minus size={13} />
		</Btn>
		<Count>
			{current} / {total ?? "?"}
		</Count>
		<Btn type="button" aria-label="One episode more" onClick={() => onChange?.(1)}>
			<Plus size={13} />
		</Btn>
	</Wrap>
);
