/**
 * Small helpers for building DOM nodes.
 *
 * Text always becomes a text node, never HTML, so nothing a customer types can turn
 * into markup.
 *
 * Used by every screen and component.
 */

/**
 * Builds an element.
 *
 * @param {string} tag Tag name, such as 'div' or 'button'.
 * @param {object} [attributes] Attributes, listeners, and class.
 * @param {Array<Node|string>|Node|string} [children] Child nodes or text.
 * @returns {HTMLElement} The finished element.
 */
export function el(tag, attributes = {}, children = []) {
  const node = document.createElement(tag);

  for (const [key, value] of Object.entries(attributes)) {
    if (value === null || value === undefined || value === false) {
      continue;
    }
    if (key.startsWith('on') && typeof value === 'function') {
      node.addEventListener(key.slice(2).toLowerCase(), value);
    } else if (key === 'class') {
      node.className = value;
    } else if (key === 'text') {
      node.textContent = value;
    } else {
      node.setAttribute(key, value === true ? '' : String(value));
    }
  }

  const list = Array.isArray(children) ? children : [children];
  for (const child of list) {
    if (child === null || child === undefined || child === false) {
      continue;
    }
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

/**
 * Moves an element laid over a drawing to a spot, in pixels from its container's top
 * left corner. A transform moves it without laying out the page again, which matters
 * when a map moves every pin and name on every frame.
 *
 * @param {HTMLElement} node The element.
 * @param {{x: number, y: number}} spot Where it goes.
 * @returns {void}
 */
export function placeAt(node, spot) {
  node.style.transform = `translate(${spot.x.toFixed(1)}px, ${spot.y.toFixed(1)}px)`;
}

/**
 * Replaces everything inside a container with new content.
 *
 * Null children are dropped, so a screen can write a conditional child inline.
 *
 * @param {HTMLElement} container The element to empty.
 * @param {Array<Node>|Node} content What to put in it.
 * @returns {HTMLElement} The container.
 */
export function render(container, content) {
  const list = Array.isArray(content) ? content : [content];
  const nodes = list.filter((child) => child !== null && child !== undefined && child !== false);
  container.replaceChildren(...nodes);
  return container;
}

/**
 * Builds the empty state shown when a list has nothing in it.
 *
 * @param {object} options Content for the empty state.
 * @param {string} options.title What the situation is, in a few words.
 * @param {string} options.body One sentence on what to do about it.
 * @param {{label: string, onClick: Function}} [options.action] Optional way out.
 * @returns {HTMLElement} The empty state element.
 */
export function emptyState({ title, body, action }) {
  return el('div', { class: 'empty-state' }, [
    // A heading, because on a page like Not Found it is the only one there is, and a
    // screen reader user jumping between headings would otherwise find nothing.
    el('h2', { class: 'empty-state__title', text: title }),
    el('p', { class: 'empty-state__body', text: body }),
    action
      ? el('button', { class: 'button', type: 'button', onClick: action.onClick }, action.label)
      : null,
  ]);
}

/**
 * Builds a colored message banner.
 *
 * @param {string} tone One of 'info', 'warning', 'danger', or 'success'.
 * @param {string} title Bold first line.
 * @param {string} body The rest of the message.
 * @returns {HTMLElement} The banner element.
 */
export function banner(tone, title, body) {
  return el(
    'div',
    { class: `banner banner--${tone}`, role: tone === 'danger' ? 'alert' : 'status' },
    [el('div', {}, [el('div', { class: 'banner__title', text: title }), el('div', { text: body })])]
  );
}

/** The SVG namespace, which createElement does not know about. */
const SVG_NS = 'http://www.w3.org/2000/svg';

/**
 * Creates an SVG element with attributes and children.
 *
 * @param {string} tag SVG tag name, such as 'path'.
 * @param {object} [attributes] Attributes to set. Null and undefined values are skipped.
 * @param {Array<Node|string>} [children] Child nodes, or text for a title or text node.
 * @returns {SVGElement} The element.
 */
export function svgEl(tag, attributes = {}, children = []) {
  const node = document.createElementNS(SVG_NS, tag);
  for (const [key, value] of Object.entries(attributes)) {
    if (value !== null && value !== undefined) {
      node.setAttribute(key, String(value));
    }
  }
  for (const child of children) {
    node.append(child instanceof Node ? child : document.createTextNode(String(child)));
  }
  return node;
}

/**
 * Runs a redraw and puts keyboard focus back where it was.
 *
 * Redrawing replaces the elements, which would otherwise drop focus to the top of the
 * page after every press. Elements that should keep focus carry a data-focus-key, and
 * the new element with the same key is focused afterwards. One the redraw left in place
 * is not focused again: in a date box that would throw away the digit just typed.
 *
 * @param {Function} redraw Rebuilds part of the page.
 * @returns {void}
 */
export function keepFocus(redraw) {
  const key = document.activeElement?.getAttribute?.('data-focus-key');
  redraw();
  const target = key ? document.querySelector(`[data-focus-key="${key}"]`) : null;
  if (target && target !== document.activeElement) {
    target.focus({ preventScroll: true });
  }
}
