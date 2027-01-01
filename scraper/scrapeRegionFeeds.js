const axios = require('axios');
const { isAllowedByRobots } = require('./checkRobots');
const parseFeed = require('./parseFeed');
const regionFeeds = require('./regionFeeds');
const { saveRegionHeadlines, pruneRegionHeadlines, MAX_AGE_DAYS } = require('../db/regionHeadlines');

const FETCH_TIMEOUT_MS = 20000;
const MAX_PER_FEED = 6;
const DAY_MS = 24 * 60 * 60 * 1000;

// Feeds are published for programs to read, so unlike the page scraper this
// says who it is.
const USER_AGENT = 'caption.news feed reader (+https://www.caption.news)';

// Notes to readers, daily roundups and quizzes, rather than stories.
const NOT_A_STORY = /\b(our readers|all of africa today|news briefs|quiz)\b/i;

// The Conversation's Africa feed mixes in French articles without marking them.
const FRENCH = /(^|[\s'’])(les|des|une|dans|du|et|aux|pour|sur|est|qui)(?=\s)/gi;
const isFrench = (title) => (title.match(FRENCH) || []).length >= 2;

// Global Voices files a story under every region it touches. One that's in
// three or more isn't really about any of them.
const GLOBAL_VOICES_REGIONS = new Set([
    'Caribbean', 'Central Asia & Caucasus', 'East Asia', 'Eastern & Central Europe', 'Latin America', 'North America',
    'Oceania', 'South Asia', 'Sub-Saharan Africa', 'West Asia & North Africa', 'Western Europe',
]);
const regionCount = (story) => story.categories.filter((category) => GLOBAL_VOICES_REGIONS.has(category)).length;

function pickStories(stories, now = Date.now()) {
    return stories
        .filter((story) => now - story.publishedAt < MAX_AGE_DAYS * DAY_MS)
        .filter((story) => !NOT_A_STORY.test(story.title) && !isFrench(story.title) && regionCount(story) < 3)
        // A time in the future would pin a story to the top.
        .map((story) => (story.publishedAt > now ? { ...story, publishedAt: new Date(now) } : story))
        .sort((a, b) => b.publishedAt - a.publishedAt)
        .slice(0, MAX_PER_FEED);
}

async function scrapeFeed(feed) {
    if (!(await isAllowedByRobots(feed.url))) throw new Error('disallowed by robots.txt');
    const response = await axios.get(feed.url, {
        headers: { 'User-Agent': USER_AGENT },
        timeout: FETCH_TIMEOUT_MS,
        responseType: 'text',
    });
    const stories = parseFeed(response.data);
    if (stories.length === 0) throw new Error('no stories in the feed');
    return saveRegionHeadlines(feed, pickStories(stories));
}

// Reads every feed in regionFeeds.js, one at a time. A feed that fails is
// logged and keeps the headlines it already has.
async function scrapeRegionFeeds() {
    let saved = 0;
    const failed = [];
    for (const feed of regionFeeds) {
        try {
            saved += await scrapeFeed(feed);
        } catch (err) {
            failed.push(`${feed.url} (${err.message})`);
        }
    }
    await pruneRegionHeadlines();
    console.log(`Region feeds: ${regionFeeds.length - failed.length} of ${regionFeeds.length} read, ${saved} headline(s) current`);
    if (failed.length > 0) console.warn(`Region feed problems (${failed.length}): ${failed.join(', ')}`);
}

module.exports = { scrapeRegionFeeds, pickStories };

// npm run regions
if (require.main === module) {
    const pool = require('../db/dbConfig');
    const { ensureRegionHeadlinesTable } = require('../db/regionHeadlines');
    ensureRegionHeadlinesTable()
        .then(scrapeRegionFeeds)
        .catch((err) => {
            console.error('Region feeds failed:', err.message);
            process.exitCode = 1;
        })
        .finally(() => pool.end());
}
