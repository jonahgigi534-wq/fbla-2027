/**
 * Pickup time slots, and the capacity limit on each one.
 *
 * Each fifteen minute slot holds a fixed number of orders, so pickups spread across
 * the hour instead of queuing at the counter.
 */

import { MINUTES_PER_DAY } from './hours.js';
import { CANCELED } from './orders.js';

/** Slots are offered on the quarter hour. */
export const SLOT_MINUTES = 15;

/** How many orders one slot can hold at a single restaurant. */
export const SLOT_CAPACITY = 4;

/** Minutes the kitchen needs before the earliest everyday order is ready. */
export const MINIMUM_PREP_MINUTES = 20;

/** How far ahead the picker offers times. */
const SLOTS_TO_OFFER = 24;

/** Minutes in an hour. */
const MINUTES_PER_HOUR = 60;

/**
 * Rounds a time up to the next slot boundary.
 *
 * @param {number} minute Minutes past midnight.
 * @returns {number} The same time, or the next quarter hour after it.
 */
export function roundUpToSlot(minute) {
  return Math.ceil(minute / SLOT_MINUTES) * SLOT_MINUTES;
}

/**
 * Formats minutes past midnight as a pickup time.
 *
 * @param {number} minute Minutes past midnight, which may exceed one day.
 * @returns {string} A string such as '6:45 PM'.
 */
export function formatSlot(minute) {
  const wrapped = ((minute % MINUTES_PER_DAY) + MINUTES_PER_DAY) % MINUTES_PER_DAY;
  const hour24 = Math.floor(wrapped / MINUTES_PER_HOUR);
  const minutes = String(wrapped % MINUTES_PER_HOUR).padStart(2, '0');
  const suffix = hour24 < 12 ? 'AM' : 'PM';
  const hour12 = hour24 % 12 === 0 ? 12 : hour24 % 12;
  return `${hour12}:${minutes} ${suffix}`;
}

/**
 * Counts how many orders are already booked into one slot at one restaurant.
 *
 * @param {object[]} orders Orders already placed.
 * @param {string} locationId The restaurant.
 * @param {string} slotKey The slot, as an ISO date plus minute, e.g. '2026-09-08:1110'.
 * @returns {number} How many orders hold that slot.
 */
export function bookingsInSlot(orders, locationId, slotKey) {
  return orders.filter(
    (order) =>
      order.locationId === locationId && order.slotKey === slotKey && order.status !== CANCELED
  ).length;
}

/**
 * Builds the slot key that identifies one slot on one day.
 *
 * @param {Date} day The day the slot falls on.
 * @param {number} minute Minutes past midnight.
 * @returns {string} A key such as '2026-09-08:1110'.
 */
function slotKeyFor(day, minute) {
  const year = day.getFullYear();
  const month = String(day.getMonth() + 1).padStart(2, '0');
  const date = String(day.getDate()).padStart(2, '0');
  return `${year}-${month}-${date}:${minute}`;
}

/**
 * Names the day of the week, the way a slot on a later day is labeled.
 *
 * The label is saved on the order, so it names the day. "Tomorrow" would be wrong by
 * the time anyone read the receipt.
 *
 * @param {Date} day Any moment on that day.
 * @returns {string} A short name such as 'Wed'.
 */
function weekdayOf(day) {
  return day.toLocaleDateString('en-US', { weekday: 'short' });
}

/**
 * Builds the list of pickup and delivery times to offer a customer.
 *
 * The first slot allows for both kitchen prep time and the slowest item's notice. Times
 * outside opening hours are left out.
 *
 * @param {object} options What is being scheduled.
 * @param {object} options.location The chosen restaurant.
 * @param {Date} options.now The current moment.
 * @param {number} options.leadTimeHours Notice required by the slowest item in the cart.
 * @param {object[]} options.orders Orders already placed, for the capacity check.
 * @returns {Array<{minute: number, dayOffset: number, key: string, label: string,
 *   isFull: boolean, remaining: number}>} Offered slots, earliest first.
 */
export function buildSlots({ location, now, leadTimeHours = 0, orders = [] }) {
  const earliest =
    now.getHours() * MINUTES_PER_HOUR +
    now.getMinutes() +
    Math.max(MINIMUM_PREP_MINUTES, leadTimeHours * MINUTES_PER_HOUR);

  const slots = [];
  let minute = roundUpToSlot(earliest);

  // Walk forward in quarter hours, skipping any that fall while the doors are shut.
  // The guard on total steps stops a closed restaurant from looping forever.
  for (let step = 0; step < SLOTS_TO_OFFER * 8 && slots.length < SLOTS_TO_OFFER; step += 1) {
    const dayOffset = Math.floor(minute / MINUTES_PER_DAY);
    const minuteOfDay = minute % MINUTES_PER_DAY;
    const day = new Date(now);
    day.setDate(day.getDate() + dayOffset);
    const hours = location.hours[day.getDay()];

    if (minuteOfDay >= hours.openMinute && minuteOfDay < hours.closeMinute) {
      const key = slotKeyFor(day, minuteOfDay);
      const taken = bookingsInSlot(orders, location.id, key);
      slots.push({
        minute: minuteOfDay,
        dayOffset,
        key,
        label:
          dayOffset === 0
            ? formatSlot(minuteOfDay)
            : `${weekdayOf(day)} ${formatSlot(minuteOfDay)}`,
        isFull: taken >= SLOT_CAPACITY,
        remaining: Math.max(SLOT_CAPACITY - taken, 0),
      });
    }
    minute += SLOT_MINUTES;
  }
  return slots;
}
