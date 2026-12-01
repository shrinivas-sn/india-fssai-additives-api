import { describe, it, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';

async function getJson(server, path) {
  const { port } = server.address();
  const res = await fetch(`http://127.0.0.1:${port}${path}`);
  return { status: res.status, json: await res.json() };
}

describe('known-truths (independent secondary sources)', () => {
  let server;

  before(async () => {
    const { app } = createApp({ rateLimit: false, quiet: true });
    server = app.listen(0, '127.0.0.1');
    await new Promise((r) => server.once('listening', r));
  });

  after(async () => {
    await new Promise((r) => server.close(r));
  });

  // Source: https://codex.fao.org/codex-texts/codex-online-databases/gsfa/food-additives-list
  // Quote: "Sodium benzoate (211)"
  it('INS 211 is Sodium benzoate', async () => {
    const { status, json } = await getJson(server, '/v1/additives/211');
    assert.equal(status, 200);
    assert.match(json.data.name, /sodium benzoate/i);
  });

  // Source: https://codex.fao.org/codex-texts/codex-online-databases/gsfa/food-additives-list
  // Quote: "Citric acid (330)"
  it('INS 330 is Citric acid', async () => {
    const { status, json } = await getJson(server, '/v1/additives/330');
    assert.equal(status, 200);
    assert.match(json.data.name, /citric acid/i);
  });

  // Source: https://codex.fao.org/codex-texts/codex-online-databases/gsfa/food-additives-list
  // Quote: "Tartrazine (102)"
  it('INS 102 is Tartrazine', async () => {
    const { status, json } = await getJson(server, '/v1/additives/102');
    assert.equal(status, 200);
    assert.match(json.data.name, /tartrazine/i);
  });

  // Source: https://codex.fao.org/codex-texts/codex-online-databases/gsfa/food-additives-list
  // Quote: "Acesulfame potassium (950)"
  it('INS 950 is Acesulfame potassium', async () => {
    const { status, json } = await getJson(server, '/v1/additives/950');
    assert.equal(status, 200);
    assert.match(json.data.name, /acesulfame/i);
  });

  // Source: https://codex.fao.org/codex-texts/codex-online-databases/gsfa/food-additives-list
  // Quote: "Ascorbic acid, L- (300)"
  it('INS 300 is Ascorbic acid', async () => {
    const { status, json } = await getJson(server, '/v1/additives/300');
    assert.equal(status, 200);
    assert.match(json.data.name, /ascorbic acid/i);
  });
});
