'use strict';

/**
 * Build-time search index for the site-wide autocomplete search.
 * Produces a flat array of { id, label, type, url, meta, keywords } entries
 * consumed by /search-index.json and public/js/sns-search.js.
 */
const fs = require('node:fs');
const path = require('node:path');

const ROOT = path.join(__dirname, '..', '..');
const PAGES = path.join(ROOT, 'src', 'pages');

function readJson(rel, fallback) {
  try {
    return JSON.parse(fs.readFileSync(path.join(ROOT, rel), 'utf8'));
  } catch {
    return fallback;
  }
}

function parseFrontMatter(file) {
  try {
    const raw = fs.readFileSync(file, 'utf8').slice(0, 4000);
    const m = raw.match(/^---\s*([\s\S]*?)\s*---/);
    const out = { title: '', permalink: '' };
    if (!m) return out;
    const body = m[1];
    const grab = (key) => {
      const line = body.split('\n').find((l) => l.trim().startsWith(key + ':'));
      if (!line) return '';
      let v = line.slice(key.length + 1).trim();
      v = v.replace(/^["']|["']$/g, '');
      return v.replace(/"/g, '"').trim();
    };
    out.title = grab('title');
    out.permalink = grab('permalink');
    return out;
  } catch {
    return { title: '', permalink: '' };
  }
}

function slugFromFile(name) {
  return name.replace(/\.njk$/, '');
}

function scanDir(dir, type, group, metaFn) {
  const full = path.join(PAGES, dir);
  if (!fs.existsSync(full)) return [];
  const out = [];
  for (const name of fs.readdirSync(full)) {
    if (!name.endsWith('.njk')) continue;
    const fm = parseFrontMatter(path.join(full, name));
    const slug = slugFromFile(name);
    const permalink = fm.permalink || `/${dir}/${slug}/`;
    const url = permalink.replace(/index\.html$/, '').replace(/\/+$/, '') + '/';
    out.push({
      id: `${type}:${slug}`,
      label: fm.title || slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' '),
      type,
      group,
      url,
      meta: metaFn ? metaFn(slug, fm) : '',
      keywords: [slug.replace(/-/g, ' '), ...(fm.title ? fm.title.toLowerCase().split(/\s+/) : [])],
    });
  }
  return out;
}

function collectServices(conciergeCat) {
  const typeUrl = {
    tour: (slug) => `/tours/${slug}/`,
    experience: (slug) => `/experiences/${slug}/`,
    package: (slug) => `/packages/${slug}/`,
    transfer: (slug) => (fs.existsSync(path.join(PAGES, 'transfers', `${slug}.njk`)) ? `/transfers/${slug}/` : '/transfers/'),
    rental: () => '/self-drive/',
  };
  const groupOf = {
    tour: 'Tours & Experiences',
    experience: 'Tours & Experiences',
    package: 'Packages',
    transfer: 'Transfers & Rentals',
    rental: 'Transfers & Rentals',
  };
  const typeLabel = {
    tour: 'Tour', experience: 'Experience', package: 'Package',
    transfer: 'Transfer', rental: 'Rental',
  };
  const out = [];
  for (const s of conciergeCat.services || []) {
    const build = typeUrl[s.type] || typeUrl.tour;
    const url = build(s.slug);
    if (!s.name) continue;
    const keywords = new Set([s.slug.replace(/-/g, ' ')]);
    for (const w of String(s.name).toLowerCase().split(/\s+/)) if (w.length > 2) keywords.add(w);
    for (const k of [s.category, s.location, s.duration, s.type, typeLabel[s.type]].filter(Boolean)) {
      if (typeof k === 'string') for (const w of k.toLowerCase().split(/[^a-z0-9]+/)) if (w.length > 2) keywords.add(w);
    }
    for (const arr of [s.interests, s.includes, s.zones]) {
      if (Array.isArray(arr)) for (const it of arr) {
        if (typeof it === 'string') for (const w of it.toLowerCase().split(/[^a-z0-9]+/)) if (w.length > 2) keywords.add(w);
      }
    }
    if (s.pricing && typeof s.pricing === 'object' && s.pricing.display) keywords.add(s.pricing.display.toLowerCase());
    out.push({
      id: `svc:${s.slug}`,
      label: s.name,
      type: s.type,
      group: groupOf[s.type] || 'Tours & Experiences',
      url,
      meta: `${typeLabel[s.type] || ''}${s.duration ? ' · ' + s.duration : ''}${s.pricing && s.pricing.display ? ' · ' + s.pricing.display : ''}`.replace(/^ · /, ''),
      keywords: [...keywords],
    });
  }
  return out;
}

function collectHotels() {
  const out = [];
  const full = path.join(PAGES, 'hotels');
  if (!fs.existsSync(full)) return out;
  for (const name of fs.readdirSync(full)) {
    if (!name.endsWith('.njk')) continue;
    const fm = parseFrontMatter(path.join(full, name));
    const slug = slugFromFile(name);
    out.push({
      id: `hotel:${slug}`,
      label: fm.title || slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' '),
      type: 'hotel',
      group: 'Hotels',
      url: `/hotels/${slug}/`,
      meta: 'Partner hotel · stay & tour bundles',
      keywords: [slug.replace(/-/g, ' '), ...(fm.title ? fm.title.toLowerCase().split(/\s+/) : [])],
    });
  }
  return out;
}

function collectAreas() {
  const out = [];
  const full = path.join(PAGES, 'areas');
  if (!fs.existsSync(full)) return out;
  for (const name of fs.readdirSync(full)) {
    if (!name.endsWith('.njk')) continue;
    const slug = slugFromFile(name);
    const label = slug.split('-').map((w) => w[0].toUpperCase() + w.slice(1)).join(' ');
    out.push({
      id: `area:${slug}`,
      label,
      type: 'area',
      group: 'Areas & Destinations',
      url: `/areas/${slug}/`,
      meta: 'Beach area guide',
      keywords: [slug.replace(/-/g, ' '), label.toLowerCase(), 'beach', 'zanzibar'],
    });
  }
  return out;
}

function collectBlogAndAttractions() {
  return [
    ...scanDir('blog', 'blog', 'Guides, Attractions & Info', (slug, fm) => (fm.permalink ? '' : 'Travel guide')),
    ...scanDir('attractions', 'attraction', 'Guides, Attractions & Info', (slug, fm) => (fm.permalink ? '' : 'Attraction')),
  ];
}

function staticHubs() {
  const hubs = [
    ['All Tours', '/tours/', 'Tours & Experiences'],
    ['Experiences & Private Charters', '/experiences/', 'Tours & Experiences'],
    ['Packages & Itineraries', '/packages/', 'Packages'],
    ['Mainland Safaris', '/safaris/', 'Tours & Experiences'],
    ['Airport & Island Transfers', '/transfers/', 'Transfers & Rentals'],
    ['Self-Drive & Rentals', '/self-drive/', 'Transfers & Rentals'],
    ['Partner Hotels', '/hotels/', 'Hotels'],
    ['Areas & Beaches', '/areas/', 'Areas & Destinations'],
    ['Attractions', '/attractions/', 'Guides, Attractions & Info'],
    ['Compare Tours', '/compare-tours/', 'Guides, Attractions & Info'],
    ['Budget Calculator', '/budget-calculator/', 'Guides, Attractions & Info'],
    ['Full Price List', '/pricing/', 'Guides, Attractions & Info'],
    ['Custom Itinerary', '/custom-itinerary/', 'Guides, Attractions & Info'],
    ['Family Travel', '/family-travel/', 'Guides, Attractions & Info'],
    ['Honeymoon Packages', '/honeymoon-packages/', 'Packages'],
    ['Travel Guide', '/travel-guide/', 'Guides, Attractions & Info'],
    ['Health & Safety', '/health-safety/', 'Guides, Attractions & Info'],
    ['Blog & Guides', '/blog/', 'Guides, Attractions & Info'],
    ['Free Zanzibar Google Map', '/guides/free-zanzibar-map/', 'Guides, Attractions & Info'],
    ['Zanzibar Map Pack', '/guides/zanzibar-map-pack/', 'Guides, Attractions & Info'],
    ['Zanzibar Planning Kit', '/guides/zanzibar-planning-kit/', 'Guides, Attractions & Info'],
    ['Zanzibar Explorer Bundle', '/guides/zanzibar-explorer-bundle/', 'Guides, Attractions & Info'],
    ['Spice & Sail Insider Club', '/guides/insider/', 'Guides, Attractions & Info'],
    ['About Us', '/about/', 'Guides, Attractions & Info'],
    ['Contact', '/contact/', 'Guides, Attractions & Info'],
    ['Cancellation Policy', '/cancellation/', 'Guides, Attractions & Info'],
  ];
  return hubs.map(([label, url, group], i) => ({
    id: `hub:${i}`,
    label,
    type: 'info',
    group,
    url,
    meta: '',
    keywords: [label.toLowerCase(), ...label.toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2)],
  }));
}

module.exports = function () {
  const conciergeCat = readJson('src/data/concierge-catalogue.json', { services: [] });
  const searchIndex = [
    ...collectServices(conciergeCat),
    ...collectHotels(),
    ...collectAreas(),
    ...collectBlogAndAttractions(),
    ...staticHubs(),
  ];
  return {
    version: 1,
    count: searchIndex.length,
    items: searchIndex,
  };
};
