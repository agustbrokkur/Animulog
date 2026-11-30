import { type Response } from "express";

/**
 * An error whose message is written for the user and safe to send to the browser, e.g.
 * "Backup … not found" or "AniList request failed with status 429". Any other error's text
 * stays on the server, since it can hold internal details like local file paths.
 */
export class UserFacingError extends Error {
	readonly status: number;

	constructor(message: string, status = 500) {
		super(message);
		this.name = "UserFacingError";
		this.status = status;
	}
}

/** The text that may be shown to the user for `error`: its own message if it's a `UserFacingError`, otherwise `fallbackMessage`. */
export const userFacingMessage = (error: unknown, fallbackMessage: string): string => (error instanceof UserFacingError ? error.message : fallbackMessage);

/**
 * Logs the full error on the server and responds with `message`, the route's own description of
 * what failed (e.g. "Error updating entry"). A `UserFacingError` adds its message and status.
 */
export const handleError = (res: Response, error: unknown, message: string): void => {
	console.error(error);

	if (error instanceof UserFacingError) {
		res.status(error.status).json({ message: `${message}: ${error.message}` });
		return;
	}
	res.status(500).json({ message });
};
