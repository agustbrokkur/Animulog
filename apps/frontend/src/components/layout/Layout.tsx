import styled from "styled-components";
import { useState } from "react";
import { Outlet } from "react-router";
import { Sidebar } from "./sidebar/Sidebar";
import { Toolbar } from "./toolbar/Toolbar";
import { EntryPanelProvider } from "../../context/EntryPanelProvider";
import { CommandPaletteProvider } from "../../context/CommandPaletteProvider";
import { EntryDetailPanel } from "../entry/EntryDetailPanel";

const Container = styled.div`
	display: flex;
	height: 100vh;
	overflow: hidden;
`;

const Content = styled.div`
	display: flex;
	flex-direction: column;
	flex: 1;
	min-width: 0;
`;

const Main = styled.main`
	flex: 1;
	min-height: 0;
	overflow-y: auto;
`;

export const Layout = () => {
	// The sidebar as a drawer, in the narrow layout only
	const [drawerOpen, setDrawerOpen] = useState(false);

	return (
		<EntryPanelProvider>
			{/* Inside the entry panel's provider, since the palette opens entries in the panel */}
			<CommandPaletteProvider>
				<Container>
					<Sidebar drawerOpen={drawerOpen} onCloseDrawer={() => setDrawerOpen(false)} />
					<Content>
						<Toolbar onOpenMenu={() => setDrawerOpen(true)} menuOpen={drawerOpen} />
						<Main>
							<Outlet />
						</Main>
					</Content>
				</Container>
				<EntryDetailPanel />
			</CommandPaletteProvider>
		</EntryPanelProvider>
	);
};
