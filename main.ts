// Node 22 entry point. Resolve source assets relative to this module.
import {
  closeSync, cpSync, existsSync, lstatSync, mkdirSync, openSync,
  readdirSync, readSync, writeFileSync, type Dirent,
} from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  buildDossier, DossierError, INDEX_HTML_MAX_BYTES, type DossierCaps,
} from './vendor/makefun-game.ts';

// Seven entries outside the game tree cover two folders, four images and the dossier.
const caps = {
  text_max_bytes: 163840,
  screenshots: { max: 4, max_bytes: 262144 },
  game_max_files: 993,
  game_max_bytes: 50331648,
  game_path_max_bytes: 1000,
} satisfies DossierCaps;

function copyAssets(output: string) {
  const source = fileURLToPath(new URL('.', import.meta.url));
  mkdirSync(output, { recursive: true });
  cpSync(join(source, 'game'), join(output, 'game'), { recursive: true });
  const images = join(source, 'screenshots');
  const target = join(output, 'screenshots');
  mkdirSync(target, { recursive: true });
  if (existsSync(images)) cpSync(images, target, { recursive: true });
}

// Only run diagnostics on refusal. The vendor library remains the authority.
function listing(path: string, label: string, errors: string[]): Dirent[] {
  try {
    if (lstatSync(path).isDirectory()) return readdirSync(path, { withFileTypes: true });
    errors.push('dossier: ' + label + ' is not a directory');
  } catch {
    errors.push('dossier: ' + label + ' is missing or cannot be read');
  }
  return [];
}

function number(value: number) {
  return value.toLocaleString('en-US');
}

function excess(label: string, value: number, limit: number) {
  return `dossier cap: ${label} ${number(value)} (max ${number(limit)})`;
}

function largest(values: Map<string, number>) {
  return [...values].sort((a, b) => b[1] - a[1]).slice(0, 3)
    .map(([path, size]) => `game/${path} (${number(size)})`).join(', ');
}

function inspectGame(root: string, errors: string[]) {
  const pending = [''];
  const descendants = new Map<string, number>();
  const files = new Map<string, number>();
  let entries = 0;
  let totalBytes = 0;
  let longPaths = 0;
  let indexDirectory = false;

  while (pending.length) {
    const folder = pending.pop()!;
    const prefix = folder ? folder + '/' : '';
    for (const entry of listing(join(root, folder), 'game/' + prefix, errors)) {
      // Dossier paths always use forward slashes, even on Windows.
      const path = prefix + entry.name;
      const length = Buffer.byteLength(path);
      if (length > caps.game_path_max_bytes && ++longPaths <= 5) {
        errors.push(excess('game/' + path + ' path bytes', length, caps.game_path_max_bytes));
      }
      entries++;
      if (folder) {
        const top = folder.split('/')[0]!;
        descendants.set(top, (descendants.get(top) ?? 0) + 1);
      }
      if (entry.isDirectory()) {
        if (path === 'index.html') indexDirectory = true;
        pending.push(path);
      } else if (entry.isFile()) {
        const bytes = lstatSync(join(root, path)).size;
        files.set(path, bytes);
        totalBytes += bytes;
      } else {
        errors.push('dossier: game/' + path + ' is a symbolic link or special file');
      }
    }
  }
  if (longPaths > 5) errors.push(`dossier cap: ${number(longPaths - 5)} more paths exceed the byte limit`);
  if (entries > caps.game_max_files) {
    const detail = descendants.size ? '. Most entries under ' + largest(descendants) : '';
    errors.push(excess('game/ entries', entries, caps.game_max_files) + detail);
  }
  if (totalBytes > caps.game_max_bytes) {
    errors.push(excess('game/ bytes', totalBytes, caps.game_max_bytes) + '. Largest files in bytes: ' + largest(files));
  }
  const page = files.get('index.html');
  if (indexDirectory) errors.push('dossier: game/index.html is a directory');
  else if (page === undefined) errors.push('dossier: game/index.html is missing');
  else if (page > INDEX_HTML_MAX_BYTES) errors.push(excess('game/index.html bytes', page, INDEX_HTML_MAX_BYTES));
}

function isImage(path: string) {
  const header = Buffer.alloc(8);
  const fd = openSync(path, 'r');
  try {
    readSync(fd, header, 0, header.length, 0);
  } finally {
    closeSync(fd);
  }
  const hex = header.toString('hex');
  return hex === '89504e470d0a1a0a' || hex.startsWith('ffd8ff');
}

function inspectImages(folder: string, errors: string[]) {
  const names = listing(folder, 'screenshots/', errors)
    .filter(entry => entry.isFile() && !entry.name.startsWith('.'))
    .map(entry => entry.name).sort();
  const { max, max_bytes } = caps.screenshots;
  if (!names.length) errors.push('dossier: screenshots/ holds no image. The first image by name is the cover.');
  if (names.length > max) errors.push(excess('screenshots/ files', names.length, max) + ': ' + names.join(', '));
  for (const name of names) {
    const path = join(folder, name);
    const label = 'screenshots/' + name;
    if (!/^[A-Za-z0-9_][A-Za-z0-9._-]{0,127}$/.test(name)) {
      errors.push(`dossier: ${label} must use 1–128 letters, digits, dots, underscores or hyphens and start with a letter, digit or underscore`);
    }
    const bytes = lstatSync(path).size;
    if (bytes > max_bytes) errors.push(excess(label + ' bytes', bytes, max_bytes));
    if (!isImage(path)) errors.push('dossier: ' + label + ' is neither a PNG nor a JPEG');
  }
}

function reportRefusal(output: string, error: DossierError) {
  const errors: string[] = [];
  for (const [folder, inspect] of [['game', inspectGame], ['screenshots', inspectImages]] as const) {
    try {
      inspect(join(output, folder), errors);
    } catch {
      // A disappearing file should not hide the other folder's diagnostics.
      errors.push('dossier: could not finish inspecting ' + folder + '/');
    }
  }
  if (!errors.length) return 'main.ts: no dossier.json written: ' + error.message;
  return [
    `main.ts: no dossier.json written: buildDossier refuses this entry (${errors.length} reason${errors.length === 1 ? '' : 's'}):`,
    ...errors.map(message => '  ' + message),
    `(buildDossier stopped at the first it met: ${error.message})`,
  ].join('\n');
}

function main(output: string) {
  copyAssets(output);
  try {
    writeFileSync(join(output, 'dossier.json'), buildDossier(output, caps));
  } catch (error) {
    if (!(error instanceof DossierError)) throw error;
    console.error(reportRefusal(output, error));
    process.exitCode = 1;
  }
}

main(process.argv[2] ?? process.env.MAKEFUN_OUTPUT_DIR ?? '/output');
