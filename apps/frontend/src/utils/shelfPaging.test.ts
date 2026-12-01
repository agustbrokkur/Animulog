import { describe, expect, it } from "vitest";
import { asEntryId, type EntryId } from "@animulog/shared";
import { nextOffset, shelfOrder, shelfRow, shuffleIds } from "./shelfPaging";

const ids = (...names: string[]): EntryId[] => names.map((name) => asEntryId(`ent_${name}`));

describe("shelf paging", () => {
	it("shuffles every id exactly once", () => {
		const entryIds = ids("A", "B", "C", "D", "E");
		const shuffled = shuffleIds(entryIds, () => 0);
		expect([...shuffled].sort()).toEqual([...entryIds].sort());
		expect(shuffled).not.toEqual(entryIds);
	});

	it("keeps a shuffled order in step with the shelf's entries", () => {
		const position = { mode: "random" as const, shuffledIds: ids("C", "A", "B"), offset: 0 };
		expect(shelfOrder(ids("A", "B", "D"), position)).toEqual(ids("A", "B", "D"));
		expect(shelfOrder(ids("A", "B", "C", "D"), position)).toEqual(ids("C", "A", "B", "D"));
		expect(shelfOrder(ids("A", "B"), { mode: "top", shuffledIds: [], offset: 0 })).toEqual(ids("A", "B"));
	});

	it("shows a row from the offset, wrapping round, and Next moves a row on until it starts over", () => {
		const order = ids("A", "B", "C", "D", "E");
		expect(shelfRow(order, 0, 2)).toEqual(ids("A", "B"));
		expect(shelfRow(order, 4, 2)).toEqual(ids("E", "A"));
		expect(shelfRow(order, 0, 8)).toEqual(order);
		expect(nextOffset(0, 2, 5)).toBe(2);
		expect(nextOffset(4, 2, 5)).toBe(0);
		expect(nextOffset(0, 8, 5)).toBe(0);
	});
});
