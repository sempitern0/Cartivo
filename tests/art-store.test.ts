import { test } from "node:test";
import assert from "node:assert/strict";
import {
  pruneArt,
  type ArtDirectory,
} from "../packages/storage/src/art-store.ts";

/** Folders by hash; removing one forgets it. */
function fakeArt(names: string[]): ArtDirectory & { names: Set<string> } {
  const set = new Set(names);
  return {
    names: set,
    async *entries() {
      for (const name of set)
        yield [name, { kind: "directory" } as FileSystemHandle];
    },
    async removeEntry(name: string) {
      set.delete(name);
    },
    async getDirectoryHandle() {
      throw Error("not used");
    },
  };
}

test("images of games that left the catalogue are pruned", async () => {
  const kept = "a".repeat(64);
  const gone = "b".repeat(64);
  const dir = fakeArt([kept, gone, "basura"]);
  assert.equal(await pruneArt(new Set([kept]), dir), 2);
  assert.deepEqual([...dir.names], [kept]);
});
