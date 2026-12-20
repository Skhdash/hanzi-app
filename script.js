// ================== ХРАНИЛИЩЕ ==================
function safeStorageGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function safeStorageSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

const STORAGE_KEY = 'hanzi_app_words_v1';
const NOTES_KEY = 'hanzi_app_notes_v2';
const SYNC_KEY = 'hanzi_app_sync_v1';
const SEED_KEY = 'hanzi_app_seed_v2';
const THEME_KEY = 'hanzi_app_theme';
const OUTLINE_KEY = 'hanzi_app_outline';
const COLLAPSED_KEY = 'hanzi_app_collapsed_topics';
const STORIES_KEY = 'hanzi_app_stories_v1';
const DAY_MS = 86400000;
const GIST_FILENAME = 'hanzi-words.json';

const defaultWords = [
  { topic: "Приветствия", hanzi: "你好", pinyin: "nǐ hǎo", ru: "привет", usage: "Приветствие (HSK1).", examples: "你好！— Привет!" },
  { topic: "Еда и напитки", hanzi: "吃", pinyin: "chī", ru: "есть, кушать", usage: "Глагол (HSK1).", examples: "吃饭 — есть еду." },
  { topic: "Еда и напитки", hanzi: "水", pinyin: "shuǐ", ru: "вода", usage: "Сущ. (HSK1).", examples: "喝水 — пить воду." },
  { topic: "Грамматика", hanzi: "的", pinyin: "de", ru: "частица определения", usage: "Принадлежность.", examples: "我的书 — моя книга." }
];

function normalizeWord(w, idx, isSeed = false) {
  const now = Date.now();
  return {
    id: w.id || 'w_' + now + '_' + idx + '_' + Math.random().toString(36).slice(2, 6),
    topic: w.topic || 'Без темы',
    hanzi: w.hanzi || '',
    pinyin: w.pinyin || '',
    ru: w.ru || '',
    usage: w.usage || '',
    examples: w.examples || '',
    starred: !!w.starred,
    mastery: typeof w.mastery === 'number' ? w.mastery : 0,
    ease: typeof w.ease === 'number' ? w.ease : 2.3,
    interval: typeof w.interval === 'number' ? w.interval : 0,
    dueDate: typeof w.dueDate === 'number' ? w.dueDate : 0,
    reps: typeof w.reps === 'number' ? w.reps : 0,
    correctCount: typeof w.correctCount === 'number' ? w.correctCount : 0,
    wrongCount: typeof w.wrongCount === 'number' ? w.wrongCount : 0,
    lastReviewed: typeof w.lastReviewed === 'number' ? w.lastReviewed : 0,
    updatedAt: typeof w.updatedAt === 'number' ? w.updatedAt : (isSeed ? 0 : now)
  };
}

function wordKey(w) { return ((w.hanzi || '').trim().toLowerCase() + '|' + (w.pinyin || '').trim().toLowerCase()); }

function dedupeWordList(list) {
  const map = new Map();
  list.forEach((raw, idx) => {
    const w = normalizeWord(raw, idx);
    const k = wordKey(w);
    if (!map.has(k)) map.set(k, w);
    else {
      const prev = map.get(k);
      const prevS = (prev.reps || 0) * 1000 + (prev.mastery || 0);
      const curS = (w.reps || 0) * 1000 + (w.mastery || 0);
      if (curS > prevS || (curS === prevS && (w.updatedAt || 0) > (prev.updatedAt || 0))) map.set(k, w);
    }
  });
  return Array.from(map.values());
}

function loadWords() {
  let list = [];
  try {
    const saved = safeStorageGet(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (Array.isArray(parsed)) list = dedupeWordList(parsed);
    }
  } catch (e) {}
  if (list.length === 0) list = dedupeWordList(defaultWords.map((w, i) => normalizeWord(w, i, true)));
  else if (!safeStorageGet(SEED_KEY)) {
    const keys = new Set(list.map(wordKey));
    defaultWords.forEach((dw, i) => {
      const k = wordKey(dw);
      if (!keys.has(k)) { list.push(normalizeWord(dw, list.length + i, true)); keys.add(k); }
    });
    list = dedupeWordList(list);
    safeStorageSet(SEED_KEY, '1');
  }
  return list;
}

let words = loadWords();
function saveWords(skipCloudPush = false) {
  safeStorageSet(STORAGE_KEY, JSON.stringify(words));
  if (!skipCloudPush) scheduleCloudPush();
}
saveWords(true);

// ================== УТИЛИТЫ ==================
function getCssVar(name, fallback) {
  try { return getComputedStyle(document.body).getPropertyValue(name).trim() || fallback; } catch (e) { return fallback; }
}
function extractHanzi(str) { return [...(str || '')].filter(ch => /[\u4e00-\u9fff]/.test(ch)); }
function autoPinyin(text) {
  if (typeof pinyinPro !== 'undefined' && pinyinPro.pinyin) {
    try { return pinyinPro.pinyin(text, { toneType: 'symbol', type: 'string' }) || ''; } catch (e) {}
  }
  return '';
}
function convertNumberedPinyin(str) {
  const tm = { a:['ā','á','ǎ','à'], e:['ē','é','ě','è'], i:['ī','í','ǐ','ì'], o:['ō','ó','ǒ','ò'], u:['ū','ú','ǔ','ù'], 'ü':['ǖ','ǘ','ǚ','ǜ'] };
  const um = { A:['Ā','Á','Ǎ','À'], E:['Ē','É','Ě','È'], I:['Ī','Í','Ǐ','Ì'], O:['Ō','Ó','Ǒ','Ò'], U:['Ū','Ú','Ǔ','Ù'], 'Ü':['Ǖ','Ǘ','Ǚ','Ǜ'] };
  return (str || '').replace(/([a-zA-ZüÜvV]+)([0-5])/g, (m, letters, digit) => {
    const tone = Number(digit);
    let word = letters.replace(/v/g, 'ü').replace(/V/g, 'Ü');
    if (!tone || tone === 5) return word;
    let idx = -1;
    const l = word.toLowerCase();
    if (l.includes('a')) idx = l.indexOf('a');
    else if (l.includes('e')) idx = l.indexOf('e');
    else if (l.includes('ou')) idx = l.indexOf('o');
    else { for (let i = l.length - 1; i >= 0; i--) if ('aeiouü'.includes(l[i])) { idx = i; break; } }
    if (idx === -1) return word;
    const ch = word[idx];
    const mp = ch === ch.toUpperCase() ? um : tm;
    const rep = (mp[ch] || mp[ch.toLowerCase()])[tone - 1];
    return rep ? word.slice(0, idx) + rep + word.slice(idx + 1) : word;
  });
}
function playHanziAudio(text) {
  if (!text || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'zh-CN';
    u.rate = 0.85;
    window.speechSynthesis.speak(u);
  } catch (e) {}
}

// ================== ТЕМА И КОНТУР ==================
function applyTheme(theme) {
  document.body.setAttribute('data-theme', theme);
  safeStorageSet(THEME_KEY, theme);
  const sel = document.getElementById('theme-select');
  if (sel) sel.value = theme;
}
const themeSelect = document.getElementById('theme-select');
if (themeSelect) {
  themeSelect.value = safeStorageGet(THEME_KEY) || 'beige';
  applyTheme(themeSelect.value);
  themeSelect.addEventListener('change', () => {
    applyTheme(themeSelect.value);
    if (typeof fcMode !== 'undefined' && fcMode === 3) renderFlashcardWriting();
  });
}
function getOutlineMode() { return safeStorageGet(OUTLINE_KEY) === '1'; }

// ================== ФИЛЬТРЫ ==================
function getSortedTopics(list = words) {
  return [...new Set(list.map(w => w.topic || 'Без темы'))].sort((a, b) => a.localeCompare(b, 'ru'));
}
function getWordHsk(w) {
  const m = ((w.usage || '') + ' ' + (w.examples || '')).match(/HSK\s*([1-6])\*?/i);
  return m ? 'HSK' + m[1] : 'none';
}
function filterWordList(list, topicVal, hskVal, extraVal) {
  return list.filter(w => {
    if (topicVal && (w.topic || 'Без темы') !== topicVal) return false;
    if (hskVal) {
      const h = getWordHsk(w);
      if (hskVal === 'none' ? h !== 'none' : h !== hskVal) return false;
    }
    if (extraVal === 'starred' && !w.starred) return false;
    if (extraVal === 'hard' && (w.mastery || 0) >= 50) return false;
    return true;
  });
}
function updateFilterSummary() {
  const mk = (tSel, hSel, eSel) => {
    const t = tSel ? tSel.value : '';
    const h = hSel ? hSel.value : '';
    const e = eSel ? eSel.value : 'all';
    if (!t && !h && e === 'all') return 'все слова';
    const parts = [];
    if (t) parts.push(t);
    if (h) parts.push(h);
    if (e === 'starred') parts.push('★');
    if (e === 'hard') parts.push('<50%');
    return parts.join(' · ');
  };
  const ws = document.getElementById('write-filter-summary');
  const fs = document.getElementById('fc-filter-summary');
  if (ws) ws.textContent = mk(
    document.getElementById('write-topic-filter'),
    document.getElementById('write-hsk-filter'),
    document.getElementById('write-extra-filter')
  );
  if (fs) fs.textContent = mk(
    document.getElementById('fc-topic-filter'),
    document.getElementById('fc-hsk-filter'),
    document.getElementById('fc-extra-filter')
  );
}
function updateDailyStatus() {
  const now = Date.now();
  const today = new Date().toDateString();
  const due = words.filter(w => w.reps === 0 || w.dueDate <= now).length;
  const done = words.filter(w => w.lastReviewed && new Date(w.lastReviewed).toDateString() === today).length;
  const t = `К повтору: ${due} · Повторено сегодня: ${done}`;
  const wEl = document.getElementById('write-daily-status');
  const fEl = document.getElementById('fc-daily-status');
  if (wEl) wEl.textContent = t;
  if (fEl) fEl.textContent = t;
}
function populateTopicSelects() {
  const topics = getSortedTopics();
  ['write-topic-filter', 'fc-topic-filter'].forEach(id => {
    const sel = document.getElementById(id);
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = '<option value="">Все темы / уроки</option>';
    topics.forEach(t => {
      const o = document.createElement('option');
      o.value = t; o.textContent = t; sel.appendChild(o);
    });
    sel.value = topics.includes(prev) ? prev : '';
  });

  // Чекбоксы тем в генераторе текста
  const box = document.getElementById('ai-topics-checkboxes');
  if (box) {
    const checked = new Set(Array.from(box.querySelectorAll('input:checked')).map(i => i.value));
    box.innerHTML = '';
    topics.forEach(t => {
      const label = document.createElement('label');
      label.className = 'ai-topic-chip';
      label.innerHTML = `<input type="checkbox" value="${t}" ${checked.has(t) ? 'checked' : ''}><span>${t}</span>`;
      box.appendChild(label);
    });
  }
  updateFilterSummary();
}
function cycleTopicFilter(sel, delta) {
  if (!sel) return;
  const vals = Array.from(sel.options).map(o => o.value);
  if (!vals.length) return;
  let i = vals.indexOf(sel.value);
  i = (i + delta + vals.length) % vals.length;
  sel.value = vals[i];
  sel.dispatchEvent(new Event('change'));
}

// ================== SRS ==================
function recordReview(word, knewIt, opts = {}) {
  const now = Date.now();
  word.lastReviewed = now;
  word.updatedAt = now;
  word.reps = (word.reps || 0) + 1;
  const mistakes = opts.mistakes || 0;
  if (knewIt) {
    word.correctCount = (word.correctCount || 0) + 1;
    if (!word.interval) word.interval = 1;
    else if (word.interval === 1) word.interval = 3;
    else word.interval = Math.min(180, Math.max(1, Math.round(word.interval * (word.ease || 2.3))));
    word.ease = Math.min(3.0, (word.ease || 2.3) + 0.05);
    const gain = Math.max(5, (opts.isWriting ? 20 : 25) - mistakes * 3);
    word.mastery = Math.min(100, (word.mastery || 0) + gain);
    word.dueDate = now + word.interval * DAY_MS;
  } else {
    word.wrongCount = (word.wrongCount || 0) + 1;
    word.interval = 0;
    word.ease = Math.max(1.3, (word.ease || 2.3) - 0.2);
    word.mastery = Math.max(0, (word.mastery || 0) - 15);
    word.dueDate = now;
  }
  saveWords();
  try { renderProgressList(); } catch (e) {}
  updateDailyStatus();
}
function pickNextWordObject(list, curId = null) {
  if (!list.length) return null;
  if (list.length === 1) return list[0];
  const now = Date.now();
  const cand = list.filter(w => w.id !== curId);
  const poolC = cand.length ? cand : list;
  const due = poolC.filter(w => w.reps === 0 || w.dueDate <= now);
  const pool = due.length ? due : poolC;
  pool.sort((a, b) => {
    const score = w => Math.max(0, now - (w.dueDate || 0)) / DAY_MS * 10 + (100 - (w.mastery || 0)) * 0.5 + (w.wrongCount || 0) * 12 + (w.reps === 0 ? 30 : 0);
    return score(b) - score(a);
  });
  return pool[0];
}
function getMasteryLabel(m) {
  if (m >= 85) return 'Освоено'; if (m >= 60) return 'Хорошо знаю'; if (m >= 30) return 'Учу'; if (m > 0) return 'Начало'; return 'Новое';
}
function formatDueDate(w) {
  if (!w.reps) return 'Новое';
  const now = Date.now();
  if (w.dueDate <= now) return 'Пора повторить';
  const d = Math.ceil((w.dueDate - now) / DAY_MS);
  return d <= 1 ? 'Повтор через <1 дн.' : 'Повтор через ' + d + ' дн.';
}

// ================== МОДАЛКА СЛОВА ==================
const wordCardModal = document.getElementById('word-card-modal');
const wcClose = document.getElementById('wc-close');
const wcTopic = document.getElementById('wc-topic');
const wcStar = document.getElementById('wc-star');
const wcHanzi = document.getElementById('wc-hanzi');
const wcPinyin = document.getElementById('wc-pinyin');
const wcRu = document.getElementById('wc-ru');
const wcUsage = document.getElementById('wc-usage');
const wcExamples = document.getElementById('wc-examples');
const wcAudio = document.getElementById('wc-audio');
const wcWritingSection = document.getElementById('wc-writing-section');
const wcWritingPreview = document.getElementById('wc-writing-preview');
const wcReplayWriting = document.getElementById('wc-replay-writing');

let previewWriters = [];
let previewTimer = null;

function animatePreviewSeq(writers, idx = 0) {
  if (!writers || idx >= writers.length) return;
  try {
    writers[idx].animateCharacter({
      onComplete: () => { previewTimer = setTimeout(() => animatePreviewSeq(writers, idx + 1), 300); }
    });
  } catch (e) {}
}
function renderWordCardWriting(hanziText) {
  if (!wcWritingSection || !wcWritingPreview) return;
  clearTimeout(previewTimer);
  previewWriters = [];
  wcWritingPreview.innerHTML = '';
  const chars = extractHanzi(hanziText);
  if (!chars.length || typeof HanziWriter === 'undefined') { wcWritingSection.classList.add('hidden'); return; }
  wcWritingSection.classList.remove('hidden');
  const sc = getCssVar('--hw-stroke', '#4a3f33');
  const oc = getCssVar('--hw-outline', '#d4c5a9');
  const hc = getCssVar('--hw-draw', '#8a7a63');
  chars.forEach(ch => {
    const box = document.createElement('div');
    box.className = 'wc-char-box';
    wcWritingPreview.appendChild(box);
    previewWriters.push(HanziWriter.create(box, ch, {
      width: 88, height: 88, padding: 4, showCharacter: false, showOutline: true,
      strokeColor: sc, outlineColor: oc, highlightColor: hc, strokeAnimationSpeed: 1, delayBetweenStrokes: 250
    }));
  });
  animatePreviewSeq(previewWriters, 0);
}
if (wcReplayWriting) {
  wcReplayWriting.addEventListener('click', () => {
    if (!previewWriters.length) return;
    clearTimeout(previewTimer);
    previewWriters.forEach(w => { try { w.cancelCharacterAnimation(); } catch (e) {} });
    animatePreviewSeq(previewWriters, 0);
  });
}
function openWordCard(word) {
  if (!word || !wordCardModal) return;
  if (wcTopic) wcTopic.textContent = word.topic || 'Без темы';
  if (wcHanzi) wcHanzi.textContent = word.hanzi || '';
  if (wcPinyin) wcPinyin.textContent = word.pinyin || '';
  if (wcRu) wcRu.textContent = word.ru || '';
  if (wcUsage) wcUsage.textContent = word.usage || '—';
  if (wcExamples) wcExamples.textContent = word.examples || '—';
  if (wcStar) {
    wcStar.textContent = word.starred ? '★' : '☆';
    wcStar.classList.toggle('active', !!word.starred);
    wcStar.onclick = (e) => {
      e.stopPropagation();
      word.starred = !word.starred;
      word.updatedAt = Date.now();
      wcStar.textContent = word.starred ? '★' : '☆';
      wcStar.classList.toggle('active', !!word.starred);
      saveWords(); renderWordsList(); loadWritingWord(); showFlashcard();
    };
  }
  if (wcAudio) wcAudio.onclick = (e) => { e.stopPropagation(); playHanziAudio(word.hanzi); };
  wordCardModal.classList.remove('hidden');
  playHanziAudio(word.hanzi);
  renderWordCardWriting(word.hanzi);
}
function closeWordCard() { clearTimeout(previewTimer); wordCardModal && wordCardModal.classList.add('hidden'); }
if (wcClose) wcClose.addEventListener('click', closeWordCard);
if (wordCardModal) wordCardModal.addEventListener('click', e => { if (e.target === wordCardModal) closeWordCard(); });

// Мини-попап для слов не из словаря
const aiWordPopup = document.getElementById('ai-word-popup');
const aiPopupClose = document.getElementById('ai-popup-close');
const aiPopupHanzi = document.getElementById('ai-popup-hanzi');
const aiPopupPinyin = document.getElementById('ai-popup-pinyin');
const aiPopupRu = document.getElementById('ai-popup-ru');
if (aiPopupClose) aiPopupClose.addEventListener('click', () => aiWordPopup && aiWordPopup.classList.add('hidden'));
if (aiWordPopup) aiWordPopup.addEventListener('click', e => { if (e.target === aiWordPopup) aiWordPopup.classList.add('hidden'); });
function openUnknownWordPopup(char) {
  if (!aiWordPopup) return;
  if (aiPopupHanzi) aiPopupHanzi.textContent = char;
  if (aiPopupPinyin) aiPopupPinyin.textContent = autoPinyin(char);
  if (aiPopupRu) aiPopupRu.textContent = 'Нет в твоих словах (можно добавить во вкладке «Слова»)';
  aiWordPopup.classList.remove('hidden');
}

// ================== ВКЛАДКИ ==================
document.querySelectorAll('.menu-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.menu-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    const t = document.getElementById('screen-' + btn.dataset.screen);
    if (t) t.classList.add('active');
    if (btn.dataset.screen === 'progress') renderProgressList();
    if (btn.dataset.screen === 'notes') requestAnimationFrame(() => { try { resizeCanvas(); } catch (e) {} });
  });
});

// ================== СИНХРОНИЗАЦИЯ GIST ==================
const syncBinInput = document.getElementById('sync-bin-id');
const syncKeyInput = document.getElementById('sync-api-key');
const syncStatusEl = document.getElementById('sync-status');
let cloudPushTimer = null;

function loadSyncConfig() {
  try {
    const cfg = JSON.parse(safeStorageGet(SYNC_KEY) || '{}');
    if (cfg.binId && syncBinInput) syncBinInput.value = cfg.binId;
    if (cfg.apiKey && syncKeyInput) syncKeyInput.value = cfg.apiKey;
  } catch (e) {}
}
function getSyncConfig() {
  return { binId: syncBinInput ? syncBinInput.value.trim() : '', apiKey: syncKeyInput ? syncKeyInput.value.trim() : '' };
}
function setSyncStatus(text, cls = '') {
  if (!syncStatusEl) return;
  syncStatusEl.textContent = text;
  syncStatusEl.className = 'sync-status ' + cls;
}
function mergeWordLists(localList, cloudList) { return dedupeWordList([...localList, ...cloudList]); }
async function cloudPushNow() {
  const { binId, apiKey } = getSyncConfig();
  if (!binId || !apiKey) return;
  try {
    await fetch(`https://api.github.com/gists/${binId}`, {
      method: 'PATCH',
      headers: { 'Authorization': 'Bearer ' + apiKey, 'Accept': 'application/vnd.github+json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ files: { [GIST_FILENAME]: { content: JSON.stringify({ words }, null, 2) } } })
    });
  } catch (e) {}
}
function scheduleCloudPush() {
  const { binId, apiKey } = getSyncConfig();
  if (!binId || !apiKey) return;
  clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(cloudPushNow, 1500);
}
async function syncCloudNow() {
  const { binId, apiKey } = getSyncConfig();
  if (!binId || !apiKey) { setSyncStatus('Введи Gist ID и GitHub Token', 'err'); return; }
  safeStorageSet(SYNC_KEY, JSON.stringify({ binId, apiKey }));
  setSyncStatus('Синхронизация...');
  try {
    const res = await fetch(`https://api.github.com/gists/${binId}`, {
      headers: { 'Authorization': 'Bearer ' + apiKey, 'Accept': 'application/vnd.github+json' }
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const file = data.files && (data.files[GIST_FILENAME] || Object.values(data.files)[0]);
    let cloudWords = [];
    if (file && file.content) {
      try {
        const p = JSON.parse(file.content);
        cloudWords = Array.isArray(p) ? p : (p.words || []);
      } catch (e) {}
    }
    if (!cloudWords.length) { await cloudPushNow(); setSyncStatus(`Облако инициализировано (${words.length}) ✓`, 'ok'); return; }
    words = mergeWordLists(words, cloudWords);
    saveWords(true);
    refreshAllAfterDataChange();
    await cloudPushNow();
    setSyncStatus(`Синхронизировано ✓ (${words.length} слов)`, 'ok');
  } catch (e) { setSyncStatus('Ошибка синхронизации: проверь Gist ID, Token и интернет', 'err'); }
}
function refreshAllAfterDataChange() {
  populateTopicSelects();
  renderWordsList();
  renderProgressList();
  updateDailyStatus();
  loadWritingWord();
  showFlashcard();
}
if (document.getElementById('btn-save-keys')) document.getElementById('btn-save-keys').addEventListener('click', () => {
  const cfg = getSyncConfig(); safeStorageSet(SYNC_KEY, JSON.stringify(cfg));
  setSyncStatus(cfg.binId && cfg.apiKey ? 'Ключи сохранены' : 'Заполни оба поля', cfg.binId && cfg.apiKey ? 'ok' : 'err');
});
if (document.getElementById('btn-sync-now')) document.getElementById('btn-sync-now').addEventListener('click', syncCloudNow);
if (document.getElementById('btn-export-json')) document.getElementById('btn-export-json').addEventListener('click', () => {
  const blob = new Blob([JSON.stringify({ words }, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob);
  a.download = `hanzi-words-${new Date().toISOString().slice(0, 10)}.json`; a.click();
});
if (document.getElementById('import-json-input')) document.getElementById('import-json-input').addEventListener('change', e => {
  const f = e.target.files[0]; if (!f) return;
  const r = new FileReader();
  r.onload = () => {
    try {
      const p = JSON.parse(r.result);
      const imp = Array.isArray(p) ? p : (p.words || []);
      if (!Array.isArray(imp)) throw new Error();
      words = mergeWordLists(words, imp); saveWords(); refreshAllAfterDataChange();
      setSyncStatus(`Импортировано ✓ (${words.length})`, 'ok');
    } catch (err) { setSyncStatus('Ошибка чтения JSON', 'err'); }
  };
  r.readAsText(f); e.target.value = '';
});
if (document.getElementById('btn-import-paste')) document.getElementById('btn-import-paste').addEventListener('click', () => {
  const a = document.getElementById('json-paste-area'); const raw = a ? a.value.trim() : '';
  if (!raw) { setSyncStatus('Вставь JSON', 'err'); return; }
  try {
    const p = JSON.parse(raw); const imp = Array.isArray(p) ? p : (p.words || []);
    if (!Array.isArray(imp) || !imp.length) throw new Error();
    words = mergeWordLists(words, imp); saveWords(); refreshAllAfterDataChange();
    if (a) a.value = ''; setSyncStatus(`Импортировано ✓ (${words.length})`, 'ok');
  } catch (e) { setSyncStatus('Некорректный JSON', 'err'); }
});
function parseSimpleWordLine(line) {
  const t = line.trim(); if (!t) return null;
  let parts = [];
  if (t.includes('|')) parts = t.split('|').map(s => s.trim());
  else if (t.includes(';')) parts = t.split(';').map(s => s.trim());
  else if (t.includes('\t')) parts = t.split('\t').map(s => s.trim());
  else if (t.includes(' - ')) parts = t.split(' - ').map(s => s.trim());
  else if (t.includes(' — ')) parts = t.split(' — ').map(s => s.trim());
  else {
    const m3 = t.match(/^([\u4e00-\u9fff·]+)\s+([a-zA-ZāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüÜvV0-5\s']+?)\s+(.+)$/);
    if (m3) parts = [m3[1].trim(), m3[2].trim(), m3[3].trim()];
    else {
      const m2 = t.match(/^([\u4e00-\u9fff·]+)\s+(.+)$/);
      if (m2) parts = [m2[1].trim(), '', m2[2].trim()];
      else if (t.includes(',')) parts = t.split(',').map(s => s.trim());
    }
  }
  if (parts.length < 2) return null;
  const hanzi = parts[0]; let pinyin = parts[1] || ''; let ru = parts[2] || parts[1] || '';
  if (!/[\u4e00-\u9fff]/.test(hanzi)) return null;
  if (parts.length === 2 && !/[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔù]/.test(pinyin)) { ru = pinyin; pinyin = autoPinyin(hanzi); }
  else pinyin = convertNumberedPinyin(pinyin);
  return normalizeWord({ hanzi, pinyin: pinyin || autoPinyin(hanzi) || '—', ru, usage: parts[3] || '', examples: parts.slice(4).join(' | ') || '' }, words.length);
}
if (document.getElementById('btn-import-simple')) document.getElementById('btn-import-simple').addEventListener('click', () => {
  const a = document.getElementById('simple-import-area');
  const ti = document.getElementById('simple-import-topic');
  const topic = ti && ti.value.trim() ? ti.value.trim() : 'Импорт';
  const lines = (a ? a.value : '').split(/\r?\n/); let added = 0;
  lines.forEach(l => { const p = parseSimpleWordLine(l); if (p) { p.topic = topic; words.push(p); added++; } });
  if (!added) { setSyncStatus('Не распознано строк', 'err'); return; }
  words = dedupeWordList(words); saveWords(); refreshAllAfterDataChange();
  if (a) a.value = ''; setSyncStatus(`Импортировано строк: ${added} ✓`, 'ok');
});
loadSyncConfig();

// ================== ПИСЬМО ==================
let currentWord = null, currentCharIdx = 0, currentHanziChars = [], writer = null;
let isWordCompleted = false, writingWordMistakes = 0, writingWordHinted = false, writingWordRecorded = false;

const wordPrompt = document.getElementById('word-prompt');
const pinyinReveal = document.getElementById('pinyin-reveal');
const charProgress = document.getElementById('char-progress');
const writingArea = document.getElementById('writing-area');
const targetDiv = document.getElementById('character-target');
const btnNext = document.getElementById('btn-next');
const btnRestart = document.getElementById('btn-restart');
const btnDontKnow = document.getElementById('btn-dont-know');
const writeTopicFilter = document.getElementById('write-topic-filter');
const writeHskFilter = document.getElementById('write-hsk-filter');
const writeExtraFilter = document.getElementById('write-extra-filter');
const writeOutlineToggle = document.getElementById('write-outline-toggle');

if (writeOutlineToggle) {
  writeOutlineToggle.checked = getOutlineMode();
  writeOutlineToggle.addEventListener('change', () => {
    safeStorageSet(OUTLINE_KEY, writeOutlineToggle.checked ? '1' : '0');
    if (currentHanziChars.length > 0) loadCharacterInWriter();
  });
}
[writeTopicFilter, writeHskFilter, writeExtraFilter].forEach(el => {
  if (el) el.addEventListener('change', () => { updateFilterSummary(); loadWritingWord(); });
});
if (document.getElementById('btn-write-prev-topic')) document.getElementById('btn-write-prev-topic').addEventListener('click', () => cycleTopicFilter(writeTopicFilter, -1));
if (document.getElementById('btn-write-next-topic')) document.getElementById('btn-write-next-topic').addEventListener('click', () => cycleTopicFilter(writeTopicFilter, 1));

function getFilteredWritingWords() {
  return filterWordList(words, writeTopicFilter ? writeTopicFilter.value : '', writeHskFilter ? writeHskFilter.value : '', writeExtraFilter ? writeExtraFilter.value : 'all');
}
function flashWriting(color) {
  if (!writingArea) return;
  writingArea.classList.remove('flash-red', 'flash-green');
  void writingArea.offsetWidth;
  writingArea.classList.add(color === 'red' ? 'flash-red' : 'flash-green');
  setTimeout(() => writingArea.classList.remove('flash-red', 'flash-green'), 600);
}
function loadWritingWord() {
  if (!wordPrompt || !targetDiv) return;
  const pool = getFilteredWritingWords();
  if (!pool.length) {
    currentWord = null;
    wordPrompt.textContent = words.length === 0 ? "Добавь слова в «Слова»" : "Нет слов под фильтр";
    targetDiv.innerHTML = ''; charProgress && (charProgress.textContent = '');
    pinyinReveal && (pinyinReveal.textContent = ''); btnNext && (btnNext.disabled = true); return;
  }
  const picked = pickNextWordObject(pool, currentWord ? currentWord.id : null);
  if (!picked) return;
  currentWord = picked;
  wordPrompt.textContent = currentWord.ru || currentWord.hanzi;
  pinyinReveal && (pinyinReveal.textContent = '');
  btnNext && (btnNext.disabled = true);
  isWordCompleted = false; writingWordMistakes = 0; writingWordHinted = false; writingWordRecorded = false;
  currentHanziChars = extractHanzi(currentWord.hanzi);
  if (!currentHanziChars.length) {
    wordPrompt.textContent = (currentWord.ru || '') + ' (' + currentWord.hanzi + ')';
    targetDiv.innerHTML = ''; charProgress && (charProgress.textContent = 'Нажми «Дальше»');
    btnNext && (btnNext.disabled = false); isWordCompleted = true; return;
  }
  currentCharIdx = 0; loadCharacterInWriter();
}
function loadCharacterInWriter() {
  if (!targetDiv) return;
  if (typeof HanziWriter === 'undefined') {
    charProgress && (charProgress.textContent = 'Нет библиотеки иероглифов');
    btnNext && (btnNext.disabled = false); return;
  }
  const ch = currentHanziChars[currentCharIdx];
  charProgress && (charProgress.textContent = currentHanziChars.length > 1 ? `Иероглиф ${currentCharIdx + 1} из ${currentHanziChars.length}` : '');
  targetDiv.innerHTML = '';
  writer = HanziWriter.create('character-target', ch, {
    width: 240, height: 240, padding: 14,
    showCharacter: false, showOutline: getOutlineMode(),
    outlineColor: getCssVar('--hw-outline', '#d4c5a9'),
    strokeColor: getCssVar('--hw-stroke', '#4a3f33'),
    drawingColor: getCssVar('--hw-draw', '#8a7a63'),
    highlightColor: getCssVar('--hw-highlight', '#d4c5a9'),
    strokeAnimationSpeed: 1, delayBetweenStrokes: 350
  });
  startQuiz();
}
function startQuiz() {
  if (!writer) return;
  writer.quiz({
    showHintAfterMisses: 3,
    onMistake: () => { writingWordMistakes++; flashWriting('red'); },
    onComplete: () => {
      flashWriting('green');
      if (currentCharIdx < currentHanziChars.length - 1) {
        currentCharIdx++; setTimeout(loadCharacterInWriter, 650);
      } else {
        if (pinyinReveal && currentWord) pinyinReveal.textContent = currentWord.pinyin;
        isWordCompleted = true; btnNext && (btnNext.disabled = false);
        if (currentWord) {
          playHanziAudio(currentWord.hanzi);
          if (!writingWordRecorded) {
            recordReview(currentWord, !writingWordHinted, { isWriting: true, mistakes: writingWordMistakes });
            writingWordRecorded = true;
          }
        }
      }
    }
  });
}
btnRestart && btnRestart.addEventListener('click', () => { if (currentHanziChars.length) loadCharacterInWriter(); });
btnNext && btnNext.addEventListener('click', () => { if (!btnNext.disabled) loadWritingWord(); });
btnDontKnow && btnDontKnow.addEventListener('click', () => {
  if (!writer || !currentWord) return;
  pinyinReveal && (pinyinReveal.textContent = currentWord.pinyin);
  writingWordHinted = true;
  if (!writingWordRecorded) { recordReview(currentWord, false, { isWriting: true }); writingWordRecorded = true; }
  btnNext && (btnNext.disabled = false);
  if (typeof HanziWriter !== 'undefined' && targetDiv) {
    writer.cancelQuiz(); targetDiv.innerHTML = '';
    writer = HanziWriter.create('character-target', currentHanziChars[currentCharIdx], {
      width: 240, height: 240, padding: 14, showCharacter: true, showOutline: true,
      outlineColor: getCssVar('--hw-outline', '#d4c5a9'),
      strokeColor: getCssVar('--hw-stroke', '#4a3f33'),
      highlightColor: getCssVar('--hw-highlight', '#d4c5a9'),
      strokeAnimationSpeed: 0.8, delayBetweenStrokes: 600
    });
    writer.animateCharacter({ onComplete: () => { setTimeout(() => { if (!isWordCompleted) loadCharacterInWriter(); }, 800); } });
  }
});

// ================== КАРТОЧКИ ==================
let fcWord = null, fcMode = 1, fcState = 'question', fcShowPinyin = false, fcShowTranslation = false;
let fcLastTapTime = 0, fcTapTimer = null;
let fcWriteChars = [], fcWriteCharIdx = 0, fcWriteDone = false, fcFcWriter = null;

const fcMain = document.getElementById('fc-main');
const fcTop = document.getElementById('fc-top');
const fcSub = document.getElementById('fc-sub');
const fcDetails = document.getElementById('fc-details');
const fcDetailRu = document.getElementById('fc-detail-ru');
const fcDetailPinyin = document.getElementById('fc-detail-pinyin');
const fcUsage = document.getElementById('fc-usage');
const fcExamples = document.getElementById('fc-examples');
const flashcardEl = document.getElementById('flashcard');
const fcWritingWrap = document.getElementById('fc-writing-wrap');
const fcCharacterTarget = document.getElementById('fc-character-target');
const btnFcNext = document.getElementById('btn-fc-next');
const btnFcKnow = document.getElementById('btn-fc-know');
const btnFcDontKnow = document.getElementById('btn-fc-dont-know');
const btnFcMistake = document.getElementById('btn-fc-mistake');

const fcTopicFilter = document.getElementById('fc-topic-filter');
const fcHskFilter = document.getElementById('fc-hsk-filter');
const fcExtraFilter = document.getElementById('fc-extra-filter');
[fcTopicFilter, fcHskFilter, fcExtraFilter].forEach(el => {
  if (el) el.addEventListener('change', () => { updateFilterSummary(); showFlashcard(); });
});
if (document.getElementById('btn-fc-prev-topic')) document.getElementById('btn-fc-prev-topic').addEventListener('click', () => cycleTopicFilter(fcTopicFilter, -1));
if (document.getElementById('btn-fc-next-topic')) document.getElementById('btn-fc-next-topic').addEventListener('click', () => cycleTopicFilter(fcTopicFilter, 1));

function getFilteredFcWords() {
  return filterWordList(words, fcTopicFilter ? fcTopicFilter.value : '', fcHskFilter ? fcHskFilter.value : '', fcExtraFilter ? fcExtraFilter.value : 'all');
}
document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active'); fcMode = Number(btn.dataset.mode); showFlashcard();
  });
});
function flashCardBox(color) {
  if (!flashcardEl) return;
  flashcardEl.classList.remove('flash-red', 'flash-green');
  void flashcardEl.offsetWidth;
  flashcardEl.classList.add(color === 'red' ? 'flash-red' : 'flash-green');
  setTimeout(() => flashcardEl.classList.remove('flash-red', 'flash-green'), 600);
}
function renderFlashcardWriting() {
  if (!fcCharacterTarget || !fcWritingWrap || !fcWord || typeof HanziWriter === 'undefined') return;
  fcCharacterTarget.innerHTML = ''; fcWritingWrap.classList.remove('hidden');
  if (fcWriteCharIdx >= fcWriteChars.length) return;
  fcFcWriter = HanziWriter.create(fcCharacterTarget, fcWriteChars[fcWriteCharIdx], {
    width: 180, height: 180, padding: 10, showCharacter: false, showOutline: false,
    strokeColor: getCssVar('--hw-stroke', '#4a3f33'),
    drawingColor: getCssVar('--hw-draw', '#8a7a63'),
    highlightColor: getCssVar('--hw-highlight', '#d4c5a9'),
    strokeAnimationSpeed: 1, delayBetweenStrokes: 300
  });
  fcFcWriter.quiz({
    showHintAfterMisses: 3,
    onMistake: () => flashCardBox('red'),
    onComplete: () => {
      flashCardBox('green');
      if (fcWriteCharIdx < fcWriteChars.length - 1) { fcWriteCharIdx++; setTimeout(renderFlashcardWriting, 500); }
      else {
        fcWriteDone = true; fcShowPinyin = true; fcShowTranslation = true;
        revealFlashcardVisuals(); revealCardDetails();
        btnFcNext && (btnFcNext.disabled = false);
        btnFcKnow && btnFcKnow.classList.add('hidden');
        btnFcDontKnow && btnFcDontKnow.classList.add('hidden');
        fcWord && playHanziAudio(fcWord.hanzi);
      }
    }
  });
}
function revealFlashcardVisuals() {
  if (!fcWord || !flashcardEl) return;
  const w = fcWord;
  if (fcMode === 1) {
    if (fcTop) fcTop.textContent = fcShowPinyin ? w.pinyin : '';
    if (fcMain) fcMain.textContent = w.hanzi;
    if (fcSub) fcSub.textContent = fcShowTranslation ? w.ru : '';
    flashcardEl.classList.remove('revealed-mode2');
    flashcardEl.classList.toggle('revealed-mode1', fcShowPinyin || fcShowTranslation);
  } else if (fcMode === 2) {
    if (fcTop) fcTop.textContent = '';
    if (fcMain) fcMain.textContent = w.ru;
    if (fcSub) fcSub.innerHTML = (fcShowPinyin || fcShowTranslation) ? `<span class="fc-hanzi-big">${w.hanzi}</span><span class="fc-pinyin-light">${w.pinyin}</span>` : '';
    flashcardEl.classList.remove('revealed-mode1');
    flashcardEl.classList.toggle('revealed-mode2', fcShowPinyin || fcShowTranslation);
  } else {
    if (fcTop) fcTop.textContent = fcShowPinyin ? w.pinyin : '';
    if (fcMain) fcMain.innerHTML = (fcWriteDone || fcShowTranslation) ? w.hanzi : '<svg class="speaker-icon" style="width:24px;height:24px;vertical-align:-3px;margin-right:4px;" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>Напиши иероглиф';
    if (fcSub) fcSub.textContent = fcShowTranslation ? w.ru : '';
    flashcardEl.classList.remove('revealed-mode2');
    flashcardEl.classList.toggle('revealed-mode1', fcShowPinyin || fcShowTranslation);
  }
}
function showFlashcard() {
  if (!fcMain || !fcSub) return;
  clearTimeout(fcTapTimer);
  fcState = 'question'; fcShowPinyin = false; fcShowTranslation = false; fcWriteDone = false;
  fcWriteChars = []; fcWriteCharIdx = 0; fcFcWriter = null;
  flashcardEl && flashcardEl.classList.remove('revealed-mode1', 'revealed-mode2');
  fcTop && (fcTop.textContent = ''); fcSub && (fcSub.textContent = '');
  fcDetails && fcDetails.classList.add('hidden');
  fcWritingWrap && fcWritingWrap.classList.add('hidden');
  btnFcNext && (btnFcNext.disabled = true);
  btnFcKnow && btnFcKnow.classList.remove('hidden');
  btnFcDontKnow && btnFcDontKnow.classList.remove('hidden');
  btnFcMistake && btnFcMistake.classList.add('hidden');

  const pool = getFilteredFcWords();
  if (!pool.length) {
    fcWord = null; fcMain.textContent = words.length === 0 ? 'Нет слов' : 'Нет слов под фильтр';
    btnFcKnow && btnFcKnow.classList.add('hidden'); btnFcDontKnow && btnFcDontKnow.classList.add('hidden'); return;
  }
  const picked = pickNextWordObject(pool, fcWord ? fcWord.id : null);
  if (!picked) return;
  fcWord = picked; const w = fcWord;

  if (fcMode === 1) fcMain.textContent = w.hanzi;
  else if (fcMode === 2) fcMain.textContent = w.ru;
  else {
    fcWriteChars = extractHanzi(w.hanzi); fcWriteCharIdx = 0;
    fcMain.textContent = 'Напиши иероглиф';
    if (fcWriteChars.length && typeof HanziWriter !== 'undefined') { renderFlashcardWriting(); btnFcNext && (btnFcNext.disabled = true); }
    else {
      fcShowPinyin = true; fcShowTranslation = true; revealFlashcardVisuals(); revealCardDetails();
      btnFcNext && (btnFcNext.disabled = false);
    }
    playHanziAudio(w.hanzi);
  }
}
function revealCardDetails() {
  if (!fcDetails || !fcWord) return;
  const w = fcWord; fcDetails.classList.remove('hidden');
  fcDetailRu && (fcDetailRu.textContent = w.ru || '');
  fcDetailPinyin && (fcDetailPinyin.textContent = w.pinyin || '');
  fcUsage && (fcUsage.textContent = w.usage || '—');
  fcExamples && (fcExamples.textContent = w.examples || '—');
}
function handleFlashcardTap() {
  if (!fcWord || fcState !== 'question') return;
  const now = Date.now();
  if (fcMode === 3) {
    if (now - fcLastTapTime < 320) {
      fcLastTapTime = 0; fcShowPinyin = true; fcShowTranslation = true;
      revealFlashcardVisuals(); revealCardDetails(); btnFcNext && (btnFcNext.disabled = false);
    } else fcLastTapTime = now;
    return;
  }
  if (now - fcLastTapTime < 340) {
    clearTimeout(fcTapTimer); fcLastTapTime = 0;
    fcShowPinyin = true; fcShowTranslation = true;
    revealFlashcardVisuals(); revealCardDetails();
  } else {
    fcLastTapTime = now;
    fcTapTimer = setTimeout(() => { if (fcState === 'question') { fcShowPinyin = true; revealFlashcardVisuals(); } }, 340);
  }
}
flashcardEl && flashcardEl.addEventListener('click', handleFlashcardTap);
btnFcKnow && btnFcKnow.addEventListener('click', () => {
  if (!fcWord || fcState !== 'question') return;
  fcState = 'know'; fcShowPinyin = true; fcShowTranslation = true;
  revealFlashcardVisuals(); revealCardDetails();
  btnFcKnow.classList.add('hidden'); btnFcDontKnow.classList.add('hidden');
  btnFcMistake.classList.remove('hidden'); btnFcNext && (btnFcNext.disabled = false);
  fcWritingWrap && fcWritingWrap.classList.add('hidden');
  playHanziAudio(fcWord.hanzi);
});
btnFcMistake && btnFcMistake.addEventListener('click', () => {
  if (!fcWord || fcState !== 'know') return;
  recordReview(fcWord, false, { isWriting: false }); showFlashcard();
});
btnFcDontKnow && btnFcDontKnow.addEventListener('click', () => {
  if (!fcWord || fcState !== 'question') return;
  fcState = 'dontknow'; recordReview(fcWord, false, { isWriting: false });
  fcShowPinyin = true; fcShowTranslation = true;
  revealFlashcardVisuals(); revealCardDetails();
  btnFcKnow.classList.add('hidden'); btnFcDontKnow.classList.add('hidden'); btnFcMistake.classList.add('hidden');
  btnFcNext && (btnFcNext.disabled = false);
  fcWritingWrap && fcWritingWrap.classList.add('hidden');
  playHanziAudio(fcWord.hanzi);
});
btnFcNext && btnFcNext.addEventListener('click', () => {
  if (btnFcNext.disabled || !fcWord) return;
  if (fcState === 'know') recordReview(fcWord, true, { isWriting: false });
  else if (fcMode === 3 && fcWriteDone && fcState === 'question') recordReview(fcWord, true, { isWriting: true });
  showFlashcard();
});

// ================== ТЕКСТ (ИИ + ИСТОРИИ 10 ГЛАВ + ДИАЛОГИ) ==================
const STORIES_DEFAULT = [];
let savedStories = [];
try {
  const p = JSON.parse(safeStorageGet(STORIES_KEY) || '[]');
  if (Array.isArray(p)) savedStories = p;
} catch (e) { savedStories = []; }

function saveStories() { safeStorageSet(STORIES_KEY, JSON.stringify(savedStories)); }

function buildWeightedWordPool(selectedTopics) {
  const topics = selectedTopics && selectedTopics.length ? selectedTopics : getSortedTopics();
  const mainWords = words.filter(w => topics.includes(w.topic || 'Без темы') && /[\u4e00-\u9fff]/.test(w.hanzi));
  const otherWords = words.filter(w => !topics.includes(w.topic || 'Без темы') && /[\u4e00-\u9fff]/.test(w.hanzi));
  const basic = [
    { hanzi: '我', pinyin: 'wǒ', ru: 'я' }, { hanzi: '你', pinyin: 'nǐ', ru: 'ты' },
    { hanzi: '他', pinyin: 'tā', ru: 'он' }, { hanzi: '她', pinyin: 'tā', ru: 'она' },
    { hanzi: '我们', pinyin: 'wǒmen', ru: 'мы' }, { hanzi: '是', pinyin: 'shì', ru: 'быть' },
    { hanzi: '的', pinyin: 'de', ru: 'частица' }, { hanzi: '在', pinyin: 'zài', ru: 'в/находиться' },
    { hanzi: '很', pinyin: 'hěn', ru: 'очень' }, { hanzi: '也', pinyin: 'yě', ru: 'тоже' },
    { hanzi: '喜欢', pinyin: 'xǐhuan', ru: 'нравиться' }, { hanzi: '想', pinyin: 'xiǎng', ru: 'хотеть' },
    { hanzi: '去', pinyin: 'qù', ru: 'идти' }, { hanzi: '看', pinyin: 'kàn', ru: 'смотреть/читать' },
    { hanzi: '吃', pinyin: 'chī', ru: 'есть' }, { hanzi: '喝', pinyin: 'hē', ru: 'пить' },
    { hanzi: '买', pinyin: 'mǎi', ru: 'покупать' }, { hanzi: '说', pinyin: 'shuō', ru: 'говорить' },
    { hanzi: '今天', pinyin: 'jīntiān', ru: 'сегодня' }, { hanzi: '明天', pinyin: 'míngtiān', ru: 'завтра' },
    { hanzi: '朋友', pinyin: 'péngyou', ru: 'друг' }, { hanzi: '家', pinyin: 'jiā', ru: 'дом' },
    { hanzi: '学校', pinyin: 'xuéxiào', ru: 'школа' }, { hanzi: '好', pinyin: 'hǎo', ru: 'хороший' },
    { hanzi: '吗', pinyin: 'ma', ru: 'ли?' }, { hanzi: '呢', pinyin: 'ne', ru: 'а?' }
  ];
  return { mainWords, otherWords, basic, topics };
}

function makeLocalSentence(poolObj, index) {
  const { mainWords, otherWords, basic, topics } = poolObj;
  const pickMain = i => mainWords.length ? mainWords[i % mainWords.length] : basic[i % basic.length];
  const pickAny = i => {
    const r = i % 3;
    if (r === 0 && mainWords.length) return mainWords[i % mainWords.length];
    if (r === 1 && otherWords.length) return otherWords[i % otherWords.length];
    return basic[i % basic.length];
  };
  const w1 = pickMain(index);
  const w2 = pickAny(index + 1);
  const w3 = pickAny(index + 2);
  const templates = [
    `我 想 去 ${w1.hanzi} 。`,
    `今天 我 和 朋友 一起 看 ${w1.hanzi} 。`,
    `这 是 ${w1.hanzi} ， 也 是 ${w2.hanzi} 。`,
    `我 很 喜欢 ${w1.hanzi} 和 ${w2.hanzi} 。`,
    `在 学校 我 学习 ${w1.hanzi} ， 很 好 。`
  ];
  const zh = templates[index % templates.length];
  const ru = `Я хочу/изучаю ${w1.ru || 'тему'} (тема: ${topics[index % topics.length] || 'общая'}), также связано с «${w2.ru || 'слово'}».`;
  return { zh, ru };
}

function makeLocalStory(selectedTopics) {
  const pool = buildWeightedWordPool(selectedTopics);
  const chapters = [];
  for (let i = 1; i <= 10; i++) {
    const s1 = makeLocalSentence(pool, i);
    const s2 = makeLocalSentence(pool, i + 5);
    chapters.push({
      title: `Глава ${i}`,
      zh: s1.zh + ' ' + s2.zh,
      ru: s1.ru + ' ' + s2.ru
    });
  }
  return {
    id: 'st_' + Date.now(),
    type: 'story',
    topics: selectedTopics.length ? selectedTopics : getSortedTopics(),
    createdAt: Date.now(),
    chapters
  };
}

function makeLocalDialogue(selectedTopics) {
  const pool = buildWeightedWordPool(selectedTopics);
  const lines = [];
  for (let i = 0; i < 8; i++) {
    const s = makeLocalSentence(pool, i);
    lines.push({ speaker: i % 2 === 0 ? 'A' : 'B', zh: s.zh, ru: s.ru });
  }
  return {
    id: 'dl_' + Date.now(),
    type: 'dialogue',
    topics: selectedTopics.length ? selectedTopics : getSortedTopics(),
    createdAt: Date.now(),
    lines
  };
}

function extractJsonBlock(raw) {
  if (!raw) return null;
  let s = raw.trim();
  s = s.replace(/^```json\s*/i, '').replace(/^```\s*/i, '').replace(/```$/i, '').trim();
  const start = s.indexOf('{');
  const end = s.lastIndexOf('}');
  if (start === -1 || end === -1 || end <= start) return null;
  s = s.slice(start, end + 1);
  try { return JSON.parse(s); } catch (e) { return null; }
}

async function generateWithAI(format, selectedTopics) {
  const topicText = selectedTopics.length ? selectedTopics.join(', ') : 'общие темы HSK1';
  let prompt = '';
  if (format === 'story') {
    prompt = `Составь короткую интересную историю на простом китайском языке (уровень HSK1-2) из 10 глав. Основные темы: ${topicText}. В каждой главе 1-2 коротких предложения. Верни СТРОГО JSON без пояснений и без markdown: {"chapters":[{"title":"Глава 1","zh":"...","ru":"..."}]} — ровно 10 элементов в chapters.`;
  } else {
    prompt = `Составь короткий естественный диалог на простом китайском языке (уровень HSK1-2) из 8 реплик. Основные темы: ${topicText}. Верни СТРОГО JSON без пояснений и без markdown: {"lines":[{"speaker":"A","zh":"...","ru":"..."}]} — ровно 8 элементов в lines, чередуя A и B.`;
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch('https://text.pollinations.ai/openai', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      signal: controller.signal,
      body: JSON.stringify({
        model: 'openai',
        messages: [
          { role: 'system', content: 'Ты — учитель китайского языка для русскоязычных. Отвечай только валидным JSON без markdown.' },
          { role: 'user', content: prompt }
        ]
      })
    });
    clearTimeout(timer);
    if (!res.ok) throw new Error('HTTP ' + res.status);
    const data = await res.json();
    const text = data.choices && data.choices[0] && data.choices[0].message ? data.choices[0].message.content : '';
    const parsed = extractJsonBlock(text);
    if (!parsed) throw new Error('Bad JSON');
    if (format === 'story' && Array.isArray(parsed.chapters) && parsed.chapters.length) {
      return {
        id: 'st_' + Date.now(),
        type: 'story',
        topics: selectedTopics,
        createdAt: Date.now(),
        chapters: parsed.chapters.slice(0, 10).map((c, i) => ({
          title: c.title || `Глава ${i + 1}`,
          zh: c.zh || '',
          ru: c.ru || ''
        }))
      };
    }
    if (format === 'dialogue' && Array.isArray(parsed.lines) && parsed.lines.length) {
      return {
        id: 'dl_' + Date.now(),
        type: 'dialogue',
        topics: selectedTopics,
        createdAt: Date.now(),
        lines: parsed.lines.slice(0, 12).map((l, i) => ({
          speaker: l.speaker || (i % 2 === 0 ? 'A' : 'B'),
          zh: l.zh || '',
          ru: l.ru || ''
        }))
      };
    }
    throw new Error('Empty structure');
  } catch (e) {
    clearTimeout(timer);
    throw e;
  }
}

// Отрисовка китайского текста по символам с пиньинем и кликом
function renderChineseInteractive(text) {
  const container = document.createElement('div');
  container.className = 'ai-hanzi-line';
  const showPy = document.getElementById('ai-pinyin-toggle') ? document.getElementById('ai-pinyin-toggle').checked : true;

  const chars = [...text];
  let pyList = [];
  if (showPy && typeof pinyinPro !== 'undefined' && pinyinPro.pinyin) {
    try {
      pyList = pinyinPro.pinyin(text, { toneType: 'symbol', type: 'array' });
    } catch (e) { pyList = []; }
  }

  let pyIdx = 0;
  chars.forEach(ch => {
    if (/[\u4e00-\u9fff]/.test(ch)) {
      const py = showPy ? (pyList[pyIdx] || autoPinyin(ch)) : '';
      pyIdx++;
      const unit = document.createElement('span');
      unit.className = 'ai-char-unit';
      const dictWord = words.find(w => w.hanzi === ch);
      if (dictWord) unit.classList.add('in-dict');
      unit.innerHTML = `<span class="ai-py">${py}</span><span class="ai-ch">${ch}</span>`;
      unit.addEventListener('click', () => {
        const exact = words.find(w => w.hanzi === ch);
        if (exact) openWordCard(exact);
        else openUnknownWordPopup(ch);
      });
      container.appendChild(unit);
    } else {
      const span = document.createElement('span');
      span.textContent = ch;
      span.style.alignSelf = 'flex-end';
      span.style.lineHeight = '1.15';
      span.style.fontSize = '22px';
      container.appendChild(span);
    }
  });
  return container;
}

function renderSentenceBlock(item, showSpeaker = false) {
  const showRu = document.getElementById('ai-ru-toggle') ? document.getElementById('ai-ru-toggle').checked : true;
  const wrap = document.createElement('div');
  wrap.className = 'ai-chapter';

  const top = document.createElement('div');
  top.className = 'ai-sentence-top';
  const line = renderChineseInteractive(item.zh || '');
  if (showSpeaker && item.speaker) {
    const sp = document.createElement('span');
    sp.className = 'ai-speaker';
    sp.textContent = item.speaker + ':';
    line.prepend(sp);
  }
  top.appendChild(line);

  const audioBtn = document.createElement('button');
  audioBtn.type = 'button';
  audioBtn.className = 'audio-btn';
  audioBtn.innerHTML = '<svg class="speaker-icon" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>';
  audioBtn.addEventListener('click', (e) => { e.stopPropagation(); playHanziAudio(item.zh); });
  top.appendChild(audioBtn);
  wrap.appendChild(top);

  if (showRu && item.ru) {
    const ruDiv = document.createElement('div');
    ruDiv.className = 'ai-ru-line';
    ruDiv.textContent = item.ru;
    wrap.appendChild(ruDiv);
  }
  return wrap;
}

function renderStoryOrDialogue(blockData, targetContainer, isSavedList = false) {
  const block = document.createElement('div');
  block.className = 'ai-block';

  const head = document.createElement('div');
  head.className = 'ai-block-head';
  const titleText = blockData.type === 'story' ? 'История (10 глав)' : 'Диалог';
  const topicsText = blockData.topics && blockData.topics.length ? ' · ' + blockData.topics.join(', ') : '';
  head.innerHTML = `<span>${titleText}${topicsText}</span>`;

  if (isSavedList) {
    const delBtn = document.createElement('button');
    delBtn.className = 'reset-btn';
    delBtn.textContent = 'Удалить';
    delBtn.addEventListener('click', () => {
      savedStories = savedStories.filter(s => s.id !== blockData.id);
      saveStories();
      renderSavedStories();
    });
    head.appendChild(delBtn);
  }
  block.appendChild(head);

  if (blockData.type === 'story' && Array.isArray(blockData.chapters)) {
    blockData.chapters.forEach((chItem, idx) => {
      const chBox = document.createElement('div');
      chBox.className = 'ai-chapter';
      const chHead = document.createElement('div');
      chHead.className = 'ai-chapter-title';
      chHead.innerHTML = `<span>▸ ${chItem.title || ('Глава ' + (idx + 1))}</span>`;
      const body = document.createElement('div');
      body.className = 'ai-chapter-body hidden';
      body.appendChild(renderSentenceBlock(chItem, false));

      chHead.addEventListener('click', () => {
        const isHidden = body.classList.toggle('hidden');
        chHead.querySelector('span').textContent = `${isHidden ? '▸' : '▾'} ${chItem.title || ('Глава ' + (idx + 1))}`;
      });

      chBox.appendChild(chHead);
      chBox.appendChild(body);
      block.appendChild(chBox);
    });
  } else if (blockData.type === 'dialogue' && Array.isArray(blockData.lines)) {
    blockData.lines.forEach(line => {
      block.appendChild(renderSentenceBlock(line, true));
    });
  }

  targetContainer.appendChild(block);
}

let currentGenerated = null;

function renderSavedStories() {
  const container = document.getElementById('ai-saved-list');
  if (!container) return;
  container.innerHTML = '';

  const list = savedStories
    .filter(s => !currentGenerated || s.id !== currentGenerated.id)
    .slice()
    .sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));

  if (!list.length) {
    container.innerHTML = '<p class="hint">Сохранённых историй и диалогов пока нет.</p>';
    return;
  }

  list.forEach(item => {
    renderStoryOrDialogue(item, container, true);
  });
}

function renderCurrentOutput() {
  const out = document.getElementById('ai-current-output');
  if (!out) return;
  out.innerHTML = '';
  if (!currentGenerated) return;
  renderStoryOrDialogue(currentGenerated, out, false);
}

// Переключатели отображения в тексте
['ai-pinyin-toggle', 'ai-ru-toggle'].forEach(id => {
  const el = document.getElementById(id);
  if (el) {
    el.addEventListener('change', () => {
      renderCurrentOutput();
      renderSavedStories();
    });
  }
});

if (document.getElementById('ai-topics-all')) {
  document.getElementById('ai-topics-all').addEventListener('click', () => {
    document.querySelectorAll('#ai-topics-checkboxes input[type="checkbox"]').forEach(cb => { cb.checked = true; });
  });
}
if (document.getElementById('ai-topics-none')) {
  document.getElementById('ai-topics-none').addEventListener('click', () => {
    document.querySelectorAll('#ai-topics-checkboxes input[type="checkbox"]').forEach(cb => { cb.checked = false; });
  });
}

const aiStatusEl = document.getElementById('ai-status');
function setAiStatus(text, cls = '') {
  if (!aiStatusEl) return;
  aiStatusEl.textContent = text;
  aiStatusEl.className = 'ai-status ' + cls;
}

const btnGenerateText = document.getElementById('btn-generate-text');
if (btnGenerateText) {
  btnGenerateText.addEventListener('click', async () => {
    const formatEl = document.querySelector('input[name="ai-format"]:checked');
    const format = formatEl ? formatEl.value : 'story';
    const sourceEl = document.getElementById('ai-source-select');
    const source = sourceEl ? sourceEl.value : 'ai';

    const selectedTopics = Array.from(
      document.querySelectorAll('#ai-topics-checkboxes input[type="checkbox"]:checked')
    ).map(cb => cb.value);

    btnGenerateText.disabled = true;
    setAiStatus('Генерация...');

    try {
      let result;
      if (source === 'local') {
        result = format === 'story' ? makeLocalStory(selectedTopics) : makeLocalDialogue(selectedTopics);
        setAiStatus('Готово (офлайн-режим) ✓', 'ok');
      } else {
        try {
          result = await generateWithAI(format, selectedTopics);
          setAiStatus('Готово (ИИ) ✓', 'ok');
        } catch (e) {
          result = format === 'story' ? makeLocalStory(selectedTopics) : makeLocalDialogue(selectedTopics);
          setAiStatus('ИИ недоступен — составлено из твоих слов (офлайн)', 'err');
        }
      }

      currentGenerated = result;
      savedStories.unshift(result);
      saveStories();

      renderCurrentOutput();
      renderSavedStories();
    } catch (e) {
      setAiStatus('Ошибка генерации', 'err');
    } finally {
      btnGenerateText.disabled = false;
    }
  });
}

if (document.getElementById('btn-clear-text')) {
  document.getElementById('btn-clear-text').addEventListener('click', () => {
    currentGenerated = null;
    renderCurrentOutput();
    renderSavedStories();
    setAiStatus('');
  });
}

// ================== ВКЛАДКА "СЛОВА" ==================
const addForm = document.getElementById('add-word-form');
const wordsList = document.getElementById('words-list');
const topicsList = document.getElementById('topics-list');

let lastFormField = null;
document.querySelectorAll('#add-word-form input, #add-word-form textarea').forEach(el => {
  el.addEventListener('focus', () => { lastFormField = el; });
});

const toneBar = document.getElementById('tone-bar');
if (toneBar) {
  toneBar.querySelectorAll('button').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = lastFormField || document.getElementById('input-pinyin');
      if (!target) return;
      const ch = btn.dataset.tone;
      const start = target.selectionStart ?? target.value.length;
      const end = target.selectionEnd ?? target.value.length;
      target.value = target.value.slice(0, start) + ch + target.value.slice(end);
      const newPos = start + ch.length;
      target.focus();
      try { target.setSelectionRange(newPos, newPos); } catch (e) {}
    });
  });
}

function getCollapsedTopics() {
  try {
    const arr = JSON.parse(safeStorageGet(COLLAPSED_KEY) || '[]');
    if (Array.isArray(arr)) return new Set(arr);
  } catch (e) {}
  return new Set();
}

function saveCollapsedTopics(set) {
  safeStorageSet(COLLAPSED_KEY, JSON.stringify(Array.from(set)));
}

function renderWordsList() {
  if (!wordsList) return;
  const searchEl = document.getElementById('words-search-input');
  const q = searchEl ? searchEl.value.trim().toLowerCase() : '';
  const infoEl = document.getElementById('words-search-info');

  wordsList.innerHTML = '';
  if (topicsList) topicsList.innerHTML = '';

  const topics = getSortedTopics();
  topics.forEach(t => {
    if (!topicsList) return;
    const opt = document.createElement('option');
    opt.value = t;
    topicsList.appendChild(opt);
  });

  const collapsed = getCollapsedTopics();
  const grouped = {};
  words.forEach((w, index) => {
    const t = w.topic || 'Без темы';
    if (!grouped[t]) grouped[t] = [];
    grouped[t].push({ ...w, _index: index });
  });

  let totalFound = 0;
  const sortedTopics = Object.keys(grouped).sort((a, b) => a.localeCompare(b, 'ru'));

  sortedTopics.forEach(topic => {
    const allInTopic = grouped[topic];
    const filtered = q ? allInTopic.filter(item => {
      const hay = ((item.hanzi || '') + ' ' + (item.pinyin || '') + ' ' + (item.ru || '') + ' ' + topic).toLowerCase();
      return hay.includes(q);
    }) : allInTopic;

    if (!filtered.length) return;
    totalFound += filtered.length;

    const isCollapsed = !q && collapsed.has(topic);
    const groupDiv = document.createElement('div');
    groupDiv.className = 'topic-group';

    const header = document.createElement('div');
    header.className = 'topic-header';
    header.innerHTML = `
      <span style="width:14px;color:var(--text-soft);font-size:12px;">${isCollapsed ? '▸' : '▾'}</span>
      <span class="topic-title">${topic}</span>
      <span class="topic-count">${filtered.length}</span>
    `;
    header.addEventListener('click', () => {
      const set = getCollapsedTopics();
      if (set.has(topic)) set.delete(topic);
      else set.add(topic);
      saveCollapsedTopics(set);
      renderWordsList();
    });
    groupDiv.appendChild(header);

    const wordsWrap = document.createElement('div');
    wordsWrap.className = 'topic-words' + (isCollapsed ? ' hidden' : '');

    filtered.forEach(item => {
      const row = document.createElement('div');
      row.className = 'word-item';
      row.innerHTML = `
        <div class="word-text"><strong>${item.hanzi}</strong> <span style="color:var(--text-soft)">${item.pinyin}</span> — ${item.ru}</div>
        <div class="word-actions">
          <button class="star-btn ${item.starred ? 'active' : ''}" title="В избранное">${item.starred ? '★' : '☆'}</button>
          <button class="word-delete" title="Удалить">×</button>
        </div>
      `;

      const textEl = row.querySelector('.word-text');
      if (textEl) {
        textEl.addEventListener('click', () => {
          const orig = words[item._index];
          if (orig) openWordCard(orig);
        });
      }

      const starBtn = row.querySelector('.star-btn');
      if (starBtn) {
        starBtn.addEventListener('click', e => {
          e.stopPropagation();
          const orig = words[item._index];
          if (!orig) return;
          orig.starred = !orig.starred;
          orig.updatedAt = Date.now();
          saveWords();
          renderWordsList();
          loadWritingWord();
          showFlashcard();
        });
      }

      const delBtn = row.querySelector('.word-delete');
      if (delBtn) {
        delBtn.addEventListener('click', e => {
          e.stopPropagation();
          const orig = words[item._index];
          if (!orig) return;
          if (!confirm(`Удалить слово «${orig.hanzi} — ${orig.ru}»?`)) return;
          words.splice(item._index, 1);
          saveWords();
          refreshAllAfterDataChange();
        });
      }

      wordsWrap.appendChild(row);
    });

    groupDiv.appendChild(wordsWrap);
    wordsList.appendChild(groupDiv);
  });

  if (infoEl) {
    infoEl.textContent = q ? `Найдено: ${totalFound} из ${words.length}` : '';
  }
}

const wordsSearchInput = document.getElementById('words-search-input');
if (wordsSearchInput) {
  wordsSearchInput.addEventListener('input', renderWordsList);
}

if (addForm) {
  addForm.addEventListener('submit', e => {
    e.preventDefault();

    const topic = document.getElementById('input-topic').value.trim() || 'Без темы';
    const hanzi = document.getElementById('input-hanzi').value.trim();
    const pinyinRaw = document.getElementById('input-pinyin').value.trim();
    const ru = document.getElementById('input-ru').value.trim();
    const usage = document.getElementById('input-usage').value.trim();
    const examplesRaw = document.getElementById('input-examples').value.trim();

    const newWord = normalizeWord({
      topic,
      hanzi,
      pinyin: convertNumberedPinyin(pinyinRaw),
      ru,
      usage,
      examples: convertNumberedPinyin(examplesRaw)
    }, words.length);

    words.push(newWord);
    saveWords();
    refreshAllAfterDataChange();
    addForm.reset();
  });
}

// ================== ВКЛАДКА "ПРОГРЕСС" ==================
function renderTopicProgress() {
  const container = document.getElementById('topic-progress-list');
  if (!container) return;
  container.innerHTML = '';

  const grouped = {};
  words.forEach(w => {
    const t = w.topic || 'Без темы';
    if (!grouped[t]) grouped[t] = [];
    grouped[t].push(w);
  });

  const topics = Object.keys(grouped).sort((a, b) => a.localeCompare(b, 'ru'));

  if (!topics.length) {
    container.innerHTML = '<p class="hint">Пока нет тем.</p>';
    return;
  }

  topics.forEach(topic => {
    const list = grouped[topic];
    const avg = Math.round(list.reduce((sum, w) => sum + (w.mastery || 0), 0) / list.length);
    const item = document.createElement('div');
    item.className = 'topic-progress-item';
    item.innerHTML = `
      <div class="topic-progress-top">
        <strong>${topic}</strong>
        <span>${avg}% · ${list.length} сл.</span>
      </div>
      <div class="topic-progress-bar">
        <div class="topic-progress-fill ${avg >= 85 ? 'good' : ''}" style="width:${avg}%"></div>
      </div>
    `;
    container.appendChild(item);
  });
}

function renderProgressList() {
  updateDailyStatus();
  renderTopicProgress();

  const statTotal = document.getElementById('stat-total');
  const statDue = document.getElementById('stat-due');
  const statMastered = document.getElementById('stat-mastered');
  const listEl = document.getElementById('progress-list');
  if (!listEl) return;

  const now = Date.now();
  if (statTotal) statTotal.textContent = words.length;
  if (statDue) statDue.textContent = words.filter(w => w.reps === 0 || w.dueDate <= now).length;
  if (statMastered) statMastered.textContent = words.filter(w => (w.mastery || 0) >= 85).length;

  listEl.innerHTML = '';
  if (!words.length) {
    listEl.innerHTML = '<p class="hint">Пока нет слов.</p>';
    return;
  }

  const sorted = [...words].sort((a, b) => (a.mastery || 0) - (b.mastery || 0));

  sorted.forEach(w => {
    const m = w.mastery || 0;
    const item = document.createElement('div');
    let levelClass = 'low';
    let badgeClass = 'low';
    if (m >= 85) { levelClass = 'mastered'; badgeClass = 'good'; }
    else if (m >= 60) { levelClass = 'mid'; badgeClass = 'good'; }
    else if (m >= 30) { levelClass = 'mid'; badgeClass = 'mid'; }

    item.className = 'progress-item ' + levelClass;
    item.innerHTML = `
      <div class="progress-top">
        <div><strong>${w.hanzi}</strong> <span class="muted">${w.pinyin}</span> — ${w.ru}</div>
        <span class="mastery-badge ${badgeClass}">${m}%</span>
      </div>
      <div class="mastery-bar">
        <div class="mastery-fill" style="width:${m}%"></div>
      </div>
      <div class="progress-meta">
        <span>${getMasteryLabel(m)} · ✓ ${w.correctCount || 0} · ✗ ${w.wrongCount || 0} · ${formatDueDate(w)}</span>
        <button class="reset-btn" data-id="${w.id}">Сбросить</button>
      </div>
    `;
    listEl.appendChild(item);
  });

  listEl.querySelectorAll('.reset-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const target = words.find(w => w.id === btn.dataset.id);
      if (!target) return;
      target.mastery = 0;
      target.ease = 2.3;
      target.interval = 0;
      target.dueDate = 0;
      target.reps = 0;
      target.correctCount = 0;
      target.wrongCount = 0;
      target.lastReviewed = 0;
      target.updatedAt = Date.now();
      saveWords();
      renderProgressList();
    });
  });
}

// ================== ВКЛАДКА "ЗАМЕТКИ" ==================
const canvas = document.getElementById('notes-canvas');
const ctx = canvas ? canvas.getContext('2d') : null;
let drawing = false;
let currentTool = 'pen';
let lastX = 0, lastY = 0;
let currentStrokeColor = '#4a3f33';
let currentStrokeWidth = 5;

let editingNoteIdx = null;
let activePointerId = null;
let multiTouchScroll = false;

let undoStack = [];
let redoStack = [];
const MAX_HISTORY = 20;

const toolCancel = document.getElementById('tool-cancel');
const toolSave = document.getElementById('tool-save');
const toolUndo = document.getElementById('tool-undo');
const toolRedo = document.getElementById('tool-redo');
const noteFolderInput = document.getElementById('note-folder-input');
const notesFolderFilter = document.getElementById('notes-folder-filter');
const notesFoldersList = document.getElementById('notes-folders-list');

function normalizeNote(raw, idx) {
  if (typeof raw === 'string') {
    return { id: 'n_' + idx + '_' + Date.now(), dataUrl: raw, folder: '', updatedAt: Date.now() };
  }
  if (raw && typeof raw === 'object' && raw.dataUrl) {
    return {
      id: raw.id || 'n_' + idx + '_' + Date.now(),
      dataUrl: raw.dataUrl,
      folder: raw.folder || '',
      updatedAt: raw.updatedAt || Date.now()
    };
  }
  return null;
}

let notes = [];
try {
  const rawNotes = JSON.parse(safeStorageGet(NOTES_KEY) || '[]');
  if (Array.isArray(rawNotes)) {
    notes = rawNotes.map(normalizeNote).filter(Boolean);
  }
} catch (e) { notes = []; }

function resizeCanvas() {
  if (!canvas || !ctx) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const dpr = window.devicePixelRatio || 1;
  const temp = document.createElement('canvas');
  temp.width = canvas.width;
  temp.height = canvas.height;
  if (canvas.width && canvas.height) {
    temp.getContext('2d').drawImage(canvas, 0, 0);
  }

  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.scale(dpr, dpr);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (temp.width && temp.height) {
    ctx.drawImage(temp, 0, 0, rect.width, rect.height);
  }
}

function clearNotesCanvas() {
  if (!canvas || !ctx) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

function getCanvasSnapshot() {
  if (!canvas) return null;
  try { return canvas.toDataURL('image/png'); } catch (e) { return null; }
}

function restoreCanvasSnapshot(dataUrl) {
  if (!canvas || !ctx || !dataUrl) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const img = new Image();
  img.onload = () => {
    clearNotesCanvas();
    const ratio = img.height / img.width;
    const drawH = Math.min(rect.height, rect.width * ratio);
    ctx.drawImage(img, 0, 0, rect.width, drawH);
  };
  img.src = dataUrl;
}

function pushUndoSnapshot() {
  const snap = getCanvasSnapshot();
  if (!snap) return;
  if (undoStack.length && undoStack[undoStack.length - 1] === snap) return;
  undoStack.push(snap);
  if (undoStack.length > MAX_HISTORY) undoStack.shift();
  redoStack = [];
  updateUndoRedoButtons();
}

function updateUndoRedoButtons() {
  if (toolUndo) toolUndo.disabled = undoStack.length === 0;
  if (toolRedo) toolRedo.disabled = redoStack.length === 0;
}

function getPos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

function updateNotesToolbarUI() {
  if (toolSave) {
    if (editingNoteIdx !== null) {
      toolSave.textContent = 'Обновить';
      if (toolCancel) toolCancel.classList.remove('hidden');
    } else {
      toolSave.textContent = 'Сохранить';
      if (toolCancel) toolCancel.classList.add('hidden');
    }
  }
  updateUndoRedoButtons();
}

if (canvas && ctx) {
  canvas.addEventListener('pointerdown', e => {
    if (activePointerId !== null && activePointerId !== e.pointerId) {
      multiTouchScroll = true;
      drawing = false;
      activePointerId = null;
      canvas.classList.add('allow-scroll');
      return;
    }

    if (multiTouchScroll) return;

    e.preventDefault();
    activePointerId = e.pointerId;
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}

    pushUndoSnapshot();
    drawing = true;

    const pos = getPos(e);
    lastX = pos.x;
    lastY = pos.y;

    ctx.beginPath();
    ctx.arc(pos.x, pos.y, currentTool === 'eraser' ? 10 : Math.max(1.5, currentStrokeWidth / 2), 0, Math.PI * 2);
    ctx.fillStyle = currentTool === 'eraser' ? getCssVar('--beige-light', '#faf6ee') : currentStrokeColor;
    ctx.fill();
  });

  canvas.addEventListener('pointermove', e => {
    if (multiTouchScroll || !drawing || e.pointerId !== activePointerId) return;
    e.preventDefault();

    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = currentTool === 'eraser' ? getCssVar('--beige-light', '#faf6ee') : currentStrokeColor;
    ctx.lineWidth = currentTool === 'eraser' ? 20 : currentStrokeWidth;
    ctx.stroke();

    lastX = pos.x;
    lastY = pos.y;
  });

  const endStroke = e => {
    if (e.pointerId === activePointerId) {
      drawing = false;
      activePointerId = null;
    }
    if (multiTouchScroll) {
      setTimeout(() => {
        multiTouchScroll = false;
        canvas.classList.remove('allow-scroll');
      }, 150);
    }
  };

  canvas.addEventListener('pointerup', endStroke);
  canvas.addEventListener('pointercancel', endStroke);
}

if (document.getElementById('tool-pen')) {
  document.getElementById('tool-pen').addEventListener('click', e => {
    currentTool = 'pen';
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
  });
}

if (document.getElementById('tool-eraser')) {
  document.getElementById('tool-eraser').addEventListener('click', e => {
    currentTool = 'eraser';
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    e.target.classList.add('active');
  });
}

if (document.getElementById('tool-clear')) {
  document.getElementById('tool-clear').addEventListener('click', () => {
    pushUndoSnapshot();
    clearNotesCanvas();
    updateUndoRedoButtons();
  });
}

if (toolUndo) {
  toolUndo.addEventListener('click', () => {
    if (!undoStack.length) return;
    const current = getCanvasSnapshot();
    const prev = undoStack.pop();
    if (current) redoStack.push(current);
    restoreCanvasSnapshot(prev);
    updateUndoRedoButtons();
  });
}

if (toolRedo) {
  toolRedo.addEventListener('click', () => {
    if (!redoStack.length) return;
    const current = getCanvasSnapshot();
    const next = redoStack.pop();
    if (current) undoStack.push(current);
    restoreCanvasSnapshot(next);
    updateUndoRedoButtons();
  });
}

document.querySelectorAll('.color-dot').forEach(dot => {
  dot.addEventListener('click', () => {
    document.querySelectorAll('.color-dot').forEach(d => d.classList.remove('active'));
    dot.classList.add('active');
    currentStrokeColor = dot.dataset.color;
    currentTool = 'pen';
    document.querySelectorAll('.tool-btn').forEach(b => b.classList.remove('active'));
    if (document.getElementById('tool-pen')) document.getElementById('tool-pen').classList.add('active');
  });
});

const noteSizeSelect = document.getElementById('note-size-select');
if (noteSizeSelect) {
  noteSizeSelect.addEventListener('change', () => {
    currentStrokeWidth = Number(noteSizeSelect.value) || 5;
  });
}

function populateNotesFolders() {
  if (!notesFoldersList || !notesFolderFilter) return;
  const folders = [...new Set(notes.map(n => (n.folder || '').trim()).filter(Boolean))]
    .sort((a, b) => a.localeCompare(b, 'ru'));

  notesFoldersList.innerHTML = '';
  folders.forEach(f => {
    const opt = document.createElement('option');
    opt.value = f;
    notesFoldersList.appendChild(opt);
  });

  const prev = notesFolderFilter.value;
  notesFolderFilter.innerHTML = '<option value="">Все папки</option>';
  folders.forEach(f => {
    const opt = document.createElement('option');
    opt.value = f;
    opt.textContent = f;
    notesFolderFilter.appendChild(opt);
  });
  if (folders.includes(prev)) notesFolderFilter.value = prev;
  else notesFolderFilter.value = '';
}

const savedNotesDiv = document.getElementById('saved-notes');

function renderNotes() {
  populateNotesFolders();
  if (!savedNotesDiv) return;

  const filterFolder = notesFolderFilter ? notesFolderFilter.value : '';
  savedNotesDiv.innerHTML = '';

  notes.forEach((note, idx) => {
    if (filterFolder && (note.folder || '') !== filterFolder) return;

    const card = document.createElement('div');
    card.className = 'note-card';
    card.innerHTML = `
      ${note.folder ? `<div class="note-folder-badge">${note.folder}</div>` : ''}
      <img src="${note.dataUrl}" alt="Заметка">
      <button class="note-edit" data-idx="${idx}" title="Редактировать">✎</button>
      <button class="note-download" data-idx="${idx}" title="Скачать PNG">⬇</button>
      <button class="note-delete" data-idx="${idx}">×</button>
    `;
    savedNotesDiv.appendChild(card);

    const img = card.querySelector('img');
    if (img) {
      img.addEventListener('click', () => startEditNote(idx));
    }
  });

  savedNotesDiv.querySelectorAll('.note-edit').forEach(btn => {
    btn.addEventListener('click', () => startEditNote(Number(btn.dataset.idx)));
  });

  savedNotesDiv.querySelectorAll('.note-download').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      const note = notes[idx];
      if (!note) return;
      const a = document.createElement('a');
      a.href = note.dataUrl;
      a.download = `hanzi-note-${idx + 1}-${new Date().toISOString().slice(0, 10)}.png`;
      a.click();
    });
  });

  savedNotesDiv.querySelectorAll('.note-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      if (!confirm('Удалить эту заметку?')) return;

      notes.splice(idx, 1);
      if (editingNoteIdx === idx) {
        editingNoteIdx = null;
        undoStack = [];
        redoStack = [];
        updateNotesToolbarUI();
        clearNotesCanvas();
      } else if (editingNoteIdx !== null && editingNoteIdx > idx) {
        editingNoteIdx--;
      }
      safeStorageSet(NOTES_KEY, JSON.stringify(notes));
      renderNotes();
    });
  });
}

if (notesFolderFilter) {
  notesFolderFilter.addEventListener('change', renderNotes);
}

function startEditNote(idx) {
  if (!canvas || !ctx || !notes[idx]) return;
  editingNoteIdx = idx;
  undoStack = [];
  redoStack = [];
  updateNotesToolbarUI();

  if (noteFolderInput) {
    noteFolderInput.value = notes[idx].folder || '';
  }

  requestAnimationFrame(() => {
    resizeCanvas();
    restoreCanvasSnapshot(notes[idx].dataUrl);
  });

  const section = document.getElementById('screen-notes');
  if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

if (toolSave) {
  toolSave.addEventListener('click', () => {
    if (!canvas || !ctx) return;
    const dataUrl = canvas.toDataURL('image/png');
    const folderVal = noteFolderInput ? noteFolderInput.value.trim() : '';

    if (editingNoteIdx !== null && editingNoteIdx >= 0 && editingNoteIdx < notes.length) {
      notes[editingNoteIdx] = {
        ...notes[editingNoteIdx],
        dataUrl,
        folder: folderVal,
        updatedAt: Date.now()
      };
      editingNoteIdx = null;
    } else {
      notes.unshift({
        id: 'n_' + Date.now(),
        dataUrl,
        folder: folderVal,
        updatedAt: Date.now()
      });
    }

    undoStack = [];
    redoStack = [];
    updateNotesToolbarUI();
    safeStorageSet(NOTES_KEY, JSON.stringify(notes));
    renderNotes();
    clearNotesCanvas();
  });
}

if (toolCancel) {
  toolCancel.addEventListener('click', () => {
    editingNoteIdx = null;
    undoStack = [];
    redoStack = [];
    updateNotesToolbarUI();
    clearNotesCanvas();
  });
}

// ================== SERVICE WORKER ==================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js?v=9', { updateViaCache: 'none' });
      if (reg && typeof reg.update === 'function') reg.update().catch(() => {});
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        if (sessionStorage.getItem('hanzi_sw_reloaded_v9')) return;
        refreshing = true;
        sessionStorage.setItem('hanzi_sw_reloaded_v9', '1');
        window.location.reload();
      });
    } catch (e) {}
  });
}

// ================== ИНИЦИАЛИЗАЦИЯ ==================
window.addEventListener('resize', () => {
  try { resizeCanvas(); } catch (e) {}
});

populateTopicSelects();
populateNotesFolders();
renderWordsList();
renderProgressList();
updateDailyStatus();
loadWritingWord();
showFlashcard();
renderNotes();
renderSavedStories();
renderCurrentOutput();
try { resizeCanvas(); } catch (e) {}