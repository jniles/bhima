/**
 *
 * @param input
 */
function toZoned(input) {
  const tz = Temporal.Now.timeZoneId();
  if (input == null) return Temporal.Now.zonedDateTimeISO(tz);
  if (input instanceof Temporal.ZonedDateTime) return input;

  // Accepts Date, ISO string, or epoch millis
  return Temporal.Instant
    .fromEpochMilliseconds(new Date(input).getTime())
    .toZonedDateTimeISO(tz);
}

// Start of the period containing `z` (weeks start on Sunday)
const PERIOD_START = {
  day: (z) => z.startOfDay(),
  week: (z) => z.subtract({ days: z.dayOfWeek % 7 }).startOfDay(),
  month: (z) => z.with({ day: 1 }).startOfDay(),
  year: (z) => z.with({ month: 1, day: 1 }).startOfDay(),
};

class PeriodService {
  constructor(clientTimestamp) {
    this.timestamp = toZoned(clientTimestamp);

    this.periods = {
      today : {
        key : 'today',
        translateKey : 'PERIODS.TODAY',
        limit : this.#limit('day'),
      },
      week : {
        key : 'week',
        translateKey : 'PERIODS.THIS_WEEK',
        limit : this.#limit('week'),
      },
      month : {
        key : 'month',
        translateKey : 'PERIODS.THIS_MONTH',
        limit : this.#limit('month'),
      },
      year : {
        key : 'year',
        translateKey : 'PERIODS.THIS_YEAR',
        limit : this.#limit('year'),
      },
      yesterday : {
        key : 'yesterday',
        translateKey : 'PERIODS.YESTERDAY',
        limit : this.#limit('day', -1),
      },
      lastWeek : {
        key : 'lastWeek',
        translateKey : 'PERIODS.LAST_WEEK',
        limit : this.#limit('week', -1),
      },
      lastMonth : {
        key : 'lastMonth',
        translateKey : 'PERIODS.LAST_MONTH',
        limit : this.#limit('month', -1),
      },
      lastYear : {
        key : 'lastYear',
        translateKey : 'PERIODS.LAST_YEAR',
        limit : this.#limit('year', -1),
      },

      allTime : {
        key : 'allTime',
        translateKey : 'PERIODS.ALL_TIME',
      },

      custom : {
        key : 'custom',
        translateKey : 'PERIODS.CUSTOM',
      },
    };
  }

  /**
   * @param {'day'|'week'|'month'|'year'} unit
   * @param {number} offset  periods relative to the client timestamp (-1 = previous)
   */
  #limit(unit, offset = 0) {
    const bounds = () => {
      const shifted = this.timestamp.add({ [`${unit}s`]: offset });
      const start = PERIOD_START[unit](shifted);
      const end = start.add({ [`${unit}s`]: 1 }).subtract({ milliseconds: 1 });
      return { start, end };
    };

    return {
      start : () => new Date(bounds().start.epochMilliseconds),
      end : () => new Date(bounds().end.epochMilliseconds),
    };
  }

  lookupPeriod(key) {
    return this.periods[key];
  }
}

module.exports = PeriodService;
