
/** 
 * TODO(@jniles): this file should include an option 
 * to globally change the format of dates in the application .
 * Ideally, we should support: 
 *  1. YYYY-MM-DD HH:mm:ss
 *  2. DD/MM/YYYY HH:mm:ss
 *  3. MM/DD/YYYY HH:mm:ss
 */

const { isDate } = require('../util');

// format = 'YYYY-MM-DD HH:mm:ss'
const toFormattedDateTime = (d) => {
  const zdt = Temporal.Instant
    .fromEpochMilliseconds(new Date(d).getTime())
    .toZonedDateTimeISO(Temporal.Now.timeZoneId());
  return zdt.toPlainDateTime().toString({ smallestUnit: 'second' }).replace('T', ' ');
}

/**
 *
 * @param value
 */
function formatDateTime(value) {
  return toFormattedDateTime(value);
}

/**
 *
 * @param value
 */
function formatDateTimeIfExists(value) {
  if (isDate(value)) {
    return toFormattedDateTime(value);
  }
}

/**
 * @function toFormattedDate
 * @param d
 */
function toFormattedDate(d) {
  const zdt = Temporal.Instant
    .fromEpochMilliseconds(new Date(d).getTime())
    .toZonedDateTimeISO(Temporal.Now.timeZoneId());
  return zdt.toPlainDate().toString();
}

/**
 *
 * @param value
 */
function formatDate(value) {
  return toFormattedDate(value);
}

/**
 *
 * @param value
 */
function formatDateIfExists(value) {
  if(isDate(value)) { return toFormattedDate(value); }
}


module.exports = { formatDateTime, formatDateTimeIfExists, formatDate, formatDateIfExists };
