const cheerio = require('cheerio');

// Reads the stories out of an RSS or Atom feed, as
// { title, url, publishedAt, categories }. Entries missing a title, a web
// link or a date are left out: the date is what puts them in order.
module.exports = function parseFeed(xml) {
    const $ = cheerio.load(xml, { xml: true });
    const text = (el, name) => $(el).children(name).first().text().trim();

    return $('item, entry').toArray().flatMap((el) => {
        // Titles are often escaped twice ("Trump&amp;#8217;s"), and Atom
        // allows HTML in them, so read them as HTML too.
        const title = cheerio.load(text(el, 'title'), null, false).root().text().replace(/\s+/g, ' ').trim();

        // RSS puts the address in the element, Atom in an attribute, where
        // "alternate" (the default) is the page itself.
        const atomLink = $(el).children('link[href]').filter((_, link) => ($(link).attr('rel') || 'alternate') === 'alternate');
        const href = atomLink.first().attr('href') || text(el, 'link');

        const publishedAt = new Date(text(el, 'pubDate') || text(el, 'published') || text(el, 'dc\\:date') || text(el, 'updated'));

        if (!title || !/^https?:\/\//.test(href) || isNaN(publishedAt)) return [];
        const categories = $(el).children('category').toArray().map((c) => $(c).text().trim() || $(c).attr('term') || '');
        return [{ title, url: href, publishedAt, categories }];
    });
};
