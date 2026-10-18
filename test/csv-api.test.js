'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { randomBytes, randomUUID, scryptSync } = require('node:crypto');
const { createServer } = require('../server');

const salt = randomBytes(16).toString('hex');
const password = 'a neutral csv integration test password';
const env = {
  SESSION_SECRET: 's'.repeat(64), WORKER_TOKEN: 'w'.repeat(64),
  ADMIN_EMAIL: 'csv-admin@example.org',
  ADMIN_PASSWORD_HASH: `scrypt:${salt}:${scryptSync(password, Buffer.from(salt, 'hex'), 64).toString('hex')}`,
};
const headers = ['scene_id', 'title', 'engine', 'character', 'prompt', 'motion_reference', 'character_reference', 'aspect', 'duration', 'notes'];
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6ZQAAAABJRU5ErkJggg==', 'base64');
const quote = value => /[",\r\n]/.test(String(value)) ? `"${String(value).replace(/"/g, '""')}"` : String(value);
function sourceFor(rows, newline = '\n') {
  return [headers, ...rows.map(row => headers.map(header => row[header] ?? ''))].map(row => row.map(quote).join(',')).join(newline) + newline;
}
function row(overrides = {}) {
  return {
    scene_id: 'MDCC-001', title: 'Community welcome', engine: 'local_h3',
    character: 'Approved signer', prompt: 'A signer welcomes visitors in a bright community room.',
    motion_reference: '', character_reference: 'signer.png', aspect: '9:16', duration: '5',
    notes: 'Internal review', ...overrides,
  };
}

class MemoryRepo {
  constructor() { this.reset(); }
  reset() {
    this.batches = []; this.queue = []; this.files = new Map(); this.content = [];
    this.putCalls = 0; this.createJobsCalls = 0; this.removed = [];
    this.failPutAt = 0; this.failCreateJobs = false; this.failFinalizeOnce = false;
  }
  async items() { return this.content; }
  async jobs() { return this.queue; }
  async csvBatches() { return this.batches.map(batch => ({ ...batch })); }
  async csvBatch(id) { return this.batches.find(batch => batch.id === id) || null; }
  async csvBatchByHash(hash) { return this.batches.find(batch => batch.source_sha256 === hash) || null; }
  async jobsForCsvBatch(id) { return this.queue.filter(job => job.csv_batch_id === id); }
  async createCsvBatch(value) {
    const batch = { id: randomUUID(), created_at: new Date().toISOString(), submitting: false, job_ids: [], ...value };
    this.batches.push(batch); return batch;
  }
  async lockCsvBatch(id) {
    const batch = await this.csvBatch(id);
    if (!batch || batch.submitting) return null;
    batch.submitting = true; return batch;
  }
  async updateCsvBatch(id, patch) {
    const batch = await this.csvBatch(id);
    if (!batch) return null;
    if (this.failFinalizeOnce && patch.job_ids?.length) {
      this.failFinalizeOnce = false; throw Error('Simulated batch metadata failure after committed jobs');
    }
    Object.assign(batch, patch); return batch;
  }
  async createJobs(values) {
    this.createJobsCalls++;
    if (this.failCreateJobs) throw Error('Simulated atomic database insert failure');
    for (const value of values) {
      for (const ref of value.references) assert.ok(this.files.has(ref.path), 'Store every reference before inserting queue rows');
    }
    const jobs = values.map((value, index) => ({ ...value, id: this.queue.length + index + 1, created_at: new Date().toISOString() }));
    this.queue.push(...jobs); return jobs;
  }
  async job(id) { return this.queue.find(job => job.id === id) || null; }
  async updateJob(id, patch, expected) {
    const job = await this.job(id);
    if (!job || (expected && job.status !== expected)) return null;
    Object.assign(job, patch); return job;
  }
  async claim(workerId, engine = 'local_h3') {
    const job = this.queue.find(item => item.status === 'queued' && (item.engine || 'local_h3') === engine);
    if (!job) return null;
    job.status = 'running'; job.worker_id = workerId; return job;
  }
  async put(key, bytes, type) {
    this.putCalls++;
    if (this.putCalls === this.failPutAt) throw Error('Simulated private storage failure');
    this.files.set(key, { bytes, type });
  }
  async get(key) {
    const file = this.files.get(key);
    if (!file) throw Error('Missing private object');
    return new Response(file.bytes, { headers: { 'content-type': file.type } });
  }
  async remove(paths) { this.removed.push(...paths); paths.forEach(key => this.files.delete(key)); }
}

test('private admin CSV import, validation, storage and batch queue', async t => {
  const repo = new MemoryRepo();
  const server = createServer(env, repo);
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = `http://127.0.0.1:${server.address().port}/api?action=`;
  let cookies = '', csrf = '';
  async function call(action, method = 'GET', data, anonymous = false) {
    const requestHeaders = anonymous ? {} : { Cookie: cookies };
    if (data && !(data instanceof FormData)) {
      requestHeaders['Content-Type'] = 'application/json'; data = JSON.stringify(data);
    }
    const response = await fetch(base + action, { method, headers: requestHeaders, body: data, redirect: 'manual' });
    if (!anonymous) {
      for (const header of response.headers.getSetCookie()) {
        const cookie = header.split(';')[0], name = cookie.split('=')[0];
        cookies = cookies.split('; ').filter(value => value && !value.startsWith(name + '=')).concat(cookie).join('; ');
      }
    }
    return response;
  }
  async function importBatch(rows, options = {}) {
    const source = options.source ?? sourceFor(rows);
    const response = await call('csv-import', 'POST', {
      source, original_source: options.original_source ?? source, filename: options.filename ?? 'mdcc-scenes.csv', csrf,
    });
    const data = await response.json();
    assert.equal(response.status, 200, JSON.stringify(data));
    assert.ok(data.batch?.id, 'Import returns a saved batch');
    return data.batch;
  }
  function submission(id, filenames = ['signer.png'], token = csrf) {
    const form = new FormData(); form.set('id', id); form.set('csrf', token);
    for (const filename of filenames) form.append('references[]', new Blob([png], { type: 'image/png' }), filename);
    return form;
  }
  async function readBatch(id) {
    const response = await call(`csv-batch&id=${id}`);
    assert.equal(response.status, 200); return response.json();
  }
  try {
    await t.test('all CSV data and mutations require an admin session', async () => {
      const id = randomUUID(), source = sourceFor([row()]);
      for (const action of ['csv-batches', `csv-batch&id=${id}`, `csv-source&id=${id}`]) {
        assert.equal((await call(action, 'GET', undefined, true)).status, 401);
      }
      assert.equal((await call('csv-import', 'POST', { source, original_source: source, filename: 'test.csv' }, true)).status, 401);
      assert.equal((await call('csv-submit', 'POST', submission(id), true)).status, 401);
      assert.equal(repo.batches.length, 0); assert.equal(repo.queue.length, 0);
    });

    csrf = (await (await call('bootstrap')).json()).csrf;
    assert.equal((await call('login', 'POST', { email: env.ADMIN_EMAIL, password, csrf })).status, 200);

    await t.test('imports and submissions enforce CSRF before writing', async () => {
      repo.reset(); const source = sourceFor([row()]);
      assert.equal((await call('csv-import', 'POST', { source, original_source: source, filename: 'test.csv', csrf: 'wrong' })).status, 403);
      const batch = await importBatch([row()]);
      assert.equal((await call('csv-submit', 'POST', submission(batch.id, ['signer.png'], 'wrong'))).status, 403);
      assert.equal(repo.queue.length, 0); assert.equal(repo.files.size, 0);
    });

    await t.test('malformed CSV returns actionable validation errors with no saved batch', async () => {
      repo.reset();
      const cases = [
        headers.join(',') + '\nMDCC-001,missing cells\n',
        sourceFor([row(), row({ title: 'Duplicate scene' })]),
        sourceFor([row()]).replace('scene_id,title,', 'scene_id,scene_id,'),
        headers.join(',') + '\n"unterminated',
      ];
      for (const source of cases) {
        const response = await call('csv-import', 'POST', { source, original_source: source, filename: 'invalid.csv', csrf });
        const data = await response.json();
        assert.equal(response.status, 400, JSON.stringify(data));
        assert.ok(Array.isArray(data.errors) && data.errors.length, 'Return CSV diagnostics, not a generic server error');
      }
      assert.equal(repo.batches.length, 0); assert.equal(repo.queue.length, 0); assert.equal(repo.files.size, 0);
    });

    await t.test('saved CSV preserves edited text and original Unicode bytes and deduplicates exact imports', async () => {
      repo.reset();
      const original = '\ufeff' + sourceFor([row({ notes: 'Café — original source' })], '\r\n');
      const source = sourceFor([row({ prompt: 'Welcome, visitors.\nPlease come inside.', notes: 'Edited for preview' })]);
      const batch = await importBatch([], { source, original_source: original });
      assert.equal(repo.batches[0].source, source); assert.equal(repo.batches[0].original_source, original);
      const detail = await readBatch(batch.id);
      assert.equal(detail.batch.id, batch.id); assert.equal(detail.batch.rows.length, 1);
      assert.equal(detail.readiness.ready, true, 'A structurally runnable batch does not need uploaded media for preview');
      const response = await call(`csv-source&id=${batch.id}`);
      assert.equal(response.status, 200);
      assert.equal(Buffer.from(await response.arrayBuffer()).toString('utf8'), original);
      const duplicate = await importBatch([], { source, original_source: original });
      assert.equal(duplicate.id, batch.id); assert.equal(repo.batches.length, 1);
      const listing = await (await call('csv-batches')).json();
      assert.deepEqual(listing.batches.map(value => value.id), [batch.id]);
      assert.equal(repo.queue.length, 0); assert.equal(repo.files.size, 0);
      assert.equal((await call(`csv-source&id=${batch.id}`, 'GET', undefined, true)).status, 401);
      assert.equal((await call(`csv-batch&id=${batch.id}`, 'GET', undefined, true)).status, 401);
    });

    await t.test('unsupported engines and motion-reference rows stay reviewable but never queue', async () => {
      for (const unsupported of [row({ engine: 'kling_motion' }), row({ motion_reference: 'welcome-motion.mp4' })]) {
        repo.reset();
        const batch = await importBatch([row({ scene_id: 'MDCC-READY' }), unsupported]);
        const detail = await readBatch(batch.id);
        assert.equal(detail.readiness.ready, false);
        assert.ok(detail.readiness.errors.length);
        const response = await call('csv-submit', 'POST', submission(batch.id));
        assert.equal(response.status, 400);
        assert.equal(repo.queue.length, 0, 'A mixed batch must not partially queue supported rows');
        assert.equal(repo.files.size, 0); assert.equal(repo.createJobsCalls, 0);
      }
    });

    await t.test('missing or mismatched filenames do not upload media or create partial jobs', async () => {
      repo.reset();
      const batch = await importBatch([row(), row({ scene_id: 'MDCC-002', character_reference: 'second-signer.png' })]);
      for (const filenames of [[], ['signer.png'], ['wrong.png', 'second-signer.png']]) {
        const response = await call('csv-submit', 'POST', submission(batch.id, filenames));
        assert.equal(response.status, 400);
        assert.equal(repo.queue.length, 0); assert.equal(repo.files.size, 0); assert.equal(repo.putCalls, 0);
        assert.equal(repo.batches[0].submitting, false, 'Validation must leave the batch retryable');
      }
    });

    await t.test('local H3 submission preserves scene content and repeated submission returns the same jobs', async () => {
      repo.reset();
      const prompt = '  Welcome, café visitors.\nThe signer says "hello" in the community room.  ';
      const rows = [row({ prompt, notes: 'Keep authored text — no additions' }), row({ scene_id: 'MDCC-002', title: 'Class invitation', aspect: '16:9', duration: '10' })];
      const batch = await importBatch(rows);
      let response = await call('csv-submit', 'POST', submission(batch.id));
      let result = await response.json();
      assert.equal(response.status, 200, JSON.stringify(result));
      const ids = result.ids;
      assert.equal(ids.length, 2); assert.equal(repo.queue.length, 2); assert.equal(repo.createJobsCalls, 1);
      for (let index = 0; index < rows.length; index++) {
        const job = repo.queue[index], scene = rows[index];
        assert.equal(job.scene_id, scene.scene_id); assert.equal(job.engine, 'local_h3');
        assert.equal(job.character, scene.character); assert.equal(job.prompt, scene.prompt);
        assert.equal(job.notes, scene.notes); assert.equal(job.csv_batch_id, batch.id);
        assert.equal(job.status, 'queued'); assert.equal(job.seconds, Number(scene.duration));
        assert.equal(job.references.length, 1); assert.ok(repo.files.has(job.references[0].path));
      }
      assert.equal(repo.queue[0].aspect, 'portrait'); assert.equal(repo.queue[1].aspect, 'landscape');
      const uploads = repo.putCalls;
      response = await call('csv-submit', 'POST', submission(batch.id, [])); result = await response.json();
      assert.equal(response.status, 200, JSON.stringify(result)); assert.deepEqual(result.ids, ids);
      assert.equal(repo.queue.length, 2); assert.equal(repo.createJobsCalls, 1); assert.equal(repo.putCalls, uploads);
      assert.deepEqual(repo.batches[0].job_ids, ids); assert.equal(repo.batches[0].submitting, false);
    });

    await t.test('a submission already in progress rejects concurrent requests', async () => {
      repo.reset(); const batch = await importBatch([row()]); repo.batches[0].submitting = true;
      assert.equal((await call('csv-submit', 'POST', submission(batch.id))).status, 409);
      assert.equal(repo.queue.length, 0); assert.equal(repo.files.size, 0);
    });

    await t.test('storage and atomic queue failures clean uploaded objects and release the batch lock', async () => {
      for (const failure of ['storage', 'database']) {
        repo.reset();
        const batch = await importBatch([row(), row({ scene_id: 'MDCC-002', character_reference: 'second-signer.png' })]);
        if (failure === 'storage') repo.failPutAt = 2; else repo.failCreateJobs = true;
        const response = await call('csv-submit', 'POST', submission(batch.id, ['signer.png', 'second-signer.png']));
        assert.equal(response.status, 500);
        assert.equal(repo.queue.length, 0); assert.equal(repo.files.size, 0);
        assert.ok(repo.removed.length, 'Remove successfully uploaded objects after the failure');
        assert.equal(repo.batches[0].submitting, false); assert.deepEqual(repo.batches[0].job_ids, []);
        repo.failPutAt = 0; repo.failCreateJobs = false;
        const retry = await call('csv-submit', 'POST', submission(batch.id, ['signer.png', 'second-signer.png']));
        assert.equal(retry.status, 200); assert.equal(repo.queue.length, 2);
      }
    });

    await t.test('retry recovers committed jobs when final batch metadata could not be saved', async () => {
      repo.reset(); const batch = await importBatch([row()]); repo.failFinalizeOnce = true;
      const response = await call('csv-submit', 'POST', submission(batch.id));
      assert.equal(response.status, 500);
      assert.equal(repo.queue.length, 1, 'The atomic queue insert already succeeded');
      assert.ok(repo.files.size, 'References belonging to committed jobs must remain available');
      assert.equal(repo.removed.length, 0);
      const ids = repo.queue.map(job => job.id), uploads = repo.putCalls;
      const retry = await call('csv-submit', 'POST', submission(batch.id, []));
      const result = await retry.json();
      assert.equal(retry.status, 200, JSON.stringify(result)); assert.deepEqual(result.ids, ids);
      assert.equal(repo.queue.length, 1); assert.equal(repo.createJobsCalls, 1); assert.equal(repo.putCalls, uploads);
      assert.deepEqual(repo.batches[0].job_ids, ids); assert.equal(repo.batches[0].submitting, false);
    });
  } finally {
    await new Promise(resolve => server.close(resolve));
  }
});
