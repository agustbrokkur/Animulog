import styled from "styled-components";
import { Link } from "react-router";
import { X } from "lucide-react";
import { NARROW_LAYOUT } from "../../../styles/breakpoints";

const Wrap = styled.div`
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 8px;
	padding: 16px 16px 12px 18px;
	flex-shrink: 0;
`;

const Logo = styled(Link)`
	font-family: var(--font-display);
	font-size: var(--font-size-display);
	font-weight: 400;
	letter-spacing: 2px;
	line-height: 1;
	color: var(--color-brand);
	text-decoration: none;
	transition: opacity 150ms;

	&:hover {
		opacity: 0.75;
	}
`;

/** Only in the narrow layout, where the sidebar is a drawer over the page. */
const CloseButton = styled.button`
	display: none;
	align-items: center;
	justify-content: center;
	width: 32px;
	height: 32px;
	border: none;
	border-radius: var(--radius);
	background: none;
	color: var(--text-dim);
	cursor: pointer;

	&:hover {
		background: var(--bg-4);
		color: var(--text);
	}

	@media ${NARROW_LAYOUT} {
		display: flex;
	}
`;

interface SidebarHeaderProps {
	onClose: () => void;
}

export const SidebarHeader = ({ onClose }: SidebarHeaderProps) => (
	<Wrap>
		<Logo to="/">Animulog</Logo>
		<CloseButton type="button" aria-label="Close menu" onClick={onClose}>
			<X size={18} />
		</CloseButton>
	</Wrap>
);
