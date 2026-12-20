// ================== БЕЗОПАСНОЕ ХРАНИЛИЩЕ ==================
function safeStorageGet(key) {
  try { return localStorage.getItem(key); } catch (e) { return null; }
}
function safeStorageSet(key, val) {
  try { localStorage.setItem(key, val); } catch (e) {}
}

const STORAGE_KEY = 'hanzi_app_words_v1';
const NOTES_KEY = 'hanzi_app_notes_v1';
const SYNC_KEY = 'hanzi_app_sync_v1';
const SEED_KEY = 'hanzi_app_seed_v2';
const DAY_MS = 24 * 60 * 60 * 1000;
const GIST_FILENAME = 'hanzi-words.json';

const defaultWords = [
  {
    topic: "Приветствия",
    hanzi: "你好",
    pinyin: "nǐ hǎo",
    ru: "привет",
    usage: "Стандартное приветствие. 你 — ты, 好 — хороший.",
    examples: "你好！(nǐ hǎo) — Привет!\n你好吗？(nǐ hǎo ma?) — Как дела?"
  },
  {
    topic: "Еда и напитки",
    hanzi: "吃",
    pinyin: "chī",
    ru: "есть, кушать",
    usage: "Глагол. Используется для обозначения приёма пищи.",
    examples: "吃饭 (chī fàn) — есть еду / обедать\n我想吃面 (wǒ xiǎng chī miàn) — Я хочу поесть лапшу."
  },
  {
    topic: "Еда и напитки",
    hanzi: "水",
    pinyin: "shuǐ",
    ru: "вода",
    usage: "Существительное. Обычно с классификатором 杯 (bēi) — стакан.",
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

// ================== ОЗВУЧКА (СИСТЕМНЫЙ КИТАЙСКИЙ ГОЛОС ТЕЛЕФОНА) ==================
let cachedZhVoice = null;

function refreshSpeechVoices() {
  if (!('speechSynthesis' in window)) return;
  try {
    const voices = window.speechSynthesis.getVoices() || [];
    cachedZhVoice = voices.find(v => v.lang && /^zh/i.test(v.lang)) || null;
  } catch (e) {}
}

if ('speechSynthesis' in window) {
  refreshSpeechVoices();
  try {
    window.speechSynthesis.onvoiceschanged = refreshSpeechVoices;
  } catch (e) {}
}

function playHanziAudio(text) {
  if (!text) return;
  if (!('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-CN';
    utter.rate = 0.85;
    utter.pitch = 1;
    if (!cachedZhVoice) refreshSpeechVoices();
    if (cachedZhVoice) utter.voice = cachedZhVoice;
    window.speechSynthesis.speak(utter);
  } catch (e) {}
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
}

function pickNextWordIndex(list, currentIndex = -1) {
  if (!list.length) return -1;
  if (list.length === 1) return 0;

  const now = Date.now();
  const candidates = list.map((w, idx) => ({ w, idx })).filter(x => x.idx !== currentIndex);
  const due = candidates.filter(x => x.w.reps === 0 || x.w.dueDate <= now);
  const pool = due.length ? due : candidates;

  pool.sort((a, b) => {
    const aOver = Math.max(0, now - (a.w.dueDate || 0)) / DAY_MS;
    const bOver = Math.max(0, now - (b.w.dueDate || 0)) / DAY_MS;
    const aNew = a.w.reps === 0 ? 1 : 0;
    const bNew = b.w.reps === 0 ? 1 : 0;

    const aScore = aOver * 10 + (100 - (a.w.mastery || 0)) * 0.5 + (a.w.wrongCount || 0) * 12 + aNew * 30;
    const bScore = bOver * 10 + (100 - (b.w.mastery || 0)) * 0.5 + (b.w.wrongCount || 0) * 12 + bNew * 30;

    if (bScore !== aScore) return bScore - aScore;
    return (a.w.dueDate || 0) - (b.w.dueDate || 0);
  });

  return pool[0].idx;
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
    try { renderWordsList(); } catch (e) {}
    try { renderProgressList(); } catch (e) {}
    try { loadWritingWord(); } catch (e) {}
    try { showFlashcard(); } catch (e) {}
    await cloudPushNow();
    setSyncStatus(`Синхронизировано ✓ (${words.length} слов)`, 'ok');
  } catch (e) {
    setSyncStatus('Ошибка синхронизации: проверь Gist ID, Token и интернет', 'err');
  }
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
        try { renderWordsList(); } catch (err) {}
        try { renderProgressList(); } catch (err) {}
        try { loadWritingWord(); } catch (err) {}
        try { showFlashcard(); } catch (err) {}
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
      try { renderWordsList(); } catch (e) {}
      try { renderProgressList(); } catch (e) {}
      try { loadWritingWord(); } catch (e) {}
      try { showFlashcard(); } catch (e) {}
      if (area) area.value = '';
      setSyncStatus(`Импортировано ✓ (всего ${words.length} слов)`, 'ok');
    } catch (err) {
      setSyncStatus('Ошибка: некорректный JSON', 'err');
    }
  });
}

loadSyncConfig();

// ================== ВКЛАДКА "ПИСЬМО" ==================
let currentWordIdx = 0;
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
const targetDiv = document.getElementById('character-target');
const btnNext = document.getElementById('btn-next');
const btnRestart = document.getElementById('btn-restart');
const btnDontKnow = document.getElementById('btn-dont-know');
const btnWriteAudio = document.getElementById('btn-write-audio');

if (btnWriteAudio) {
  btnWriteAudio.addEventListener('click', () => {
    if (words.length === 0) return;
    const w = words[currentWordIdx];
    playHanziAudio(w.hanzi);
  });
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

function loadWritingWord() {
  if (!wordPrompt || !targetDiv) return;
  if (words.length === 0) {
    wordPrompt.textContent = "Добавь слова во вкладке «Слова»";
    targetDiv.innerHTML = '';
    if (charProgress) charProgress.textContent = '';
    if (pinyinReveal) pinyinReveal.textContent = '';
    if (btnNext) btnNext.disabled = true;
    return;
  }

  if (currentWordIdx < 0 || currentWordIdx >= words.length) currentWordIdx = 0;

  const w = words[currentWordIdx];
  wordPrompt.textContent = w.ru;
  if (pinyinReveal) pinyinReveal.textContent = '';
  if (btnNext) btnNext.disabled = true;
  isWordCompleted = false;
  writingWordMistakes = 0;
  writingWordHinted = false;
  writingWordRecorded = false;

  currentHanziChars = extractHanzi(w.hanzi);
  if (currentHanziChars.length === 0) {
    wordPrompt.textContent = w.ru + " (" + w.hanzi + ")";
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

  const ch = currentHanziChars[currentCharIdx];
  if (charProgress) {
    charProgress.textContent = currentHanziChars.length > 1
      ? `Иероглиф ${currentCharIdx + 1} из ${currentHanziChars.length}`
      : '';
  }

  targetDiv.innerHTML = '';

  writer = HanziWriter.create('character-target', ch, {
    width: 240,
    height: 240,
    padding: 14,
    showCharacter: false,
    showOutline: false,
    strokeColor: '#4a3f33',
    drawingColor: '#8a7a63',
    highlightColor: '#d4c5a9',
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
        if (pinyinReveal) pinyinReveal.textContent = words[currentWordIdx].pinyin;
        isWordCompleted = true;
        if (btnNext) btnNext.disabled = false;
        if (!writingWordRecorded) {
          recordReview(words[currentWordIdx], !writingWordHinted, {
            isWriting: true,
            mistakes: writingWordMistakes
          });
          writingWordRecorded = true;
        }
      }
    }
  });
}

function goToNextWritingWord() {
  currentWordIdx = pickNextWordIndex(words, currentWordIdx);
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
    if (!writer || words.length === 0) return;
    const w = words[currentWordIdx];
    if (pinyinReveal) pinyinReveal.textContent = w.pinyin;
    writingWordHinted = true;
    if (!writingWordRecorded) {
      recordReview(w, false, { isWriting: true, mistakes: writingWordMistakes });
      writingWordRecorded = true;
    }
    if (btnNext) btnNext.disabled = false;

    if (typeof HanziWriter !== 'undefined' && targetDiv) {
      writer.cancelQuiz();
      targetDiv.innerHTML = '';
      writer = HanziWriter.create('character-target', currentHanziChars[currentCharIdx], {
        width: 240,
        height: 240,
        padding: 14,
        showCharacter: true,
        showOutline: true,
        strokeColor: '#4a3f33',
        highlightColor: '#d4c5a9',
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
let fcIdx = 0;
let fcStep = 0;
let fcMode = 1;
let fcState = 'question'; // 'question' | 'know' | 'dontknow'

const fcMain = document.getElementById('fc-main');
const fcTop = document.getElementById('fc-top');
const fcSub = document.getElementById('fc-sub');
const fcDetails = document.getElementById('fc-details');
const fcDetailRu = document.getElementById('fc-detail-ru');
const fcDetailPinyin = document.getElementById('fc-detail-pinyin');
const fcUsage = document.getElementById('fc-usage');
const fcExamples = document.getElementById('fc-examples');
const flashcardEl = document.getElementById('flashcard');
const btnFcNext = document.getElementById('btn-fc-next');
const btnFcKnow = document.getElementById('btn-fc-know');
const btnFcDontKnow = document.getElementById('btn-fc-dont-know');
const btnFcMistake = document.getElementById('btn-fc-mistake');
const btnFcAudio = document.getElementById('btn-fc-audio');

if (btnFcAudio) {
  btnFcAudio.addEventListener('click', e => {
    e.stopPropagation();
    if (words.length === 0) return;
    playHanziAudio(words[fcIdx].hanzi);
  });
}

document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    fcMode = Number(btn.dataset.mode);
    try { showFlashcard(); } catch (e) {}
  });
});

function revealFlashcardVisuals() {
  if (words.length === 0 || !flashcardEl) return;
  const w = words[fcIdx];

  if (fcMode === 1) {
    if (fcTop) fcTop.textContent = w.pinyin;
    if (fcMain) fcMain.textContent = w.hanzi;
    if (fcSub) fcSub.textContent = w.ru;
    flashcardEl.classList.remove('revealed-mode2');
    flashcardEl.classList.add('revealed-mode1');
    if (btnFcAudio) btnFcAudio.classList.remove('hidden');
  } else {
    if (fcTop) fcTop.textContent = '';
    if (fcMain) fcMain.textContent = w.ru;
    if (fcSub) {
      fcSub.innerHTML = `<span class="fc-hanzi-big">${w.hanzi}</span><span class="fc-pinyin-light">${w.pinyin}</span>`;
    }
    flashcardEl.classList.remove('revealed-mode1');
    flashcardEl.classList.add('revealed-mode2');
    if (btnFcAudio) btnFcAudio.classList.remove('hidden');
  }
}

function showFlashcard() {
  if (!fcMain || !fcSub) return;
  fcState = 'question';
  fcStep = 0;

  if (flashcardEl) {
    flashcardEl.classList.remove('revealed-mode1', 'revealed-mode2');
  }
  if (fcTop) fcTop.textContent = '';
  if (fcSub) fcSub.textContent = '';
  if (fcDetails) fcDetails.classList.add('hidden');
  if (btnFcNext) btnFcNext.disabled = true;
  if (btnFcKnow) btnFcKnow.classList.remove('hidden');
  if (btnFcDontKnow) btnFcDontKnow.classList.remove('hidden');
  if (btnFcMistake) btnFcMistake.classList.add('hidden');

  if (btnFcAudio) {
    if (fcMode === 1) btnFcAudio.classList.remove('hidden');
    else btnFcAudio.classList.add('hidden');
  }

  if (words.length === 0) {
    fcMain.textContent = "Нет слов";
    return;
  }

  if (fcIdx < 0 || fcIdx >= words.length) fcIdx = 0;
  const w = words[fcIdx];

  if (fcMode === 1) {
    fcMain.textContent = w.hanzi;
  } else {
    fcMain.textContent = w.ru;
  }
}

if (flashcardEl) {
  flashcardEl.addEventListener('click', () => {
    if (words.length === 0 || !fcMain || !fcSub || fcState !== 'question') return;
    const w = words[fcIdx];
    fcStep++;

    if (fcMode === 1) {
      if (fcStep === 1) {
        if (fcTop) fcTop.textContent = w.pinyin;
        if (fcSub) fcSub.textContent = w.ru;
        flashcardEl.classList.add('revealed-mode1');
        revealCardDetails();
      } else {
        revealFlashcardVisuals();
        revealCardDetails();
      }
    } else {
      revealFlashcardVisuals();
      revealCardDetails();
    }
  });
}

function revealCardDetails() {
  if (!fcDetails || words.length === 0) return;
  const w = words[fcIdx];
  fcDetails.classList.remove('hidden');
  if (fcDetailRu) fcDetailRu.textContent = w.ru || '';
  if (fcDetailPinyin) fcDetailPinyin.textContent = w.pinyin || '';
  if (fcUsage) fcUsage.textContent = w.usage || '—';
  if (fcExamples) fcExamples.textContent = w.examples || '—';
}

if (btnFcKnow) {
  btnFcKnow.addEventListener('click', () => {
    if (words.length === 0 || fcState !== 'question') return;
    fcState = 'know';
    revealFlashcardVisuals();
    revealCardDetails();
    if (btnFcKnow) btnFcKnow.classList.add('hidden');
    if (btnFcDontKnow) btnFcDontKnow.classList.add('hidden');
    if (btnFcMistake) btnFcMistake.classList.remove('hidden');
    if (btnFcNext) btnFcNext.disabled = false;
  });
}

if (btnFcMistake) {
  btnFcMistake.addEventListener('click', () => {
    if (words.length === 0 || fcState !== 'know') return;
    recordReview(words[fcIdx], false, { isWriting: false });
    fcIdx = pickNextWordIndex(words, fcIdx);
    showFlashcard();
  });
}

if (btnFcDontKnow) {
  btnFcDontKnow.addEventListener('click', () => {
    if (words.length === 0 || fcState !== 'question') return;
    fcState = 'dontknow';
    recordReview(words[fcIdx], false, { isWriting: false });
    revealFlashcardVisuals();
    revealCardDetails();
    if (btnFcKnow) btnFcKnow.classList.add('hidden');
    if (btnFcDontKnow) btnFcDontKnow.classList.add('hidden');
    if (btnFcMistake) btnFcMistake.classList.add('hidden');
    if (btnFcNext) btnFcNext.disabled = false;
  });
}

if (btnFcNext) {
  btnFcNext.addEventListener('click', () => {
    if (btnFcNext.disabled || words.length === 0) return;
    if (fcState === 'know') {
      recordReview(words[fcIdx], true, { isWriting: false });
    }
    fcIdx = pickNextWordIndex(words, fcIdx);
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

  const topicsSet = new Set(words.map(w => w.topic || 'Без темы'));
  topicsSet.forEach(t => {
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

  Object.keys(grouped).forEach(topic => {
    const groupDiv = document.createElement('div');
    groupDiv.className = 'topic-group';
    groupDiv.innerHTML = `<div class="topic-title">${topic}</div>`;

    grouped[topic].forEach(item => {
      const row = document.createElement('div');
      row.className = 'word-item';
      row.innerHTML = `
        <div><strong>${item.hanzi}</strong> <span style="color:var(--text-soft)">${item.pinyin}</span> — ${item.ru}</div>
        <div class="word-item-actions">
          <button class="word-audio-btn" data-hanzi="${item.hanzi}" title="Прослушать">🔊</button>
          <button class="word-delete" data-index="${item._index}" title="Удалить">×</button>
        </div>
      `;
      groupDiv.appendChild(row);
    });

    wordsList.appendChild(groupDiv);
  });

  wordsList.querySelectorAll('.word-audio-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      playHanziAudio(btn.dataset.hanzi);
    });
  });

  wordsList.querySelectorAll('.word-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.index);
      words.splice(idx, 1);
      saveWords();
      try { renderWordsList(); } catch (e) {}
      try { renderProgressList(); } catch (e) {}

      if (words.length === 0) {
        currentWordIdx = 0;
        fcIdx = 0;
      } else {
        if (currentWordIdx >= words.length) currentWordIdx = 0;
        if (fcIdx >= words.length) fcIdx = 0;
      }
      try { loadWritingWord(); } catch (e) {}
      try { showFlashcard(); } catch (e) {}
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
    try { renderWordsList(); } catch (e) {}
    try { renderProgressList(); } catch (e) {}
    addForm.reset();
  });
}

// ================== ВКЛАДКА "ПРОГРЕСС" ==================
const statTotal = document.getElementById('stat-total');
const statDue = document.getElementById('stat-due');
const statMastered = document.getElementById('stat-mastered');
const progressList = document.getElementById('progress-list');

function renderProgressList() {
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

function getPos(e) {
  const rect = canvas.getBoundingClientRect();
  return { x: e.clientX - rect.left, y: e.clientY - rect.top };
}

if (canvas && ctx) {
  canvas.addEventListener('pointerdown', e => {
    e.preventDefault();
    try { canvas.setPointerCapture(e.pointerId); } catch (err) {}
    drawing = true;
    const pos = getPos(e);
    lastX = pos.x;
    lastY = pos.y;
    ctx.beginPath();
    ctx.arc(pos.x, pos.y, currentTool === 'eraser' ? 10 : 2, 0, Math.PI * 2);
    ctx.fillStyle = currentTool === 'eraser' ? '#faf6ee' : '#4a3f33';
    ctx.fill();
  });

  canvas.addEventListener('pointermove', e => {
    if (!drawing) return;
    e.preventDefault();
    const pos = getPos(e);
    ctx.beginPath();
    ctx.moveTo(lastX, lastY);
    ctx.lineTo(pos.x, pos.y);
    ctx.strokeStyle = currentTool === 'eraser' ? '#faf6ee' : '#4a3f33';
    ctx.lineWidth = currentTool === 'eraser' ? 20 : 3;
    ctx.stroke();
    lastX = pos.x;
    lastY = pos.y;
  });

  canvas.addEventListener('pointerup', () => { drawing = false; });
  canvas.addEventListener('pointercancel', () => { drawing = false; });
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
    if (ctx && canvas) ctx.clearRect(0, 0, canvas.width, canvas.height);
  });
}

const savedNotesDiv = document.getElementById('saved-notes');
let notes = [];
try { notes = JSON.parse(safeStorageGet(NOTES_KEY) || '[]'); } catch (e) { notes = []; }

function renderNotes() {
  if (!savedNotesDiv) return;
  savedNotesDiv.innerHTML = '';
  notes.forEach((dataUrl, idx) => {
    const card = document.createElement('div');
    card.className = 'note-card';
    card.innerHTML = `
      <img src="${dataUrl}" alt="Заметка">
      <button class="note-delete" data-idx="${idx}">×</button>
    `;
    savedNotesDiv.appendChild(card);
  });
  savedNotesDiv.querySelectorAll('.note-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      notes.splice(Number(btn.dataset.idx), 1);
      safeStorageSet(NOTES_KEY, JSON.stringify(notes));
      renderNotes();
    });
  });
}

if (document.getElementById('tool-save')) {
  document.getElementById('tool-save').addEventListener('click', () => {
    if (!canvas || !ctx) return;
    const dataUrl = canvas.toDataURL('image/png');
    notes.unshift(dataUrl);
    safeStorageSet(NOTES_KEY, JSON.stringify(notes));
    renderNotes();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
  });
}

// ================== РЕГИСТРАЦИЯ SERVICE WORKER (АВТООБНОВЛЕНИЕ ДЛЯ ЯНДЕКСА) ==================
if ('serviceWorker' in navigator) {
  window.addEventListener('load', async () => {
    try {
      const reg = await navigator.serviceWorker.register('./sw.js?v=4', { updateViaCache: 'none' });
      if (reg && typeof reg.update === 'function') reg.update().catch(() => {});
      let refreshing = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => {
        if (refreshing) return;
        if (sessionStorage.getItem('hanzi_sw_reloaded_v4')) return;
        refreshing = true;
        sessionStorage.setItem('hanzi_sw_reloaded_v4', '1');
        window.location.reload();
      });
    } catch (e) {}
  });
}

// ================== ИНИЦИАЛИЗАЦИЯ ==================
window.addEventListener('resize', () => { try { resizeCanvas(); } catch (e) {} });
try { resizeCanvas(); } catch (e) {}

if (words.length > 0) {
  try { currentWordIdx = pickNextWordIndex(words, -1); } catch (e) {}
  try { fcIdx = pickNextWordIndex(words, -1); } catch (e) {}
}

try { loadWritingWord(); } catch (e) { console.error(e); }
try { showFlashcard(); } catch (e) { console.error(e); }
try { renderWordsList(); } catch (e) { console.error(e); }
try { renderProgressList(); } catch (e) { console.error(e); }
try { renderNotes(); } catch (e) { console.error(e); }