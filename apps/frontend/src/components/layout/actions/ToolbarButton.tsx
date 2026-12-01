import styled from "styled-components";
import type { LucideIcon } from "lucide-react";

const Btn = styled.button`
	display: flex;
	align-items: center;
	gap: 6px;
	height: 38px;
	padding: 0 14px;
	border-radius: var(--radius);
	border: 1px solid var(--border);
	background: var(--bg-3);
	color: var(--text-dim);
	font-size: var(--font-size-sm);
	cursor: pointer;
	transition:
		background 0.1s,
		color 0.1s,
		border-color 0.1s;
	white-space: nowrap;

	&:hover:not(:disabled) {
		background: var(--bg-4);
		color: var(--text);
		border-color: var(--border-bright);
	}

	&:disabled {
		opacity: 0.5;
		cursor: default;
	}

	&[aria-pressed="true"] {
		border-color: var(--color-brand);
		background: color-mix(in srgb, var(--color-brand) 14%, var(--bg-3));
		color: var(--text);
	}
`;

interface ToolbarButtonProps {
	icon: LucideIcon;
	label: string;
	onClick?: () => void;
	disabled?: boolean;
	/** Tooltip, e.g. why the button is disabled. */
	title?: string;
	/** For an on/off button: shown highlighted while on. */
	pressed?: boolean;
}

export const ToolbarButton = ({ icon: Icon, label, onClick, disabled, title, pressed }: ToolbarButtonProps) => (
	<Btn type="button" onClick={onClick} disabled={disabled} title={title} aria-pressed={pressed}>
		<Icon size={14} />
		{label}
	</Btn>
);
