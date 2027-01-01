const express = require('express');
const router = express.Router();

const pool = require('../db/dbConfig');
const newsSites = require('../scraper/newsSites');
const regionFeeds = require('../scraper/regionFeeds');
const { getRegionHeadlines } = require('../db/regionHeadlines');

// GET /api/regions - headlines for the World page's map, by region. All the
// regions come at once (about 60 headlines), so tapping around the map never
// waits on a request.

// In the order the buttons appear. The ids match worldRegions.js in the client.
const REGIONS = ['north-america', 'latin-america', 'europe', 'africa', 'middle-east', 'asia', 'oceania'];
const MAX_PER_SOURCE = 3;
const MAX_PER_REGION = 9;
const CACHE_TTL_MS = 10 * 60 * 1000;

const regionalSites = newsSites.filter((site) => site.region);

// What the scraper already has from outlets with a `region` in newsSites.js.
const scrapedQuery = `
SELECT page, source, title, url, MIN(created_at) AS created_at, MAX(site_icon_url) AS site_icon_url, MAX(website) AS website
FROM articles
WHERE (page, source) IN (?) AND last_seen_at > NOW() - INTERVAL 48 HOUR
GROUP BY page, source, title, url
`;

async function getScrapedHeadlines() {
  if (regionalSites.length === 0) return [];
  const [rows] = await pool.query(scrapedQuery, [regionalSites.map((site) => [site.page, site.name])]);
  return rows.map(({ page, ...row }) => ({
    ...row,
    region: regionalSites.find((site) => site.page === page && site.name === row.source).region,
  }));
}

// Stories from a feed that has since been removed stop showing right away.
function withOutlet(row) {
  const feed = regionFeeds.find((f) => f.region === row.region && f.name === row.source);
  return feed ? [{ ...row, site_icon_url: feed.icon === undefined ? `${feed.website}/favicon.ico` : feed.icon, website: feed.website }] : [];
}

// The newest story from every outlet, then everyone's second, and so on. In
// plain time order the busiest outlet would fill the list by itself.
function takeTurns(headlines) {
  const bySource = new Map();
  const seen = new Set();
  for (const headline of [...headlines].sort((a, b) => b.created_at - a.created_at)) {
    if (seen.has(headline.url)) continue;
    seen.add(headline.url);
    if (!bySource.has(headline.source)) bySource.set(headline.source, []);
    bySource.get(headline.source).push(headline);
  }
  const turns = [];
  for (let i = 0; i < MAX_PER_SOURCE; i++) {
    turns.push(...[...bySource.values()].flatMap((list) => list.slice(i, i + 1)).sort((a, b) => b.created_at - a.created_at));
  }
  return turns.slice(0, MAX_PER_REGION);
}

let cached = null;

router.get('/regions', async (req, res) => {
  if (cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) return res.json(cached.data);
  try {
    const [fromFeeds, scraped] = await Promise.all([getRegionHeadlines(), getScrapedHeadlines()]);
    const headlines = [...fromFeeds.flatMap(withOutlet), ...scraped];
    const data = {
      regions: REGIONS.map((id) => ({
        id,
        articles: takeTurns(headlines.filter((headline) => headline.region === id)).map(({ region, ...article }) => article),
      })),
    };
    cached = { data, fetchedAt: Date.now() };
    res.json(data);
  } catch (error) {
    console.error('Error fetching region headlines:', error);
    res.status(500).json({ message: 'Internal server error' });
  }
});

module.exports = router;
