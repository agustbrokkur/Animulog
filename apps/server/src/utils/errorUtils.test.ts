import type { Response } from "express";
import { afterEach, describe, expect, it, vi } from "vitest";
import { UserFacingError, handleError, userFacingMessage } from "./errorUtils.ts";

/** Just enough of an Express response to see what handleError sends. */
const makeRecordingResponse = () => {
	const sent: { status?: number; body?: unknown } = {};
	const response = {
		status(statusCode: number) {
			sent.status = statusCode;
			return response;
		},
		json(body: unknown) {
			sent.body = body;
			return response;
		},
	};
	return { response: response as unknown as Response, sent };
};

afterEach(() => {
	vi.restoreAllMocks();
});

describe("handleError (B14)", () => {
	it("sends only the route's message for an internal error, and logs the full error", () => {
		const consoleErrorSpy = vi.spyOn(console, "error").mockImplementation(() => {});
		const fileSystemError = new Error("ENOENT: no such file or directory, open 'D:\\Backlogs\\Animulog\\apps\\server\\src\\database\\animu.json'");
		const { response, sent } = makeRecordingResponse();

		handleError(response, fileSystemError, "Error updating entry");

		expect(sent).toEqual({ status: 500, body: { message: "Error updating entry" } });
		expect(consoleErrorSpy).toHaveBeenCalledWith(fileSystemError);
	});

	it("adds a UserFacingError's message and uses its status", () => {
		vi.spyOn(console, "error").mockImplementation(() => {});
		const { response, sent } = makeRecordingResponse();

		handleError(response, new UserFacingError('Backup "x" not found', 404), "Error restoring backup");

		expect(sent).toEqual({ status: 404, body: { message: 'Error restoring backup: Backup "x" not found' } });
	});
});

describe("userFacingMessage", () => {
	it("only passes through messages written for the user", () => {
		expect(userFacingMessage(new UserFacingError("AniList request failed with status 429", 502), "Unexpected error")).toBe("AniList request failed with status 429");
		expect(userFacingMessage(new Error("EPERM: operation not permitted, rename 'D:\\animu.json.tmp'"), "Unexpected error")).toBe("Unexpected error");
		expect(userFacingMessage("not even an Error", "Unexpected error")).toBe("Unexpected error");
	});
});
