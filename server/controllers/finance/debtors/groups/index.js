/**
 * The Debtor Groups Controllers
 *
 * This module is responsible for handling all CRUD operations on debtor groups
 * and helper functions.
 * @module finance/debtors/groups
 * @requires lib/db
 * @requires lib/util
 * @requires lib/errors/NotFound
 */

const { uuid } = require('../../../../lib/util');
const db = require('../../../../lib/db');
const NotFound = require('../../../../lib/errors/NotFound');
const BadRequest = require('../../../../lib/errors/BadRequest');
const FilterParser = require('../../../../lib/filter');

const identifiers = require('../../../../config/identifiers');

/** Create a new debtor group */
exports.create = create;

/** Update a debtor group */
exports.update = update;

/** Delete a debtor group */
exports.delete = remove;

/** Get debtor group details */
exports.detail = detail;

/** Get the list of debtor group */
exports.list = list;

/** [HTTP API ENDPOINT] get debtor groups invoices list */
exports.invoices = invoices;

exports.lookupDebtorGroup = lookupDebtorGroup;

exports.history = history;
exports.getDebtorGroupHistory = getDebtorGroupHistory;

/**
 * Looks up a debtor group in the database by uuid.
 * @param {string} uuid - the uuid of the debtor group in question.
 * @param uid
 * @returns {Promise} group - a promise resolving to the debtor group
 * @private
 */
async function lookupDebtorGroup(uid) {
  const sql = `
    SELECT BUID(uuid) AS uuid, enterprise_id, name, account_id, BUID(location_id) as location_id,
      phone, email, note, locked, max_debt, is_convention, BUID(price_list_uuid) AS price_list_uuid,
      apply_subsidies, apply_discounts, apply_invoicing_fees, color, is_insolvent,
      is_non_client_debtor_groups
    FROM debtor_group
    WHERE uuid = ?;
  `;

  const debtorGroup = await db.one(sql, [db.bid(uid)], uid, 'debtor group');
  debtorGroup.invoicingFees = await lookupInvoicingFees(uid);
  debtorGroup.subsidies = await lookupSubsidies(uid);
  return debtorGroup;
}

/**
 *
 * @param uid
 */
function lookupInvoicingFees(uid) {
  const sql = `
    SELECT invoicing_fee_id, label, debtor_group_invoicing_fee.created_at
    FROM debtor_group_invoicing_fee
    LEFT JOIN invoicing_fee ON debtor_group_invoicing_fee.invoicing_fee_id = invoicing_fee.id
    WHERE debtor_group_uuid = ?
  `;

  return db.exec(sql, [db.bid(uid)]);
}

/**
 *
 * @param uid
 */
function lookupSubsidies(uid) {
  const sql = `
    SELECT label, subsidy_id, debtor_group_subsidy.created_at
    FROM debtor_group_subsidy
    LEFT JOIN subsidy ON debtor_group_subsidy.subsidy_id = subsidy.id
    WHERE debtor_group_uuid = ?
  `;

  return db.exec(sql, [db.bid(uid)]);
}

/**
 * POST /debtor_groups/
 *
 * This function is responsible for creating a new debtor group.
 * @param req
 * @param res
 * @function create
 * @example
 * {
 *   enterprise_id : {number},
 *   uuid : {uuid},
 *   name : {string},
 *   account_id : {number},
 *   location_id : {uuid},
 *   phone : {string},
 *   email : {string},
 *   note : {string},
 *   locked : {number},
 *   max_debt : {number},
 *   is_convention : {number},
 *   price_list_uuid : {uuid} or NULL,
 *   apply_discounts : {number},
 *   apply_invoicing_fees : {number},
 *   apply_subsidies : {number}
 *   is_insolvent : {number},
 *   is_non_client_debtor_groups : {number},
 * };
 */
async function create(req, res) {
  const sql = 'INSERT INTO debtor_group SET ? ;';

  if (req.body.is_convention === 1) {
    req.body.color = '#1E90FF';
  }

  if (req.body.is_non_client_debtor_groups === 1) {
    req.body.color = '#00FF00';
  }

  if (req.body.is_insolvent === 1) {
    req.body.color = '#FFA500';
  }

  if (req.body.locked === 1) {
    req.body.color = '#FF0000';
  }

  // convert any incoming uuids into binary
  const data = db.convert(req.body, ['price_list_uuid', 'location_id']);

  // generate a uuid if one doesn't exist, and convert to binary
  const recordUuid = data.uuid || uuid();
  data.uuid = db.bid(recordUuid);

  await db.exec(sql, data);
  res.status(201).json({ uuid : recordUuid });

}

/**
 * PUT /debtor_groups/:uuid
 *
 * This function is responsible for updating a debtor group
 * @param req
 * @param res
 * @function update
 */
async function update(req, res) {
  const sql = 'UPDATE debtor_group SET ? WHERE uuid = ?;';
  const uid = db.bid(req.params.uuid);

  if (req.body.is_convention === 1) {
    req.body.color = '#1E90FF';
  }

  if (req.body.is_non_client_debtor_groups === 1) {
    req.body.color = '#00FF00';
  }

  if (req.body.is_insolvent === 1) {
    req.body.color = '#FFA500';
  }

  if (req.body.locked === 1) {
    req.body.color = '#FF0000';
  }

  // convert any incoming uuids to binary
  const data = db.convert(req.body, ['price_list_uuid', 'location_id']);

  // prevent updating the uuid, if it exists
  delete data.uuid;

  const rows = await db.exec(sql, [data, uid]);
  if (!rows.affectedRows) {
    throw new NotFound(`Could not find a debtor group with uuid ${req.params.uuid}`);
  }

  const group = await lookupDebtorGroup(req.params.uuid);
  res.status(200).json(group);
}

/**
 * GET /debtor_groups/:uuid
 *
 * This function is responsible for retrieving details of a debtor group
 * @param req
 * @param res
 * @function detail
 */
async function detail(req, res) {
  const group = await lookupDebtorGroup(req.params.uuid);
  res.status(200).json(group);
}

/**
 * GET /debtor_groups
 *
 * This function is responsible for retrieving list of debtor groups.
 * @param {boolean} is_convention  (0 | 1) filter debtor groups in the convention column
 * @param {boolean} locked (0 | 1) filters locked debtor groups
 * @param req
 * @param res
 * @function list
 */
async function list(req, res) {
  let sql = `
    SELECT BUID(uuid) AS uuid, name, locked, account_id, is_convention,
      is_insolvent, is_non_client_debtor_groups, created_at 
    FROM debtor_group AS dg`;

  if (req.query.detailed === '1') {
    sql = `
      SELECT BUID(dg.uuid) as uuid, dg.name, ANY_VALUE(dg.account_id) AS account_id,
        ANY_VALUE(BUID(dg.location_id)) AS location_id, ANY_VALUE(dg.phone) AS phone, ANY_VALUE(dg.email) AS email,
        ANY_VALUE(dg.note) AS note, ANY_VALUE(dg.locked) AS locked, ANY_VALUE(dg.max_debt) AS max_debt, 
        ANY_VALUE(dg.is_convention) AS is_convention, ANY_VALUE(dg.is_insolvent) AS is_insolvent, 
        ANY_VALUE(dg.is_non_client_debtor_groups) AS is_non_client_debtor_groups,
        ANY_VALUE(BUID(dg.price_list_uuid)) AS price_list_uuid, MAX(dg.created_at) AS created_at,
        MAX(dg.apply_subsidies) AS apply_subsidies, MAX(dg.apply_discounts) AS apply_discounts,
        MAX(dg.apply_invoicing_fees) AS apply_invoicing_fees,
        COUNT(debtor.uuid) as total_debtors, ANY_VALUE(account.number) AS account_number,
        ANY_VALUE(dg.color) AS color
      FROM debtor_group dg
        JOIN account ON account.id = dg.account_id
        LEFT JOIN debtor ON debtor.group_uuid = dg.uuid
    `;

    delete req.query.detailed;
  }

  const filters = new FilterParser(req.query);

  filters.equals('locked', 'locked', 'dg');
  filters.equals('is_convention', 'is_convention', 'dg');
  filters.equals('is_insolvent', 'is_insolvent', 'dg');
  filters.equals('is_non_client_debtor_groups', 'is_non_client_debtor_groups', 'dg');

  filters.setOrder('ORDER BY dg.name');
  filters.setGroup('GROUP BY dg.uuid, dg.name');

  const query = filters.applyQuery(sql);
  const parameters = filters.parameters();

  const rows = await db.exec(query, parameters);
  res.status(200).json(rows);
}

/**
 * GET /debtor_groups/:uuid/invoices?balanced=1
 * @param req
 * @param res
 * @function invoices
 * @description
 * This function is responsible for getting all invoices of a specified debtor group.
 */
async function invoices(req, res) {
  const options = req.query;

  options.debtor_uuid = req.params.uuid;

  const rows = await loadInvoices(options);
  res.status(200).json(rows);

}

/**
 * @function loadInvoices
 * @description
 * This method returns the balances on invoices of debtor group
 * @param {string} params A object which contains :
 * {
 *  debtor_uuid : ... // required
 *  balanced: ... // for balanced invoices
 * }
 *
 * FIXME(@jniles) - this function should just use the debtor group's account, right?  Why
 * do we need to look at each individual invoice?
 */
function loadInvoices(params) {

  // get debtors of the group
  const sqlDebtors = `
    SELECT uuid FROM debtor WHERE debtor.group_uuid = ?;
  `;

  // get invoices balance for each debtor
  let sqlInvoices = `
    SELECT BUID(i.uuid) as uuid, ANY_VALUE(CONCAT_WS('.', '${identifiers.INVOICE.key}', project.abbr, i.reference)) AS reference,
      SUM(debit) AS debit, SUM(credit) AS credit, SUM(debit - credit) AS balance, BUID(entity_uuid) AS entity_uuid,
      ANY_VALUE(i.date) AS date, ANY_VALUE(uuid_map.short_name) AS entityReference
    FROM (
      SELECT record_uuid AS uuid, trans_date AS date, debit_equiv AS debit, credit_equiv AS credit,
        entity_uuid, invoice.reference, invoice.project_id
      FROM posting_journal AS pj JOIN invoice ON pj.record_uuid = invoice.uuid
      WHERE entity_uuid IN (?) AND invoice.reversed <> 1

      UNION ALL

      SELECT reference_uuid AS uuid, trans_date AS date, debit_equiv AS debit, credit_equiv AS credit,
        entity_uuid, invoice.reference, invoice.project_id
      FROM posting_journal AS pj JOIN invoice ON pj.reference_uuid = invoice.uuid
      WHERE entity_uuid IN (?) AND invoice.reversed <> 1

      UNION ALL

      SELECT reference_uuid  AS uuid, trans_date AS date, debit_equiv AS debit, credit_equiv AS credit,
        entity_uuid, invoice.reference, invoice.project_id
      FROM general_ledger AS gl JOIN invoice ON gl.reference_uuid = invoice.uuid
      WHERE entity_uuid IN (?) AND invoice.reversed <> 1

      UNION ALL

      SELECT record_uuid AS uuid, trans_date AS date, debit_equiv AS debit, credit_equiv AS credit,
        entity_uuid, invoice.reference, invoice.project_id
      FROM general_ledger AS gl JOIN invoice ON gl.record_uuid = invoice.uuid
      WHERE entity_uuid IN (?) AND invoice.reversed <> 1
    ) AS i
    JOIN project ON i.project_id = project.id
    JOIN uuid_map ON i.entity_uuid = uuid_map.uuid
    GROUP BY i.uuid
  `;

  // balanced or not
  // Payment must only be made for invoices whose balances are strictly greater than Zero
  sqlInvoices += params.balanced ? ' HAVING balance = 0 ' : ' HAVING balance > 0 ';

  const bid = db.bid(params.debtor_uuid);

  return db.exec(sqlDebtors, [bid])
    .then((result) => {
      if (!result.length) { return []; }
      const uuids = result.map(item => item.uuid);
      return db.exec(sqlInvoices, [uuids, uuids, uuids, uuids]);
    });
}

/**
 * @param req
 * @param res
 * @function delete
 * @description
 * This method removes the debtor group from the system.
 */
async function remove(req, res) {
  const sql = 'DELETE FROM debtor_group WHERE uuid = ?;';
  const uid = db.bid(req.params.uuid);
  const rows = await db.exec(sql, [uid]);
  if (!rows.affectedRows) {
    throw new BadRequest(
      `Cannot delete the debtor group with id ${req.params.uuid}`,
      'DEBTOR_GROUP.FAILURE_DELETE',
    );
  }

  res.sendStatus(204);
}

/**
 * @param debtorUuid
 * @param limit
 * @function getDebtorGroupHistory
 * @description
 * Finds the history of debtor group changes of a debtor.
 */
function getDebtorGroupHistory(debtorUuid, limit = 0) {
  let sql = `
    SELECT dg_prev.name AS group_prev, dg_next.name AS group_next, dgh.created_at,
      u.display_name AS 'user'
    FROM debtor_group_history dgh
    JOIN debtor_group dg_prev ON dg_prev.uuid = dgh.previous_debtor_group
    JOIN debtor_group dg_next ON dg_next.uuid = dgh.next_debtor_group
    JOIN user u ON u.id = dgh.user_id
    WHERE dgh.debtor_uuid = ?
    ORDER BY dgh.created_at DESC
  `;

  if (limit) {
    sql += `LIMIT ${limit};`;
  }

  return db.exec(sql, db.bid(debtorUuid));
}

// retrieve all informations about patient's debtor group change
/**
 *
 * @param req
 * @param res
 */
async function history(req, res) {
  const { debtorUuid } = req.params;
  const limit = req.query.limit || 5;
  const rows = await getDebtorGroupHistory(debtorUuid, limit);
  res.status(200).json(rows);
}
