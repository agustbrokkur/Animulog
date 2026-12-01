import styled from "styled-components";
import { Search, BarChart3, RefreshCw, Settings } from "lucide-react";
import { SidebarNavLink } from "./SidebarNavLink";

const Wrap = styled.nav`
	flex-shrink: 0;
	display: flex;
	flex-direction: column;
	gap: 2px;
	padding: 8px;
	border-top: 1px solid var(--border);
`;

const NAV_ITEMS = [
	{ label: "Search", to: "/search", icon: Search },
	{ label: "Statistics", to: "/statistics", icon: BarChart3 },
	{ label: "Source Manager", to: "/source-manager", icon: RefreshCw },
	{ label: "Settings", to: "/settings", icon: Settings },
];

export const BottomNav = () => (
	<Wrap aria-label="Tools">
		{NAV_ITEMS.map(({ label, to, icon: Icon }) => (
			<SidebarNavLink key={to} to={to}>
				<Icon size={16} />
				<span>{label}</span>
			</SidebarNavLink>
		))}
	</Wrap>
);
