import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, readdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** Leaves room on a 500 MB volume for the state file. */
export const DEFAULT_PICTURE_LIMIT = 400 * 1024 * 1024;

const EXTENSIONS: Record<string, string> = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp" };
const NAME = /^\d{13}-[0-9a-f]{12}\.(jpg|png|webp)$/;

export type SaveResult = "saved" | "duplicate" | "full" | "unsupported";

/** Copies of one person's pictures, one folder per person under DATA_DIR/pictures. */
export class PictureStore {
  constructor(
    private readonly root: string,
    private readonly maxBytes = DEFAULT_PICTURE_LIMIT,
    private readonly now: () => number = Date.now,
  ) {}

  private folder(user: string): string {
    return join(this.root, user.replace(/[^a-z0-9]+/gi, "-"));
  }

  /** File names, newest first. */
  list(user: string): string[] {
    try {
      return readdirSync(this.folder(user))
        .filter((name) => NAME.test(name))
        .sort()
        .reverse();
    } catch {
      return [];
    }
  }

  save(user: string, bytes: Uint8Array, contentType: string): SaveResult {
    const extension = EXTENSIONS[contentType];
    if (!extension) return "unsupported";
    const hash = createHash("sha256").update(bytes).digest("hex").slice(0, 12);
    if (this.list(user).some((name) => name.includes(hash))) return "duplicate";
    if (this.usedBytes() + bytes.byteLength > this.maxBytes) return "full";
    mkdirSync(this.folder(user), { recursive: true });
    writeFileSync(join(this.folder(user), `${this.now()}-${hash}.${extension}`), bytes, { mode: 0o600 });
    return "saved";
  }

  read(user: string, name: string): Uint8Array | undefined {
    return this.list(user).includes(name) ? readFileSync(join(this.folder(user), name)) : undefined;
  }

  remove(user: string, name: string): boolean {
    if (!this.list(user).includes(name)) return false;
    unlinkSync(join(this.folder(user), name));
    return true;
  }

  private usedBytes(): number {
    try {
      return readdirSync(this.root, { recursive: true, encoding: "utf8" })
        .map((path) => statSync(join(this.root, path)))
        .reduce((total, entry) => total + (entry.isFile() ? entry.size : 0), 0);
    } catch {
      return 0;
    }
  }
}
