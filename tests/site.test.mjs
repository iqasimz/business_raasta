import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { labels } from '../assets/i18n.mjs';
import { cards, sources, stages, glossary, topics } from '../assets/content.mjs';
import { fieldNames, fields, coverage, checklist, initialState, missingFields, restore, reviewsFor, routeFromHash, samples, setReview } from '../assets/state.mjs';

const ids = profile => checklist(profile).map(card => card.id);

test('clothing shop and café get distinct sourced checks', () => {
  assert.equal(coverage(samples.clothing), 'supported');
  assert.deepEqual(ids(samples.clothing), ['R01', 'R09', 'R02', 'R06', 'R03', 'R04', 'R08', 'R10']);
  assert.deepEqual(ids(samples.cafe), ['R01', 'R09', 'R02', 'R06', 'R03', 'R05', 'R08', 'R07', 'R10']);
  assert.deepEqual(ids({...samples.cafe, ownership: 'undecided'}), ['R01', 'R09', 'R02', 'R06', 'R03', 'R08', 'R07', 'R10']);
});

test('unsupported and incomplete selections never claim to provide tailored checks', () => {
  assert.deepEqual(missingFields({activity: 'cafe'}), ['location', 'premises', 'ownership']);
  assert.equal(coverage({location: 'ict'}), 'empty');
  for (const profile of [
    {...samples.cafe, location: 'outside'}, {...samples.cafe, premises: 'residential'},
    {...samples.cafe, premises: 'online'}, {...samples.clothing, activity: 'otherActivity'},
  ]) {
    assert.equal(coverage(profile), 'unsupported');
    assert.deepEqual(checklist(profile), []);
  }
  const partnership = {...samples.clothing, ownership: 'otherOwnership'};
  assert.equal(coverage(partnership), 'ownership');
  assert.deepEqual(checklist(partnership), []);
});

test('language, source filter, unfinished answers and per-scenario progress round-trip independently', () => {
  const state = initialState();
  state.draft = {location: 'outside', activity: 'clothing'};
  state.profile = {...samples.clothing};
  state.sample = 'clothing';
  setReview(state, 'R04', true);
  setReview(state, 'R07', true);
  state.lang = 'ur';
  state.sourceFilter = 'tax';
  state.profile = {...samples.cafe};
  state.sample = 'cafe';
  setReview(state, 'R07', true);
  const restored = restore(JSON.stringify(state));
  assert.deepEqual(restored.draft, {location: 'outside', activity: 'clothing'});
  assert.equal(restored.lang, 'ur');
  assert.equal(restored.sourceFilter, 'tax');
  assert.equal(restored.sample, 'cafe');
  assert.deepEqual(reviewsFor(restored), ['R07']);
  restored.profile = {...samples.clothing};
  assert.deepEqual(reviewsFor(restored), ['R04']);
  setReview(restored, 'R04', false);
  assert.deepEqual(reviewsFor(restored), []);
});

test('old or invalid stored fields are rejected and missing data can recover', () => {
  const state = initialState();
  state.profile = {...samples.cafe};
  setReview(state, 'R07', true);
  state.checklistRevision = 'obsolete';
  state.draft = {location: '<img>', ownership: 'company', cnic: 'do-not-keep'};
  state.sample = 'clothing';
  const restored = restore(JSON.stringify(state));
  assert.deepEqual(restored.draft, {ownership: 'company'});
  assert.equal(restored.sample, null);
  assert.deepEqual(reviewsFor(restored), []);
  assert.deepEqual(restore('broken json'), initialState());
  assert.deepEqual(restore(JSON.stringify({schema: 101, lang: 'ur'})), initialState());
});

test('hash routes cover all visible views without allowing arbitrary state', () => {
  for (const route of ['home', 'start', 'checklist', 'sources', 'glossary']) assert.equal(routeFromHash(`#${route}`), route);
  assert.equal(routeFromHash(''), 'home');
  assert.equal(routeFromHash('#/no-such-section'), 'home');
});

test('the template and data have paired language keys and valid official source references', async () => {
  const html = await readFile(new URL('../index.html', import.meta.url), 'utf8');
  assert.deepEqual(Object.keys(labels.en).sort(), Object.keys(labels.ur).sort());
  const markupKeys = [...html.matchAll(/data-(?:i18n|aria)="([^"]+)"/g)].map(match => match[1]);
  const keys = [...markupKeys, ...fieldNames, ...Object.values(fields).flat(), ...topics, ...stages, ...cards.map(card => card.status)];
  for (const key of keys) for (const lang of ['en', 'ur']) assert.ok(labels[lang][key], `${lang}:${key}`);
  const authorityIds = new Set(sources.map(source => source.id));
  assert.equal(authorityIds.size, sources.length);
  for (const source of sources) {
    assert.equal(new URL(source.url).protocol, 'https:');
    assert.match(new URL(source.url).hostname, /\.gov\.pk$/);
    assert.ok(source.title.en && source.title.ur && source.note.en && source.note.ur);
  }
  for (const card of cards) {
    assert.ok(card.title.en && card.title.ur && card.why.en && card.why.ur && card.body.en && card.body.ur);
    for (const ref of card.refs) assert.ok(authorityIds.has(ref), `${card.id}:${ref}`);
  }
  for (const [title, body] of glossary) assert.ok(title.en && title.ur && body.en && body.ur);
});
