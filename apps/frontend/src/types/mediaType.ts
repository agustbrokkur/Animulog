// types/mediaType.ts
// MediaType, the list of media types and their labels are in @animulog/shared; these are the frontend's icons and colours.
import { Disc, Film, Shapes, Star, Tv, type LucideIcon } from "lucide-react";
import type { MediaType } from "@animulog/shared";

export const MEDIA_ICONS: Record<MediaType, LucideIcon> = {
	film: Film,
	tv: Tv,
	ova: Disc,
	special: Star,
	other: Shapes,
};

export const MEDIA_TYPE_COLORS: Record<MediaType, string> = {
	film: "#7F77DD",
	tv: "#1D9E75",
	ova: "#D4537E",
	special: "#FAC775",
	other: "#3FB6C7",
};
