const db = require('../../../../../lib/db');
const { FROM_PURCHASE } = require('../../../../../config/constants').flux;

const IS_EXIT = 0;

// one row for each line in the movement
const DETAILED_COLUMNS = `
  BUID(m.document_uuid) AS document_uuid,
  m.quantity, m.date, m.description,
  m.quantity * m.unit_cost AS cost, m.unit_cost,
  u.display_name AS user_display_name,
  sup.display_name AS supplier_display_name,
  dm.short_name AS document_reference,
  dm2.short_name AS purchase_reference
`.trim();

// one row per inventory item.
const DEFAULT_COLUMNS = `
  ANY_VALUE(BUID(m.document_uuid)) AS document_uuid,
  SUM(m.quantity) AS quantity,
  MIN(m.date) AS date,
  ANY_VALUE(m.description) AS description,
  SUM(m.quantity * m.unit_cost) AS cost,
  SUM(m.quantity * m.unit_cost) / NULLIF(SUM(m.quantity), 0) AS unit_cost,
  ANY_VALUE(u.display_name) AS user_display_name,
  ANY_VALUE(sup.display_name) AS supplier_display_name,
  ANY_VALUE(dm.short_name) AS document_reference,
  ANY_VALUE(dm2.short_name) AS purchase_reference
`.trim();

/**
 * @param depotUuid
 * @param dateFrom
 * @param dateTo
 * @param showDetails
 * @function fetch
 * @description fetch stock entry from purchase
 */
function fetch(depotUuid, dateFrom, dateTo, showDetails) {
  const columns = showDetails ? DETAILED_COLUMNS : DEFAULT_COLUMNS;

  const sql = `
    SELECT
      i.code, i.text, iu.text AS unit_text, d.text AS depot_name,
      ${columns}
    FROM stock_movement m
      JOIN lot l ON l.uuid = m.lot_uuid
      JOIN inventory i ON i.uuid = l.inventory_uuid
      JOIN inventory_unit iu ON iu.id = i.unit_id
      JOIN depot d ON d.uuid = m.depot_uuid
      JOIN purchase p ON p.uuid = m.entity_uuid
      JOIN supplier sup ON sup.uuid = p.supplier_uuid
      JOIN user u ON u.id = m.user_id
      LEFT JOIN uuid_map dm ON dm.uuid = m.document_uuid
      LEFT JOIN uuid_map dm2 ON dm2.uuid = p.uuid
    WHERE m.is_exit = ${IS_EXIT} AND m.flux_id = ${FROM_PURCHASE} AND d.uuid = ?
      AND m.date BETWEEN DATE(?) AND DATE(?)
    ${showDetails ? '' : 'GROUP BY i.uuid'}
    ORDER BY i.text, date
  `;

  return db.exec(sql, [db.bid(depotUuid), new Date(dateFrom), new Date(dateTo)]);
}

module.exports.fetch = fetch;
