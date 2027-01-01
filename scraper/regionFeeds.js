// RSS and Atom feeds behind the region map on the World page, and the region
// each one covers. Read by scrapeRegionFeeds.js.
//
// Check a publisher's terms before adding its feed. Most RSS feeds are offered
// for personal use only, and several say outright that they can't be shown on
// another website (RNZ, Nikkei Asia, BBC, Al Jazeera, CS Monitor). Each one
// here allows it, on the condition noted, as checked on 2027-01-01. All of
// them want credit and a link, which every headline row already has, so keep
// `name` and `website` as they are.
//
// `icon` is only for outlets whose icon isn't at /favicon.ico (null for none).
//
// A region can also show outlets the scraper already reads: give the site in
// newsSites.js a `region`.

// Creative Commons (CC BY 3.0), and its feeds page invites embedding.
// https://globalvoices.org/feeds/
const GLOBAL_VOICES = { name: 'Global Voices', website: 'https://globalvoices.org' };
const globalVoices = (region, path) => ({ ...GLOBAL_VOICES, region, url: `https://globalvoices.org/-/world/${path}/feed/` });

// Creative Commons (CC BY-ND 4.0): the headline has to stay as written.
// https://theconversation.com/republishing-guidelines
const THE_CONVERSATION = { name: 'The Conversation', website: 'https://theconversation.com' };
const theConversation = (region, path) => ({ ...THE_CONVERSATION, region, url: `https://theconversation.com/${path}/articles.atom` });

// Asks only that the link back to the article is kept.
// https://en.mercopress.com/feeds
const MERCOPRESS = { name: 'MercoPress', website: 'https://en.mercopress.com', icon: null };

module.exports = [
    { ...MERCOPRESS, region: 'north-america', url: 'https://en.mercopress.com/rss/united-states' },
    theConversation('north-america', 'us/politics'),
    theConversation('north-america', 'ca/politics'),

    { ...MERCOPRESS, region: 'latin-america', url: 'https://en.mercopress.com/rss/latin-america' },
    globalVoices('latin-america', 'latin-america'),
    globalVoices('latin-america', 'caribbean'),

    // Free to use online with a link. https://ukrinform.net/info/about_agency.html
    { name: 'Ukrinform', website: 'https://www.ukrinform.net', region: 'europe', url: 'https://www.ukrinform.net/rss/block-lastnews', icon: 'https://www.ukrinform.net/img/favicon.ico' },
    theConversation('europe', 'topics/european-union-eu-539'),
    theConversation('europe', 'uk/politics'),
    globalVoices('europe', 'western-europe'),
    globalVoices('europe', 'eastern-central-europe'),

    // Headlines may go on a website if they credit allAfrica.com and link to
    // its home page. https://allafrica.com/misc/tools/rss.html
    { name: 'allAfrica.com', website: 'https://allafrica.com', region: 'africa', url: 'https://allafrica.com/tools/headlines/rdf/latest/headlines.rdf' },
    theConversation('africa', 'africa/politics'),
    globalVoices('africa', 'sub-saharan-africa'),

    theConversation('middle-east', 'topics/middle-east-361'),
    globalVoices('middle-east', 'middle-east-north-africa'),

    theConversation('asia', 'topics/asia-1576'),
    globalVoices('asia', 'east-asia'),
    globalVoices('asia', 'south-asia'),
    globalVoices('asia', 'central-asia-caucasus'),

    // "We encourage the use of NZ Herald RSS feeds as part of a website or
    // weblog", credited as nzherald.co.nz and without its logo. An old page,
    // but still up. https://nzherald.co.nz/nz/use-of-nz-herald-rss-feeds-on-your-site-or-weblog/4GEO4V33K7DKKRSLZQLUNACKF4
    {
        name: 'nzherald.co.nz',
        website: 'https://www.nzherald.co.nz',
        region: 'oceania',
        url: 'https://www.nzherald.co.nz/arc/outboundfeeds/rss/section/nz/?outputType=xml&_website=nzh',
        icon: null,
    },
    theConversation('oceania', 'au/politics'),
    theConversation('oceania', 'nz/politics'),
    globalVoices('oceania', 'oceania'),
];
