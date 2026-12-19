/**
 * The searchable help center.
 */

import { el, emptyState, render } from '../dom.js';
import { openAssistant } from '../components/assistant.js';
import { HELP_ARTICLES } from '../../data/helpArticles.js';
import { matchHelpArticles } from '../../domain/search.js';

/** What the article search is filtered to. */
const view = { query: '' };

/**
 * Builds the search box and the button that opens the assistant.
 *
 * @param {Function} onSearch Called after the search text changes.
 * @returns {HTMLElement} The controls row.
 */
function helpControls(onSearch) {
  const searchField = el('input', {
    class: 'field__control',
    id: 'help-search',
    type: 'search',
    placeholder: 'Search for cancel, allergy, budget, catering',
    value: view.query,
    'data-focus-key': 'help-search',
    onInput: (event) => {
      view.query = event.target.value;
      onSearch();
    },
  });

  return el('div', { class: 'menu-controls' }, [
    el('div', { class: 'menu-controls__search' }, [
      el('label', { class: 'field__label', for: 'help-search', text: 'Search the guides' }),
      searchField,
    ]),
    el('div', { class: 'help-ask' }, [
      el('p', { class: 'field__hint', text: 'Would you rather just ask?' }),
      el(
        'button',
        { class: 'button button--secondary', type: 'button', onClick: openAssistant },
        'Open the Pie Assistant'
      ),
    ]),
  ]);
}

/**
 * Builds one article: its title, and its body opened beneath it.
 *
 * @param {object} article An article from data/helpArticles.js.
 * @returns {HTMLElement} The article.
 */
function articleView(article) {
  return el('details', { class: 'help-article' }, [
    el('summary', { class: 'help-article__title', text: article.title }),
    ...article.body
      .split('\n')
      .map((paragraph) => el('p', { class: 'help-article__body', text: paragraph })),
  ]);
}

/**
 * Builds the articles, grouped under their headings, or a message when none match.
 *
 * @param {object[]} matches Articles to show.
 * @returns {HTMLElement} The list.
 */
function articleList(matches) {
  if (matches.length === 0) {
    return emptyState({
      title: 'No guide matches that',
      body: 'Try one word, like cancel or catering, or ask the Pie Assistant in your own words.',
      action: { label: 'Open the Pie Assistant', onClick: openAssistant },
    });
  }
  const groups = [...new Set(matches.map((article) => article.group))];
  return el(
    'div',
    { class: 'stack' },
    groups.map((group) =>
      el('section', { class: 'section' }, [
        el('div', { class: 'section__head' }, [el('h2', { text: group })]),
        el(
          'div',
          { class: 'help-list' },
          matches.filter((article) => article.group === group).map(articleView)
        ),
      ])
    )
  );
}

/**
 * Renders the searchable guides.
 *
 * Typing redraws only the list under the search box. Redrawing the box as well would
 * move the cursor to the end of whatever was typed.
 *
 * @param {HTMLElement} container The main element to render into.
 * @returns {void}
 */
export function renderHelp(container) {
  const results = el('div', {});

  /**
   * Redraws the articles that match the current search.
   *
   * @returns {void}
   */
  function showMatches() {
    render(results, [articleList(matchHelpArticles(HELP_ARTICLES, view.query))]);
  }

  render(container, [
    el('div', { class: 'page-head' }, [
      el('h1', { text: 'Help center' }),
      el('p', {
        class: 'page-head__lede',
        text: 'Short guides to ordering, the Pie Assistant, and the staff area.',
      }),
    ]),
    helpControls(showMatches),
    results,
  ]);
  showMatches();
}
