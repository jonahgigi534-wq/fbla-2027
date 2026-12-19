/**
 * Checks that the four layers stay in their lanes and that files stay readable.
 *
 * Imports point one way: domain uses nothing but itself, data may use domain, app may
 * use data and domain, and only ui may use all three. No file passes 400 lines, and
 * functions stay under 80 lines in logic or 130 in ui.
 */

import { readdir, readFile } from 'node:fs/promises';
import { join, relative, sep } from 'node:path';

/** Everything is resolved from the project root. */
const ROOT = join(import.meta.dirname, '..');

/** What each layer may not import, and what would go wrong if it did. */
const FORBIDDEN_IMPORTS = [
  {
    layer: 'src/js/domain/',
    banned: ['/ui/', '/app/', '/data/'],
    reason: 'the logic would stop being testable on its own',
  },
  {
    layer: 'src/js/data/',
    banned: ['/ui/', '/app/'],
    reason: 'the menu and the other facts would depend on the screens',
  },
  {
    layer: 'src/js/app/',
    banned: ['/ui/'],
    reason: 'saved state would depend on how it is drawn',
  },
];

/** Longest a logic or screen file may be before it should be split. */
const MAX_LINES = 400;

/** Folders whose length is set by how much data they hold, not how complex they are. */
const LENGTH_EXEMPT = ['src/js/data/'];

/** Longest a function that decides something may be. */
const MAX_LOGIC_FUNCTION_LINES = 80;

/** Longest a function that only builds elements may be. */
const MAX_VIEW_FUNCTION_LINES = 130;

/**
 * Finds functions that have grown past the ceiling for their layer.
 *
 * @param {string} source The file's source.
 * @param {number} ceiling Longest a function in this file may be.
 * @returns {Array<{name: string, line: number, length: number}>} Everything too long.
 */
function findLongFunctions(source, ceiling) {
  const lines = source.split('\n').map((line) => line.replace(/\r$/, ''));
  const tooLong = [];

  for (let index = 0; index < lines.length; index += 1) {
    const declaration = lines[index].match(
      /^(\s*)(?:export\s+)?(?:async\s+)?function\s+([A-Za-z0-9_$]+)/
    );
    if (!declaration) {
      continue;
    }
    const [, indent, name] = declaration;
    const closer = `${indent}}`;
    let end = index + 1;
    while (end < lines.length && lines[end] !== closer) {
      end += 1;
    }
    const length = end - index + 1;
    if (length > ceiling) {
      tooLong.push({ name, line: index + 1, length });
    }
  }
  return tooLong;
}

/**
 * Lists every JavaScript file under a folder.
 *
 * @param {string} folder Absolute path to search.
 * @returns {Promise<string[]>} Absolute paths.
 */
async function listJsFiles(folder) {
  const entries = await readdir(folder, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const full = join(folder, entry.name);
    if (entry.isDirectory()) {
      files.push(...(await listJsFiles(full)));
    } else if (entry.name.endsWith('.js')) {
      files.push(full);
    }
  }
  return files;
}

/**
 * Turns an absolute path into a project relative id with forward slashes.
 *
 * @param {string} absolutePath Any path under the project.
 * @returns {string} A path such as 'src/js/domain/money.js'.
 */
function toId(absolutePath) {
  return relative(ROOT, absolutePath).split(sep).join('/');
}

/**
 * Runs every check over the source tree.
 *
 * @returns {Promise<void>} Exits non zero when anything is wrong.
 */
async function check() {
  const files = await listJsFiles(join(ROOT, 'src', 'js'));
  const problems = [];

  for (const file of files) {
    const id = toId(file);
    const source = await readFile(file, 'utf8');

    const rule = FORBIDDEN_IMPORTS.find((candidate) => id.startsWith(candidate.layer));
    for (const match of rule ? source.matchAll(/from\s+'([^']+)'/g) : []) {
      const specifier = match[1];
      if (rule.banned.some((folder) => specifier.includes(folder))) {
        problems.push(`${id} imports ${specifier}, which breaks the layers: ${rule.reason}.`);
      }
    }

    const isView = id.startsWith('src/js/ui/');
    const ceiling = isView ? MAX_VIEW_FUNCTION_LINES : MAX_LOGIC_FUNCTION_LINES;
    for (const long of findLongFunctions(source, ceiling)) {
      problems.push(
        `${id}:${long.line} ${long.name}() is ${long.length} lines, over the ${ceiling} line ceiling for ${isView ? 'a view builder' : 'logic'}. Split it.`
      );
    }

    // A file ends with a newline, which split counts as one more, empty, line.
    const lineCount = source.trimEnd().split('\n').length;
    const isExempt = LENGTH_EXEMPT.some((folder) => id.startsWith(folder));
    if (!isExempt && lineCount > MAX_LINES) {
      problems.push(`${id} is ${lineCount} lines, over the ${MAX_LINES} line ceiling. Split it.`);
    }
  }

  if (problems.length > 0) {
    console.error('Structure check failed:\n');
    for (const problem of problems) {
      console.error(`  - ${problem}`);
    }
    process.exit(1);
  }

  console.log(
    `Structure check passed: ${files.length} files, layers respected, no file over ${MAX_LINES} lines, no function over its ceiling.`
  );
}

check();
