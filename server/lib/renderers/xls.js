/**
 * @description
 * This library is just a shim to ensure API uniformity with other renderers.
 * it renders an Excel report from html.
 * @module lib/renderers/xls
 */
const html = require('./html');

const headers = {
  'Content-Type' : 'application/vnd.ms-excel;charset=utf-8',
};

exports.render = render;
exports.extension = '.xls';
exports.headers = headers;

/**
 *
 * @param data
 * @param template
 * @param options
 */
async function render(data, template, options) {
  options.skipCurrencyRendering = true;
  const tmpl = await html.render(data, template, options);
  return Buffer.from(tmpl, 'utf-8');
}
