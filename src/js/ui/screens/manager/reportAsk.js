/**
 * The assistant on the reports screen. It opens by summing up what the page shows, then
 * answers questions about it.
 *
 * With a key saved it answers through Llama 3.3, and otherwise, or when that fails, from
 * this device. An answer about other dates or another restaurant comes with a button that
 * sets the report to match.
 */

import { el, render } from '../../dom.js';
import { AI_MODEL_LABEL, describeFailure, hasApiKey } from '../../../app/aiClient.js';
import { answerReportQuestion, summaryAnswer } from '../../../app/reportAnswers.js';
import { asText, askAboutReport, withTurn } from '../../../app/reportConversation.js';
import { navigate } from '../../../app/router.js';
import { getState } from '../../../app/store.js';
import { REPORT_SUGGESTIONS } from '../../../data/reportWords.js';
import { daysAgo } from '../../../domain/localDates.js';
import { reportOptions } from './reportView.js';

/** The settings an answer can change on the page. */
const SETTINGS = ['startDate', 'endDate', 'locationId', 'orderTypeId', 'metric', 'groupBy'];

/**
 * Whether showing an answer would change anything on the page.
 *
 * @param {object} options The answer's report options.
 * @returns {boolean} True when the page is set differently.
 */
function isDifferent(options) {
  const shown = reportOptions();
  return SETTINGS.some((key) => (options[key] ?? '') !== (shown[key] ?? ''));
}

/**
 * Builds what goes inside an answer: the text, the list, and where to go next.
 *
 * @param {object} answer From app/reportAnswers.js.
 * @param {object} parts How it is shown.
 * @param {string} [parts.text] The model's words, when it wrote the answer.
 * @param {string|null} [parts.note] Why the model did not answer, if it was asked.
 * @param {Function} parts.onShow Sets the report to an answer's options.
 * @returns {Array<HTMLElement|null>} The contents.
 */
function answerParts(answer, { text = answer.text, note = null, onShow }) {
  const list = answer.list ?? [];
  const actions = [
    isDifferent(answer.options)
      ? el(
          'button',
          {
            class: 'button button--secondary button--small',
            type: 'button',
            onClick: () => onShow(answer.options),
          },
          'Show on the report'
        )
      : null,
    answer.path
      ? el(
          'button',
          {
            class: 'button button--secondary button--small',
            type: 'button',
            onClick: () => navigate(answer.path),
          },
          'Open Inventory'
        )
      : null,
  ].filter(Boolean);
  return [
    note ? el('p', { class: 'chat__followup', text: note }) : null,
    el('p', { text }),
    list.length > 0
      ? el(
          'ul',
          { class: 'ask__list' },
          list.map((row) =>
            el('li', {}, [el('span', { text: row.label }), el('strong', { text: row.value })])
          )
        )
      : null,
    actions.length > 0 ? el('div', { class: 'chat__links' }, actions) : null,
  ];
}

/**
 * Builds the row with the question box and its button.
 *
 * @param {Function} onAsk Called with what was typed.
 * @returns {{row: HTMLElement, input: HTMLInputElement, button: HTMLElement}} The row and
 *   the two parts of it that lock while an answer is on its way.
 */
function composeRow(onAsk) {
  const input = el('input', {
    class: 'field__control',
    id: 'report-question',
    type: 'text',
    placeholder: 'Ask about these sales',
    autocomplete: 'off',
    'data-focus-key': 'report-question',
  });
  const button = el('button', { class: 'button', type: 'submit' }, 'Ask');
  const row = el(
    'form',
    {
      class: 'assistant__compose',
      onSubmit: (event) => {
        event.preventDefault();
        const question = input.value.trim();
        if (question !== '' && !input.disabled) {
          input.value = '';
          onAsk(question);
        }
      },
    },
    [
      el('label', { class: 'field', for: 'report-question' }, [
        el('span', { class: 'visually-hidden', text: 'Ask about these sales' }),
        input,
      ]),
      button,
    ]
  );
  return { row, input, button };
}

/**
 * Builds the top of the card: the title and who is answering.
 *
 * @returns {HTMLElement} The header.
 */
function askHead() {
  return el('header', { class: 'ask__head' }, [
    el('div', {}, [
      el('h2', { class: 'report-card__title', id: 'ask-title', text: 'Ask about this report' }),
      el('p', {
        class: 'ask__who',
        text: hasApiKey()
          ? `Built with ${AI_MODEL_LABEL}. It is sent sales totals, never a customer’s details.`
          : 'Answers from this device, using the same orders as the page.',
      }),
    ]),
  ]);
}

/**
 * Builds the row of suggested questions.
 *
 * @param {Function} onAsk Called with a question when one is pressed.
 * @returns {HTMLElement} The row.
 */
function suggestedQuestions(onAsk) {
  return el(
    'div',
    { class: 'chat__chips' },
    REPORT_SUGGESTIONS.map((question) =>
      el('button', { class: 'chip', type: 'button', onClick: () => onAsk(question) }, question)
    )
  );
}

/**
 * Builds the assistant for one visit to the reports screen.
 *
 * @param {Function} onShow Sets the report to an answer's options and redraws it.
 * @returns {{node: HTMLElement, refresh: Function}} The card, and a function to call
 *   after the report is redrawn.
 */
export function createReportAsk(onShow) {
  const transcript = el('div', { class: 'ask__transcript', role: 'log', 'aria-live': 'polite' });
  const intro = addMessage('assistant', []);
  const compose = composeRow(ask);
  let last = null;
  let history = [];
  let hasAsked = false;
  let scrolledTo = 0;

  /**
   * Adds one message to the conversation.
   *
   * @param {string} role 'you' or 'assistant'.
   * @param {Array<Node|null>} content What it says.
   * @returns {HTMLElement} Its body, so a placeholder can be filled in later.
   */
  function addMessage(role, content) {
    const body = el('div', { class: 'chat__body' }, content);
    transcript.append(
      el('div', { class: `chat chat--${role}` }, [
        el('p', { class: 'visually-hidden', text: role === 'you' ? 'You' : 'Report assistant' }),
        body,
      ])
    );
    return body;
  }

  /**
   * Scrolls so a question is at the top, with its answer below it.
   *
   * @param {HTMLElement} message The question's body.
   * @returns {void}
   */
  function showFrom(message) {
    transcript.scrollTop +=
      message.parentElement.getBoundingClientRect().top - transcript.getBoundingClientRect().top;
    scrolledTo = transcript.scrollTop;
  }

  /**
   * Locks the question box while the model is answering.
   *
   * @param {boolean} isBusy Whether an answer is on its way.
   * @returns {void}
   */
  function setBusy(isBusy) {
    compose.input.disabled = isBusy;
    compose.button.disabled = isBusy;
    if (!isBusy) {
      compose.input.focus({ preventScroll: true });
    }
  }

  /**
   * Answers one question.
   *
   * @param {string} question What was typed or pressed.
   * @returns {Promise<void>} Resolves once the answer is on screen.
   */
  async function ask(question) {
    if (compose.input.disabled) {
      return;
    }
    hasAsked = true;
    const { orders, stockOverrides } = getState();
    const context = { orders, stockOverrides, view: reportOptions(), today: daysAgo(0) };
    const found = answerReportQuestion(question, context, last);
    last = found.asked;
    const answer = found.answer ?? { text: found.note, options: context.view };
    const asked = addMessage('you', [el('p', { text: question })]);
    const body = addMessage('assistant', [el('p', { class: 'muted', text: 'Thinking...' })]);

    let parts = { onShow };
    if (hasApiKey()) {
      setBusy(true);
      try {
        const { options } = answer;
        const { today } = context;
        const lookup = found.answer;
        parts = {
          ...parts,
          text: await askAboutReport(question, { orders, options, today, lookup, history }),
        };
      } catch (error) {
        parts = { ...parts, note: describeFailure(error) };
      } finally {
        setBusy(false);
      }
    }
    history = withTurn(history, question, parts.text ?? asText(answer));
    render(body, answerParts(answer, parts));
    showFrom(asked);
  }

  const node = el('section', { class: 'report-card ask', 'aria-labelledby': 'ask-title' }, [
    el('div', { class: 'ask__inner' }, [
      askHead(),
      transcript,
      el('div', { class: 'assistant__foot' }, [suggestedQuestions(ask), compose.row]),
    ]),
  ]);

  /**
   * Brings the opening summary up to date until a question is asked, and puts the scroll
   * back, which moving the card in the page resets.
   *
   * @returns {void}
   */
  function refresh() {
    if (!hasAsked) {
      const settings = { orders: getState().orders, options: reportOptions(), today: daysAgo(0) };
      render(intro, [el('p', { text: summaryAnswer(settings).text })]);
    }
    transcript.scrollTop = scrolledTo;
  }
  transcript.addEventListener('scroll', () => {
    if (transcript.isConnected) {
      scrolledTo = transcript.scrollTop;
    }
  });
  return { node, refresh };
}
