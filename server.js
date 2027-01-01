const express = require('express');
const app = express();
const cron = require('node-cron');

// Railway puts this app behind a reverse proxy, so without this every
// request looks like it comes from the proxy's IP - express-rate-limit
// (see routes/articles.js) needs the real visitor IP from X-Forwarded-For
// to throttle callers individually instead of lumping all traffic together.
app.set('trust proxy', 1);

//CORS
const cors = require('cors');
app.use(cors())

//deleted
// app.use(express.json());

//MIKE imports//
const { router: articlesRouter, warmCache } = require('./routes/articles');
const { ensureArticlesSchema } = require('./db/articlesSchema');
const { ensureRegionHeadlinesTable } = require('./db/regionHeadlines');
const summaryRouter = require('./routes/summary');
const regionsRouter = require('./routes/regions');

//EXPRESS - need to update port once I move it to railway
const port = 5000;
app.listen(port, () => {
    console.log(`Server is running on port ${port}`);
});

//Routes
app.use('/api', articlesRouter);
// Covered by articlesRouter's rate limiter too: that router-level limiter
// runs for every /api request before it falls through to here.
app.use('/api', summaryRouter);
app.use('/api', regionsRouter);

// The actual scraping now runs in its own process (scrapeWorker.js) so a
// ~180-site scrape cycle never competes with serving visitor requests here.
// This process only ever reads what that worker has already saved to the
// database - warm the cache from whatever's there on boot, then keep it
// fresh on the same cadence the scraper used to run on. Individual pages
// still self-heal on a cache miss via the TTL check in articles.js, so this
// is purely a cold-start optimization, not a correctness requirement.
//
// The schema check runs first because the feed query reads last_seen_at,
// which the worker's own (simultaneous) boot may not have added yet. Both
// processes run it; whichever gets there second finds nothing to do.
ensureRegionHeadlinesTable().catch((err) => console.error('Region headlines table check failed:', err.message));
ensureArticlesSchema()
    .catch((err) => console.error('Articles schema check failed:', err.message))
    .then(warmCache);
cron.schedule('*/60 * * * *', warmCache);
