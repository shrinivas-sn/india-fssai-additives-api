import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { createApp } from '../src/app.js';

let server;
let baseUrl;

async function getJson(pathname) {
  const res = await fetch(`${baseUrl}${pathname}`, {
    headers: { Origin: 'https://example.invalid', Accept: 'application/json' },
  });
  const body = await res.json();
  return { status: res.status, headers: res.headers, body };
}

before(async () => {
  const { app } = createApp({ rateLimit: false, quiet: true });
  server = http.createServer(app);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();
  baseUrl = `http://127.0.0.1:${port}`;
});

after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
});

describe('FSSAI Additives REST API', () => {
  it('returns 200 and CORS * on / and /health', async () => {
    for (const route of ['/', '/health']) {
      const { status, headers, body } = await getJson(route);
      assert.equal(status, 200);
      assert.equal(headers.get('access-control-allow-origin'), '*');
      assert.equal(body.success, true);
      assert.equal(body.data.status, 'operational');
      assert.ok(body.meta.attribution.includes('FSSAI'));
    }
  });

  it('searches additives via /v1/additives and validates filters', async () => {
    const res = await getJson('/v1/additives?q=benzoate');
    assert.equal(res.status, 200);
    assert.ok(res.body.data.some((a) => a.ins === '211'));

    const gmpRes = await getJson('/v1/additives?gmp=true&limit=10');
    assert.equal(gmpRes.status, 200);
    assert.equal(gmpRes.body.data.length, 10);
    assert.ok(gmpRes.body.data.every((a) => a.gmp_table === true));

    const grpRes = await getJson('/v1/additives?group=BENZOATES');
    assert.equal(grpRes.status, 200);
    assert.ok(grpRes.body.data.some((a) => a.ins === '211'));

    const badParam = await getJson('/v1/additives?limit=999');
    assert.equal(badParam.status, 400);
    assert.equal(badParam.body.success, false);

    const badGroup = await getJson('/v1/additives?group=NO_SUCH_GROUP');
    assert.equal(badGroup.status, 404);
    assert.ok(badGroup.body.error.message.includes('BENZOATES'));
  });

  it('looks up individual INS additives including group-inherited provisions', async () => {
    const ins211 = await getJson('/v1/additives/211');
    assert.equal(ins211.status, 200);
    assert.equal(ins211.body.data.ins, '211');
    assert.ok(ins211.body.data.groups.includes('BENZOATES'));
    assert.ok(ins211.body.data.provisions.length > 0);
    assert.ok(ins211.body.data.provisions.some((p) => p.via_group === 'BENZOATES'));

    // Prefixed INS lookup and sub-lettered INS lookup
    const ins322 = await getJson('/v1/additives/INS%20322(i)');
    assert.equal(ins322.status, 200);
    assert.equal(ins322.body.data.ins, '322(i)');

    const missing = await getJson('/v1/additives/999999');
    assert.equal(missing.status, 404);
  });

  it('lists and resolves food categories and their permitted additives', async () => {
    const cats = await getJson('/v1/categories?level=1');
    assert.equal(cats.status, 200);
    assert.equal(cats.body.data.length, 16);

    const c112 = await getJson('/v1/categories/1.1.2');
    assert.equal(c112.status, 200);
    assert.equal(c112.body.data.code, '1.1.2');
    assert.ok(c112.body.data.ancestors.some((a) => a.code === '1.0'));

    const c112Add = await getJson('/v1/categories/1.1.2/additives');
    assert.equal(c112Add.status, 200);
    assert.ok(c112Add.body.data.direct_provisions.length > 10);
    assert.equal(c112Add.body.data.gmp_table_applies, true);

    const c111Add = await getJson('/v1/categories/1.1.1/additives');
    assert.equal(c111Add.status, 200);
    assert.equal(c111Add.body.data.no_additives_permitted, true);
    assert.equal(c111Add.body.data.excluded_by_annex_to_gmp, true);

    const c13 = await getJson('/v1/categories/13.0/additives');
    assert.equal(c13.status, 200);
    assert.equal(c13.body.data.special_standard_reference, true);
  });

  it('serves notes, groups, functional classes, and provenance meta', async () => {
    const notes = await getJson('/v1/notes?note=52');
    assert.equal(notes.status, 200);
    assert.equal(notes.body.data[0].note_no, '52');

    const grps = await getJson('/v1/notes?type=groups');
    assert.equal(grps.status, 200);
    assert.equal(grps.body.data.length, 17);

    const fc = await getJson('/v1/functional-classes');
    assert.equal(fc.status, 200);
    assert.equal(fc.body.data.length, 27);

    const meta = await getJson('/v1/meta');
    assert.equal(meta.status, 200);
    assert.ok(meta.body.data.source.sha256);

    const notFound = await getJson('/v1/unknown-route');
    assert.equal(notFound.status, 404);
    assert.equal(notFound.body.success, false);
  });
});
