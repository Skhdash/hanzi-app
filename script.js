// ================== БЕЗОПАСНОЕ ХРАНИЛИЩЕ ==================
function safeStorageGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function safeStorageSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }

const STORAGE_KEY = 'hanzi_app_words_v1';
const NOTES_KEY = 'hanzi_app_notes_v2';
const SYNC_KEY = 'hanzi_app_sync_v1';
const SEED_KEY = 'hanzi_app_seed_v2';
const THEME_KEY = 'hanzi_app_theme';
const OUTLINE_KEY = 'hanzi_app_outline';
const COLLAPSED_KEY = 'hanzi_app_collapsed_topics';
const READER_CACHE_PREFIX = 'hanzi_reader_cache_';
const READER_LEVEL_KEY = 'hanzi_reader_level';
const DAY_MS = 24 * 60 * 60 * 1000;
const GIST_FILENAME = 'hanzi-words.json';

const defaultWords = [
  { topic: "Приветствия", hanzi: "你好", pinyin: "nǐ hǎo", ru: "привет", usage: "Стандартное приветствие (HSK1). 你 — ты, 好 — хороший.", examples: "你好！(nǐ hǎo) — Привет!\n你好吗？(nǐ hǎo ma?) — Как дела?" },
  { topic: "Еда и напитки", hanzi: "吃", pinyin: "chī", ru: "есть, кушать", usage: "Глагол (HSK1). Используется для обозначения приёма пищи.", examples: "吃饭 (chī fàn) — есть еду / обедать\n我想吃面 (wǒ xiǎng chī miàn) — Я хочу поесть лапшу." },
  { topic: "Еда и напитки", hanzi: "水", pinyin: "shuǐ", ru: "вода", usage: "Существительное (HSK1). Обычно с классификатором 杯 (bēi) — стакан.", examples: "一杯水 (yì bēi shuǐ) — один стакан воды\n喝水 (hē shuǐ) — пить воду." },
  { topic: "Грамматика", hanzi: "的", pinyin: "de", ru: "частица принадлежности / определения", usage: "Ставится после определения перед существительным: чей-то, какой-то.", examples: "我的书 (wǒ de shū) — моя книга\n红色的苹果 (hóngsè de píngguǒ) — красное яблоко." }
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

function wordKey(w) {
  return ((w.hanzi || '').trim().toLowerCase() + '|' + (w.pinyin || '').trim().toLowerCase());
}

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
  if (!skipCloudPush && typeof scheduleCloudPush === 'function') scheduleCloudPush();
}
saveWords(true);

// ================== УТИЛИТЫ ==================
function getCssVar(name, fallback) {
  try { return getComputedStyle(document.body).getPropertyValue(name).trim() || fallback; } catch (e) { return fallback; }
}
function extractHanzi(str) {
  return [...(str || '')].filter(ch => /[\u4e00-\u9fff]/.test(ch));
}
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
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', getCssVar('--beige-mid', '#ede4d3'));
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
    const t = tSel ? tSel.value : '', h = hSel ? hSel.value : '', e = eSel ? eSel.value : 'all';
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
  if (ws) ws.textContent = mk(document.getElementById('write-topic-filter'), document.getElementById('write-hsk-filter'), document.getElementById('write-extra-filter'));
  if (fs) fs.textContent = mk(document.getElementById('fc-topic-filter'), document.getElementById('fc-hsk-filter'), document.getElementById('fc-extra-filter'));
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
function openUnknownWordPopup(char, pinyinOverride = '') {
  if (!aiWordPopup) return;
  if (aiPopupHanzi) aiPopupHanzi.textContent = char;
  if (aiPopupPinyin) aiPopupPinyin.textContent = pinyinOverride || autoPinyin(char);
  if (aiPopupRu) aiPopupRu.textContent = 'Нет в твоих словах (можно добавить во вкладке «Слова»)';
  aiWordPopup.classList.remove('hidden');
}

// ================== ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК ==================
document.querySelectorAll('.menu-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.menu-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    const t = document.getElementById('screen-' + btn.dataset.screen);
    if (t) t.classList.add('active');
    if (btn.dataset.screen === 'words') { try { renderWordsList(); } catch (e) {} }
    if (btn.dataset.screen === 'progress') renderProgressList();
    if (btn.dataset.screen === 'notes') requestAnimationFrame(() => { try { resizeCanvas(); } catch (e) {} });
    if (btn.dataset.screen === 'reader') { try { initReaderTab(); } catch (e) {} }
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
  if (typeof populateExerciseTopics === 'function') populateExerciseTopics();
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
const btnSkip = document.getElementById('btn-skip');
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
btnSkip && btnSkip.addEventListener('click', () => {
  const pool = getFilteredWritingWords();
  if (!pool.length) return;
  if (currentWord) {
    const others = pool.filter(w => w.id !== currentWord.id);
    if (!others.length) return;
    currentWord = others[Math.floor(Math.random() * others.length)];
  }
  loadWritingWord();
});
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

// ================== УПРАЖНЕНИЯ ==================
const EX_TOTAL = 10;
let exQueue = [];
let exIndex = 0;
let exCorrectCount = 0;
let exCurrent = null;
let exAnswered = false;

const exTopicsBox = document.getElementById('ex-topics-checkboxes');
const exQuizWrap = document.getElementById('ex-quiz-wrap');
const exCounter = document.getElementById('ex-counter');
const exProgressFill = document.getElementById('ex-progress-fill');
const exTaskTitle = document.getElementById('ex-task-title');
const exTaskArea = document.getElementById('ex-task-area');
const exFeedback = document.getElementById('ex-feedback');
const btnExCheck = document.getElementById('btn-ex-check');
const btnExNext = document.getElementById('btn-ex-next');

function populateExerciseTopics() {
  if (!exTopicsBox) return;
  const topics = getSortedTopics();
  const checked = new Set(Array.from(exTopicsBox.querySelectorAll('input:checked')).map(i => i.value));
  exTopicsBox.innerHTML = '';
  topics.forEach(t => {
    const label = document.createElement('label');
    label.className = 'ex-topic-item';
    label.innerHTML = `<input type="checkbox" value="${t}" ${checked.has(t) ? 'checked' : ''}><span>${t}</span>`;
    exTopicsBox.appendChild(label);
  });
}

if (document.getElementById('ex-topics-all')) {
  document.getElementById('ex-topics-all').addEventListener('click', () => {
    exTopicsBox && exTopicsBox.querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = true; });
  });
}
if (document.getElementById('ex-topics-none')) {
  document.getElementById('ex-topics-none').addEventListener('click', () => {
    exTopicsBox && exTopicsBox.querySelectorAll('input[type="checkbox"]').forEach(cb => { cb.checked = false; });
  });
}

function shuffleArr(arr) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

function getToneNumberForChar(word, charIdx) {
  if (typeof pinyinPro !== 'undefined' && pinyinPro.pinyin) {
    try {
      const chars = [...word.hanzi];
      const targetChar = chars[charIdx];
      const all = pinyinPro.pinyin(word.hanzi, { toneType: 'num', type: 'all' });
      const hanziItems = all.filter(x => x && x.isZh);
      if (hanziItems[charIdx]) {
        const m = String(hanziItems[charIdx].pinyin).match(/([1-5])$/);
        return m ? Number(m[1]) : 5;
      }
      if (targetChar) {
        const p = pinyinPro.pinyin(targetChar, { toneType: 'num', type: 'string' });
        const m = String(p).match(/([1-5])$/);
        return m ? Number(m[1]) : 5;
      }
    } catch (e) {}
  }
  return 1;
}

function getTonelessForChar(word, charIdx) {
  if (typeof pinyinPro !== 'undefined' && pinyinPro.pinyin) {
    try {
      const all = pinyinPro.pinyin(word.hanzi, { toneType: 'none', type: 'all' });
      const hanziItems = all.filter(x => x && x.isZh);
      if (hanziItems[charIdx]) return hanziItems[charIdx].pinyin;
      const chars = extractHanzi(word.hanzi);
      if (chars[charIdx]) {
        return pinyinPro.pinyin(chars[charIdx], { toneType: 'none', type: 'string' });
      }
    } catch (e) {}
  }
  return '';
}

function buildExerciseQueue(pool) {
  const valid = pool.filter(w => w.hanzi && w.ru);
  if (!valid.length) return [];
  const multi = valid.filter(w => extractHanzi(w.hanzi).length >= 2);
  const types = ['choice', 'listen', 'build', 'match', 'tones'];
  const queue = [];
  const count = Math.min(EX_TOTAL, Math.max(5, valid.length));
  for (let i = 0; i < count; i++) {
    let type = types[i % types.length];
    if (type === 'build' && !multi.length) type = 'choice';
    if (type === 'match' && valid.length < 2) type = 'choice';
    queue.push({ type, word: valid[i % valid.length] });
  }
  return queue;
}

function startExercise() {
  if (!words.length) { alert('Сначала добавь слова'); return; }
  const selectedTopics = Array.from(exTopicsBox ? exTopicsBox.querySelectorAll('input:checked') : []).map(cb => cb.value);
  const pool = selectedTopics.length
    ? words.filter(w => selectedTopics.includes(w.topic || 'Без темы'))
    : words;

  if (pool.length < 2) { alert('Нужно минимум 2 слова в выбранных темах'); return; }

  exQueue = buildExerciseQueue(pool);
  exIndex = 0;
  exCorrectCount = 0;
  if (exQuizWrap) exQuizWrap.classList.remove('hidden');
  const sub = document.getElementById('ex-subtitle');
  if (sub) sub.textContent = selectedTopics.length ? selectedTopics.join(', ') : 'Все слова';
  renderExerciseStep();
}

function completeExerciseAnswer(ok, word) {
  if (ok) exCorrectCount++;
  recordReview(word, ok, { isWriting: false });

  if (exFeedback) {
    exFeedback.textContent = ok ? 'Верно! ✓' : `Ошибка. Правильно: ${word.hanzi} (${word.pinyin}) — ${word.ru}`;
    exFeedback.className = 'ex-feedback ' + (ok ? 'ok' : 'err');
  }
  if (exTaskArea) {
    const pyBox = document.createElement('div');
    pyBox.className = 'ex-reveal-pinyin';
    pyBox.textContent = `${word.hanzi} — ${word.pinyin} · ${word.ru}`;
    exTaskArea.appendChild(pyBox);
  }
  playHanziAudio(word.hanzi);

  if (btnExCheck) btnExCheck.classList.add('hidden');
  if (btnExNext) btnExNext.classList.remove('hidden');
}

function finishExercise() {
  if (exProgressFill) exProgressFill.style.width = '100%';
  if (exCounter) exCounter.textContent = `${exQueue.length} / ${exQueue.length}`;
  if (exTaskTitle) exTaskTitle.textContent = 'Испытание завершено!';
  if (exTaskArea) {
    exTaskArea.innerHTML = `<div class="ex-big-hanzi">🎉 ${exCorrectCount} / ${exQueue.length}</div><p style="margin-top:6px;color:var(--text-soft);">Отличная работа!</p>`;
  }
  if (exFeedback) exFeedback.textContent = '';
  if (btnExCheck) btnExCheck.classList.add('hidden');
  if (btnExNext) btnExNext.classList.add('hidden');
}

function renderExerciseStep() {
  if (!exQueue.length || exIndex >= exQueue.length) { finishExercise(); return; }
  exAnswered = false;
  exCurrent = exQueue[exIndex];
  if (exCounter) exCounter.textContent = `${exIndex} / ${exQueue.length}`;
  if (exProgressFill) exProgressFill.style.width = `${(exIndex / exQueue.length) * 100}%`;
  if (exFeedback) { exFeedback.textContent = ''; exFeedback.className = 'ex-feedback'; }
  if (exTaskArea) exTaskArea.innerHTML = '';
  if (btnExCheck) { btnExCheck.classList.remove('hidden'); btnExCheck.onclick = null; }
  if (btnExNext) btnExNext.classList.add('hidden');

  const w = exCurrent.word;
  const allWords = words.filter(x => x.id !== w.id);

  if (exCurrent.type === 'choice') {
    if (exTaskTitle) exTaskTitle.textContent = 'Выбери правильный перевод';
    const big = document.createElement('div');
    big.className = 'ex-big-hanzi';
    big.textContent = w.hanzi;
    exTaskArea.appendChild(big);

    const opts = shuffleArr([w.ru, ...shuffleArr(allWords).slice(0, 3).map(x => x.ru)]);
    const grid = document.createElement('div');
    grid.className = 'ex-choices';
    opts.forEach(opt => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ex-choice-btn';
      b.textContent = opt;
      b.addEventListener('click', () => {
        if (exAnswered) return;
        exAnswered = true;
        const ok = opt === w.ru;
        grid.querySelectorAll('button').forEach(x => {
          if (x.textContent === w.ru) x.classList.add('correct');
          else if (x === b) x.classList.add('wrong');
        });
        completeExerciseAnswer(ok, w);
      });
      grid.appendChild(b);
    });
    exTaskArea.appendChild(grid);
    if (btnExCheck) btnExCheck.classList.add('hidden');
    return;
  }

  if (exCurrent.type === 'listen') {
    if (exTaskTitle) exTaskTitle.textContent = 'Что вы услышали?';
    const btnAudio = document.createElement('button');
    btnAudio.type = 'button';
    btnAudio.className = 'ex-listen-btn';
    btnAudio.innerHTML = '<svg class="speaker-icon" style="width:32px;height:32px;" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>';
    btnAudio.addEventListener('click', () => playHanziAudio(w.hanzi));
    exTaskArea.appendChild(btnAudio);
    playHanziAudio(w.hanzi);

    const opts = shuffleArr([w.ru, ...shuffleArr(allWords).slice(0, 3).map(x => x.ru)]);
    const grid = document.createElement('div');
    grid.className = 'ex-choices';
    opts.forEach(opt => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ex-choice-btn';
      b.textContent = opt;
      b.addEventListener('click', () => {
        if (exAnswered) return;
        exAnswered = true;
        const ok = opt === w.ru;
        grid.querySelectorAll('button').forEach(x => {
          if (x.textContent === w.ru) x.classList.add('correct');
          else if (x === b) x.classList.add('wrong');
        });
        completeExerciseAnswer(ok, w);
      });
      grid.appendChild(b);
    });
    exTaskArea.appendChild(grid);
    if (btnExCheck) btnExCheck.classList.add('hidden');
    return;
  }

  if (exCurrent.type === 'build') {
    if (exTaskTitle) exTaskTitle.textContent = 'Соберите слово';
    const chars = [...w.hanzi];
    const distractors = [];
    while (distractors.length < 2 && allWords.length) {
      const rw = allWords[Math.floor(Math.random() * allWords.length)];
      if (!rw) break;
      const rc = extractHanzi(rw.hanzi);
      if (rc.length) {
        const ch = rc[Math.floor(Math.random() * rc.length)];
        if (!chars.includes(ch) && !distractors.includes(ch)) distractors.push(ch);
      }
    }
    const tiles = shuffleArr([...chars, ...distractors]);

    const prompt = document.createElement('div');
    prompt.className = 'ex-build-prompt';
    prompt.textContent = w.ru;
    exTaskArea.appendChild(prompt);

    const slots = document.createElement('div');
    slots.className = 'ex-build-slots';
    const built = [];
    chars.forEach(() => {
      const s = document.createElement('div');
      s.className = 'ex-slot';
      slots.appendChild(s);
    });
    exTaskArea.appendChild(slots);

    const tileWrap = document.createElement('div');
    tileWrap.className = 'ex-build-tiles';
    tiles.forEach(ch => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ex-tile';
      b.textContent = ch;
      b.addEventListener('click', () => {
        if (exAnswered || b.disabled) return;
        if (built.length >= chars.length) return;
        built.push(ch);
        b.disabled = true;
        slots.children[built.length - 1].textContent = ch;
      });
      tileWrap.appendChild(b);
    });
    exTaskArea.appendChild(tileWrap);

    if (btnExCheck) {
      btnExCheck.onclick = () => {
        if (exAnswered) return;
        if (built.length < chars.length) {
          exFeedback.textContent = 'Заполни все клетки';
          exFeedback.className = 'ex-feedback err';
          return;
        }
        exAnswered = true;
        const ok = built.join('') === w.hanzi;
        completeExerciseAnswer(ok, w);
      };
    }
    return;
  }

  if (exCurrent.type === 'tones') {
    if (exTaskTitle) exTaskTitle.textContent = 'Какие тоны?';
    const big = document.createElement('div');
    big.className = 'ex-tone-word';
    big.textContent = w.hanzi;
    exTaskArea.appendChild(big);

    const chars = extractHanzi(w.hanzi);
    const selections = new Array(chars.length).fill(null);
    const rows = [];

    chars.forEach((ch, idx) => {
      const row = document.createElement('div');
      row.className = 'ex-tone-row';
      const toneless = getTonelessForChar(w, idx);
      row.innerHTML = `<div class="ex-tone-char">${ch} ${toneless}</div>`;
      const btnsWrap = document.createElement('div');
      btnsWrap.className = 'ex-tone-btns';
      [1, 2, 3, 4, 5].forEach(toneNum => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'ex-tone-btn';
        b.textContent = toneNum === 5 ? '·' : String(toneNum);
        b.addEventListener('click', () => {
          if (exAnswered) return;
          selections[idx] = toneNum;
          btnsWrap.querySelectorAll('.ex-tone-btn').forEach(x => x.classList.remove('active'));
          b.classList.add('active');
        });
        btnsWrap.appendChild(b);
      });
      row.appendChild(btnsWrap);
      exTaskArea.appendChild(row);
      rows.push({ btnsWrap, expected: getToneNumberForChar(w, idx) });
    });

    if (btnExCheck) {
      btnExCheck.onclick = () => {
        if (exAnswered) return;
        if (selections.includes(null)) {
          exFeedback.textContent = 'Выбери тон для каждого слога';
          exFeedback.className = 'ex-feedback err';
          return;
        }
        exAnswered = true;
        let ok = true;
        rows.forEach((r, idx) => {
          const btns = r.btnsWrap.querySelectorAll('.ex-tone-btn');
          const chosen = selections[idx];
          if (chosen !== r.expected) ok = false;
          btns.forEach((b, bi) => {
            if (bi + 1 === r.expected) b.classList.add('correct');
            else if (bi + 1 === chosen && chosen !== r.expected) b.classList.add('wrong');
          });
        });
        completeExerciseAnswer(ok, w);
      };
    }
    return;
  }

  if (exCurrent.type === 'match') {
    if (exTaskTitle) exTaskTitle.textContent = 'Соедините слово и перевод';
    const pairCount = Math.min(5, words.length);
    const chosen = shuffleArr(words).slice(0, pairCount);
    const left = shuffleArr(chosen);
    const right = shuffleArr(chosen);

    let selectedLeft = null;
    let matchedCount = 0;

    const grid = document.createElement('div');
    grid.className = 'ex-match-grid';
    const leftCol = document.createElement('div');
    leftCol.style.display = 'flex'; leftCol.style.flexDirection = 'column'; leftCol.style.gap = '8px';
    const rightCol = document.createElement('div');
    rightCol.style.display = 'flex'; rightCol.style.flexDirection = 'column'; rightCol.style.gap = '8px';

    left.forEach(item => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ex-match-btn hanzi';
      b.textContent = item.hanzi;
      b.addEventListener('click', () => {
        if (exAnswered || b.classList.contains('matched')) return;
        leftCol.querySelectorAll('.ex-match-btn').forEach(x => x.classList.remove('selected'));
        b.classList.add('selected');
        selectedLeft = { btn: b, word: item };
      });
      leftCol.appendChild(b);
    });

    right.forEach(item => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'ex-match-btn';
      b.textContent = item.ru;
      b.addEventListener('click', () => {
        if (exAnswered || b.classList.contains('matched') || !selectedLeft) return;
        if (selectedLeft.word.id === item.id) {
          b.classList.add('matched');
          selectedLeft.btn.classList.remove('selected');
          selectedLeft.btn.classList.add('matched');
          selectedLeft = null;
          matchedCount++;
          playHanziAudio(item.hanzi);
          if (matchedCount >= chosen.length) {
            exAnswered = true;
            completeExerciseAnswer(true, chosen[0]);
          }
        } else {
          b.classList.add('wrong');
          selectedLeft.btn.classList.add('wrong');
          setTimeout(() => {
            b.classList.remove('wrong');
            if (selectedLeft && selectedLeft.btn) selectedLeft.btn.classList.remove('wrong');
          }, 350);
        }
      });
      rightCol.appendChild(b);
    });

    grid.appendChild(leftCol);
    grid.appendChild(rightCol);
    exTaskArea.appendChild(grid);
    if (btnExCheck) btnExCheck.classList.add('hidden');
  }
}

if (document.getElementById('btn-ex-start')) document.getElementById('btn-ex-start').addEventListener('click', startExercise);
if (btnExNext) btnExNext.addEventListener('click', () => { exIndex++; renderExerciseStep(); });
if (document.getElementById('btn-ex-quit')) document.getElementById('btn-ex-quit').addEventListener('click', () => {
  exQuizWrap && exQuizWrap.classList.add('hidden');
  exQueue = []; exCurrent = null;
  if (btnExCheck) btnExCheck.classList.remove('hidden');
  if (btnExNext) btnExNext.classList.add('hidden');
  populateExerciseTopics();
});
populateExerciseTopics();

// ================== ЧИТАЛКА ТЕКСТОВ (HSK 0–4) ==================
const READER_LEVELS = [
  { key: 'hsk0', base: 'stories-hsk0', label: 'HSK 0', chunks: 6 },
  { key: 'hsk1', base: 'stories-hsk1', label: 'HSK 1', chunks: 6 },
  { key: 'hsk2', base: 'stories-hsk2', label: 'HSK 2', chunks: 6 },
  { key: 'hsk3', base: 'stories-hsk3', label: 'HSK 3', chunks: 6 },
  { key: 'hsk4', base: 'stories-hsk4', label: 'HSK 4', chunks: 6 }
];

let readerCurrentLevel = safeStorageGet(READER_LEVEL_KEY) || 'hsk0';
let readerDataCache = {};
let readerCurrentStory = null;

const readerLibraryView = document.getElementById('reader-library-view');
const readerStoryView = document.getElementById('reader-story-view');
const readerStoryList = document.getElementById('reader-story-list');
const readerStatusEl = document.getElementById('reader-status');
const readerTypeFilter = document.getElementById('reader-type-filter');
const readerPinyinToggle = document.getElementById('reader-pinyin-toggle');
const readerRuToggle = document.getElementById('reader-ru-toggle');
const readerStoryTitle = document.getElementById('reader-story-title');
const readerStorySubtitle = document.getElementById('reader-story-subtitle');
const readerStoryMeta = document.getElementById('reader-story-meta');
const readerChaptersEl = document.getElementById('reader-chapters');

function setReaderStatus(text, cls = '') {
  if (!readerStatusEl) return;
  readerStatusEl.textContent = text;
  readerStatusEl.className = 'reader-status ' + cls;
}

function applyReaderViewClasses() {
  if (!readerStoryView) return;
  const showPinyin = readerPinyinToggle ? readerPinyinToggle.checked : true;
  const showRu = readerRuToggle ? readerRuToggle.checked : true;
  readerStoryView.classList.toggle('reader-hide-pinyin', !showPinyin);
  readerStoryView.classList.toggle('reader-hide-ru', !showRu);
}

if (readerPinyinToggle) {
  readerPinyinToggle.checked = safeStorageGet('reader_pinyin') !== '0';
  readerPinyinToggle.addEventListener('change', () => {
    safeStorageSet('reader_pinyin', readerPinyinToggle.checked ? '1' : '0');
    applyReaderViewClasses();
  });
}
if (readerRuToggle) {
  readerRuToggle.checked = safeStorageGet('reader_ru') !== '0';
  readerRuToggle.addEventListener('change', () => {
    safeStorageSet('reader_ru', readerRuToggle.checked ? '1' : '0');
    applyReaderViewClasses();
  });
}

document.querySelectorAll('.level-tab').forEach(tab => {
  tab.addEventListener('click', () => {
    document.querySelectorAll('.level-tab').forEach(t => t.classList.remove('active'));
    tab.classList.add('active');
    readerCurrentLevel = tab.dataset.level;
    safeStorageSet(READER_LEVEL_KEY, readerCurrentLevel);
    showReaderLibrary();
    loadReaderLevel(readerCurrentLevel);
  });
});

if (readerTypeFilter) readerTypeFilter.addEventListener('change', renderReaderStoryList);
if (document.getElementById('btn-reader-reload')) {
  document.getElementById('btn-reader-reload').addEventListener('click', () => {
    readerDataCache[readerCurrentLevel] = null;
    loadReaderLevel(readerCurrentLevel, true);
  });
}
if (document.getElementById('btn-reader-back')) {
  document.getElementById('btn-reader-back').addEventListener('click', showReaderLibrary);
}

function showReaderLibrary() {
  if (readerLibraryView) readerLibraryView.classList.remove('hidden');
  if (readerStoryView) readerStoryView.classList.add('hidden');
  readerCurrentStory = null;
}

function initReaderTab() {
  document.querySelectorAll('.level-tab').forEach(t => {
    t.classList.toggle('active', t.dataset.level === readerCurrentLevel);
  });
  applyReaderViewClasses();
  if (!readerDataCache[readerCurrentLevel]) {
    loadReaderLevel(readerCurrentLevel);
  } else {
    renderReaderStoryList();
  }
}

async function loadReaderLevel(levelKey, forceReload = false) {
  const levelObj = READER_LEVELS.find(l => l.key === levelKey);
  if (!levelObj) return;

  setReaderStatus('Загрузка...');
  if (forceReload) readerDataCache[levelKey] = null;

  const loadOne = async (url) => {
    try {
      const res = await fetch(url + '?v=10', { cache: 'no-store' });
      if (!res.ok) return null;
      return await res.json();
    } catch (e) { return null; }
  };

  const urls = [];
  for (let i = 1; i <= levelObj.chunks; i++) {
    urls.push(`${levelObj.base}-${i}.json`);
  }
  urls.push(`${levelObj.base}.json`);

  const results = await Promise.all(urls.map(loadOne));
  const stories = [];
  results.forEach(data => {
    if (data && Array.isArray(data.stories)) {
      data.stories.forEach(s => stories.push(s));
    }
  });

  if (stories.length > 0) {
    const combined = { level: levelObj.label, stories };
    readerDataCache[levelKey] = combined;
    safeStorageSet(READER_CACHE_PREFIX + levelKey, JSON.stringify(combined));
    setReaderStatus(`Загружено: ${levelObj.label} (${stories.length} текстов)`, 'ok');
    renderReaderStoryList();
    return;
  }

  const cached = safeStorageGet(READER_CACHE_PREFIX + levelKey);
  if (cached) {
    try {
      readerDataCache[levelKey] = JSON.parse(cached);
      setReaderStatus(`Офлайн-кэш: ${levelObj.label}`, 'ok');
      renderReaderStoryList();
      return;
    } catch (err) {}
  }

  readerDataCache[levelKey] = { level: levelObj.label, stories: [] };
  setReaderStatus(`Файлы уровня ${levelObj.label} пока не добавлены на GitHub`, 'err');
  renderReaderStoryList();
}

function renderReaderStoryList() {
  if (!readerStoryList) return;
  const data = readerDataCache[readerCurrentLevel];
  readerStoryList.innerHTML = '';
  if (!data || !Array.isArray(data.stories) || !data.stories.length) {
    readerStoryList.innerHTML = '<p class="hint">Тексты для этого уровня ещё не добавлены.</p>';
    return;
  }

  const typeFilter = readerTypeFilter ? readerTypeFilter.value : 'all';
  const list = data.stories.filter(s => typeFilter === 'all' || s.type === typeFilter);

  if (!list.length) {
    readerStoryList.innerHTML = '<p class="hint">Нет текстов под выбранный тип.</p>';
    return;
  }

  list.forEach(story => {
    const card = document.createElement('div');
    card.className = 'story-card';
    const chapterCount = Array.isArray(story.chapters) ? story.chapters.length : 0;
    const typeLabel = story.type === 'dialogue' ? 'Диалог' : 'История';
    card.innerHTML = `
      <div class="story-card-info">
        <div class="story-card-title">${story.title || 'Без названия'}</div>
        <div class="story-card-ru">${story.titleRu || ''}</div>
        <div class="story-card-meta">${typeLabel} · глав: ${chapterCount}</div>
      </div>
      <button type="button" class="story-open-btn">Читать</button>
    `;
    card.querySelector('.story-open-btn').addEventListener('click', () => openStory(story));
    readerStoryList.appendChild(card);
  });
}

function tokenizeChineseText(text, extraGlossary = []) {
  const result = [];
  const dictPool = [];
  words.forEach(w => {
    const clean = extractHanzi(w.hanzi).join('');
    if (clean) dictPool.push({ text: clean, dictWord: w });
  });
  extraGlossary.forEach(g => {
    const clean = extractHanzi(g.hanzi).join('');
    if (clean && !dictPool.some(x => x.text === clean)) {
      dictPool.push({ text: clean, dictWord: { hanzi: g.hanzi, pinyin: g.pinyin, ru: g.ru, topic: 'Словарик' } });
    }
  });
  dictPool.sort((a, b) => b.text.length - a.text.length);

  const chars = [...(text || '')];
  let i = 0;
  while (i < chars.length) {
    const ch = chars[i];
    if (/[\u4e00-\u9fff]/.test(ch)) {
      let matched = null;
      for (const item of dictPool) {
        const seg = chars.slice(i, i + item.text.length).join('');
        if (seg === item.text) { matched = item; break; }
      }
      if (matched) {
        result.push({ type: 'word', text: matched.text, dictWord: matched.dictWord });
        i += matched.text.length;
      } else {
        result.push({ type: 'char', text: ch, dictWord: words.find(w => w.hanzi === ch) || null });
        i++;
      }
    } else {
      result.push({ type: 'punct', text: ch });
      i++;
    }
  }
  return result;
}

function buildRubyLine(text, options = {}) {
  const { showPinyin = true, onTokenClick = null, interactive = true, glossary = [] } = options;
  const line = document.createElement('span');
  line.className = 'read-zh';

  let pinyinItems = [];
  if (showPinyin && typeof pinyinPro !== 'undefined' && pinyinPro.pinyin) {
    try { pinyinItems = pinyinPro.pinyin(text || '', { toneType: 'symbol', type: 'all' }) || []; }
    catch (e) { pinyinItems = []; }
  }

  const rawChars = [...(text || '')];
  const pinyinByIndex = new Array(rawChars.length).fill('');
  if (pinyinItems.length === rawChars.length) {
    pinyinItems.forEach((item, idx) => { pinyinByIndex[idx] = (item && item.isZh) ? (item.pinyin || '') : ''; });
  } else {
    let pIdx = 0;
    rawChars.forEach((c, idx) => {
      if (/[\u4e00-\u9fff]/.test(c)) {
        const item = pinyinItems[pIdx++];
        pinyinByIndex[idx] = item ? (item.pinyin || '') : autoPinyin(c);
      }
    });
  }

  const tokens = tokenizeChineseText(text || '', glossary);
  let charCursor = 0;

  tokens.forEach(token => {
    if (token.type === 'punct') {
      const sp = document.createElement('span');
      sp.className = 'read-punct';
      sp.textContent = token.text;
      line.appendChild(sp);
      charCursor += [...token.text].length;
      return;
    }

    const tokenChars = [...token.text];
    const wrapper = document.createElement('span');
    wrapper.className = 'read-token' + (token.dictWord ? ' in-dict' : '');

    if (showPinyin) {
      tokenChars.forEach((ch, ci) => {
        const ruby = document.createElement('ruby');
        ruby.appendChild(document.createTextNode(ch));
        const rt = document.createElement('rt');
        rt.textContent = pinyinByIndex[charCursor + ci] || autoPinyin(ch);
        ruby.appendChild(rt);
        wrapper.appendChild(ruby);
      });
    } else {
      wrapper.textContent = token.text;
    }

    if (interactive) {
      wrapper.addEventListener('click', (e) => {
        e.stopPropagation();
        if (typeof onTokenClick === 'function') onTokenClick(token);
      });
    }

    line.appendChild(wrapper);
    charCursor += tokenChars.length;
  });

  return line;
}

function openStory(story) {
  if (!story) return;
  readerCurrentStory = story;
  if (readerLibraryView) readerLibraryView.classList.add('hidden');
  if (readerStoryView) readerStoryView.classList.remove('hidden');

  if (readerStoryTitle) readerStoryTitle.textContent = story.title || '';
  if (readerStorySubtitle) readerStorySubtitle.textContent = story.titleRu || '';
  const levelObj = READER_LEVELS.find(l => l.key === readerCurrentLevel);
  const typeLabel = story.type === 'dialogue' ? 'Диалог' : 'История';
  if (readerStoryMeta) readerStoryMeta.textContent = `${levelObj ? levelObj.label : ''} · ${typeLabel}`;

  applyReaderViewClasses();
  renderStoryChapters(story);
}

function renderStoryChapters(story) {
  if (!readerChaptersEl) return;
  readerChaptersEl.innerHTML = '';

  const chapters = Array.isArray(story.chapters) ? story.chapters : [];
  chapters.forEach((chapter, chIdx) => {
    const block = document.createElement('div');
    block.className = 'chapter-block';

    const combinedGlossary = [
      ...(Array.isArray(story.glossary) ? story.glossary : []),
      ...(Array.isArray(chapter.glossary) ? chapter.glossary : [])
    ];

    const head = document.createElement('div');
    head.className = 'chapter-head';
    const isOpen = chIdx === 0;
    head.innerHTML = `<span><span class="chapter-arrow">${isOpen ? '▾' : '▸'}</span> ${chapter.title || ('Глава ' + (chIdx + 1))} <span class="chapter-head-ru">${chapter.titleRu || ''}</span></span>`;

    const body = document.createElement('div');
    body.className = 'chapter-body' + (isOpen ? '' : ' hidden');

    head.addEventListener('click', () => {
      const hiddenNow = body.classList.toggle('hidden');
      const arrow = head.querySelector('.chapter-arrow');
      if (arrow) arrow.textContent = hiddenNow ? '▸' : '▾';
    });

    const lines = Array.isArray(chapter.lines) ? chapter.lines : [];
    lines.forEach(lineItem => {
      const lineWrap = document.createElement('div');
      lineWrap.className = 'read-line';

      if (lineItem.speaker) {
        const sp = document.createElement('span');
        sp.className = 'read-speaker';
        sp.textContent = lineItem.speaker + ':';
        lineWrap.appendChild(sp);
      }

      const zhLine = buildRubyLine(lineItem.zh || '', {
        showPinyin: true,
        interactive: true,
        glossary: combinedGlossary,
        onTokenClick: (token) => {
          if (token.dictWord) openWordCard(token.dictWord);
          else openUnknownWordPopup(token.text);
        }
      });
      lineWrap.appendChild(zhLine);

      if (lineItem.ru) {
        const ruDiv = document.createElement('span');
        ruDiv.className = 'read-ru';
        ruDiv.textContent = lineItem.ru;
        lineWrap.appendChild(ruDiv);
      }

      const actions = document.createElement('div');
      actions.className = 'read-line-actions';
      const audioBtn = document.createElement('button');
      audioBtn.type = 'button';
      audioBtn.className = 'audio-btn';
      audioBtn.innerHTML = '<svg class="speaker-icon" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>';
      audioBtn.addEventListener('click', () => playHanziAudio(lineItem.zh || ''));
      actions.appendChild(audioBtn);
      lineWrap.appendChild(actions);

      body.appendChild(lineWrap);
    });

    if (Array.isArray(chapter.quiz) && chapter.quiz.length) {
      const footer = document.createElement('div');
      footer.className = 'chapter-footer';
      const quizBtn = document.createElement('button');
      quizBtn.type = 'button';
      quizBtn.className = 'btn-quiz-open';
      quizBtn.textContent = 'Тест';
      quizBtn.addEventListener('click', () => openChapterQuiz(chapter, story));
      footer.appendChild(quizBtn);
      body.appendChild(footer);
    }

    block.appendChild(head);
    block.appendChild(body);
    readerChaptersEl.appendChild(block);
  });
}

// ================== МОДАЛКА ТЕСТА ПО ГЛАВЕ ==================
const readingQuizModal = document.getElementById('reading-quiz-modal');
const rqTitle = document.getElementById('rq-title');
const rqProgress = document.getElementById('rq-progress');
const rqQuestionWrap = document.getElementById('rq-question-wrap');
const rqQuestionEl = document.getElementById('rq-question');
const rqOptionsEl = document.getElementById('rq-options');
const rqFeedback = document.getElementById('rq-feedback');
const rqCheck = document.getElementById('rq-check');
const rqNext = document.getElementById('rq-next');
const rqResultWrap = document.getElementById('rq-result-wrap');
const rqResultScore = document.getElementById('rq-result-score');
const rqResultBonus = document.getElementById('rq-result-bonus');
const rqCloseBtn = document.getElementById('rq-close-btn');
const rqCloseX = document.getElementById('rq-close-x');

let rqQuestions = [];
let rqIndex = 0;
let rqCorrect = 0;
let rqSelectedIndex = null;
let rqAnswered = false;
let rqChapterForBonus = null;
let rqGlossary = [];

function closeReadingQuiz() {
  if (readingQuizModal) readingQuizModal.classList.add('hidden');
  rqQuestions = [];
  rqChapterForBonus = null;
  rqGlossary = [];
}
if (rqCloseX) rqCloseX.addEventListener('click', closeReadingQuiz);
if (rqCloseBtn) rqCloseBtn.addEventListener('click', closeReadingQuiz);
if (readingQuizModal) {
  readingQuizModal.addEventListener('click', e => {
    if (e.target === readingQuizModal) closeReadingQuiz();
  });
}

function openChapterQuiz(chapter, story) {
  if (!readingQuizModal) return;
  rqQuestions = Array.isArray(chapter.quiz) ? chapter.quiz : [];
  if (!rqQuestions.length) return;
  rqIndex = 0;
  rqCorrect = 0;
  rqChapterForBonus = chapter;
  
  rqGlossary = [
    ...(story && Array.isArray(story.glossary) ? story.glossary : []),
    ...(chapter && Array.isArray(chapter.glossary) ? chapter.glossary : [])
  ];

  if (rqTitle) rqTitle.textContent = `Тест: ${chapter.title || story.title || ''}`;
  if (rqResultWrap) rqResultWrap.classList.add('hidden');
  if (rqQuestionWrap) rqQuestionWrap.classList.remove('hidden');

  readingQuizModal.classList.remove('hidden');
  renderQuizQuestion();
}

function lookupWordForPopup(tokenText) {
  if (!tokenText) return null;
  const exactPersonal = words.find(w => w.hanzi === tokenText);
  if (exactPersonal) return { hanzi: exactPersonal.hanzi, pinyin: exactPersonal.pinyin, ru: exactPersonal.ru };

  const exactGloss = rqGlossary.find(g => g.hanzi === tokenText);
  if (exactGloss) return { hanzi: exactGloss.hanzi, pinyin: exactGloss.pinyin, ru: exactGloss.ru };

  const partGloss = rqGlossary.find(g => g.hanzi && (g.hanzi.includes(tokenText) || tokenText.includes(g.hanzi)));
  if (partGloss) return { hanzi: tokenText, pinyin: partGloss.pinyin, ru: partGloss.ru };

  return null;
}

function handleQuizTokenClick(token) {
  const hit = lookupWordForPopup(token.text);
  if (hit) {
    if (aiPopupHanzi) aiPopupHanzi.textContent = hit.hanzi;
    if (aiPopupPinyin) aiPopupPinyin.textContent = hit.pinyin;
    if (aiPopupRu) aiPopupRu.textContent = hit.ru;
    if (aiWordPopup) aiWordPopup.classList.remove('hidden');
  } else {
    openUnknownWordPopup(token.text);
  }
}

function renderQuizQuestion() {
  if (rqIndex >= rqQuestions.length) { finishChapterQuiz(); return; }
  rqAnswered = false;
  rqSelectedIndex = null;
  const q = rqQuestions[rqIndex];

  if (rqProgress) rqProgress.textContent = `${rqIndex + 1} / ${rqQuestions.length}`;
  if (rqFeedback) { rqFeedback.textContent = ''; rqFeedback.className = 'ex-feedback'; }
  if (rqNext) rqNext.classList.add('hidden');
  if (rqCheck) rqCheck.classList.remove('hidden');

  if (rqQuestionEl) {
    rqQuestionEl.innerHTML = '';
    const zhSpan = buildRubyLine(q.question || '', {
      showPinyin: false,
      interactive: true,
      glossary: rqGlossary,
      onTokenClick: handleQuizTokenClick
    });
    zhSpan.style.fontSize = '21px';
    zhSpan.style.lineHeight = '2.2';
    rqQuestionEl.appendChild(zhSpan);
  }

  if (rqOptionsEl) {
    rqOptionsEl.innerHTML = '';
    const opts = Array.isArray(q.options) ? q.options : [];
    opts.forEach((optText, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'quiz-option-btn';
      const line = buildRubyLine(optText, {
        showPinyin: false,
        interactive: true,
        glossary: rqGlossary,
        onTokenClick: handleQuizTokenClick
      });
      btn.appendChild(line);
      btn.addEventListener('click', () => {
        if (rqAnswered) return;
        rqSelectedIndex = idx;
        rqOptionsEl.querySelectorAll('.quiz-option-btn').forEach((b, bi) => {
          b.classList.toggle('selected', bi === idx);
        });
      });
      rqOptionsEl.appendChild(btn);
    });
  }
}

if (rqCheck) {
  rqCheck.addEventListener('click', () => {
    if (rqAnswered) return;
    const q = rqQuestions[rqIndex];
    if (rqSelectedIndex === null) {
      if (rqFeedback) { rqFeedback.textContent = 'Выбери вариант ответа'; rqFeedback.className = 'ex-feedback err'; }
      return;
    }
    rqAnswered = true;
    const isCorrect = rqSelectedIndex === q.answer;
    if (isCorrect) rqCorrect++;

    if (rqOptionsEl) {
      rqOptionsEl.querySelectorAll('.quiz-option-btn').forEach((b, idx) => {
        b.classList.remove('selected');
        if (idx === q.answer) b.classList.add('correct');
        else if (idx === rqSelectedIndex) b.classList.add('wrong');
      });
    }
    if (rqFeedback) {
      rqFeedback.textContent = isCorrect ? 'Верно! ✓' : 'Неверно';
      rqFeedback.className = 'ex-feedback ' + (isCorrect ? 'ok' : 'err');
    }
    if (rqCheck) rqCheck.classList.add('hidden');
    if (rqNext) rqNext.classList.remove('hidden');
  });
}

if (rqNext) {
  rqNext.addEventListener('click', () => { rqIndex++; renderQuizQuestion(); });
}

function finishChapterQuiz() {
  if (rqQuestionWrap) rqQuestionWrap.classList.add('hidden');
  if (rqResultWrap) rqResultWrap.classList.remove('hidden');
  const total = rqQuestions.length;
  if (rqResultScore) rqResultScore.textContent = `Результат: ${rqCorrect} / ${total}`;

  let bonusCount = 0;
  if (rqChapterForBonus && Array.isArray(rqChapterForBonus.lines)) {
    const chapterHanzi = rqChapterForBonus.lines.map(l => l.zh || '').join('');
    const uniqueChars = new Set(extractHanzi(chapterHanzi));
    words.forEach(w => {
      const chars = extractHanzi(w.hanzi);
      if (!chars.length) return;
      if (chars.some(ch => uniqueChars.has(ch))) {
        const bonus = rqCorrect === total ? 5 : (rqCorrect >= total / 2 ? 3 : 1);
        w.mastery = Math.min(100, (w.mastery || 0) + bonus);
        w.updatedAt = Date.now();
        bonusCount++;
      }
    });
    if (bonusCount > 0) {
      saveWords();
      try { renderProgressList(); } catch (e) {}
    }
  }

  if (rqResultBonus) {
    rqResultBonus.textContent = bonusCount > 0
      ? `Бонус к рейтингу начислен словам из главы (${bonusCount})`
      : 'Тест пройден!';
  }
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

  if (infoEl) infoEl.textContent = q ? `Найдено: ${totalFound} из ${words.length}` : '';
}

const wordsSearchInput = document.getElementById('words-search-input');
if (wordsSearchInput) wordsSearchInput.addEventListener('input', renderWordsList);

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
      topic, hanzi,
      pinyin: convertNumberedPinyin(pinyinRaw),
      ru, usage,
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
    let levelClass = 'low', badgeClass = 'low';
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
      target.mastery = 0; target.ease = 2.3; target.interval = 0; target.dueDate = 0;
      target.reps = 0; target.correctCount = 0; target.wrongCount = 0; target.lastReviewed = 0;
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
  if (typeof raw === 'string') return { id: 'n_' + idx + '_' + Date.now(), dataUrl: raw, folder: '', updatedAt: Date.now() };
  if (raw && typeof raw === 'object' && raw.dataUrl) {
    return { id: raw.id || 'n_' + idx + '_' + Date.now(), dataUrl: raw.dataUrl, folder: raw.folder || '', updatedAt: raw.updatedAt || Date.now() };
  }
  return null;
}

let notes = [];
try {
  const rawNotes = JSON.parse(safeStorageGet(NOTES_KEY) || '[]');
  if (Array.isArray(rawNotes)) notes = rawNotes.map(normalizeNote).filter(Boolean);
} catch (e) { notes = []; }

function resizeCanvas() {
  if (!canvas || !ctx) return;
  const rect = canvas.getBoundingClientRect();
  if (!rect.width || !rect.height) return;

  const dpr = window.devicePixelRatio || 1;
  const temp = document.createElement('canvas');
  temp.width = canvas.width;
  temp.height = canvas.height;
  if (canvas.width && canvas.height) temp.getContext('2d').drawImage(canvas, 0, 0);

  canvas.width = rect.width * dpr;
  canvas.height = rect.height * dpr;
  ctx.scale(dpr, dpr);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  if (temp.width && temp.height) ctx.drawImage(temp, 0, 0, rect.width, rect.height);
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
    lastX = pos.x; lastY = pos.y;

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
    lastX = pos.x; lastY = pos.y;
  });

  const endStroke = e => {
    if (e.pointerId === activePointerId) { drawing = false; activePointerId = null; }
    if (multiTouchScroll) {
      setTimeout(() => { multiTouchScroll = false; canvas.classList.remove('allow-scroll'); }, 150);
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
    pushUndoSnapshot(); clearNotesCanvas(); updateUndoRedoButtons();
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
  const folders = [...new Set(notes.map(n => (n.folder || '').trim()).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));

  notesFoldersList.innerHTML = '';
  folders.forEach(f => {
    const opt = document.createElement('option'); opt.value = f; notesFoldersList.appendChild(opt);
  });

  const prev = notesFolderFilter.value;
  notesFolderFilter.innerHTML = '<option value="">Все папки</option>';
  folders.forEach(f => {
    const opt = document.createElement('option'); opt.value = f; opt.textContent = f; notesFolderFilter.appendChild(opt);
  });
  notesFolderFilter.value = folders.includes(prev) ? prev : '';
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
    if (img) img.addEventListener('click', () => startEditNote(idx));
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
        editingNoteIdx = null; undoStack = []; redoStack = [];
        updateNotesToolbarUI(); clearNotesCanvas();
      } else if (editingNoteIdx !== null && editingNoteIdx > idx) editingNoteIdx--;
      safeStorageSet(NOTES_KEY, JSON.stringify(notes));
      renderNotes();
    });
  });
}

if (notesFolderFilter) notesFolderFilter.addEventListener('change', renderNotes);

function startEditNote(idx) {
  if (!canvas || !ctx || !notes[idx]) return;
  editingNoteIdx = idx;
  undoStack = []; redoStack = [];
  updateNotesToolbarUI();
  if (noteFolderInput) noteFolderInput.value = notes[idx].folder || '';
  requestAnimationFrame(() => { resizeCanvas(); restoreCanvasSnapshot(notes[idx].dataUrl); });
  const section = document.getElementById('screen-notes');
  if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

if (toolSave) {
  toolSave.addEventListener('click', () => {
    if (!canvas || !ctx) return;
    const dataUrl = canvas.toDataURL('image/png');
    const folderVal = noteFolderInput ? noteFolderInput.value.trim() : '';
    if (editingNoteIdx !== null && editingNoteIdx >= 0 && editingNoteIdx < notes.length) {
      notes[editingNoteIdx] = { ...notes[editingNoteIdx], dataUrl, folder: folderVal, updatedAt: Date.now() };
      editingNoteIdx = null;
    } else {
      notes.unshift({ id: 'n_' + Date.now(), dataUrl, folder: folderVal, updatedAt: Date.now() });
    }
    undoStack = []; redoStack = [];
    updateNotesToolbarUI();
    safeStorageSet(NOTES_KEY, JSON.stringify(notes));
    renderNotes();
    clearNotesCanvas();
  });
}

if (toolCancel) {
  toolCancel.addEventListener('click', () => {
    editingNoteIdx = null; undoStack = []; redoStack = [];
    updateNotesToolbarUI(); clearNotesCanvas();
  });
}

// ================== SERVICE WORKER ==================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js?v=10', { updateViaCache: 'none' });
      if (reg && typeof reg.update === 'function') reg.update().catch(() => {});
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        if (sessionStorage.getItem('hanzi_sw_reloaded_v10')) return;
        refreshing = true;
        sessionStorage.setItem('hanzi_sw_reloaded_v10', '1');
        window.location.reload();
      });
    } catch (e) {}
  });
}

// ================== ИНИЦИАЛИЗАЦИЯ ==================
window.addEventListener('resize', () => {
  try { resizeCanvas(); } catch (e) {}
  if (typeof fcMode !== 'undefined' && fcMode === 3) {
    try { renderFlashcardWriting(); } catch (e) {}
  }
});

populateTopicSelects();
populateExerciseTopics();
populateNotesFolders();
renderWordsList();
renderProgressList();
updateDailyStatus();
loadWritingWord();
showFlashcard();
renderNotes();
try { resizeCanvas(); } catch (e) {}
applyReaderViewClasses();