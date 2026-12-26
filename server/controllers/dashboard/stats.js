/**
 * Dashboard Stats Controller
 * @description This controller contains all API for stats
 * displayed on the landing page (Dashboard)
 * @requires moment
 * @requires '../../lib/db'
 */

// requirements
const moment = require('moment');
const db = require('../../lib/db');

// expose to the API
exports.invoices = invoiceStat;
exports.patients = patientStats;

/**
 * @param req
 * @param res
 * @function invoiceStat
 * @description This function help to get statistical data about invoices
 */
async function invoiceStat(req, res) {
  const params = req.query;
  const bundle = {};

  // date handler
  const date = params.date ? new Date(params.date) : new Date();

  // date restriction
  const DATE_CLAUSE = '(MONTH(invoice.date) = MONTH(?) AND YEAR(invoice.date) = YEAR(?))';

  // query invoices which are not cancelled
  const sqlInvoices = `
    SELECT COUNT(uuid) AS total, SUM(cost) AS cost FROM invoice
    WHERE ${DATE_CLAUSE} AND invoice.reversed = 1;
  `;

  // query invoices balances from the combined posting journal and GL
  const sqlBalance = `
    SELECT (i.debit - i.credit) AS balance, i.project_id, i.cost
    FROM (
      SELECT invoice.uuid, invoice.project_id, invoice.cost, SUM(entries.debit_equiv) AS debit,
        SUM(entries.credit_equiv) AS credit
      FROM invoice
      JOIN (
        SELECT record_uuid, reference_uuid, debit_equiv, credit_equiv FROM posting_journal
        UNION ALL
        SELECT record_uuid, reference_uuid, debit_equiv, credit_equiv FROM general_ledger
      ) AS entries ON entries.record_uuid = invoice.uuid OR entries.reference_uuid = invoice.uuid
      WHERE invoice.reversed = 0
        AND ${DATE_CLAUSE}
        AND entity_uuid IS NOT NULL
      GROUP BY invoice.uuid, invoice.project_id, invoice.cost
    ) AS i
    JOIN project ON i.project_id = project.id
  `;

  // promises requests
  //
  const [invoices, invoiceBalances] = await Promise.all([
    db.exec(sqlInvoices, [date, date]),
    db.exec(sqlBalance, [date, date, date, date])
  ]);

  // total invoices
  bundle.total = invoices[0].total;
  bundle.total_cost = invoices[0].cost;

  /**
   * Paid Invoices
   * Get list of invoices which are fully paid
   */
  const paid = invoiceBalances.filter(item => item.balance === 0);
  bundle.invoice_paid_amount = paid.reduce((previous, current) => current.cost + previous, 0);
  bundle.invoice_paid = paid.length;

  /**
   * Partial Paid Invoices
   * Get list of invoices which are partially paid
   */
  const partial = invoiceBalances.filter(item => {
    return item.balance > 0 && item.balance !== item.cost;
  });
  bundle.invoice_partial_amount = partial.reduce((previous, current) => {
    return (current.cost - current.balance) + previous;
  }, 0);
  bundle.invoice_partial = partial.length;

  /**
   * Unpaid Invoices
   * Get list of invoices which are not paid
   */
  const unpaid = invoiceBalances.filter(item => item.balance > 0);
  bundle.invoice_unpaid_amount = unpaid.reduce((previous, current) => current.balance + previous, 0);
  bundle.invoice_unpaid = unpaid.length;

  // server date
  bundle.date = date;

  res.status(200).json(bundle);
}

/**
 * @param req
 * @param res
 * @function patientStats
 * @description This method help to get patient stats for visits and registrations
 */
async function patientStats(req, res) {
  const params = req.query;
  const bundle = {};

  // date handler
  const date = params.date
    ? moment(params.date).format('YYYY-MM-DD').toString()
    : moment().format('YYYY-MM-DD').toString();

  const sqlPatient = `SELECT COUNT(uuid) AS total FROM patient
     WHERE MONTH(registration_date) = MONTH(?) AND YEAR(registration_date) = YEAR(?);`;

  const sqlVisit = `SELECT COUNT(v.uuid) AS total_visit
     FROM patient_visit v JOIN patient p ON p.uuid = v.patient_uuid
     WHERE MONTH(v.start_date) = MONTH(?) AND YEAR(v.start_date) = YEAR(?);`;

  const [registration, visits] = await Promise.all([
    db.exec(sqlPatient, [date, date]),
    db.exec(sqlVisit, [date, date]),
  ]);

  bundle.total = registration[0].total;
  bundle.total_visit = visits[0].total_visit;
  bundle.date = date;
  res.status(200).json(bundle);
}
