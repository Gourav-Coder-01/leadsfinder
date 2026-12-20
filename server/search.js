const UA = { 'User-Agent': 'LeadFinder/1.0 (personal lead research)' };
const OVERPASS = ['https://overpass-api.de/api/interpreter', 'https://overpass.private.coffee/api/interpreter', 'https://overpass.kumi.systems/api/interpreter'];

const TAGS = {
  restaurants: ['amenity=restaurant'], cafes: ['amenity=cafe'],
  salons: ['shop=hairdresser', 'shop=beauty'], 'beauty parlours': ['shop=beauty'],
  spas: ['leisure=spa', 'amenity=spa'], gyms: ['leisure=fitness_centre'],
  bakeries: ['shop=bakery'], dentists: ['amenity=dentist'],
};

function toWhatsApp(raw = '') {
  let d = raw.replace(/\D/g, '');
  if (d.startsWith('0')) d = d.slice(1);
  if (d.length === 10) d = '91' + d;
  return /^91[6-9]\d{9}$/.test(d) ? d : '';
}

const BAD_EMAIL = /\.(png|jpe?g|gif|svg|webp|css|js)$|sentry|wixpress|example\.|domain\.com|your@|@2x/i;
async function findEmail(site) {
  if (!site) return '';
  const base = (site.startsWith('http') ? site : 'http://' + site).replace(/\/$/, '');
  for (const url of [base, base + '/contact', base + '/contact-us']) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Mozilla/5.0' } });
      if (!r.ok) continue;
      const html = await r.text();
      const found = (html.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g) || []).filter((e) => !BAD_EMAIL.test(e));
      if (found.length) return found[0].toLowerCase();
    } catch { /* next */ }
  }
  return '';
}

async function pool(items, n, fn) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < items.length) { const k = i++; out[k] = await fn(items[k]); }
  }));
  return out;
}

async function geocode(place) {
  const u = `https://nominatim.openstreetmap.org/search?format=json&limit=1&countrycodes=in&q=${encodeURIComponent(place)}`;
  const r = await fetch(u, { headers: UA, signal: AbortSignal.timeout(15000) });
  const d = await r.json();
  return d[0] || null;
}

async function overpass(query) {
  const errs = [];
  for (let round = 0; round < 2; round++) {
    for (const ep of OVERPASS) {
      try {
        const r = await fetch(ep, {
          method: 'POST', headers: { ...UA, 'Content-Type': 'application/x-www-form-urlencoded' },
          body: 'data=' + encodeURIComponent(query), signal: AbortSignal.timeout(100000),
        });
        const text = await r.text();
        if (text.trimStart().startsWith('{')) return JSON.parse(text);
        const msg = (text.match(/(runtime error|rate_limited|too busy|timed out|out of memory)[^<]{0,80}/i) || [])[0] || `HTTP ${r.status}`;
        errs.push(msg);
      } catch (e) { errs.push(e.message); }
    }
    await new Promise((r) => setTimeout(r, 4000));
  }
  throw new Error(errs[errs.length - 1] || 'no response');
}

export async function search(body) {
  const { category = 'restaurants', city = 'Delhi', requirePhone = true, noWebsiteOnly = false,
    mobileOnly = false, findEmails = true } = body;
  const tags = TAGS[category];
  if (!tags) return { status: 400, data: { error: 'Unknown business type' } };

  try {
    const g = await geocode(`${city}, India`);
    if (!g) return { status: 404, data: { error: `Could not find "${city}" on the map` } };

    let scope, filter;
    if (g.osm_type === 'relation') { scope = `area(${3600000000 + Number(g.osm_id)})->.a;`; filter = '(area.a)'; }
    else { const [s, n, w, e] = g.boundingbox; scope = ''; filter = `(${s},${w},${n},${e})`; }

    const body = tags.map((t) => { const [k, v] = t.split('='); return `nwr["${k}"="${v}"]["name"]${filter};`; }).join('');
    const data = await overpass(`[out:json][timeout:90];${scope}(${body});out tags center 800;`);

    const seen = new Set();
    let leads = (data.elements || []).map((el) => {
      const t = el.tags || {};
      const phones = [t.phone, t['contact:phone'], t.mobile, t['contact:mobile']].filter(Boolean).join(';').split(/[;,]/).map((s) => s.trim()).filter(Boolean);
      const wa = toWhatsApp(t['contact:whatsapp'] || '') || phones.map(toWhatsApp).find(Boolean) || '';
      const addr = [t['addr:housenumber'], t['addr:street'], t['addr:suburb'], t['addr:city']].filter(Boolean).join(', ');
      return {
        id: `${el.type}/${el.id}`, name: t.name, address: addr, phone: phones[0] || '', whatsapp: wa,
        website: t.website || t['contact:website'] || '', email: t.email || t['contact:email'] || '',
        social: t['contact:instagram'] || t['contact:facebook'] || '',
        maps: `https://www.openstreetmap.org/${el.type}/${el.id}`,
      };
    }).filter((l) => { const k = l.name.toLowerCase() + l.phone; if (seen.has(k)) return false; seen.add(k); return true; });

    const scanned = leads.length;
    leads = leads
      .filter((l) => !requirePhone || l.phone)
      .filter((l) => !noWebsiteOnly || !l.website)
      .filter((l) => !mobileOnly || l.whatsapp)
      .sort((a, b) => (!a.website - !b.website) || (!!b.whatsapp - !!a.whatsapp));

    if (findEmails) {
      const need = leads.filter((l) => !l.email && l.website);
      const found = await pool(need, 5, (l) => findEmail(l.website));
      need.forEach((l, i) => { l.email = found[i]; });
    }
    return { status: 200, data: { scanned, leads } };
  } catch (e) {
    return { status: 502, data: { error: 'The free map server is busy or the area is too big. Try a smaller locality (e.g. "Lajpat Nagar, Delhi") or retry in a minute. (' + e.message + ')' } };
  }
}
