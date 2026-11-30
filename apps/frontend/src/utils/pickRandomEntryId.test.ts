import { describe, expect, it } from "vitest";
import { asEntryId } from "@animulog/shared";
import { pickRandomEntryId } from "./pickRandomEntryId";

describe("pickRandomEntryId", () => {
	const firstEntryId = asEntryId("first");
	const secondEntryId = asEntryId("second");
	const thirdEntryId = asEntryId("third");

	it("returns null for an empty list", () => {
		expect(pickRandomEntryId([])).toBeNull();
	});

	it("picks by the random number", () => {
		const entryIds = [firstEntryId, secondEntryId, thirdEntryId];
		expect(pickRandomEntryId(entryIds, null, () => 0)).toBe(firstEntryId);
		expect(pickRandomEntryId(entryIds, null, () => 0.5)).toBe(secondEntryId);
		expect(pickRandomEntryId(entryIds, null, () => 0.999)).toBe(thirdEntryId);
	});

	it("never picks the excluded entry when there's another choice", () => {
		const entryIds = [firstEntryId, secondEntryId];
		expect(pickRandomEntryId(entryIds, firstEntryId, () => 0)).toBe(secondEntryId);
		expect(pickRandomEntryId(entryIds, firstEntryId, () => 0.999)).toBe(secondEntryId);
	});

	it("picks the excluded entry when it's the only one", () => {
		expect(pickRandomEntryId([firstEntryId], firstEntryId)).toBe(firstEntryId);
	});
});
