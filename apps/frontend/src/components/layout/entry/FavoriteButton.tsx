import styled from "styled-components";
import { Star } from "lucide-react";

const FAVORITE_COLOR = "var(--color-gold)"; // Same yellow as the star badge on covers

const Button = styled.button<{ $active: boolean; $transparent?: boolean }>`
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 6px 8px;
	border-radius: var(--radius);
	font-family: inherit;
	cursor: pointer;
	color: ${({ $active }) => ($active ? FAVORITE_COLOR : "var(--text-dim)")};
	transition:
		background 150ms,
		color 150ms,
		border-color 150ms;

	${({ $transparent }) =>
		$transparent
			? `
		border: none;
		background: var(--glass);
		&:hover { background: var(--glass-hover); }
	`
			: `
		border: 1px solid var(--border);
		background: var(--bg-2);
		&:hover { border-color: ${FAVORITE_COLOR}; color: ${FAVORITE_COLOR}; }
	`}
`;

interface FavoriteButtonProps {
	favorite: boolean;
	onToggle: () => void;
	transparent?: boolean;
}

export const FavoriteButton = ({ favorite, onToggle, transparent }: FavoriteButtonProps) => {
	const buttonLabel = favorite ? "Remove from favorites" : "Add to favorites";

	return (
		<Button type="button" $active={favorite} $transparent={transparent} onClick={onToggle} aria-pressed={favorite} aria-label={buttonLabel} title={buttonLabel}>
			<Star size={13} fill={favorite ? "currentColor" : "none"} />
		</Button>
	);
};
