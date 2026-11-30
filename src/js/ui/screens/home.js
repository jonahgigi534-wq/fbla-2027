/**
 * The home screen: the restaurant's film, the menu's highlights, the pie wheel, and
 * what customers say.
 */

import { render } from '../dom.js';
import { heroVideo } from '../components/heroVideo.js';
import { menuHighlights } from '../components/menuHighlights.js';
import { pieWheel } from '../components/pieWheel.js';
import { testimonialsSection } from '../components/testimonials.js';
import { WHEEL_PIES } from '../../data/pieShowcase.js';
import { DAY_NAMES, LOCATIONS } from '../../data/locations.js';
import { describeStatus } from '../../domain/hours.js';
import { navigate } from '../../app/router.js';

/**
 * Renders the home screen.
 *
 * @param {HTMLElement} container The main element to render into.
 * @returns {void}
 */
export function renderHome(container) {
  const now = new Date();
  const openCount = LOCATIONS.filter(
    (location) => describeStatus(location, now, DAY_NAMES).isOpen
  ).length;

  render(container, [
    heroVideo({
      status: `${openCount} of ${LOCATIONS.length} restaurants open right now.`,
      onSeeMenu: () => navigate('/menu'),
      onOrder: () => navigate('/locations'),
    }),
    menuHighlights(),
    pieWheel(WHEEL_PIES, (pie) => navigate(`/item/${pie.id}`)),
    testimonialsSection(),
  ]);
}
