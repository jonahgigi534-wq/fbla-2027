/**
 * Tests for the Menu highlights tiles on the home screen.
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { MENU_HIGHLIGHTS } from '../src/js/data/menuHighlights.js';
import { SECTIONS, findCategory } from '../src/js/data/menu.js';

/** The project folder, which every photo path is written from. */
const ROOT = fileURLToPath(new URL('..', import.meta.url));

test('the grid has the eight tiles its layout is drawn for', () => {
  assert.equal(MENU_HIGHLIGHTS.length, 8);
});

test('every tile opens a real section or category of the menu', () => {
  for (const highlight of MENU_HIGHLIGHTS) {
    const isSection = SECTIONS.some((section) => section.id === highlight.menuId);
    assert.ok(
      isSection || findCategory(highlight.menuId),
      `${highlight.title} points at ${highlight.menuId}, which is not on the menu`
    );
  }
});

test('every tile photo is a file that exists', () => {
  for (const highlight of MENU_HIGHLIGHTS) {
    assert.ok(existsSync(ROOT + highlight.photo), `${highlight.photo} is missing`);
  }
});

test('no part of the menu gets two tiles', () => {
  const ids = MENU_HIGHLIGHTS.map((highlight) => highlight.menuId);
  assert.equal(new Set(ids).size, ids.length);
});
