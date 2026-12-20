// ================== БЕЗОПАСНОЕ ХРАНИЛИЩЕ ==================
function safeStorageGet(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}
function safeStorageSet(key, val) {
  try { localStorage.setItem(key, val); } catch (e) {}
}

const STORAGE_KEY = 'hanzi_app_words_v1';
const NOTES_KEY = 'hanzi_app_notes_v2';
const SYNC_KEY = 'hanzi_app_sync_v1';
const SEED_KEY = 'hanzi_app_seed_v2';
const THEME_KEY = 'hanzi_app_theme';
const FONT_KEY = 'hanzi_app_font';
const WRITE_SIZE_KEY = 'hanzi_app_write_size';
const OUTLINE_KEY = 'hanzi_app_outline';
const DAY_MS = 24 * 60 * 60 * 1000;
const GIST_FILENAME = 'hanzi-words.json';

const defaultWords = [
  {
    topic: "Приветствия",
    hanzi: "你好",
    pinyin: "nǐ hǎo",
    ru: "привет",
    usage: "Стандартное приветствие (HSK1). 你 — ты, 好 — хороший.",
    examples: "你好！(nǐ hǎo) — Привет!\n你好吗？(nǐ hǎo ma?) — Как дела?"
  },
  {
    topic: "Еда и напитки",
    hanzi: "吃",
    pinyin: "chī",
    ru: "есть, кушать",
    usage: "Глагол (HSK1). Используется для обозначения приёма пищи.",
    examples: "吃饭 (chī fàn) — есть еду / обедать\n我想吃面 (wǒ xiǎng chī miàn) — Я хочу поесть лапшу."
  },
  {
    topic: "Еда и напитки",
    hanzi: "水",
    pinyin: "shuǐ",
    ru: "вода",
    usage: "Существительное (HSK1). Обычно с классификатором 杯 (bēi) — стакан.",
    examples: "一杯水 (yì bēi shuǐ) — один стакан воды\n喝水 (hē shuǐ) — пить воду."
  },
  {
    topic: "Грамматика",
    hanzi: "的",
    pinyin: "de",
    ru: "частица принадлежности / определения",
    usage: "Ставится после определения перед существительным: чей-то, какой-то.",
    examples: "我的书 (wǒ de shū) — моя книга\n红色的苹果 (hóngsè de píngguǒ) — красное яблоко."
  }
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
    if (!map.has(k)) {
      map.set(k, w);
    } else {
      const prev = map.get(k);
      const prevScore = (prev.reps || 0) * 1000 + (prev.mastery || 0);
      const curScore = (w.reps || 0) * 1000 + (w.mastery || 0);
      if (curScore > prevScore || (curScore === prevScore && (w.updatedAt || 0) > (prev.updatedAt || 0))) {
        map.set(k, w);
      }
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

  if (list.length === 0) {
    list = dedupeWordList(defaultWords.map((w, i) => normalizeWord(w, i, true)));
  } else if (!safeStorageGet(SEED_KEY)) {
    const existingKeys = new Set(list.map(wordKey));
    defaultWords.forEach((dw, i) => {
      const key = wordKey(dw);
      if (!existingKeys.has(key)) {
        list.push(normalizeWord(dw, list.length + i, true));
        existingKeys.add(key);
      }
    });
    list = dedupeWordList(list);
    safeStorageSet(SEED_KEY, '1');
  }
  return list;
}

let words = loadWords();

function saveWords(skipCloudPush = false) {
  safeStorageSet(STORAGE_KEY, JSON.stringify(words));
  if (!skipCloudPush && typeof scheduleCloudPush === 'function') {
    scheduleCloudPush();
  }
}

saveWords(true);

// ================== ТЕМЫ, ШРИФТ, РАЗМЕРЫ ==================
function getCssVar(name, fallback) {
  try {
    const v = getComputedStyle(document.body).getPropertyValue(name).trim();
    return v || fallback;
  } catch (e) { return fallback; }
}

function applyTheme(theme) {
  document.body.setAttribute('data-theme', theme);
  safeStorageSet(THEME_KEY, theme);
  const sel = document.getElementById('theme-select');
  if (sel) sel.value = theme;
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) meta.setAttribute('content', getCssVar('--beige-mid', '#ede4d3'));
}

function applyFontSize(mode) {
  document.body.setAttribute('data-font', mode);
  safeStorageSet(FONT_KEY, mode);
  const sel = document.getElementById('font-size-select');
  if (sel) sel.value = mode;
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

const fontSizeSelect = document.getElementById('font-size-select');
if (fontSizeSelect) {
  fontSizeSelect.value = safeStorageGet(FONT_KEY) || 'md';
  applyFontSize(fontSizeSelect.value);
  fontSizeSelect.addEventListener('change', () => applyFontSize(fontSizeSelect.value));
}

function getWritingSize() {
  const v = Number(safeStorageGet(WRITE_SIZE_KEY) || 240);
  return [180, 220, 240, 280, 310].includes(v) ? v : 240;
}

function getOutlineMode() {
  return safeStorageGet(OUTLINE_KEY) === '1';
}

// ================== ОЗВУЧКА ==================
function playHanziAudio(text) {
  if (!text) return;
  if (!('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-CN';
    utter.rate = 0.85;
    window.speechSynthesis.speak(utter);
  } catch (e) {}
}

// ================== ПОМОЩНИКИ ФИЛЬТРОВ И СОРТИРОВКИ ==================
function getSortedTopics(list = words) {
  return [...new Set(list.map(w => w.topic || 'Без темы'))]
    .sort((a, b) => a.localeCompare(b, 'ru'));
}

function getWordHsk(w) {
  const src = (w.usage || '') + ' ' + (w.examples || '');
  const m = src.match(/HSK\s*([1-6])\*?/i);
  return m ? 'HSK' + m[1] : 'none';
}

function filterWordList(list, topicVal, hskVal, extraVal) {
  return list.filter(w => {
    if (topicVal && (w.topic || 'Без темы') !== topicVal) return false;
    if (hskVal) {
      const h = getWordHsk(w);
      if (hskVal === 'none') {
        if (h !== 'none') return false;
      } else if (h !== hskVal) {
        return false;
      }
    }
    if (extraVal === 'starred' && !w.starred) return false;
    if (extraVal === 'hard' && (w.mastery || 0) >= 50) return false;
    return true;
  });
}

function updateDailyStatus() {
  const now = Date.now();
  const todayStr = new Date().toDateString();
  const due = words.filter(w => w.reps === 0 || w.dueDate <= now).length;
  const done = words.filter(w => w.lastReviewed && new Date(w.lastReviewed).toDateString() === todayStr).length;
  const text = `К повторению сегодня: ${due} · Повторено сегодня: ${done}`;
  const wEl = document.getElementById('write-daily-status');
  const fEl = document.getElementById('fc-daily-status');
  if (wEl) wEl.textContent = text;
  if (fEl) fEl.textContent = text;
}

function populateTopicSelects() {
  const topics = getSortedTopics();
  const selects = [
    document.getElementById('write-topic-filter'),
    document.getElementById('fc-topic-filter')
  ];
  selects.forEach(sel => {
    if (!sel) return;
    const prev = sel.value;
    sel.innerHTML = '<option value="">Все темы / уроки</option>';
    topics.forEach(t => {
      const opt = document.createElement('option');
      opt.value = t;
      opt.textContent = t;
      sel.appendChild(opt);
    });
    if (topics.includes(prev)) sel.value = prev;
    else sel.value = '';
  });
}

function cycleTopicFilter(selectEl, delta) {
  if (!selectEl) return;
  const values = Array.from(selectEl.options).map(o => o.value);
  if (!values.length) return;
  let idx = values.indexOf(selectEl.value);
  if (idx === -1) idx = 0;
  idx = (idx + delta + values.length) % values.length;
  selectEl.value = values[idx];
  selectEl.dispatchEvent(new Event('change'));
}

// ================== КАРТОЧКА СЛОВА (МОДАЛКА) ==================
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

let activeModalWord = null;
let previewWriters = [];
let previewAnimTimer = null;

function animatePreviewSequence(writers, index = 0) {
  if (!writers || index >= writers.length) return;
  const w = writers[index];
  if (!w) return;
  try {
    w.animateCharacter({
      onComplete: () => {
        previewAnimTimer = setTimeout(() => animatePreviewSequence(writers, index + 1), 350);
      }
    });
  } catch (e) {}
}

function renderWordCardWriting(hanziText) {
  if (!wcWritingSection || !wcWritingPreview) return;
  clearTimeout(previewAnimTimer);
  previewWriters = [];
  wcWritingPreview.innerHTML = '';

  const chars = [...(hanziText || '')].filter(ch => /[\u4e00-\u9fff]/.test(ch));
  if (chars.length === 0 || typeof HanziWriter === 'undefined') {
    wcWritingSection.classList.add('hidden');
    return;
  }

  wcWritingSection.classList.remove('hidden');
  const strokeColor = getCssVar('--hw-stroke', '#4a3f33');
  const outlineColor = getCssVar('--hw-outline', '#d4c5a9');
  const highlightColor = getCssVar('--hw-draw', '#8a7a63');

  chars.forEach(ch => {
    const box = document.createElement('div');
    box.className = 'wc-char-box';
    wcWritingPreview.appendChild(box);

    const writer = HanziWriter.create(box, ch, {
      width: 90,
      height: 90,
      padding: 4,
      showCharacter: false,
      showOutline: true,
      strokeColor,
      outlineColor,
      highlightColor,
      strokeAnimationSpeed: 1,
      delayBetweenStrokes: 250
    });
    previewWriters.push(writer);
  });

  animatePreviewSequence(previewWriters, 0);
}

if (wcReplayWriting) {
  wcReplayWriting.addEventListener('click', () => {
    if (!previewWriters.length) return;
    clearTimeout(previewAnimTimer);
    previewWriters.forEach(w => { try { w.cancelCharacterAnimation(); } catch (e) {} });
    animatePreviewSequence(previewWriters, 0);
  });
}

function openWordCard(word) {
  if (!word || !wordCardModal) return;
  activeModalWord = word;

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
      saveWords();
      renderWordsList();
      loadWritingWord();
      showFlashcard();
    };
  }

  if (wcAudio) {
    wcAudio.onclick = (e) => {
      e.stopPropagation();
      playHanziAudio(word.hanzi);
    };
  }

  wordCardModal.classList.remove('hidden');
  playHanziAudio(word.hanzi);
  renderWordCardWriting(word.hanzi);
}

function closeWordCard() {
  clearTimeout(previewAnimTimer);
  if (wordCardModal) wordCardModal.classList.add('hidden');
  activeModalWord = null;
}

if (wcClose) wcClose.addEventListener('click', closeWordCard);
if (wordCardModal) {
  wordCardModal.addEventListener('click', e => {
    if (e.target === wordCardModal) closeWordCard();
  });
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
    const baseGain = opts.isWriting ? 20 : 25;
    const gain = Math.max(5, baseGain - mistakes * 3);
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

function pickNextWordObject(list, currentWordId = null) {
  if (!list.length) return null;
  if (list.length === 1) return list[0];

  const now = Date.now();
  const candidates = list.filter(w => !currentWordId || w.id !== currentWordId);
  const poolCandidates = candidates.length ? candidates : list;

  const due = poolCandidates.filter(w => w.reps === 0 || w.dueDate <= now);
  const pool = due.length ? due : poolCandidates;

  pool.sort((a, b) => {
    const aOver = Math.max(0, now - (a.dueDate || 0)) / DAY_MS;
    const bOver = Math.max(0, now - (b.dueDate || 0)) / DAY_MS;
    const aNew = a.reps === 0 ? 1 : 0;
    const bNew = b.reps === 0 ? 1 : 0;

    const aScore = aOver * 10 + (100 - (a.mastery || 0)) * 0.5 + (a.wrongCount || 0) * 12 + aNew * 30;
    const bScore = bOver * 10 + (100 - (b.mastery || 0)) * 0.5 + (b.wrongCount || 0) * 12 + bNew * 30;

    if (bScore !== aScore) return bScore - aScore;
    return (a.dueDate || 0) - (b.dueDate || 0);
  });

  return pool[0];
}

function getMasteryLabel(m) {
  if (m >= 85) return 'Освоено';
  if (m >= 60) return 'Хорошо знаю';
  if (m >= 30) return 'Учу';
  if (m > 0) return 'Начало';
  return 'Новое';
}

function formatDueDate(w) {
  if (!w.reps) return 'Новое';
  const now = Date.now();
  if (w.dueDate <= now) return 'Пора повторить';
  const diffDays = Math.ceil((w.dueDate - now) / DAY_MS);
  if (diffDays <= 1) return 'Повтор через <1 дн.';
  return 'Повтор через ' + diffDays + ' дн.';
}

// ================== ПЕРЕКЛЮЧЕНИЕ ВКЛАДОК ==================
document.querySelectorAll('.menu-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.menu-btn').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
    btn.classList.add('active');
    const targetScreen = document.getElementById('screen-' + btn.dataset.screen);
    if (targetScreen) targetScreen.classList.add('active');

    if (btn.dataset.screen === 'progress') {
      try { renderProgressList(); } catch (e) {}
    }
    if (btn.dataset.screen === 'notes') {
      requestAnimationFrame(() => { try { resizeCanvas(); } catch (e) {} });
    }
  });
});

// ================== СИНХРОНИЗАЦИЯ ЧЕРЕЗ GITHUB GIST ==================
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
  return {
    binId: syncBinInput ? syncBinInput.value.trim() : '',
    apiKey: syncKeyInput ? syncKeyInput.value.trim() : ''
  };
}

function setSyncStatus(text, cls = '') {
  if (!syncStatusEl) return;
  syncStatusEl.textContent = text;
  syncStatusEl.className = 'sync-status ' + cls;
}

function mergeWordLists(localList, cloudList) {
  return dedupeWordList([...localList, ...cloudList]);
}

async function cloudPushNow() {
  const { binId, apiKey } = getSyncConfig();
  if (!binId || !apiKey) return;
  try {
    await fetch(`https://api.github.com/gists/${binId}`, {
      method: 'PATCH',
      headers: {
        'Authorization': 'Bearer ' + apiKey,
        'Accept': 'application/vnd.github+json',
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        files: {
          [GIST_FILENAME]: {
            content: JSON.stringify({ words }, null, 2)
          }
        }
      })
    });
  } catch (e) {}
}

function scheduleCloudPush() {
  const { binId, apiKey } = getSyncConfig();
  if (!binId || !apiKey) return;
  clearTimeout(cloudPushTimer);
  cloudPushTimer = setTimeout(() => { cloudPushNow(); }, 1500);
}

async function syncCloudNow() {
  const { binId, apiKey } = getSyncConfig();
  if (!binId || !apiKey) {
    setSyncStatus('Введи Gist ID и GitHub Token', 'err');
    return;
  }
  safeStorageSet(SYNC_KEY, JSON.stringify({ binId, apiKey }));
  setSyncStatus('Синхронизация...');

  try {
    const res = await fetch(`https://api.github.com/gists/${binId}`, {
      method: 'GET',
      headers: {
        'Authorization': 'Bearer ' + apiKey,
        'Accept': 'application/vnd.github+json'
      }
    });
    if (!res.ok) throw new Error('HTTP ' + res.status);

    const data = await res.json();
    const file = data.files && (data.files[GIST_FILENAME] || Object.values(data.files)[0]);
    const rawContent = file ? file.content : '';

    let cloudWords = [];
    if (rawContent) {
      try {
        const parsed = JSON.parse(rawContent);
        cloudWords = Array.isArray(parsed) ? parsed : (parsed.words || []);
      } catch (e) {}
    }

    if (cloudWords.length === 0) {
      await cloudPushNow();
      setSyncStatus(`Облако инициализировано (${words.length} слов) ✓`, 'ok');
      return;
    }

    words = mergeWordLists(words, cloudWords);
    saveWords(true);
    refreshAllAfterDataChange();
    await cloudPushNow();
    setSyncStatus(`Синхронизировано ✓ (${words.length} слов)`, 'ok');
  } catch (e) {
    setSyncStatus('Ошибка синхронизации: проверь Gist ID, Token и интернет', 'err');
  }
}

function refreshAllAfterDataChange() {
  populateTopicSelects();
  renderWordsList();
  renderProgressList();
  updateDailyStatus();
  loadWritingWord();
  showFlashcard();
}

if (document.getElementById('btn-save-keys')) {
  document.getElementById('btn-save-keys').addEventListener('click', () => {
    const cfg = getSyncConfig();
    safeStorageSet(SYNC_KEY, JSON.stringify(cfg));
    setSyncStatus(cfg.binId && cfg.apiKey ? 'Ключи сохранены' : 'Заполни оба поля', cfg.binId && cfg.apiKey ? 'ok' : 'err');
  });
}

if (document.getElementById('btn-sync-now')) {
  document.getElementById('btn-sync-now').addEventListener('click', syncCloudNow);
}

if (document.getElementById('btn-export-json')) {
  document.getElementById('btn-export-json').addEventListener('click', () => {
    const blob = new Blob([JSON.stringify({ words }, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hanzi-words-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });
}

if (document.getElementById('import-json-input')) {
  document.getElementById('import-json-input').addEventListener('change', e => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const parsed = JSON.parse(reader.result);
        const imported = Array.isArray(parsed) ? parsed : (parsed.words || []);
        if (!Array.isArray(imported)) throw new Error();
        words = mergeWordLists(words, imported);
        saveWords();
        refreshAllAfterDataChange();
        setSyncStatus(`Импортировано ✓ (всего ${words.length} слов)`, 'ok');
      } catch (err) {
        setSyncStatus('Не удалось прочитать JSON-файл', 'err');
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  });
}

if (document.getElementById('btn-import-paste')) {
  document.getElementById('btn-import-paste').addEventListener('click', () => {
    const area = document.getElementById('json-paste-area');
    const raw = area ? area.value.trim() : '';
    if (!raw) {
      setSyncStatus('Вставь JSON-текст в поле выше', 'err');
      return;
    }
    try {
      const parsed = JSON.parse(raw);
      const imported = Array.isArray(parsed) ? parsed : (parsed.words || []);
      if (!Array.isArray(imported) || imported.length === 0) throw new Error();
      words = mergeWordLists(words, imported);
      saveWords();
      refreshAllAfterDataChange();
      if (area) area.value = '';
      setSyncStatus(`Импортировано ✓ (всего ${words.length} слов)`, 'ok');
    } catch (err) {
      setSyncStatus('Ошибка: некорректный JSON', 'err');
    }
  });
}

// ================== ИМПОРТ ПРОСТЫМ ТЕКСТОМ ==================
function autoPinyin(hanziText) {
  if (typeof pinyinPro !== 'undefined' && pinyinPro.pinyin) {
    try {
      return pinyinPro.pinyin(hanziText, { toneType: 'symbol', type: 'string' }) || '';
    } catch (e) {}
  }
  return '';
}

function parseSimpleWordLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return null;

  let parts = [];
  if (trimmed.includes('|')) parts = trimmed.split('|').map(s => s.trim());
  else if (trimmed.includes(';')) parts = trimmed.split(';').map(s => s.trim());
  else if (trimmed.includes('\t')) parts = trimmed.split('\t').map(s => s.trim());
  else if (trimmed.includes(' - ')) parts = trimmed.split(' - ').map(s => s.trim());
  else if (trimmed.includes(' — ')) parts = trimmed.split(' — ').map(s => s.trim());
  else {
    const m3 = trimmed.match(/^([\u4e00-\u9fff·]+)\s+([a-zA-ZāáǎàēéěèīíǐìōóǒòūúǔùǖǘǚǜüÜvV0-5\s']+?)\s+(.+)$/);
    if (m3) {
      parts = [m3[1].trim(), m3[2].trim(), m3[3].trim()];
    } else {
      const m2 = trimmed.match(/^([\u4e00-\u9fff·]+)\s+(.+)$/);
      if (m2) {
        parts = [m2[1].trim(), '', m2[2].trim()];
      } else if (trimmed.includes(',')) {
        parts = trimmed.split(',').map(s => s.trim());
      }
    }
  }

  if (parts.length < 2) return null;

  const hanzi = parts[0];
  let pinyin = parts[1] || '';
  let ru = parts[2] || parts[1] || '';
  let usage = parts[3] || '';
  let examples = parts.slice(4).join(' | ') || '';

  if (!/[\u4e00-\u9fff]/.test(hanzi)) return null;

  // Если 2 колонки и вторая — русский текст без латинских pinyin-признаков
  if (parts.length === 2 && !/[a-zA-Zāáǎàēéěèīíǐìōóǒòūúǔù]/.test(pinyin)) {
    ru = pinyin;
    pinyin = autoPinyin(hanzi);
  } else {
    pinyin = convertNumberedPinyin(pinyin);
  }

  return normalizeWord({
    hanzi,
    pinyin: pinyin || autoPinyin(hanzi) || '—',
    ru,
    usage,
    examples
  }, words.length);
}

if (document.getElementById('btn-import-simple')) {
  document.getElementById('btn-import-simple').addEventListener('click', () => {
    const area = document.getElementById('simple-import-area');
    const topicInput = document.getElementById('simple-import-topic');
    const topic = topicInput && topicInput.value.trim() ? topicInput.value.trim() : 'Импорт';
    const raw = area ? area.value : '';
    const lines = raw.split(/\r?\n/);
    let added = 0;

    lines.forEach(line => {
      const parsed = parseSimpleWordLine(line);
      if (parsed) {
        parsed.topic = topic;
        words.push(parsed);
        added++;
      }
    });

    if (added === 0) {
      setSyncStatus('Не удалось распознать строки. Пример: 现在 xiànzài сейчас', 'err');
      return;
    }

    words = dedupeWordList(words);
    saveWords();
    refreshAllAfterDataChange();
    if (area) area.value = '';
    setSyncStatus(`Импортировано строк: ${added} ✓`, 'ok');
  });
}

loadSyncConfig();

// ================== ВКЛАДКА "ПИСЬМО" ==================
let currentWord = null;
let currentCharIdx = 0;
let currentHanziChars = [];
let writer = null;
let isWordCompleted = false;
let writingWordMistakes = 0;
let writingWordHinted = false;
let writingWordRecorded = false;

const wordPrompt = document.getElementById('word-prompt');
const pinyinReveal = document.getElementById('pinyin-reveal');
const charProgress = document.getElementById('char-progress');
const writingArea = document.getElementById('writing-area');
const writingBox = document.getElementById('writing-box');
const targetDiv = document.getElementById('character-target');
const btnNext = document.getElementById('btn-next');
const btnRestart = document.getElementById('btn-restart');
const btnDontKnow = document.getElementById('btn-dont-know');

const writeTopicFilter = document.getElementById('write-topic-filter');
const writeHskFilter = document.getElementById('write-hsk-filter');
const writeExtraFilter = document.getElementById('write-extra-filter');
const writeOutlineToggle = document.getElementById('write-outline-toggle');
const writingSizeSelect = document.getElementById('writing-size-select');

if (writingSizeSelect) {
  writingSizeSelect.value = String(getWritingSize());
  writingSizeSelect.addEventListener('change', () => {
    safeStorageSet(WRITE_SIZE_KEY, writingSizeSelect.value);
    if (currentHanziChars.length > 0) loadCharacterInWriter();
  });
}

if (writeOutlineToggle) {
  writeOutlineToggle.checked = getOutlineMode();
  writeOutlineToggle.addEventListener('change', () => {
    safeStorageSet(OUTLINE_KEY, writeOutlineToggle.checked ? '1' : '0');
    if (currentHanziChars.length > 0) loadCharacterInWriter();
  });
}

if (writeTopicFilter) writeTopicFilter.addEventListener('change', loadWritingWord);
if (writeHskFilter) writeHskFilter.addEventListener('change', loadWritingWord);
if (writeExtraFilter) writeExtraFilter.addEventListener('change', loadWritingWord);

if (document.getElementById('btn-write-prev-topic')) {
  document.getElementById('btn-write-prev-topic').addEventListener('click', () => cycleTopicFilter(writeTopicFilter, -1));
}
if (document.getElementById('btn-write-next-topic')) {
  document.getElementById('btn-write-next-topic').addEventListener('click', () => cycleTopicFilter(writeTopicFilter, 1));
}

function getFilteredWritingWords() {
  return filterWordList(
    words,
    writeTopicFilter ? writeTopicFilter.value : '',
    writeHskFilter ? writeHskFilter.value : '',
    writeExtraFilter ? writeExtraFilter.value : 'all'
  );
}

function flashWriting(color) {
  if (!writingArea) return;
  writingArea.classList.remove('flash-red', 'flash-green');
  void writingArea.offsetWidth;
  writingArea.classList.add(color === 'red' ? 'flash-red' : 'flash-green');
  setTimeout(() => { writingArea.classList.remove('flash-red', 'flash-green'); }, 600);
}

function extractHanzi(str) {
  return [...str].filter(ch => /[\u4e00-\u9fff]/.test(ch));
}

function applyWritingBoxSize() {
  const size = getWritingSize();
  if (writingBox) {
    writingBox.style.width = size + 'px';
    writingBox.style.height = size + 'px';
  }
  if (targetDiv) {
    targetDiv.style.width = size + 'px';
    targetDiv.style.height = size + 'px';
  }
}

function loadWritingWord() {
  if (!wordPrompt || !targetDiv) return;
  applyWritingBoxSize();

  const pool = getFilteredWritingWords();
  if (pool.length === 0) {
    currentWord = null;
    wordPrompt.textContent = words.length === 0 ? "Добавь слова во вкладке «Слова»" : "Нет слов под выбранный фильтр";
    targetDiv.innerHTML = '';
    if (charProgress) charProgress.textContent = '';
    if (pinyinReveal) pinyinReveal.textContent = '';
    if (btnNext) btnNext.disabled = true;
    return;
  }

  const picked = pickNextWordObject(pool, currentWord ? currentWord.id : null);
  if (!picked) return;

  currentWord = picked;
  wordPrompt.textContent = currentWord.ru || currentWord.hanzi;
  if (pinyinReveal) pinyinReveal.textContent = '';
  if (btnNext) btnNext.disabled = true;
  isWordCompleted = false;
  writingWordMistakes = 0;
  writingWordHinted = false;
  writingWordRecorded = false;

  currentHanziChars = extractHanzi(currentWord.hanzi);
  if (currentHanziChars.length === 0) {
    wordPrompt.textContent = (currentWord.ru || '') + " (" + currentWord.hanzi + ")";
    targetDiv.innerHTML = '';
    if (charProgress) charProgress.textContent = "Нажми «Дальше»";
    if (btnNext) btnNext.disabled = false;
    isWordCompleted = true;
    return;
  }

  currentCharIdx = 0;
  loadCharacterInWriter();
}

function loadCharacterInWriter() {
  if (!targetDiv) return;
  if (typeof HanziWriter === 'undefined') {
    if (charProgress) charProgress.textContent = "Нет связи с библиотекой иероглифов (проверь интернет)";
    if (btnNext) btnNext.disabled = false;
    return;
  }

  const size = getWritingSize();
  const ch = currentHanziChars[currentCharIdx];
  if (charProgress) {
    charProgress.textContent = currentHanziChars.length > 1
      ? `Иероглиф ${currentCharIdx + 1} из ${currentHanziChars.length}`
      : '';
  }

  targetDiv.innerHTML = '';
  targetDiv.style.width = size + 'px';
  targetDiv.style.height = size + 'px';

  const outlineMode = getOutlineMode();
  const strokeColor = getCssVar('--hw-stroke', '#4a3f33');
  const drawingColor = getCssVar('--hw-draw', '#8a7a63');
  const highlightColor = getCssVar('--hw-highlight', '#d4c5a9');
  const outlineColor = getCssVar('--hw-outline', '#d4c5a9');

  writer = HanziWriter.create('character-target', ch, {
    width: size,
    height: size,
    padding: Math.round(size * 0.06),
    showCharacter: false,
    showOutline: outlineMode,
    outlineColor: outlineColor,
    strokeColor: strokeColor,
    drawingColor: drawingColor,
    highlightColor: highlightColor,
    strokeAnimationSpeed: 1,
    delayBetweenStrokes: 350
  });

  startQuiz();
}

function startQuiz() {
  if (!writer) return;
  writer.quiz({
    showHintAfterMisses: 3,
    onMistake: function () {
      writingWordMistakes++;
      flashWriting('red');
    },
    onCorrectStroke: function () {},
    onComplete: function () {
      flashWriting('green');
      if (currentCharIdx < currentHanziChars.length - 1) {
        currentCharIdx++;
        setTimeout(loadCharacterInWriter, 650);
      } else {
        if (pinyinReveal && currentWord) pinyinReveal.textContent = currentWord.pinyin;
        isWordCompleted = true;
        if (btnNext) btnNext.disabled = false;

        if (currentWord) {
          playHanziAudio(currentWord.hanzi);
          if (!writingWordRecorded) {
            recordReview(currentWord, !writingWordHinted, {
              isWriting: true,
              mistakes: writingWordMistakes
            });
            writingWordRecorded = true;
          }
        }
      }
    }
  });
}

function goToNextWritingWord() {
  loadWritingWord();
}

if (btnRestart) {
  btnRestart.addEventListener('click', () => {
    if (currentHanziChars.length > 0) loadCharacterInWriter();
  });
}

if (btnNext) {
  btnNext.addEventListener('click', () => {
    if (!btnNext.disabled) goToNextWritingWord();
  });
}

if (btnDontKnow) {
  btnDontKnow.addEventListener('click', () => {
    if (!writer || !currentWord) return;
    const w = currentWord;
    if (pinyinReveal) pinyinReveal.textContent = w.pinyin;
    writingWordHinted = true;
    if (!writingWordRecorded) {
      recordReview(w, false, { isWriting: true, mistakes: writingWordMistakes });
      writingWordRecorded = true;
    }
    if (btnNext) btnNext.disabled = false;

    if (typeof HanziWriter !== 'undefined' && targetDiv) {
      const size = getWritingSize();
      const strokeColor = getCssVar('--hw-stroke', '#4a3f33');
      const highlightColor = getCssVar('--hw-highlight', '#d4c5a9');
      const outlineColor = getCssVar('--hw-outline', '#d4c5a9');

      writer.cancelQuiz();
      targetDiv.innerHTML = '';
      writer = HanziWriter.create('character-target', currentHanziChars[currentCharIdx], {
        width: size,
        height: size,
        padding: Math.round(size * 0.06),
        showCharacter: true,
        showOutline: true,
        outlineColor: outlineColor,
        strokeColor: strokeColor,
        highlightColor: highlightColor,
        strokeAnimationSpeed: 0.8,
        delayBetweenStrokes: 600
      });
      writer.animateCharacter({
        onComplete: () => {
          setTimeout(() => {
            if (!isWordCompleted) loadCharacterInWriter();
          }, 800);
        }
      });
    }
  });
}

// ================== ВКЛАДКА "КАРТОЧКИ" ==================
let fcWord = null;
let fcMode = 1;
let fcState = 'question'; // 'question' | 'know' | 'dontknow'
let fcShowPinyin = false;
let fcShowTranslation = false;
let fcLastTapTime = 0;
let fcTapTimer = null;

// Для 3-го режима (аудирование + написание черт)
let fcWriteChars = [];
let fcWriteCharIdx = 0;
let fcWriteDone = false;
let fcFcWriter = null;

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

if (fcTopicFilter) fcTopicFilter.addEventListener('change', showFlashcard);
if (fcHskFilter) fcHskFilter.addEventListener('change', showFlashcard);
if (fcExtraFilter) fcExtraFilter.addEventListener('change', showFlashcard);

if (document.getElementById('btn-fc-prev-topic')) {
  document.getElementById('btn-fc-prev-topic').addEventListener('click', () => cycleTopicFilter(fcTopicFilter, -1));
}
if (document.getElementById('btn-fc-next-topic')) {
  document.getElementById('btn-fc-next-topic').addEventListener('click', () => cycleTopicFilter(fcTopicFilter, 1));
}

function getFilteredFcWords() {
  return filterWordList(
    words,
    fcTopicFilter ? fcTopicFilter.value : '',
    fcHskFilter ? fcHskFilter.value : '',
    fcExtraFilter ? fcExtraFilter.value : 'all'
  );
}

document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    fcMode = Number(btn.dataset.mode);
    showFlashcard();
  });
});

function flashCardBox(color) {
  if (!flashcardEl) return;
  flashcardEl.classList.remove('flash-red', 'flash-green');
  void flashcardEl.offsetWidth;
  flashcardEl.classList.add(color === 'red' ? 'flash-red' : 'flash-green');
  setTimeout(() => { flashcardEl.classList.remove('flash-red', 'flash-green'); }, 600);
}

function renderFlashcardWriting() {
  if (!fcCharacterTarget || !fcWritingWrap) return;
  if (!fcWord || typeof HanziWriter === 'undefined') return;

  fcCharacterTarget.innerHTML = '';
  fcWritingWrap.classList.remove('hidden');

  if (fcWriteCharIdx >= fcWriteChars.length) return;
  const ch = fcWriteChars[fcWriteCharIdx];

  const strokeColor = getCssVar('--hw-stroke', '#4a3f33');
  const drawingColor = getCssVar('--hw-draw', '#8a7a63');
  const highlightColor = getCssVar('--hw-highlight', '#d4c5a9');

  fcFcWriter = HanziWriter.create(fcCharacterTarget, ch, {
    width: 180,
    height: 180,
    padding: 10,
    showCharacter: false,
    showOutline: false,
    strokeColor,
    drawingColor,
    highlightColor,
    strokeAnimationSpeed: 1,
    delayBetweenStrokes: 300
  });

  fcFcWriter.quiz({
    showHintAfterMisses: 3,
    onMistake: () => flashCardBox('red'),
    onCorrectStroke: () => {},
    onComplete: () => {
      flashCardBox('green');
      if (fcWriteCharIdx < fcWriteChars.length - 1) {
        fcWriteCharIdx++;
        setTimeout(renderFlashcardWriting, 500);
      } else {
        fcWriteDone = true;
        fcShowPinyin = true;
        fcShowTranslation = true;
        revealFlashcardVisuals();
        revealCardDetails();
        if (btnFcNext) btnFcNext.disabled = false;
        if (btnFcKnow) btnFcKnow.classList.add('hidden');
        if (btnFcDontKnow) btnFcDontKnow.classList.add('hidden');
        if (fcWord) playHanziAudio(fcWord.hanzi);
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
    if (fcSub) {
      if (fcShowPinyin || fcShowTranslation) {
        fcSub.innerHTML = `<span class="fc-hanzi-big">${w.hanzi}</span><span class="fc-pinyin-light">${w.pinyin}</span>`;
      } else {
        fcSub.innerHTML = '';
      }
    }
    flashcardEl.classList.remove('revealed-mode1');
    flashcardEl.classList.toggle('revealed-mode2', fcShowPinyin || fcShowTranslation);
  } else if (fcMode === 3) {
    if (fcTop) fcTop.textContent = fcShowPinyin ? w.pinyin : '';
        if (fcMain) {
      fcMain.innerHTML = (fcWriteDone || fcShowTranslation)
        ? w.hanzi
        : '<svg class="speaker-icon" style="width:26px;height:26px;vertical-align:-3px;margin-right:4px;" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>Напиши иероглиф';
    }
    if (fcSub) fcSub.textContent = fcShowTranslation ? w.ru : '';
    flashcardEl.classList.remove('revealed-mode2');
    flashcardEl.classList.toggle('revealed-mode1', fcShowPinyin || fcShowTranslation);
  }
}

function showFlashcard() {
  if (!fcMain || !fcSub) return;

  clearTimeout(fcTapTimer);
  fcState = 'question';
  fcShowPinyin = false;
  fcShowTranslation = false;
  fcWriteDone = false;
  fcWriteChars = [];
  fcWriteCharIdx = 0;
  fcFcWriter = null;

  if (flashcardEl) {
    flashcardEl.classList.remove('revealed-mode1', 'revealed-mode2');
  }
  if (fcTop) fcTop.textContent = '';
  if (fcSub) fcSub.textContent = '';
  if (fcDetails) fcDetails.classList.add('hidden');
  if (fcWritingWrap) fcWritingWrap.classList.add('hidden');
  if (btnFcNext) btnFcNext.disabled = true;
  if (btnFcKnow) btnFcKnow.classList.remove('hidden');
  if (btnFcDontKnow) btnFcDontKnow.classList.remove('hidden');
  if (btnFcMistake) btnFcMistake.classList.add('hidden');

  const pool = getFilteredFcWords();
  if (pool.length === 0) {
    fcWord = null;
    fcMain.textContent = words.length === 0 ? "Нет слов" : "Нет слов под фильтр";
    if (btnFcKnow) btnFcKnow.classList.add('hidden');
    if (btnFcDontKnow) btnFcDontKnow.classList.add('hidden');
    return;
  }

  const picked = pickNextWordObject(pool, fcWord ? fcWord.id : null);
  if (!picked) return;
  fcWord = picked;
  const w = fcWord;

  if (fcMode === 1) {
    fcMain.textContent = w.hanzi;
    fcMain.style.fontSize = '';
  } else if (fcMode === 2) {
    fcMain.textContent = w.ru;
  } else {
    // Режим 3: озвучка + письмо по памяти
    fcWriteChars = extractHanzi(w.hanzi);
    fcWriteCharIdx = 0;
        fcMain.innerHTML = '<svg class="speaker-icon" style="width:26px;height:26px;vertical-align:-3px;margin-right:4px;" viewBox="0 0 24 24"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg>Напиши иероглиф';
    if (fcWriteChars.length > 0 && typeof HanziWriter !== 'undefined') {
      renderFlashcardWriting();
      if (btnFcNext) btnFcNext.disabled = true;
    } else {
      fcShowPinyin = true;
      fcShowTranslation = true;
      revealFlashcardVisuals();
      revealCardDetails();
      if (btnFcNext) btnFcNext.disabled = false;
    }
    playHanziAudio(w.hanzi);
  }
}

function revealCardDetails() {
  if (!fcDetails || !fcWord) return;
  const w = fcWord;
  fcDetails.classList.remove('hidden');
  if (fcDetailRu) fcDetailRu.textContent = w.ru || '';
  if (fcDetailPinyin) fcDetailPinyin.textContent = w.pinyin || '';
  if (fcUsage) fcUsage.textContent = w.usage || '—';
  if (fcExamples) fcExamples.textContent = w.examples || '—';
}

function handleFlashcardTap() {
  if (!fcWord || fcState !== 'question') return;

  if (fcMode === 3) {
    // В 3-м режиме касание карточки не подменяет кнопки, но двойное касание раскрывает подсказку
    const now = Date.now();
    if (now - fcLastTapTime < 320) {
      clearTimeout(fcTapTimer);
      fcLastTapTime = 0;
      fcShowPinyin = true;
      fcShowTranslation = true;
      revealFlashcardVisuals();
      revealCardDetails();
      if (btnFcNext) btnFcNext.disabled = false;
    } else {
      fcLastTapTime = now;
    }
    return;
  }

  const now = Date.now();
  if (now - fcLastTapTime < 340) {
    // Двойное нажатие -> показать перевод и детали
    clearTimeout(fcTapTimer);
    fcLastTapTime = 0;
    fcShowPinyin = true;
    fcShowTranslation = true;
    revealFlashcardVisuals();
    revealCardDetails();
  } else {
    fcLastTapTime = now;
    // Одиночное нажатие -> показать пиньинь (и в режиме 2 — иероглиф + пиньинь)
    fcTapTimer = setTimeout(() => {
      if (fcState !== 'question') return;
      fcShowPinyin = true;
      revealFlashcardVisuals();
    }, 340);
  }
}

if (flashcardEl) {
  flashcardEl.addEventListener('click', handleFlashcardTap);
}

if (btnFcKnow) {
  btnFcKnow.addEventListener('click', () => {
    if (!fcWord || fcState !== 'question') return;
    fcState = 'know';
    fcShowPinyin = true;
    fcShowTranslation = true;
    revealFlashcardVisuals();
    revealCardDetails();
    if (btnFcKnow) btnFcKnow.classList.add('hidden');
    if (btnFcDontKnow) btnFcDontKnow.classList.add('hidden');
    if (btnFcMistake) btnFcMistake.classList.remove('hidden');
    if (btnFcNext) btnFcNext.disabled = false;

    if (fcWritingWrap) fcWritingWrap.classList.add('hidden');
    playHanziAudio(fcWord.hanzi);
  });
}

if (btnFcMistake) {
  btnFcMistake.addEventListener('click', () => {
    if (!fcWord || fcState !== 'know') return;
    recordReview(fcWord, false, { isWriting: false });
    showFlashcard();
  });
}

if (btnFcDontKnow) {
  btnFcDontKnow.addEventListener('click', () => {
    if (!fcWord || fcState !== 'question') return;
    fcState = 'dontknow';
    recordReview(fcWord, false, { isWriting: false });
    fcShowPinyin = true;
    fcShowTranslation = true;
    revealFlashcardVisuals();
    revealCardDetails();
    if (btnFcKnow) btnFcKnow.classList.add('hidden');
    if (btnFcDontKnow) btnFcDontKnow.classList.add('hidden');
    if (btnFcMistake) btnFcMistake.classList.add('hidden');
    if (btnFcNext) btnFcNext.disabled = false;

    if (fcWritingWrap) fcWritingWrap.classList.add('hidden');
    playHanziAudio(fcWord.hanzi);
  });
}

if (btnFcNext) {
  btnFcNext.addEventListener('click', () => {
    if (btnFcNext.disabled || !fcWord) return;
    if (fcState === 'know') {
      recordReview(fcWord, true, { isWriting: false });
    } else if (fcMode === 3 && fcWriteDone && fcState === 'question') {
      recordReview(fcWord, true, { isWriting: true });
    }
    showFlashcard();
  });
}

// ================== ВКЛАДКА "СЛОВА" ==================
const addForm = document.getElementById('add-word-form');
const wordsList = document.getElementById('words-list');
const topicsList = document.getElementById('topics-list');

function convertNumberedPinyin(str) {
  const toneMap = {
    a: ['ā', 'á', 'ǎ', 'à'],
    e: ['ē', 'é', 'ě', 'è'],
    i: ['ī', 'í', 'ǐ', 'ì'],
    o: ['ō', 'ó', 'ǒ', 'ò'],
    u: ['ū', 'ú', 'ǔ', 'ù'],
    'ü': ['ǖ', 'ǘ', 'ǚ', 'ǜ']
  };
  const upperMap = {
    A: ['Ā', 'Á', 'Ǎ', 'À'],
    E: ['Ē', 'É', 'Ě', 'È'],
    I: ['Ī', 'Í', 'Ǐ', 'Ì'],
    O: ['Ō', 'Ó', 'Ǒ', 'Ò'],
    U: ['Ū', 'Ú', 'Ǔ', 'Ù'],
    'Ü': ['Ǖ', 'Ǘ', 'Ǚ', 'Ǜ']
  };

  return str.replace(/([a-zA-ZüÜvV]+)([0-5])/g, (match, letters, digit) => {
    const tone = Number(digit);
    let word = letters.replace(/v/g, 'ü').replace(/V/g, 'Ü');
    if (tone === 0 || tone === 5) return word;

    let idx = -1;
    const lower = word.toLowerCase();
    if (lower.includes('a')) idx = lower.indexOf('a');
    else if (lower.includes('e')) idx = lower.indexOf('e');
    else if (lower.includes('ou')) idx = lower.indexOf('o');
    else {
      for (let i = lower.length - 1; i >= 0; i--) {
        if ('aeiouü'.includes(lower[i])) { idx = i; break; }
      }
    }
    if (idx === -1) return word;

    const ch = word[idx];
    const map = ch === ch.toUpperCase() ? upperMap : toneMap;
    const base = ch.toLowerCase();
    const replacement = (map[ch] || map[base])[tone - 1];
    if (!replacement) return word;
    return word.slice(0, idx) + replacement + word.slice(idx + 1);
  });
}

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
      const char = btn.dataset.tone;
      const start = target.selectionStart ?? target.value.length;
      const end = target.selectionEnd ?? target.value.length;
      target.value = target.value.slice(0, start) + char + target.value.slice(end);
      const newPos = start + char.length;
      target.focus();
      try { target.setSelectionRange(newPos, newPos); } catch (e) {}
    });
  });
}

function renderWordsList() {
  if (!wordsList) return;
  wordsList.innerHTML = '';
  if (topicsList) topicsList.innerHTML = '';

  const topics = getSortedTopics();
  topics.forEach(t => {
    if (!topicsList) return;
    const opt = document.createElement('option');
    opt.value = t;
    topicsList.appendChild(opt);
  });

  const grouped = {};
  words.forEach((w, index) => {
    const t = w.topic || 'Без темы';
    if (!grouped[t]) grouped[t] = [];
    grouped[t].push({ ...w, _index: index });
  });

  // Сортировка папок по алфавиту
  Object.keys(grouped)
    .sort((a, b) => a.localeCompare(b, 'ru'))
    .forEach(topic => {
      const groupDiv = document.createElement('div');
      groupDiv.className = 'topic-group';
      groupDiv.innerHTML = `<div class="topic-title">${topic}</div>`;

      grouped[topic].forEach(item => {
        const row = document.createElement('div');
        row.className = 'word-item';
        row.innerHTML = `
          <div class="word-text"><strong>${item.hanzi}</strong> <span style="color:var(--text-soft)">${item.pinyin}</span> — ${item.ru}</div>
          <div class="word-actions">
            <button class="star-btn ${item.starred ? 'active' : ''}" data-index="${item._index}" title="В избранное">${item.starred ? '★' : '☆'}</button>
            <button class="word-delete" data-index="${item._index}" title="Удалить">×</button>
          </div>
        `;
        groupDiv.appendChild(row);

        const textEl = row.querySelector('.word-text');
        if (textEl) {
          textEl.addEventListener('click', () => openWordCard(item));
        }
      });

      wordsList.appendChild(groupDiv);
    });

  wordsList.querySelectorAll('.star-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const idx = Number(btn.dataset.index);
      if (!words[idx]) return;
      words[idx].starred = !words[idx].starred;
      words[idx].updatedAt = Date.now();
      saveWords();
      renderWordsList();
      loadWritingWord();
      showFlashcard();
    });
  });

  wordsList.querySelectorAll('.word-delete').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const idx = Number(btn.dataset.index);
      const targetWord = words[idx];
      if (!targetWord) return;
      const ok = confirm(`Удалить слово «${targetWord.hanzi} — ${targetWord.ru}»?`);
      if (!ok) return;

      words.splice(idx, 1);
      saveWords();
      refreshAllAfterDataChange();
    });
  });
}

if (addForm) {
  addForm.addEventListener('submit', e => {
    e.preventDefault();
    const newWord = normalizeWord({
      topic: document.getElementById('input-topic').value.trim() || 'Без темы',
      hanzi: document.getElementById('input-hanzi').value.trim(),
      pinyin: convertNumberedPinyin(document.getElementById('input-pinyin').value.trim()),
      ru: document.getElementById('input-ru').value.trim(),
      usage: document.getElementById('input-usage').value.trim(),
      examples: convertNumberedPinyin(document.getElementById('input-examples').value.trim())
    }, words.length);

    words.push(newWord);
    saveWords();
    refreshAllAfterDataChange();
    addForm.reset();
  });
}

// ================== ВКЛАДКА "ПРОГРЕСС" ==================
const statTotal = document.getElementById('stat-total');
const statDue = document.getElementById('stat-due');
const statMastered = document.getElementById('stat-mastered');
const progressList = document.getElementById('progress-list');
const topicProgressList = document.getElementById('topic-progress-list');

function renderTopicProgress() {
  if (!topicProgressList) return;
  topicProgressList.innerHTML = '';

  const grouped = {};
  words.forEach(w => {
    const t = w.topic || 'Без темы';
    if (!grouped[t]) grouped[t] = [];
    grouped[t].push(w);
  });

  const topics = Object.keys(grouped).sort((a, b) => a.localeCompare(b, 'ru'));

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
    topicProgressList.appendChild(item);
  });
}

function renderProgressList() {
  updateDailyStatus();
  renderTopicProgress();
  if (!progressList) return;

  const now = Date.now();
  const total = words.length;
  const dueCount = words.filter(w => w.reps === 0 || w.dueDate <= now).length;
  const masteredCount = words.filter(w => w.mastery >= 85).length;

  if (statTotal) statTotal.textContent = total;
  if (statDue) statDue.textContent = dueCount;
  if (statMastered) statMastered.textContent = masteredCount;

  progressList.innerHTML = '';
  if (!total) {
    progressList.innerHTML = '<p class="hint">Пока нет слов для отображения прогресса.</p>';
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
    progressList.appendChild(item);
  });

  progressList.querySelectorAll('.reset-btn').forEach(btn => {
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
  if (!toolSave) return;
  if (editingNoteIdx !== null) {
    toolSave.textContent = 'Обновить';
    if (toolCancel) toolCancel.classList.remove('hidden');
  } else {
    toolSave.textContent = 'Сохранить';
    if (toolCancel) toolCancel.classList.add('hidden');
  }
  updateUndoRedoButtons();
}

if (canvas && ctx) {
  canvas.addEventListener('pointerdown', e => {
    // Если уже есть другое касание -> отменяем рисование и даём прокрутку странице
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
    if (multiTouchScroll && e.pointerId !== activePointerId) {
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
      const ok = confirm('Удалить эту заметку?');
      if (!ok) return;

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

// ================== РЕГИСТРАЦИЯ SERVICE WORKER ==================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js?v=7', { updateViaCache: 'none' });
      if (reg && typeof reg.update === 'function') reg.update().catch(() => {});
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        if (sessionStorage.getItem('hanzi_sw_reloaded_v7')) return;
        refreshing = true;
        sessionStorage.setItem('hanzi_sw_reloaded_v7', '1');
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
try { resizeCanvas(); } catch (e) {}

populateTopicSelects();
populateNotesFolders();
updateNotesToolbarUI();

try { loadWritingWord(); } catch (e) { console.error(e); }
try { showFlashcard(); } catch (e) { console.error(e); }
try { renderWordsList(); } catch (e) { console.error(e); }
try { renderProgressList(); } catch (e) { console.error(e); }
try { renderNotes(); } catch (e) { console.error(e); }