/**
 * this class helps to get start date and end date of a period
 */
class BhMoment {
  constructor(date) {
    this.value = BhMoment.#toZoned(date);
  }

  static #toZoned(input) {
    const tz = Temporal.Now.timeZoneId();
    if (input == null) return Temporal.Now.zonedDateTimeISO(tz);
    if (input instanceof Temporal.ZonedDateTime) return input;

    return Temporal.Instant
      .fromEpochMilliseconds(new Date(input).getTime())
      .toZonedDateTimeISO(tz);
  }

  // Builds the { dateFrom, dateTo } pair from a period start and its length
  #range(start, unit) {
    const end = start.add({ [unit]: 1 }).subtract({ milliseconds: 1 });
    return {
      dateFrom: new Date(start.epochMilliseconds),
      dateTo: new Date(end.epochMilliseconds),
    };
  }

  day() {
    return this.#range(this.value.startOfDay(), 'days');
  }

  week() {
    // Monday = 1 ... Sunday = 7, so `% 7` gives days since Sunday
    const daysSinceSunday = this.value.dayOfWeek % 7;
    return this.#range(
      this.value.subtract({ days: daysSinceSunday }).startOfDay(),
      'weeks'
    );
  }

  month() {
    return this.#range(this.value.with({ day: 1 }).startOfDay(), 'months');
  }

  year() {
    return this.#range(this.value.with({ month: 1, day: 1 }).startOfDay(), 'years');
  }
}

module.exports = BhMoment;
