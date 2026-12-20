import { useState, useMemo } from 'react';

const CITIES = ['Delhi', 'Noida', 'Gurugram', 'Mumbai', 'Pune', 'Bengaluru', 'Hyderabad', 'Chennai', 'Kolkata', 'Jaipur', 'Ahmedabad', 'Lucknow'];
const CATEGORIES = ['restaurants', 'cafes', 'salons', 'beauty parlours', 'spas', 'gyms', 'bakeries', 'dentists'];
const PER_PAGE = 10;

const defaultMsg = (n) =>
  `Hi ${n}! I'm Gourav from Vrags Web Solutions. I noticed your business doesn't have a website of its own yet. I'd like to design a free homepage for you - no obligation. Can I send a quick preview?`;

export default function App() {
  const [f, setF] = useState({ category: 'salons', city: 'Pune', requirePhone: true, noWebsiteOnly: false, mobileOnly: false, findEmails: true });
  const [leads, setLeads] = useState([]);
  const [scanned, setScanned] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [page, setPage] = useState(0);
  const [done, setDone] = useState(() => JSON.parse(localStorage.getItem('contacted') || '[]'));

  const set = (k) => (e) => setF({ ...f, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });

  async function search(e) {
    e.preventDefault();
    setLoading(true); setError(''); setPage(0);
    try {
      const r = await fetch('/api/search', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(f) });
      const d = await r.json();
      if (!r.ok) throw new Error(d.error);
      setLeads(d.leads); setScanned(d.scanned);
    } catch (err) { setError(err.message); setLeads([]); }
    setLoading(false);
  }

  const mark = (id) => { const n = [...new Set([...done, id])]; setDone(n); localStorage.setItem('contacted', JSON.stringify(n)); };
  const visible = useMemo(() => leads.slice(page * PER_PAGE, (page + 1) * PER_PAGE), [leads, page]);
  const pages = Math.ceil(leads.length / PER_PAGE);

  function exportCsv() {
    const head = ['Name', 'Phone', 'WhatsApp', 'Email', 'Website', 'Address', 'Map'];
    const rows = leads.map((l) => [l.name, l.phone, l.whatsapp, l.email, l.website, l.address, l.maps]);
    const csv = [head, ...rows].map((r) => r.map((v) => `"${String(v ?? '').replace(/"/g, '""')}"`).join(',')).join('\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
    a.download = `leads-${f.category}-${f.city}.csv`; a.click();
  }

  return (
    <main>
      <header><h1>Lead Finder</h1><p>Find local businesses with phone numbers and no website, and message them on WhatsApp.</p></header>

      <form onSubmit={search} className="panel">
        <label>Business type<select value={f.category} onChange={set('category')}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
        <label>City<input list="cities" value={f.city} onChange={set('city')} /><datalist id="cities">{CITIES.map((c) => <option key={c} value={c} />)}</datalist></label>
        <p className="hint">Data comes from OpenStreetMap: free, no key. Coverage of small Indian businesses varies by area, so try nearby localities too (e.g. "Baner, Pune").</p>
        <div className="checks">
          <label><input type="checkbox" checked={f.requirePhone} onChange={set('requirePhone')} /> Must have phone</label>
          <label><input type="checkbox" checked={f.noWebsiteOnly} onChange={set('noWebsiteOnly')} /> No website only</label>
          <label><input type="checkbox" checked={f.mobileOnly} onChange={set('mobileOnly')} /> Mobile numbers only</label>
          <label><input type="checkbox" checked={f.findEmails} onChange={set('findEmails')} /> Look up emails</label>
        </div>
        <button disabled={loading}>{loading ? 'Searching…' : 'Find leads'}</button>
      </form>

      {error && <p className="error">{error}</p>}

      {leads.length > 0 && (
        <section>
          <div className="bar">
            <span><b>{leads.length}</b> leads from {scanned} businesses found</span>
            <button className="ghost" onClick={exportCsv}>Download CSV</button>
          </div>
          <div className="scroll">
            <table>
              <thead><tr><th>Business</th><th>Phone / WhatsApp</th><th>Website</th><th>Email</th><th></th></tr></thead>
              <tbody>
                {visible.map((l) => (
                  <tr key={l.id} className={done.includes(l.id) ? 'done' : ''}>
                    <td><a href={l.maps} target="_blank" rel="noreferrer">{l.name}</a><small>{l.address}</small></td>
                                        <td>{l.whatsapp ? '+' + l.whatsapp : l.phone || '-'}</td>
                    <td>{l.website ? <a href={l.website.startsWith('http') ? l.website : 'http://' + l.website} target="_blank" rel="noreferrer">Has site</a> : <b className="tag">None</b>}</td>
                    <td>{l.email || (l.social ? 'social only' : '-')}</td>
                    <td>{l.whatsapp && (
                      <a className="wa" onClick={() => mark(l.id)} target="_blank" rel="noreferrer"
                        href={`https://wa.me/${l.whatsapp}?text=${encodeURIComponent(defaultMsg(l.name))}`}>
                        {done.includes(l.id) ? 'Sent' : 'Message'}</a>)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {pages > 1 && (
            <div className="pager">
              <button className="ghost" disabled={page === 0} onClick={() => setPage(page - 1)}>Previous</button>
              <span>Page {page + 1} of {pages}</span>
              <button className="ghost" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Next</button>
            </div>
          )}
        </section>
      )}
      {!loading && !error && leads.length === 0 && scanned > 0 && <p className="empty">No matches. Untick "Must have phone" or "No website only", or try a nearby locality.</p>}
    </main>
  );
}
