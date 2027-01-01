/* A stand-in for the family database, enforcing what sync-rules.json says.
   Set RULES_CHECKER to a targaryen install to judge every request with the
   real rules file instead. */
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';

const rules = JSON.parse(readFileSync(new URL('../sync-rules.json', import.meta.url)));
export function fakebase() {
  const db = {};                                  // { folder: { heroId: record } }
  let real = null;
  if (process.env.RULES_CHECKER) real = createRequire(import.meta.url)(process.env.RULES_CHECKER).database;
  const as = () => real(rules, { runebreaker: structuredClone(db) }).as(null);
  const mayRead = f => (real ? as().read(`/runebreaker/${f}`).allowed : /^[0-9a-f]{40}$/.test(f));
  const mayWrite = (f, id, v) => (real ? as().write(`/runebreaker/${f}/${id}`, v).allowed
    : /^[0-9a-f]{40}$/.test(f) && /^p[0-9]{5,25}$/.test(id) && !!v && Object.keys(v).sort().join() === 'ct,iv,rev'
      && v.rev === (db[f]?.[id]?.rev || 0) + 1 && typeof v.iv === 'string' && v.iv.length === 16 && typeof v.ct === 'string' && v.ct.length < 400000);
  const state = { db, offline: false, writes: 0, reads: 0, mayRead, mayWrite };
  /** method, '/runebreaker/<folder>[/<hero>].json', body text -> [status, body] */
  state.handle = (method, path, body) => {
    const [, root, folder, id] = path.replace(/\.json$/, '').split('/');
    if (root !== 'runebreaker' || !folder) return [401, { error: 'Permission denied' }];
    if (method === 'GET') {
      if (!mayRead(folder)) return [401, { error: 'Permission denied' }];
      state.reads++; return [200, id ? db[folder]?.[id] ?? null : db[folder] ?? null];
    }
    if (method !== 'PUT' || !id) return [401, { error: 'Permission denied' }];
    const v = JSON.parse(body);
    if (!mayWrite(folder, id, v)) return [401, { error: 'Permission denied' }];
    state.writes++; (db[folder] ||= {})[id] = v; return [200, v];
  };
  state.fetch = async (url, init = {}) => {
    if (state.offline) throw new TypeError('Failed to fetch');
    const [status, body] = state.handle(init.method || 'GET', new URL(url).pathname, init.body);
    return { ok: status < 300, status, json: async () => structuredClone(body) };
  };
  state.listen = () => new Promise(done => {
    const s = createServer((q, r) => {
      const cors = { 'access-control-allow-origin': '*', 'access-control-allow-methods': 'GET, PUT', 'access-control-allow-headers': 'content-type', 'content-type': 'application/json' };
      if (q.method === 'OPTIONS') return r.writeHead(200, cors).end();
      let t = ''; q.on('data', d => { t += d; }).on('end', () => { const [c, b] = state.handle(q.method, new URL(q.url, 'http://x').pathname, t); r.writeHead(c, cors).end(JSON.stringify(b)); });
    });
    s.listen(0, '127.0.0.1', () => { state.close = () => { s.closeAllConnections(); s.close(); }; done(`http://127.0.0.1:${s.address().port}`); });
  });
  return state;
}
