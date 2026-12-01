// types/pages.ts
import { BarChart3, FolderCog, FolderOpen, LayoutDashboard, Library, RefreshCw, Search, Settings, Star, type LucideIcon } from "lucide-react";

export interface AppPage {
	path: string;
	label: string;
	icon: LucideIcon;
}

/** The pages with a fixed path, labelled as in the sidebar. Used by the breadcrumb and the command palette. */
export const APP_PAGES: AppPage[] = [
	{ path: "/", label: "Overview", icon: LayoutDashboard },
	{ path: "/anime", label: "Library", icon: Library },
	{ path: "/favorites", label: "Favorites", icon: Star },
	{ path: "/sections", label: "Sections", icon: FolderCog },
	{ path: "/franchises", label: "Franchises", icon: FolderOpen },
	{ path: "/search", label: "Search", icon: Search },
	{ path: "/statistics", label: "Statistics", icon: BarChart3 },
	{ path: "/source-manager", label: "Source Manager", icon: RefreshCw },
	{ path: "/settings", label: "Settings", icon: Settings },
];
