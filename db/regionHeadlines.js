const crypto = require('crypto');
const pool = require('./dbConfig');

// Headlines for the World page's region map (scraper/scrapeRegionFeeds.js).
// They have their own table because `articles` feeds the briefing, the
// breaking-news check and search, and some of these outlets publish features
// weeks apart that would look like news there.

// Long enough that a slower outlet still has something to show.
const MAX_AGE_DAYS = 30;
const MAX_TITLE_LENGTH = 255;

async function ensureRegionHeadlinesTable() {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS region_headlines (
      id INT AUTO_INCREMENT PRIMARY KEY,
      region VARCHAR(32) NOT NULL,
      source VARCHAR(100) NOT NULL,
      title VARCHAR(${MAX_TITLE_LENGTH}) NOT NULL,
      url VARCHAR(2048) NOT NULL,
      url_hash CHAR(64) NOT NULL,
      published_at DATETIME NOT NULL,
      UNIQUE KEY uniq_region_url (region, url_hash),
      KEY idx_published (published_at)
    ) CHARACTER SET utf8mb4
  `);
}

// Saves a feed's stories and returns how many there were. One that's already
// there only has its title updated.
async function saveRegionHeadlines(feed, stories) {
  for (const { title, url, publishedAt } of stories) {
    const fitted = title.length <= MAX_TITLE_LENGTH ? title : `${title.slice(0, MAX_TITLE_LENGTH - 1).trimEnd()}…`;
    await pool.execute(
      `INSERT INTO region_headlines (region, source, title, url, url_hash, published_at)
       VALUES (?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE title = VALUES(title)`,
      [feed.region, feed.name, fitted, url, crypto.createHash('sha256').update(url).digest('hex'), publishedAt]
    );
  }
  return stories.length;
}

async function pruneRegionHeadlines() {
  await pool.execute('DELETE FROM region_headlines WHERE published_at < ?', [new Date(Date.now() - MAX_AGE_DAYS * 24 * 60 * 60 * 1000)]);
}

async function getRegionHeadlines() {
  const [rows] = await pool.query(
    'SELECT region, source, title, url, published_at AS created_at FROM region_headlines ORDER BY published_at DESC'
  );
  return rows;
}

module.exports = { ensureRegionHeadlinesTable, saveRegionHeadlines, pruneRegionHeadlines, getRegionHeadlines, MAX_AGE_DAYS };
