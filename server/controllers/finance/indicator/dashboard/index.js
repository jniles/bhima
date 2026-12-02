/**
 * indicators dashboard
 */
const process = require('./process');
const { formatDate } = require('../../../../lib/renderers/helpers.js');

exports.getIndicators = getIndicators;
/**
 *
 * @param req
 * @param res
 */
async function getIndicators(req, res) {
  const options = req.query;
  const rows = await lookupIndicators(options);
  res.status(200).json(rows);
}

/**
 *
 * @param options
 */
async function lookupIndicators(options) {
  options.dateFrom = formatDate(options.dateFrom);
  options.dateTo = formatDate(options.dateTo);
  return process.processIndicators(options);
}
