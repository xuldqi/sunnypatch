// Sunnypatch — submission packer (program/v1).
// Copies game/ and screenshots/ into the output directory and asks the
// make.fun vendor helper to write dossier.json. If the entry is refused,
// every reason is listed before giving up.
import { cp, mkdir, readdir, lstat, readFile, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier,
  DOSSIER_MAX_BYTES,
  DOSSIER_MAX_IMAGES,
  DossierError,
  GAME_PATH_MAX_BYTES,
  INDEX_HTML_MAX_BYTES,
} from './vendor/makefun-game.ts';
import type { DossierCaps } from './vendor/makefun-game.ts';

const PROJECT_ROOT = path.dirname(fileURLToPath(import.meta.url));
const TEXT_MAX_BYTES = 163840;
const SCREENSHOT_MAX_BYTES = 262144;
const GAME_MAX_FILES = 993;
const GAME_MAX_BYTES = 50331648;

const caps: DossierCaps = {
  text_max_bytes: TEXT_MAX_BYTES,
  screenshots_max_images: DOSSIER_MAX_IMAGES,
  screenshots_max_bytes: SCREENSHOT_MAX_BYTES,
  game_max_files: GAME_MAX_FILES,
  game_max_bytes: GAME_MAX_BYTES,
  game_path_max_bytes: GAME_PATH_MAX_BYTES,
};

async function pathExists(p: string): Promise<boolean> {
  try {
    await stat(p);
    return true;
  } catch {
    return false;
  }
}

type Entry = { rel: string; abs: string; size: number; isDir: boolean; isSymlink: boolean; isFile: boolean };

async function walk(dir: string, base: string): Promise<Entry[]> {
  const out: Entry[] = [];
  const names = await readdir(dir);
  for (const name of names) {
    const abs = path.join(dir, name);
    const rel = path.relative(base, abs);
    const info = await lstat(abs);
    out.push({
      rel,
      abs,
      size: info.size,
      isDir: info.isDirectory(),
      isSymlink: info.isSymbolicLink(),
      isFile: info.isFile(),
    });
    if (info.isDirectory() && !info.isSymbolicLink()) {
      out.push(...(await walk(abs, base)));
    }
  }
  return out;
}

const PNG_MAGIC = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
const JPEG_MAGIC = Buffer.from([0xff, 0xd8, 0xff]);

function badImageName(name: string): boolean {
  return (
    name.length < 1 ||
    name.length > 128 ||
    name.startsWith('.') ||
    name.startsWith('-') ||
    !/^[A-Za-z0-9._-]+$/.test(name)
  );
}

// Same checks the vendor helper applies, run over the whole entry so a
// refusal can list every reason instead of stopping at the first.
async function collectReasons(outDir: string): Promise<string[]> {
  const reasons: string[] = [];
  const gameDir = path.join(outDir, 'game');
  const shotDir = path.join(outDir, 'screenshots');

  if (!(await pathExists(gameDir))) {
    reasons.push('game/ is missing');
    return reasons;
  }
  const entries = await walk(gameDir, gameDir);
  if (entries.length > GAME_MAX_FILES) {
    const topCounts = new Map<string, number>();
    for (const e of entries) {
      const top = e.rel.split(path.sep)[0];
      topCounts.set(top, (topCounts.get(top) ?? 0) + 1);
    }
    const top3 = [...topCounts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 3);
    reasons.push(
      `game/ has ${entries.length} entries, over the limit of ${GAME_MAX_FILES} (largest top-level entries: ${top3
        .map(([name, n]) => `${name} (${n})`)
        .join(', ')})`,
    );
  }
  const files = entries.filter((e) => e.isFile);
  const totalBytes = files.reduce((sum, f) => sum + f.size, 0);
  if (totalBytes > GAME_MAX_BYTES) {
    const biggest = [...files].sort((a, b) => b.size - a.size).slice(0, 3);
    reasons.push(
      `game/ totals ${totalBytes} bytes, over the limit of ${GAME_MAX_BYTES} (largest files: ${biggest
        .map((f) => `${f.rel} (${f.size} bytes)`)
        .join(', ')})`,
    );
  }
  const longPaths = entries.filter((e) => Buffer.byteLength(e.rel) > GAME_PATH_MAX_BYTES);
  if (longPaths.length > 0) {
    const shown = longPaths.slice(0, 5).map((e) => e.rel);
    const rest = longPaths.length - shown.length;
    reasons.push(
      `${longPaths.length} game path(s) over ${GAME_PATH_MAX_BYTES} bytes: ${shown.join(', ')}${rest > 0 ? ` (and ${rest} more)` : ''}`,
    );
  }
  for (const e of entries) {
    if (e.isSymlink) reasons.push(`game/${e.rel} is a symbolic link`);
    else if (!e.isFile && !e.isDir) reasons.push(`game/${e.rel} is not a regular file or directory`);
  }
  const indexPath = path.join(gameDir, 'index.html');
  const indexInfo = await stat(indexPath).catch(() => null);
  if (!indexInfo) {
    reasons.push('game/index.html is missing');
  } else if (indexInfo.isDirectory()) {
    reasons.push('game/index.html is a directory');
  } else if (indexInfo.size > INDEX_HTML_MAX_BYTES) {
    reasons.push(`game/index.html is ${indexInfo.size} bytes, over the limit of ${INDEX_HTML_MAX_BYTES}`);
  }

  if (!(await pathExists(shotDir))) {
    reasons.push('screenshots/ is missing');
    return reasons;
  }
  const shotNames = (await readdir(shotDir)).filter((n) => !n.startsWith('.'));
  const shotFiles: { name: string; abs: string; size: number }[] = [];
  for (const name of shotNames) {
    const abs = path.join(shotDir, name);
    const info = await stat(abs).catch(() => null);
    if (info && info.isFile()) shotFiles.push({ name, abs, size: info.size });
  }
  if (shotFiles.length === 0) {
    reasons.push('screenshots/ has no images');
    return reasons;
  }
  if (shotFiles.length > DOSSIER_MAX_IMAGES) {
    reasons.push(`screenshots/ has ${shotFiles.length} images, over the limit of ${DOSSIER_MAX_IMAGES}`);
  }
  for (const f of shotFiles) {
    if (badImageName(f.name)) {
      reasons.push(`screenshot name ${f.name} is not allowed (letters, digits, . _ -, 1-128 chars, must not start with . or -)`);
    }
    if (f.size > SCREENSHOT_MAX_BYTES) {
      reasons.push(`screenshot ${f.name} is ${f.size} bytes, over the limit of ${SCREENSHOT_MAX_BYTES}`);
    }
    const head = await readFile(f.abs).then((b) => b.subarray(0, 8));
    const isPng = head.subarray(0, 8).equals(PNG_MAGIC);
    const isJpeg = head.subarray(0, 3).equals(JPEG_MAGIC);
    if (!isPng && !isJpeg) {
      reasons.push(`screenshot ${f.name} is neither PNG nor JPEG (first bytes are not a PNG or JPEG magic number)`);
    }
  }
  return reasons;
}

async function main(): Promise<void> {
  const outDir = path.resolve(process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
  await mkdir(outDir, { recursive: true });
  await cp(path.join(PROJECT_ROOT, 'game'), path.join(outDir, 'game'), { recursive: true });
  await mkdir(path.join(outDir, 'screenshots'), { recursive: true });
  const localShots = path.join(PROJECT_ROOT, 'screenshots');
  if (await pathExists(localShots)) {
    await cp(localShots, path.join(outDir, 'screenshots'), { recursive: true });
  }

  try {
    const dossier = await buildDossier(outDir, caps);
    const dossierPath = path.join(outDir, 'dossier.json');
    await writeFile(dossierPath, dossier);
    const info = await stat(dossierPath).catch(() => null);
    if (info && info.size > DOSSIER_MAX_BYTES) {
      console.error(`main.ts: dossier.json is ${info.size} bytes, over the limit of ${DOSSIER_MAX_BYTES}`);
      process.exit(1);
    }
    const parsed = JSON.parse(Buffer.from(dossier).toString('utf8')) as Record<string, unknown>;
    console.log(`main.ts: dossier.json written to ${dossierPath} (keys: ${Object.keys(parsed).join(', ')})`);
  } catch (err) {
    if (err instanceof DossierError) {
      const reasons = await collectReasons(outDir);
      console.error(`main.ts: no dossier.json written: buildDossier refuses this entry (${reasons.length} reasons):`);
      for (const r of reasons) console.error(`  ${r}`);
      console.error(`buildDossier stopped at the first it met: ${err.message}`);
      process.exit(1);
    }
    throw err;
  }
}

await main();
