/**
 * Builds dist/standalone.html: the whole program in one file, no server needed.
 *
 * Browsers refuse module imports on a file:// page, so this inlines every module into
 * one script. It refuses to write the file if an import or an unexpected network
 * address survives. Images stay as files beside it.
 */

import { readFile, writeFile, mkdir, cp } from 'node:fs/promises';
import { dirname, join, relative, resolve, sep } from 'node:path';

/** Everything is resolved relative to the project root. */
const ROOT = resolve(import.meta.dirname, '..');

/** Where the finished file goes. */
const OUTPUT = join(ROOT, 'dist', 'standalone.html');

/** The module every other module is reached from. */
const ENTRY = join(ROOT, 'src', 'js', 'main.js');

/** Matches a static import of named bindings. */
const IMPORT_PATTERN = /^import\s+\{([^}]+)\}\s+from\s+'([^']+)';?\s*$/gm;

/** Matches an export on a declaration. */
const EXPORT_DECLARATION = /^export\s+(async\s+)?(function|const|let|class)\s+([A-Za-z0-9_$]+)/gm;

/**
 * Turns an absolute path into the short id used in the bundle.
 *
 * @param {string} absolutePath Path to a module.
 * @returns {string} A project relative id such as 'src/js/domain/money.js'.
 */
function moduleId(absolutePath) {
  return relative(ROOT, absolutePath).split(sep).join('/');
}

/**
 * Rewrites one module so it can live in the bundle.
 *
 * @param {string} source The module's source.
 * @param {string} absolutePath Where it came from, for resolving its imports.
 * @returns {{code: string, dependencies: string[]}} The rewritten source and what it needs.
 */
function transformModule(source, absolutePath) {
  const dependencies = [];
  const folder = dirname(absolutePath);

  const withImports = source.replace(IMPORT_PATTERN, (whole, bindings, specifier) => {
    const dependencyPath = resolve(folder, specifier);
    const id = moduleId(dependencyPath);
    dependencies.push(dependencyPath);
    return `const {${bindings}} = __require(${JSON.stringify(id)});`;
  });

  const exported = [];
  for (const match of withImports.matchAll(EXPORT_DECLARATION)) {
    exported.push(match[3]);
  }

  const withoutExportKeyword = withImports.replace(/^export\s+/gm, '');
  const exportBlock =
    exported.length > 0 ? `\n\nObject.assign(__exports, { ${exported.join(', ')} });\n` : '\n';

  return { code: withoutExportKeyword + exportBlock, dependencies };
}

/**
 * Walks the import graph from the entry module and collects every file it reaches.
 *
 * @param {string} entryPath Where to start.
 * @returns {Promise<Map<string, string>>} Module id to rewritten source, in the order
 *   they were discovered.
 */
async function collectModules(entryPath) {
  const modules = new Map();
  const queue = [entryPath];

  while (queue.length > 0) {
    const current = queue.shift();
    const id = moduleId(current);
    if (modules.has(id)) {
      continue;
    }
    const source = await readFile(current, 'utf8');
    const { code, dependencies } = transformModule(source, current);
    modules.set(id, code);
    queue.push(...dependencies);
  }
  return modules;
}

/**
 * Wraps the collected modules in a registry and starts the entry module.
 *
 * @param {Map<string, string>} modules Module id to rewritten source.
 * @param {string} entryId The module to run.
 * @returns {string} The bundled script.
 */
function buildScript(modules, entryId) {
  const registered = [...modules.entries()]
    .map(([id, code]) => {
      const banner = `/* ${'='.repeat(12)} ${id} ${'='.repeat(12)} */`;
      return `__modules[${JSON.stringify(id)}] = function (__exports, __require) {\n${banner}\n${code}};`;
    })
    .join('\n\n');

  return `(function () {
'use strict';

// Each module is registered as a function so it keeps its own scope. Several modules
// independently define helpers with the same names, and one shared scope would let
// them overwrite each other.
const __modules = {};
const __cache = {};

function __require(id) {
  if (__cache[id]) {
    return __cache[id];
  }
  const factory = __modules[id];
  if (!factory) {
    throw new Error('Module not found in bundle: ' + id);
  }
  const exports = {};
  // Cached before running so a circular import gets the partly filled object
  // rather than looping forever.
  __cache[id] = exports;
  factory(exports, __require);
  return exports;
}

${registered}

__require(${JSON.stringify(entryId)});
})();`;
}

/**
 * Rewrites stylesheet asset paths so they still resolve once the CSS is inlined.
 *
 * @param {string} css One stylesheet, as read off disk.
 * @returns {string} The same stylesheet with asset paths relative to the built file.
 */
function rebaseAssetUrls(css) {
  return css.split('../../assets/').join('assets/');
}

/** The one module allowed to make a network call. */
const NETWORK_MODULE = 'src/js/app/aiClient.js';

/** The one remote address the program may contact: the AI model's endpoint. */
const ALLOWED_REMOTE = ['https://openrouter.ai/api/v1/chat/completions'];

/**
 * Refuses to write a build that cannot work offline.
 *
 * Only app/aiClient.js may call fetch, and only to OpenRouter.
 *
 * @param {string} html The finished document.
 * @param {Map<string, string>} modules Module id to rewritten source.
 * @returns {string[]} Everything wrong with it.
 */
function findOfflineProblems(html, modules) {
  const problems = [];

  const leftoverImports = html.match(/^\s*import\s+.*from\s+'/gm);
  if (leftoverImports) {
    problems.push(`${leftoverImports.length} import statement(s) survived bundling`);
  }
  for (const [id, code] of modules) {
    if (id !== NETWORK_MODULE && /\bfetch\s*\(/.test(code)) {
      problems.push(`${id} calls fetch, and only ${NETWORK_MODULE} may use the network`);
    }
  }
  const remote = html.match(/https?:\/\/[^\s"'<>)`]+/g);
  if (remote) {
    const unique = [...new Set(remote)].filter(
      (url) => !url.startsWith('http://www.w3.org/') && !ALLOWED_REMOTE.includes(url)
    );
    if (unique.length > 0) {
      problems.push(`remote URL(s) found: ${unique.slice(0, 3).join(', ')}`);
    }
  }
  return problems;
}

/**
 * Builds the file.
 *
 * @returns {Promise<void>} Resolves once dist/standalone.html is written.
 */
async function build() {
  const html = await readFile(join(ROOT, 'index.html'), 'utf8');

  /*
   * Inline every stylesheet the page links to, in the order it links to them, keeping
   * each one under the media it was linked with.
   *
   * print.css is the reason this matters. It hides the header, the footer and every
   * button, which is right for a printed receipt and catastrophic on screen. Dropping
   * media="print" while bundling applied those rules to the offline build, so the one
   * copy that actually gets presented had no navigation and no buttons.
   */
  const links = [...html.matchAll(/<link rel="stylesheet"([^>]*)>/g)].map((match) => ({
    href: /href="([^"]+)"/.exec(match[1])?.[1],
    media: /media="([^"]+)"/.exec(match[1])?.[1] ?? null,
  }));
  const stylesheetPaths = links.map((link) => link.href);

  const styles = [];
  const printStyles = [];
  for (const link of links) {
    const css = rebaseAssetUrls(await readFile(join(ROOT, link.href), 'utf8'));
    const block = `/* ${link.href} */\n${css}`;
    if (link.media === 'print') {
      printStyles.push(block);
    } else {
      styles.push(block);
    }
  }

  const modules = await collectModules(ENTRY);
  const script = buildScript(modules, moduleId(ENTRY));

  /*
   * The styles and the script go in through functions, not strings. A replacement
   * string treats $$, $&, and $' as instructions rather than text, and the code is
   * full of dollar signs: formatUSD builds every price with `$${dollars}`, which a
   * string replacement quietly turned into `${dollars}`. Every price in the offline
   * build lost its dollar sign while the development copy kept it. A function's
   * return value is inserted exactly as it is.
   */
  const styleBlock =
    `  <style>\n${styles.join('\n')}\n  </style>\n` +
    `  <style media="print">\n${printStyles.join('\n')}\n  </style>\n  </head>`;
  const scriptBlock = `<script>\n${script}\n</script>`;

  const built = html
    .replace(/\s*<link rel="stylesheet"[^>]*>/g, '')
    .replace('</head>', () => styleBlock)
    .replace(/<script type="module" src="[^"]+"><\/script>/, () => scriptBlock)
    .replace(
      '<title>House of Pies Ordering</title>',
      '<title>House of Pies Ordering (offline build)</title>'
    );

  const problems = findOfflineProblems(built, modules);
  if (!built.includes(scriptBlock) || !built.includes(styleBlock)) {
    problems.push('the script or styles changed on the way into the page');
  }
  if (problems.length > 0) {
    console.error('Build refused. This file would not work offline:');
    for (const problem of problems) {
      console.error(`  - ${problem}`);
    }
    process.exit(1);
  }

  await mkdir(dirname(OUTPUT), { recursive: true });
  await writeFile(OUTPUT, built, 'utf8');

  // Photographs and the home page film travel beside the file rather than inside it.
  // Both load fine from a file:// page, unlike modules, and inlining them as base64
  // would make the document many times larger for nothing. The dist folder is what
  // gets copied onto the presenting laptop, so the assets have to be in it.
  await cp(join(ROOT, 'assets'), join(ROOT, 'dist', 'assets'), { recursive: true });

  const sizeKb = Math.round(Buffer.byteLength(built, 'utf8') / 1024);
  console.log(`Built dist/standalone.html`);
  console.log(`  ${modules.size} modules, ${stylesheetPaths.length} stylesheets, ${sizeKb} KB`);
  console.log(`  no imports; one network call, the AI assistant, which falls back offline`);
  console.log(`  images load from assets/img next to the file, so keep them together`);
}

build();
