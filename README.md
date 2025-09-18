# Job Market (Jobs Bidding)

Simple Node.js + Express + SQLite app for posting jobs and bidding in an auction style.

## Setup

1. Install dependencies:
```
npm install
```

2. Run in development:
```
npm run dev
```

App runs at `http://localhost:3000`.

## Features
- Home page shows:
  - 10 most recent jobs
  - Top 10 most active open jobs (by number of bids)
  - Link to post a new job
- New Job page allows posting with:
  - Description (<=16KB)
  - Requirements (<=16KB)
  - Poster name and contact
  - Expiration datetime
- Job page shows:
  - Lowest bid, bid count
  - Expiration and live countdown
  - Bid form; bids must be lower than current lowest

## Notes
- Database file: `db/data.sqlite`; schema auto-applied from `db/schema.sql` on start.
- To reset DB, delete `db/data.sqlite` and restart.

## Sample Data (Optional)
Run this to insert a sample job expiring tomorrow:
```
node -e "const d=require('./src/db').db;d.run(\"INSERT INTO jobs (description,requirements,poster_name,poster_contact,expires_at) VALUES (?,?,?,?,datetime('now','+1 day'))\",['Fix website CSS','Need tailwind knowledge','Alice','alice@example.com']);console.log('Inserted sample job');"
```
