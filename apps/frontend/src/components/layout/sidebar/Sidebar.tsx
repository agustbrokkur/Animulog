import styled from "styled-components";
import type { MouseEvent } from "react";
import { SidebarHeader } from "./SidebarHeader";
import { BottomNav } from "./BottomNav";
import { SidebarBody } from "./SidebarBody";
import { useEscapeLayer } from "../../../hooks/useModalLayer";
import { NARROW_LAYOUT } from "../../../styles/breakpoints";

const StyledAside = styled.aside<{ $drawerOpen: boolean }>`
	width: var(--sidebar-w);
	min-width: var(--sidebar-w);
	height: 100%;
	min-height: 0;
	border-right: 1px solid var(--border);
	display: flex;
	flex-direction: column;
	overflow: hidden;
	background: var(--bg-2);

	/* A drawer over the page, slid out of view until the toolbar's menu button opens it */
	@media ${NARROW_LAYOUT} {
		position: fixed;
		inset: 0 auto 0 0;
		z-index: 40;
		width: min(280px, 85vw);
		box-shadow: ${({ $drawerOpen }) => ($drawerOpen ? "var(--shadow-dialog)" : "none")};
		transform: translateX(${({ $drawerOpen }) => ($drawerOpen ? "0" : "-100%")});
		visibility: ${({ $drawerOpen }) => ($drawerOpen ? "visible" : "hidden")};
		transition:
			transform 200ms ease,
			visibility 200ms;
	}
`;

const DrawerBackdrop = styled.div`
	display: none;

	@media ${NARROW_LAYOUT} {
		display: block;
		position: fixed;
		inset: 0;
		z-index: 39;
		background: var(--backdrop);
	}
`;

interface SidebarProps {
	/** Only matters in the narrow layout, where the sidebar is a drawer. */
	drawerOpen: boolean;
	onCloseDrawer: () => void;
}

export const Sidebar = ({ drawerOpen, onCloseDrawer }: SidebarProps) => {
	useEscapeLayer(drawerOpen, onCloseDrawer);

	// Following a link closes the drawer, so the page it opens isn't left covered
	const closeOnLinkClick = (event: MouseEvent<HTMLElement>) => {
		if (drawerOpen && event.target instanceof Element && event.target.closest("a")) onCloseDrawer();
	};

	return (
		<>
			{drawerOpen && <DrawerBackdrop onClick={onCloseDrawer} />}
			<StyledAside id="sidebar" $drawerOpen={drawerOpen} onClick={closeOnLinkClick}>
				<SidebarHeader onClose={onCloseDrawer} />
				<SidebarBody />
				<BottomNav />
			</StyledAside>
		</>
	);
};
