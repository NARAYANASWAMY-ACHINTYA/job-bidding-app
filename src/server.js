const path = require('path');
const express = require('express');
const dayjs = require('dayjs');
const { db } = require('./db');
const expressLayouts = require('express-ejs-layouts');

const app = express();
const PORT = process.env.PORT || 3000;

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, '..', 'views'));
app.set('layout', 'layout');
app.use(expressLayouts);
app.use(express.urlencoded({ extended: true }));
app.use(express.static(path.join(__dirname, '..', 'public')));

function toCents(amountStr) {
  const num = Number(amountStr);
  if (Number.isNaN(num) || num <= 0) return null;
  return Math.round(num * 100);
}

function fromCents(cents) {
  if (cents == null) return null;
  return (cents / 100).toFixed(2);
}

// Home page: 10 most recent and 10 most active open
app.get('/', (req, res) => {
  const nowISO = dayjs().toISOString();
  const recentSql = `
    SELECT j.*, 
      (SELECT COUNT(1) FROM bids b WHERE b.job_id = j.id) AS bid_count,
      (SELECT MIN(amount_cents) FROM bids b WHERE b.job_id = j.id) AS lowest_bid_cents
    FROM jobs j
    ORDER BY j.created_at DESC
    LIMIT 10;
  `;

  const activeSql = `
    SELECT j.*, 
      COUNT(b.id) AS bid_count,
      MIN(b.amount_cents) AS lowest_bid_cents
    FROM jobs j
    LEFT JOIN bids b ON b.job_id = j.id
    WHERE j.expires_at > ?
    GROUP BY j.id
    ORDER BY bid_count DESC, j.created_at DESC
    LIMIT 10;
  `;

  db.all(recentSql, [], (err, recentJobs) => {
    if (err) return res.status(500).send('Database error');
    db.all(activeSql, [nowISO], (err2, activeJobs) => {
      if (err2) return res.status(500).send('Database error');
      res.render('home', { recentJobs, activeJobs, fromCents, dayjs });
    });
  });
});

// New job form
app.get('/jobs/new', (req, res) => {
  res.render('new', { errors: [], values: {} });
});

// Create job
app.post('/jobs', (req, res) => {
  const { description, requirements, poster_name, poster_contact, expires_at } = req.body;
  const errors = [];

  if (!description || description.length === 0 || description.length > 16 * 1024) {
    errors.push('Description is required and must be <= 16KB');
  }
  if (!requirements || requirements.length === 0 || requirements.length > 16 * 1024) {
    errors.push('Requirements are required and must be <= 16KB');
  }
  if (!poster_name) errors.push('Poster name is required');
  if (!poster_contact) errors.push('Poster contact is required');
  const exp = dayjs(expires_at);
  if (!expires_at || !exp.isValid() || exp.isBefore(dayjs())) {
    errors.push('Expiration must be a valid future date/time');
  }

  if (errors.length) {
    return res.status(400).render('new', { errors, values: req.body });
  }

  const sql = `INSERT INTO jobs (description, requirements, poster_name, poster_contact, expires_at)
               VALUES (?, ?, ?, ?, ?)`;
  db.run(sql, [description, requirements, poster_name, poster_contact, exp.toISOString()], function (err) {
    if (err) return res.status(500).send('Failed to create job');
    res.redirect(`/jobs/${this.lastID}`);
  });
});

// Job detail
app.get('/jobs/:id', (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isInteger(id)) return res.status(404).send('Not found');
  const jobSql = `
    SELECT j.*, 
      (SELECT COUNT(1) FROM bids b WHERE b.job_id = j.id) AS bid_count,
      (SELECT MIN(amount_cents) FROM bids b WHERE b.job_id = j.id) AS lowest_bid_cents
    FROM jobs j WHERE j.id = ?;
  `;
  const bidsSql = `SELECT * FROM bids WHERE job_id = ? ORDER BY amount_cents ASC, created_at ASC`;

  db.get(jobSql, [id], (err, job) => {
    if (err || !job) return res.status(404).send('Job not found');
    db.all(bidsSql, [id], (err2, bids) => {
      if (err2) return res.status(500).send('Database error');
      res.render('job', { job, bids, fromCents, dayjs, errors: [], values: {} });
    });
  });
});

// Place bid
app.post('/jobs/:id/bids', (req, res) => {
  const id = Number(req.params.id);
  const { bidder_name, amount } = req.body;
  const errors = [];

  if (!bidder_name) errors.push('Bidder name is required');
  const amountCents = toCents(amount);
  if (amountCents == null) errors.push('Amount must be a positive number');

  db.get('SELECT expires_at FROM jobs WHERE id = ?', [id], (err, job) => {
    if (err || !job) return res.status(404).send('Job not found');
    if (dayjs(job.expires_at).isBefore(dayjs())) {
      errors.push('Auction has expired');
    }
    db.get('SELECT MIN(amount_cents) AS lowest FROM bids WHERE job_id = ?', [id], (err2, row) => {
      if (err2) return res.status(500).send('Database error');
      const lowest = row && row.lowest != null ? row.lowest : null;
      if (lowest != null && amountCents != null && amountCents >= lowest) {
        errors.push(`Bid must be lower than current lowest (${fromCents(lowest)})`);
      }

      if (errors.length) {
        const jobSql = `
          SELECT j.*, 
            (SELECT COUNT(1) FROM bids b WHERE b.job_id = j.id) AS bid_count,
            (SELECT MIN(amount_cents) FROM bids b WHERE b.job_id = j.id) AS lowest_bid_cents
          FROM jobs j WHERE j.id = ?;
        `;
        const bidsSql = `SELECT * FROM bids WHERE job_id = ? ORDER BY amount_cents ASC, created_at ASC`;
        return db.get(jobSql, [id], (e3, jobRow) => {
          if (e3 || !jobRow) return res.status(404).send('Job not found');
          db.all(bidsSql, [id], (e4, bids) => {
            if (e4) return res.status(500).send('Database error');
            res.status(400).render('job', { job: jobRow, bids, fromCents, dayjs, errors, values: req.body });
          });
        });
      }

      db.run('INSERT INTO bids (job_id, bidder_name, amount_cents) VALUES (?, ?, ?)', [id, bidder_name, amountCents], (e5) => {
        if (e5) return res.status(500).send('Failed to place bid');
        res.redirect(`/jobs/${id}`);
      });
    });
  });
});

app.listen(PORT, () => {
  /* eslint-disable no-console */
  console.log(`Server listening on http://localhost:${PORT}`);
});


