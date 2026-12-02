// format used in these helpers
const DATE_FMT = 'DD/MM/YYYY';
const TIMESTAMP_FMT = 'DD/MM/YYYY HH:mm:ss';

const DATE_ONLY = /^\d{4}-\d{2}-\d{2}$/;

/**
 * Converts a Date, ISO string, or epoch millis to a ZonedDateTime in the system
 * time zone. Returns null for invalid input (replaces moment's isValid()).
 * @param value
 */
function toZoned(value) {
  const tz = Temporal.Now.timeZoneId();
  // moment parses 'YYYY-MM-DD' as local time; `new Date` would parse it as UTC
  // and can shift the day in zones behind UTC.
  if (typeof value === 'string' && DATE_ONLY.test(value)) {
    return Temporal.PlainDate.from(value).toZonedDateTime(tz);
  }

  const ms = new Date(value).getTime();
  if (Number.isNaN(ms)) return null;
  return Temporal.Instant.fromEpochMilliseconds(ms).toZonedDateTimeISO(tz);
}

const pad = (n, len = 2) => String(n).padStart(len, '0');

/**
 * Minimal moment-style token formatter. Supports:
 * YYYY YY MMMM MMM MM M DD D dddd ddd HH H hh h mm m ss s SSS A a, and [escaped text].
 * Month and weekday names come from Intl, so they follow the given locale.
 * @param z
 * @param fmt
 * @param locale
 */
function format(z, fmt, locale) {
  const name = (opts) => z.toLocaleString(locale, opts);
  const hour12 = z.hour % 12 || 12;

  const tokens = {
    YYYY: () => pad(z.year, 4),
    YY: () => pad(z.year % 100),
    MMMM: () => name({ month: 'long' }),
    MMM: () => name({ month: 'short' }),
    MM: () => pad(z.month),
    M: () => String(z.month),
    DD: () => pad(z.day),
    D: () => String(z.day),
    dddd: () => name({ weekday: 'long' }),
    ddd: () => name({ weekday: 'short' }),
    HH: () => pad(z.hour),
    H: () => String(z.hour),
    hh: () => pad(hour12),
    h: () => String(hour12),
    mm: () => pad(z.minute),
    m: () => String(z.minute),
    ss: () => pad(z.second),
    s: () => String(z.second),
    SSS: () => pad(z.millisecond, 3),
    A: () => (z.hour < 12 ? 'AM' : 'PM'),
    a: () => (z.hour < 12 ? 'am' : 'pm'),
  };

  return fmt.replace(
    /\[([^\]]*)\]|YYYY|YY|MMMM|MMM|MM|M|DD|D|dddd|ddd|HH|H|hh|h|mm|m|ss|s|SSS|A|a/g,
    (match, escaped) => (escaped !== undefined ? escaped : tokens[match]()),
  );
}

/**
 * @function date
 * @description
 * This method returns a string date for a particular value, providing the full
 * date in DD/MM/YYYY formatting.
 * @param {Date} value - the date value to be transformed
 * @param dateFormat
 * @returns {string} - the formatted string for insertion into templates
 */
function date(value, dateFormat) {
  const fmt = (!dateFormat || dateFormat.name === 'date') ? DATE_FMT : dateFormat;
  const input = toZoned(value);
  return input ? format(input, fmt) : '';
}

/**
 * @function timestamp
 * @description
 * This method returns the timestamp of a particular value, showing the full date,
 * hours, minutes and seconds associated with the timestamp.
 * @param {Date} value - the date value to be transformed
 * @returns {string} - the formatted string for insertion into templates
 */
function timestamp(value) {
  const input = toZoned(value);
  return input ? format(input, TIMESTAMP_FMT) : '';
}

/**
 * @function age
 * @description
 * This method returns the difference in years between the present time and a
 * provided date.
 * @param {Date} dob - the date of birth
 * @returns {number} - the number of completed years between now and the
 *   provided date (NaN if the date is invalid).
 */
function age(dob) {
  const input = toZoned(dob);
  if (!input) return NaN;
  return Temporal.Now.plainDateISO()
    .since(input.toPlainDate(), { largestUnit: 'years' }).years;
}

/**
 * @function month
 * @description
 * This method provides the month name for a given date.
 * @param {Date} value - the date value to be transformed
 * @returns {string} - the month name in the chosen locale.
 */
function month(value) {
  const input = toZoned(value);
  return input ? input.toLocaleString(undefined, { month: 'long' }) : '';
}

exports.date = date;
exports.timestamp = timestamp;
exports.month = month;
exports.age = age;
