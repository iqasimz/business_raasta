import { cards, topics } from './content.mjs';

export const storageKey = 'business-raasta:v1';
const schema = 1;
const checklistRevision = 'ict-2026-12-05.1';

export const fields = {
  location: ['ict', 'outside', 'unsure'],
  premises: ['commercial', 'residential', 'online', 'unsure'],
  activity: ['clothing', 'cafe', 'otherActivity'],
  ownership: ['individual', 'company', 'undecided', 'otherOwnership'],
};
export const fieldNames = Object.keys(fields);
export const samples = {
  clothing: Object.freeze({location: 'ict', premises: 'commercial', activity: 'clothing', ownership: 'individual'}),
  cafe: Object.freeze({location: 'ict', premises: 'commercial', activity: 'cafe', ownership: 'company'}),
};
export const routes = ['home', 'start', 'checklist', 'sources', 'glossary'];

function safeAnswers(input) {
  return Object.fromEntries(fieldNames.filter(name => fields[name].includes(input?.[name])).map(name => [name, input[name]]));
}
export function missingFields(input) {
  return fieldNames.filter(name => !fields[name].includes(input?.[name]));
}
export function coverage(profile) {
  if (!profile || missingFields(profile).length) return 'empty';
  if (profile.location !== 'ict' || profile.premises !== 'commercial' || profile.activity === 'otherActivity') return 'unsupported';
  if (profile.ownership === 'otherOwnership') return 'ownership';
  return 'supported';
}
export function checklist(profile) {
  if (coverage(profile) !== 'supported') return [];
  return cards.filter(({id}) => {
    if (id === 'R04') return profile.ownership === 'individual';
    if (id === 'R05') return profile.ownership === 'company';
    if (id === 'R07') return profile.activity === 'cafe';
    return true;
  });
}
export function cohortKey(profile) {
  return coverage(profile) === 'supported' ? `${checklistRevision}:${profile.activity}:${profile.ownership}` : null;
}
export function reviewsFor(state) {
  return state.reviewed[cohortKey(state.profile)] ?? [];
}
export function setReview(state, id, checked) {
  const key = cohortKey(state.profile);
  if (!key || !checklist(state.profile).some(card => card.id === id)) return;
  const next = new Set(reviewsFor(state));
  if (checked) next.add(id);
  else next.delete(id);
  state.reviewed[key] = [...next];
}

export function initialState(lang = 'en') {
  return { schema, checklistRevision, lang, draft: {}, profile: null, sample: null, reviewed: {}, sourceFilter: 'allTopics' };
}

export function restore(raw) {
  let saved;
  try { saved = JSON.parse(raw); } catch { return initialState(); }
  if (saved?.schema !== schema) return initialState();
  const state = initialState(saved.lang === 'ur' ? 'ur' : 'en');
  state.draft = safeAnswers(saved.draft);
  const profile = safeAnswers(saved.profile);
  if (!missingFields(profile).length) {
    state.profile = profile;
    const sample = Object.hasOwn(samples, saved.sample) ? samples[saved.sample] : null;
    if (sample && fieldNames.every(name => profile[name] === sample[name])) state.sample = saved.sample;
  }
  if (topics.includes(saved.sourceFilter)) state.sourceFilter = saved.sourceFilter;
  if (saved.checklistRevision === checklistRevision) {
    for (const activity of ['clothing', 'cafe']) for (const ownership of ['individual', 'company', 'undecided']) {
      const current = {...samples.clothing, activity, ownership};
      const key = cohortKey(current);
      const values = saved.reviewed?.[key];
      if (Array.isArray(values)) {
        const permitted = new Set(checklist(current).map(card => card.id));
        state.reviewed[key] = [...new Set(values.filter(id => permitted.has(id)))];
      }
    }
  }
  return state;
}

export function routeFromHash(hash) {
  const path = hash.replace(/^#/, '');
  return routes.includes(path) ? path : 'home';
}
