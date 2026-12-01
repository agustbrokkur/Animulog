import styled from "styled-components";
import { Link } from "react-router";
import { ExternalLink } from "lucide-react";

const Btn = styled(Link)<{ $transparent?: boolean }>`
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 4px;
	font-size: var(--font-size-xs);
	font-weight: 600;
	padding: 6px 8px;
	border-radius: var(--radius);
	transition:
		background 150ms,
		opacity 150ms;

	${({ $transparent }) =>
		$transparent
			? `
        background: var(--glass);
        color: var(--text);
        &:hover { background: var(--glass-hover); }
      `
			: `
        background: var(--color-brand);
        color: var(--text);
        &:hover { opacity: 0.9; }
      `}
`;

interface OpenButtonProps {
	to: string;
	transparent?: boolean;
}

export const OpenButton = ({ to, transparent }: OpenButtonProps) => (
	<Btn to={to} $transparent={transparent}>
		Open <ExternalLink size={12} />
	</Btn>
);
