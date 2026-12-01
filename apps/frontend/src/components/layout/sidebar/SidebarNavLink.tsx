// The link style shared by every sidebar link: the pages at the top and bottom, and the section list.
import styled from "styled-components";
import { NavLink } from "react-router";

/** A sidebar link. The current page gets a raised background, and its icon takes the brand colour. */
export const SidebarNavLink = styled(NavLink)`
	display: flex;
	align-items: center;
	gap: 10px;
	min-width: 0;
	padding: 6px 10px;
	border-radius: var(--radius);
	font-size: var(--font-size-sm);
	color: var(--text-dim);
	text-decoration: none;
	transition:
		background 150ms,
		color 150ms;

	svg {
		flex-shrink: 0;
	}

	&:hover {
		color: var(--text);
		background: var(--bg-3);
	}

	&.active {
		color: var(--text);
		font-weight: 600;
		background: var(--bg-4);
	}

	&.active > svg:first-child {
		color: var(--color-brand);
	}
`;
