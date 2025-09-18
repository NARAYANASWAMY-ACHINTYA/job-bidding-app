const path = require('path');
const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();

const dbPath = path.join(__dirname, '..', 'db', 'data.sqlite');
const schemaPath = path.join(__dirname, '..', 'db', 'schema.sql');

function initializeDatabase() {
  const db = new sqlite3.Database(dbPath);

  const schemaSQL = fs.readFileSync(schemaPath, 'utf8');
  db.exec(schemaSQL);

  return db;
}

const db = initializeDatabase();

module.exports = { db };


