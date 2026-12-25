import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { PictureStore } from "../src/core/pictures.js";

const dirs: string[] = [];
const folder = () => {
  const dir = mkdtempSync(join(tmpdir(), "pictures-"));
  dirs.push(dir);
  return dir;
};
afterEach(() => dirs.splice(0).forEach((dir) => rmSync(dir, { recursive: true, force: true })));

describe("PictureStore", () => {
  it("saves, lists newest first, reads and deletes one person's pictures", () => {
    let time = 1_700_000_000_000;
    const store = new PictureStore(folder(), 100, () => time++);
    expect(store.save("tg:1", new Uint8Array([1]), "image/jpeg")).toBe("saved");
    expect(store.save("tg:1", new Uint8Array([2]), "image/png")).toBe("saved");
    expect(store.save("tg:1", new Uint8Array([1]), "image/jpeg")).toBe("duplicate");
    const [newest, oldest] = store.list("tg:1");
    expect(newest).toMatch(/\.png$/);
    expect(store.read("tg:1", oldest!)).toEqual(Buffer.from([1]));
    expect(store.list("tg:2")).toEqual([]);
    expect(store.read("tg:2", oldest!)).toBeUndefined();
    expect(store.remove("tg:1", "../state.json")).toBe(false);
    expect(store.remove("tg:1", oldest!)).toBe(true);
    expect(store.list("tg:1")).toEqual([newest]);
  });

  it("refuses when full or not a picture", () => {
    const store = new PictureStore(folder(), 2);
    expect(store.save("tg:1", new Uint8Array([1, 2, 3]), "image/jpeg")).toBe("full");
    expect(store.save("tg:1", new Uint8Array([1]), "video/mp4")).toBe("unsupported");
  });
});
