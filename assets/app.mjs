import { labels } from './i18n.mjs';
import { sources, topics, stages, glossary } from './content.mjs';
import { storageKey, fields, fieldNames, samples, initialState, restore, missingFields,
  coverage, checklist, reviewsFor, setReview, routeFromHash } from './state.mjs';

const $ = id => document.getElementById(id);
const bySource = new Map(sources.map(source => [source.id, source]));
const views = [...document.querySelectorAll('[data-view]')];
const openDetails = new Set();
let state = initialState();
let activeRoute = routeFromHash(location.hash);
let validationRequested = false;
let storageOK = true;
let transientShare = '';

try { state = restore(localStorage.getItem(storageKey)); }
catch { storageOK = false; }

function save() {
  try { localStorage.setItem(storageKey, JSON.stringify(state)); storageOK = true; }
  catch { storageOK = false; }
  $('storage-notice').hidden = storageOK;
}

const t = key => labels[state.lang][key];
const tr = value => value[state.lang];
function node(tag, className = '', ...children) {
  const element = document.createElement(tag);
  if (className) element.className = className;
  element.append(...children);
  return element;
}
function action(label, data, className = 'button secondary') {
  const element = node('button', className, label);
  element.type = 'button';
  Object.assign(element.dataset, data);
  return element;
}
function routeLink(route, label, cls = 'inline-link') {
  const link = node('a', cls, label);
  link.href = `#${route}`;
  link.dataset.route = route;
  return link;
}
function external(url, label) {
  const link = node('a', 'external', label);
  link.href = url;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}
function announce(message) { $('announcement').textContent = message; }

function translateChrome() {
  document.documentElement.lang = state.lang;
  document.documentElement.dir = state.lang === 'ur' ? 'rtl' : 'ltr';
  document.querySelectorAll('[data-i18n]').forEach(element => { element.textContent = t(element.dataset.i18n); });
  document.querySelectorAll('[data-aria]').forEach(element => { element.setAttribute('aria-label', t(element.dataset.aria)); });
  $('language').querySelectorAll('[data-lang]').forEach(button => button.setAttribute('aria-pressed', String(button.dataset.lang === state.lang)));
  setTitle();
}
function setTitle() { document.title = `${t('brand')} — ${$(activeRoute + '-title').textContent}`; }

function setView(route, focus = false) {
  activeRoute = route;
  for (const view of views) view.hidden = view.id !== route;
  for (const link of document.querySelectorAll('.site-nav [data-route]')) {
    if (link.dataset.route === route) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }
  setTitle();
  if (focus) {
    $(route + '-title').focus({preventScroll: true});
    window.scrollTo({top: 0, behavior: 'instant'});
  }
}
function navigate(route) {
  if (activeRoute !== route) history.pushState(null, '', `#${route}`);
  setView(route, true);
}
function acceptHistory() {
  const route = routeFromHash(location.hash);
  if (route !== activeRoute) setView(route, true);
}
window.addEventListener('popstate', acceptHistory);
window.addEventListener('hashchange', acceptHistory);

function mountFields() {
  for (const [name, options] of Object.entries(fields)) {
    const group = node('fieldset');
    group.id = `question-${name}`;
    const legend = node('legend', 'question-title');
    legend.dataset.i18n = name;
    group.append(legend);
    for (const value of options) {
      const radio = node('input');
      Object.assign(radio, { type: 'radio', name, value, id: `${name}-${value}` });
      radio.required = true;
      const text = node('span');
      text.dataset.i18n = value;
      const label = node('label', 'answer-item', radio, text);
      label.htmlFor = radio.id;
      group.append(label);
    }
    const error = node('p', 'field-error');
    error.id = `error-${name}`;
    error.dataset.i18n = 'choose';
    error.hidden = true;
    group.append(error);
    $('fields').append(group);
  }
  for (const topic of topics) {
    const option = node('option');
    option.value = topic;
    option.dataset.i18n = topic;
    $('source-filter').append(option);
  }
}

function syncFields() {
  for (const input of $('builder').querySelectorAll('input[type="radio"]')) input.checked = state.draft[input.name] === input.value;
  updateValidation();
}
function updateValidation() {
  const missing = validationRequested ? new Set(missingFields(state.draft)) : new Set();
  for (const name of fieldNames) {
    const bad = missing.has(name);
    $(`error-${name}`).hidden = !bad;
    for (const input of $(`question-${name}`).querySelectorAll('input')) {
      if (bad) {
        input.setAttribute('aria-invalid', 'true');
        input.setAttribute('aria-describedby', `error-${name}`);
      } else {
        input.removeAttribute('aria-invalid');
        input.removeAttribute('aria-describedby');
      }
    }
  }
}
function acceptSetup(profile, sample = null) {
  state.profile = {...profile};
  state.sample = sample;
  openDetails.clear();
  save();
  renderChecklist();
  navigate('checklist');
}
$('builder').addEventListener('change', event => {
  const {name, value} = event.target;
  if (!Object.hasOwn(fields, name) || !fields[name].includes(value)) return;
  state.draft[name] = value;
  updateValidation();
  save();
});
$('builder').addEventListener('submit', event => {
  event.preventDefault();
  const missing = missingFields(state.draft);
  if (missing.length) {
    validationRequested = true;
    updateValidation();
    announce(t('missing'));
    $(`question-${missing[0]}`).querySelector('input').focus();
    return;
  }
  validationRequested = false;
  acceptSetup(state.draft);
});

const dateText = value => new Intl.DateTimeFormat(state.lang === 'ur' ? 'ur-PK' : 'en-GB', {
  year: 'numeric', month: 'short', day: 'numeric', timeZone: 'UTC',
}).format(new Date(`${value}T00:00:00Z`));

const sourceLink = src => external(src.url, tr(src.title));
function sourceDate(src) {
  const date = node('time', '', dateText(src.checkedOn));
  date.dateTime = src.checkedOn;
  return node('p', 'fine', `${t('lastChecked')}: `, date);
}
function renderSources() {
  $('source-filter').value = state.sourceFilter;
  const list = sources.filter(src => state.sourceFilter === 'allTopics' || state.sourceFilter === src.topic);
  $('source-list').replaceChildren(...list.map(src => {
    const content = node('article', 'source-card', node('h2', '', sourceLink(src)), node('p', '', tr(src.note)), sourceDate(src));
    if (src.id === 'BR-01') {
      const url = new URL('https://www.google.com/maps/search/');
      url.search = new URLSearchParams({api: '1', query: 'SECP NICL Building 63 Jinnah Avenue Blue Area Islamabad'});
      content.append(external(url.href, t('directions')));
    }
    return content;
  }));
}
$('source-filter').addEventListener('change', event => {
  if (!topics.includes(event.target.value)) return;
  state.sourceFilter = event.target.value;
  save(); renderSources();
});
function renderGlossary() {
  $('terms').replaceChildren(...glossary.map(([name, text]) => node('div', 'term', node('dt', '', tr(name)), node('dd', '', tr(text)))));
}

function profileSummary() {
  const summary = node('aside', 'panel profile-summary', node('h2', '', t('profileTitle')));
  if (state.sample) summary.append(node('span', 'status', t('sample')));
  summary.append(node('ul', 'summary-values', ...fieldNames.map(key => node('li', '', t(state.profile[key])))));
  summary.append(action(t('editAnswers'), { edit: '' }));
  return summary;
}
function updateProgress() {
  const total = checklist(state.profile).length;
  if (!total || !$('progress-bar')) return;
  const done = reviewsFor(state).length;
  const numbers = new Intl.NumberFormat(state.lang === 'ur' ? 'ur-PK' : 'en-GB');
  $('progress-line').textContent = t('progress')(numbers.format(done), numbers.format(total));
  $('progress-bar').max = total;
  $('progress-bar').value = done;
}
function checklistCard(card) {
  const cardElement = node('article', 'check-card');
  cardElement.dataset.card = card.id;
  cardElement.dataset.reviewed = String(reviewsFor(state).includes(card.id));
  cardElement.append(node('div', 'check-title-row', node('h3', '', tr(card.title)), node('span', `status ${card.status}`, t(card.status))));
  cardElement.append(node('p', '', tr(card.body)));
  const why = node('details', '', node('summary', '', t('why')), node('p', '', tr(card.why)));
  why.open = openDetails.has(card.id);
  cardElement.append(why);
  if (card.refs.length) {
    cardElement.append(node('ul', 'source-chips', ...card.refs.map(id => node('li', '', sourceLink(bySource.get(id))))));
    cardElement.append(sourceDate(bySource.get(card.refs[0])));
  }
  const check = node('input');
  check.type = 'checkbox';
  check.id = `review-${card.id}`;
  check.checked = reviewsFor(state).includes(card.id);
  cardElement.append(node('label', 'review-label', check, t('reviewed')));
  check.setAttribute('aria-label', `${t('reviewed')}: ${tr(card.title)}`);
  check.addEventListener('change', () => {
    setReview(state, card.id, check.checked);
    cardElement.dataset.reviewed = String(check.checked);
    updateProgress();
    announce($('progress-line').textContent);
    save();
  });
  return cardElement;
}

function renderChecklist() {
  const body = $('checklist-body');
  const result = coverage(state.profile);
  if (result === 'empty') {
    body.replaceChildren(node('div', 'panel', node('h2', '', t('noChecklistTitle')), node('p', '', t('noChecklist')), routeLink('start', t('build'), 'button primary')));
    return;
  }
  if (result !== 'supported') {
    const guidance = result === 'ownership' ? ['BR-01', 'BR-11', 'BR-04'] : ['BR-01', 'BR-04'];
    const links = node('ul', 'source-chips', ...guidance.map(id => node('li', '', sourceLink(bySource.get(id)))));
    body.replaceChildren(node('div', 'checklist-layout', profileSummary(), node('div', 'notice notice-warn',
      node('h2', '', t('unsupportedTitle')), node('p', '', t(result === 'ownership' ? 'unsupportedOwn' : 'unsupportedBody')), links)));
    return;
  }

  const summary = profileSummary();
  const progressLine = node('p', 'progress-line');
  progressLine.id = 'progress-line';
  const bar = node('progress');
  bar.id = 'progress-bar';
  bar.setAttribute('aria-labelledby', progressLine.id);
  const jumpList = node('ul', 'jump-list');
  summary.append(progressLine, bar, node('p', 'fine', t('keptPrivate')), jumpList);
  const results = node('div', 'checklist-results', node('p', 'notice', t('scopeCheck')));
  if (state.profile.ownership === 'undecided') results.append(node('p', 'notice notice-warn', t('undecidedNotice')));
  const available = checklist(state.profile);
  for (const stage of stages) {
    const groupCards = available.filter(card => card.stage === stage);
    if (!groupCards.length) continue;
    const heading = node('h2', '', t(stage));
    heading.id = `group-${stage}`;
    heading.tabIndex = -1;
    const group = node('section', 'check-group', heading, ...groupCards.map(checklistCard));
    group.setAttribute('aria-labelledby', heading.id);
    results.append(group);
    const jump = node('a', '', t(stage));
    jump.href = `#${heading.id}`;
    jump.dataset.jump = heading.id;
    jumpList.append(node('li', '', jump));
  }
  results.append(node('div', 'actions bottom-actions', action(t('share'), { share: '' }, 'button primary'), action(t('print'), { print: '' })));
  body.replaceChildren(node('div', 'checklist-layout', summary, results));
  updateProgress();
}

function changeLanguage(lang) {
  if (!Object.hasOwn(labels, lang) || lang === state.lang) return;
  const position = window.scrollY;
  const focused = document.activeElement?.id;
  openDetails.clear();
  for (const card of $('checklist-body').querySelectorAll('[data-card]')) {
    if (card.querySelector('details').open) openDetails.add(card.dataset.card);
  }
  state.lang = lang;
  save();
  translateChrome();
  renderChecklist(); renderSources(); renderGlossary();
  if (focused && $(focused) && document.activeElement?.id !== focused) $(focused).focus({preventScroll: true});
  window.scrollTo({top: position, behavior: 'instant'});
}
function shareCurrent() {
  if (coverage(state.profile) !== 'supported') return;
  const items = checklist(state.profile);
  const parts = [t('shareHeading'), fieldNames.map(key => t(state.profile[key])).join(' · '), '',
    ...items.map(card => `• ${tr(card.title)}`), '', t('shareCaveat')];
  if (location.protocol === 'https:') parts.push(new URL('./', location.href).href);
  transientShare = parts.join('\n');
  $('share-text').value = transientShare;
  $('share-feedback').textContent = '';
  syncShareLink();
  $('share-dialog').showModal();
  $('share-text').focus();
}
function syncShareLink() {
  transientShare = $('share-text').value;
  $('whatsapp-link').href = `https://wa.me/?text=${encodeURIComponent(transientShare.toWellFormed())}`;
}
$('share-text').addEventListener('input', syncShareLink);
$('copy-message').addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(transientShare); $('share-feedback').textContent = t('copied'); }
  catch { $('share-text').select(); $('share-feedback').textContent = t('copyFallback'); }
});
$('reset-dialog').addEventListener('close', () => { if (activeRoute !== 'home' || state.profile) $('reset-site').focus(); });
$('confirm-reset').addEventListener('click', () => {
  state = initialState(state.lang);
  validationRequested = false;
  openDetails.clear();
  save(); syncFields(); renderChecklist(); renderSources();
  $('reset-dialog').close();
  navigate('home');
  announce(t('resetDone'));
});
document.addEventListener('click', event => {
  const element = event.target.closest('[data-route], [data-lang], [data-sample], [data-edit], [data-jump], [data-close], [data-share], [data-print], #reset-site, #clear-form');
  if (!element) return;
  const data = element.dataset;
  if (data.route || data.jump) {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0) return;
    event.preventDefault();
    if (data.route) navigate(data.route);
    else {
      const target = $(data.jump);
      target?.focus({preventScroll: true});
      target?.scrollIntoView({block: 'start'});
    }
  } else if (data.lang) changeLanguage(data.lang);
  else if (data.sample && Object.hasOwn(samples, data.sample)) acceptSetup(samples[data.sample], data.sample);
  else if (Object.hasOwn(data, 'edit') && state.profile) {
    state.draft = {...state.profile}; validationRequested = false; syncFields(); save(); navigate('start');
  } else if (data.close) $(data.close).close();
  else if (Object.hasOwn(data, 'share')) shareCurrent();
  else if (Object.hasOwn(data, 'print')) window.print();
  else if (element.id === 'reset-site') $('reset-dialog').showModal();
  else if (element.id === 'clear-form') {
    state.draft = {}; validationRequested = false; syncFields(); save(); announce(t('cleared'));
  }
});

mountFields();
translateChrome();
syncFields(); renderChecklist(); renderSources(); renderGlossary();
setView(activeRoute);
$('storage-notice').hidden = storageOK;
