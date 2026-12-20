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
  },
  {
    topic: "L1-5",
    hanzi: "会",
    pinyin: "huì",
    ru: "уметь; мочь; владеть",
    usage: "Модальный глагол (HSK1). “会 (huì)” означает умение, приобретенное в процессе обучения. Структура: 会 + глагол. Выражает возможность, вероятность или будущее действие в определенном контексте.",
    examples: "我会说汉语。(Wǒ huì shuō Hànyǔ.) — Я умею говорить по-китайски.\n她弟弟会说汉语。(Tā dìdi huì shuō Hànyǔ.) — Её брат умеет говорить по-китайски."
  },
  {
    topic: "L1-6 Сегодня первое число",
    hanzi: "今天",
    pinyin: "jīntiān",
    ru: "сегодня",
    usage: "Имя существительное (HSK1). Текущий день.",
    examples: "今天几月几号？(Jīntiān jǐ yuè jǐ hào?) — Какое сегодня число?\n今天星期一。(Jīntiān xīngqīyī.) — Сегодня понедельник."
  },
  {
    topic: "L1-6 Сегодня первое число",
    hanzi: "昨天",
    pinyin: "zuótiān",
    ru: "вчера",
    usage: "Имя существительное (HSK1). Предшествующий день.",
    examples: "昨天我去学校了。(Zuótiān wǒ qù xuéxiào le.) — Вчера я ходил в школу.\n昨天是星期天。(Zuótiān shì xīngqītiān.) — Вчера было воскресенье."
  },
  {
    topic: "L1-6 Сегодня первое число",
    hanzi: "一",
    pinyin: "yī",
    ru: "один",
    usage: "Цифра (HSK1). Перед счётным словом тон может меняться на yí/yì.",
    examples: "一个朋友 (yí ge péngyou) — один друг\n今天是五月一号。(Jīntiān shì wǔ yuè yī hào.) — Сегодня первое мая."
  },
  {
    topic: "L1-6 Сегодня первое число",
    hanzi: "号",
    pinyin: "hào",
    ru: "номер; размер; дата, число",
    usage: "Квантификатор (HSK1). Обозначает число месяца (дату) и размер.",
    examples: "今天几号？(Jīntiān jǐ hào?) — Какое сегодня число?\n六月九号 (liù yuè jiǔ hào) — девятое июня."
  },
  {
    topic: "L1-6 Сегодня первое число",
    hanzi: "二",
    pinyin: "èr",
    ru: "два",
    usage: "Цифра (HSK1). В датах и номерах (二月, 二号).",
    examples: "二月 (èr yuè) — февраль\n二号 (èr hào) — второе число."
  },
  {
    topic: "L1-6 Сегодня первое число",
    hanzi: "三",
    pinyin: "sān",
    ru: "три",
    usage: "Цифра (HSK1).",
    examples: "三月 (sān yuè) — март\n三个人 (sān ge rén) — три человека."
  },
  {
    topic: "L1-6 Сегодня первое число",
    hanzi: "四",
    pinyin: "sì",
    ru: "четыре",
    usage: "Цифра (HSK1).",
    examples: "四月 (sì yuè) — апрель\n星期四 (xīngqīsì) — четверг."
  },
  {
    topic: "L1-6 Сегодня первое число",
    hanzi: "五",
    pinyin: "wǔ",
    ru: "пять",
    usage: "Цифра (HSK1).",
    examples: "五月 (wǔ yuè) — май\n五号 (wǔ hào) — пятое число."
  },
  {
    topic: "L1-6 Сегодня первое число",
    hanzi: "去",
    pinyin: "qù",
    ru: "идти, уходить, отправляться",
    usage: "Глагол (HSK1). Движение от говорящего к месту назначения.",
    examples: "我去学校。(Wǒ qù xuéxiào.) — Я иду в школу.\n我想去运动。(Wǒ xiǎng qù yùndòng.) — Я хочу пойти позаниматься спортом."
  },
  {
    topic: "L1-6 Сегодня первое число",
    hanzi: "回",
    pinyin: "huí",
    ru: "возвращаться",
    usage: "Глагол (HSK1). Возвращение домой или обратно.",
    examples: "回家 (huí jiā) — возвращаться домой\n我下午回学校。(Wǒ xiàwǔ huí xuéxiào.) — Я вернусь в школу после полудня."
  },
  {
    topic: "L1-7 День рождения",
    hanzi: "明天",
    pinyin: "míngtiān",
    ru: "завтра",
    usage: "Имя существительное (HSK1).",
    examples: "明天是我的生日。(Míngtiān shì wǒ de shēngrì.) — Завтра мой день рождения.\n明天见！(Míngtiān jiàn!) — До завтра!"
  },
  {
    topic: "L1-7 День рождения",
    hanzi: "生日",
    pinyin: "shēngrì",
    ru: "день рождения",
    usage: "Имя существительное (HSK2).",
    examples: "生日快乐！(Shēngrì kuàilè!) — С днём рождения!\n今天是我的生日。(Jīntiān shì wǒ de shēngrì.) — Сегодня мой день рождения."
  },
  {
    topic: "L1-7 День рождения",
    hanzi: "月",
    pinyin: "yuè",
    ru: "месяц",
    usage: "Имя существительное (HSK1). Месяц (календарный); также луна.",
    examples: "几月？(Jǐ yuè?) — Какой месяц?\n六月九号 (liù yuè jiǔ hào) — девятое июня."
  },
  {
    topic: "L1-7 День рождения",
    hanzi: "六",
    pinyin: "liù",
    ru: "шесть",
    usage: "Цифра (HSK1).",
    examples: "六月 (liù yuè) — июнь\n今天六月九号。(Jīntiān liù yuè jiǔ hào.) — Сегодня девятое июня."
  },
  {
    topic: "L1-7 День рождения",
    hanzi: "七",
    pinyin: "qī",
    ru: "семь",
    usage: "Цифра (HSK1).",
    examples: "他七岁。(Tā qī suì.) — Ему семь лет.\n七月 (qī yuè) — июль."
  },
  {
    topic: "L1-7 День рождения",
    hanzi: "八",
    pinyin: "bā",
    ru: "восемь",
    usage: "Цифра (HSK1).",
    examples: "我弟弟八岁。(Wǒ dìdi bā suì.) — Моему младшему брату 8 лет.\n八月 (bā yuè) — август."
  },
  {
    topic: "L1-7 День рождения",
    hanzi: "九",
    pinyin: "jiǔ",
    ru: "девять",
    usage: "Цифра (HSK1).",
    examples: "今天六月九号。(Jīntiān liù yuè jiǔ hào.) — Сегодня девятое июня.\n九月 (jiǔ yuè) — сентябрь."
  },
  {
    topic: "L1-7 День рождения",
    hanzi: "十",
    pinyin: "shí",
    ru: "десять",
    usage: "Цифра (HSK1).",
    examples: "小明十岁。(Xiǎomíng shí suì.) — Сяо Мину 10 лет.\n十月 (shí yuè) — октябрь."
  },
  {
    topic: "L1-7 День рождения",
    hanzi: "几",
    pinyin: "jǐ",
    ru: "сколько?",
    usage: "Вопросительное местоимение. “几 (jǐ)” используется для вопросов о количестве (обычно меньше 10 или небольшом). 1. “几岁 (jǐsuì)” — вопрос о возрасте ребенка. 2. “几月几号 (jǐyuè jǐhào)” — вопрос о дате.",
    examples: "A: 他几岁？(Tā jǐ suì?) — Сколько ему лет?\nB: 他七岁。(Tā qī suì.) — Ему семь лет.\nA: 今天几月几号？(Jīntiān jǐ yuè jǐ hào?) — Какое сегодня число?\nB: 今天六月九号。(Jīntiān liù yuè jiǔ hào.) — Сегодня девятое июня."
  },
  {
    topic: "L1-7 День рождения",
    hanzi: "呢",
    pinyin: "ne",
    ru: "а ...?",
    usage: "Модальная частица. “呢 (ne)” часто используется в сокращенной форме вопроса. Если не хочется повторять вопрос, можно употребить “呢”. Структура: Предложение, существительное/местоимение + 呢 + ?",
    examples: "我是中国人，你（是哪国人）呢？(Wǒ shì Zhōngguó rén, nǐ (shì nǎ guó rén) ne?) — Я китаец, а ты (из какой страны)?\n我是中国人，你呢？(Wǒ shì Zhōngguó rén, nǐ ne?) — Я китаец, а ты?"
  },
  {
    topic: "L1-7 День рождения",
    hanzi: "名词谓语句",
    pinyin: "míngcí wèiyǔ jù",
    ru: "предложения с именным сказуемым",
    usage: "Существительное в роли сказуемого. Когда в предложении существительное выступает в роли сказуемого, оно обычно означает возраст, время, дату. Структура: Подлежащее + существительное.",
    examples: "小明十岁。(Xiǎomíng shí suì.) — Сяо Мину 10 лет.\n我弟弟八岁。(Wǒ dìdi bā suì.) — Моему младшему брату 8 лет."
  },
  {
    topic: "L1-8 Планы на выходные",
    hanzi: "想",
    pinyin: "xiǎng",
    ru: "хотеть; желать",
    usage: "Модальный глагол. Структура: 想 + глагол. Отрицание: 不想 + глагол.",
    examples: "我想看书。(Wǒ xiǎng kàn shū.) — Я хочу почитать книгу.\n我想去运动。(Wǒ xiǎng qù yùndòng.) — Я хочу заняться спортом."
  },
  {
    topic: "L1-8 Планы на выходные",
    hanzi: "做",
    pinyin: "zuò",
    ru: "делать, заниматься (делами); изготовлять, производить",
    usage: "Глагол (HSK1). Широко употребляется со значением «делать, заниматься чем-либо».",
    examples: "你星期天做什么？(Nǐ xīngqītiān zuò shénme?) — Что ты делаешь в воскресенье?\n我在家做饭。(Wǒ zài jiā zuò fàn.) — Я готовлю дома."
  },
  {
    topic: "L1-8 Планы на выходные",
    hanzi: "运动",
    pinyin: "yùndòng",
    ru: "спорт; заниматься спортом",
    usage: "Имя существительное | глагол (HSK2). Может выступать и как существительное, и как глагол.",
    examples: "我喜欢运动。(Wǒ xǐhuan yùndòng.) — Я люблю спорт.\n我想去运动。(Wǒ xiǎng qù yùndòng.) — Я хочу пойти позаниматься спортом."
  },
  {
    topic: "L1-8 Планы на выходные",
    hanzi: "星期",
    pinyin: "xīngqī",
    ru: "неделя",
    usage: "Имя существительное (HSK1). Основа дней недели: 星期一 ... 星期六, 星期天/星期日.",
    examples: "一个星期 (yí ge xīngqī) — одна неделя\n星期六我看电影。(Xīngqīliù wǒ kàn diànyǐng.) — В субботу я смотрю фильм."
  },
  {
    topic: "L1-8 Планы на выходные",
    hanzi: "看",
    pinyin: "kàn",
    ru: "смотреть, читать",
    usage: "Глагол (HSK1). С фильмами — смотреть, с книгами — читать.",
    examples: "我想看书。(Wǒ xiǎng kàn shū.) — Я хочу почитать книгу.\n我看电影。(Wǒ kàn diànyǐng.) — Я смотрю фильм."
  },
  {
    topic: "L1-8 Планы на выходные",
    hanzi: "电影",
    pinyin: "diànyǐng",
    ru: "фильм, кино",
    usage: "Имя существительное (HSK1).",
    examples: "看电影 (kàn diànyǐng) — смотреть фильм / ходить в кино\n这个电影很好看。(Zhège diànyǐng hěn hǎokàn.) — Этот фильм очень хороший."
  },
  {
    topic: "L1-8 Планы на выходные",
    hanzi: "书",
    pinyin: "shū",
    ru: "книга",
    usage: "Имя существительное (HSK1).",
    examples: "看书 (kàn shū) — читать книгу\n我想看书。(Wǒ xiǎng kàn shū.) — Я хочу почитать книгу."
  },
  {
    topic: "L1-9 Который сейчас час",
    hanzi: "现在",
    pinyin: "xiànzài",
    ru: "сейчас",
    usage: "Имя существительное (HSK1). Текущий момент времени.",
    examples: "现在几点了？(Xiànzài jǐ diǎn le?) — Который сейчас час?\n现在下午三点。(Xiànzài xiàwǔ sān diǎn.) — Сейчас три часа дня."
  },
  {
    topic: "L1-9 Который сейчас час",
    hanzi: "学校",
    pinyin: "xuéxiào",
    ru: "школа, образовательное учреждение",
    usage: "Имя существительное (HSK1).",
    examples: "我去学校。(Wǒ qù xuéxiào.) — Я иду в школу.\n学校上午八点上课。(Xuéxiào shàngwǔ bā diǎn shàngkè.) — Занятия в школе начинаются в 8 утра."
  },
  {
    topic: "L1-9 Который сейчас час",
    hanzi: "点",
    pinyin: "diǎn",
    ru: "час; немного; точка",
    usage: "Квантификатор (HSK1). Для указания времени (часов); также «немного» (一点).",
    examples: "现在三点。(Xiànzài sān diǎn.) — Сейчас три часа.\n我喝一点水。(Wǒ hē yìdiǎn shuǐ.) — Я пью немного воды."
  },
  {
    topic: "L1-9 Который сейчас час",
    hanzi: "分",
    pinyin: "fēn",
    ru: "минута",
    usage: "Квантификатор (HSK1*). Для минут времени; также «делить, балл».",
    examples: "现在三点十分。(Xiànzài sān diǎn shí fēn.) — Сейчас 3 часа 10 минут.\n五分钟 (wǔ fēnzhōng) — пять минут."
  },
  {
    topic: "L1-9 Который сейчас час",
    hanzi: "上午",
    pinyin: "shàngwǔ",
    ru: "утро; до полудня",
    usage: "Имя существительное (HSK1). Время до 12:00.",
    examples: "上午我学习汉语。(Shàngwǔ wǒ xuéxí Hànyǔ.) — Утром я учу китайский.\n上午八点 (shàngwǔ bā diǎn) — 8 часов утра."
  },
  {
    topic: "L1-9 Который сейчас час",
    hanzi: "下午",
    pinyin: "xiàwǔ",
    ru: "вторая половина дня; после полудня",
    usage: "Имя существительное (HSK1). Время после 12:00.",
    examples: "下午我去学校。(Xiàwǔ wǒ qù xuéxiào.) — После полудня я иду в школу.\n下午三点 (xiàwǔ sān diǎn) — 3 часа дня."
  },
  {
    topic: "L1-9 Который сейчас час",
    hanzi: "家",
    pinyin: "jiā",
    ru: "дом; семья",
    usage: "Имя существительное (HSK1).",
    examples: "我在家。(Wǒ zài jiā.) — Я дома.\n我家有四个人。(Wǒ jiā yǒu sì ge rén.) — В моей семье четыре человека."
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

// ================== ОЗВУЧКА (TTS) ==================
let cachedVoices = [];
function updateVoices() {
  if ('speechSynthesis' in window) {
    cachedVoices = window.speechSynthesis.getVoices() || [];
  }
}
if ('speechSynthesis' in window) {
  updateVoices();
  window.speechSynthesis.onvoiceschanged = updateVoices;
}

function speakChinese(text) {
  if (!text || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'zh-CN';
    utter.rate = 0.9;
    if (!cachedVoices.length) updateVoices();
    const zhVoice = cachedVoices.find(v => v.lang && v.lang.toLowerCase().startsWith('zh'));
    if (zhVoice) utter.voice = zhVoice;
    window.speechSynthesis.speak(utter);
  } catch (e) {}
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
        speakChinese(words[currentWordIdx].hanzi);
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
let fcRecorded = false;

const fcMain = document.getElementById('fc-main');
const fcSub = document.getElementById('fc-sub');
const fcDetails = document.getElementById('fc-details');
const fcUsage = document.getElementById('fc-usage');
const fcExamples = document.getElementById('fc-examples');
const flashcardEl = document.getElementById('flashcard');
const btnFcNext = document.getElementById('btn-fc-next');

document.querySelectorAll('.mode-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.mode-btn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    fcMode = Number(btn.dataset.mode);
    try { showFlashcard(); } catch (e) {}
  });
});

function showFlashcard() {
  if (!fcMain || !fcSub) return;
  fcRecorded = false;
  if (btnFcNext) btnFcNext.disabled = true;

  if (words.length === 0) {
    fcMain.textContent = "Нет слов";
    fcSub.textContent = "";
    if (fcDetails) fcDetails.classList.add('hidden');
    return;
  }

  if (fcIdx < 0 || fcIdx >= words.length) fcIdx = 0;
  const w = words[fcIdx];
  fcStep = 0;
  if (fcDetails) fcDetails.classList.add('hidden');

  if (fcMode === 1) {
    fcMain.textContent = w.hanzi;
    fcSub.textContent = '';
  } else {
    fcMain.textContent = w.ru;
    fcSub.textContent = '';
  }
}

if (flashcardEl) {
  flashcardEl.addEventListener('click', () => {
    if (words.length === 0 || !fcMain || !fcSub) return;
    const w = words[fcIdx];
    fcStep++;
    if (fcMode === 1) {
      if (fcStep === 1) fcSub.textContent = w.pinyin;
      else if (fcStep === 2) {
        fcMain.textContent = w.hanzi;
        fcSub.textContent = w.pinyin + ' — ' + w.ru;
        fcStep = 0;
      }
    } else {
      if (fcStep === 1) {
        fcMain.textContent = w.hanzi;
        fcSub.textContent = w.ru;
      } else if (fcStep === 2) {
        fcMain.textContent = w.hanzi;
        fcSub.textContent = w.pinyin + ' — ' + w.ru;
        fcStep = 0;
      }
    }
  });
}

function revealCardDetails() {
  if (!fcDetails || words.length === 0) return;
  const w = words[fcIdx];
  fcDetails.classList.remove('hidden');
  if (fcUsage) fcUsage.textContent = w.usage || '—';
  if (fcExamples) fcExamples.textContent = w.examples || '—';
}

if (document.getElementById('btn-fc-dont-know')) {
  document.getElementById('btn-fc-dont-know').addEventListener('click', () => {
    if (words.length === 0) return;
    revealCardDetails();
    speakChinese(words[fcIdx].hanzi);
    if (!fcRecorded) {
      recordReview(words[fcIdx], false, { isWriting: false });
      fcRecorded = true;
    }
    if (btnFcNext) btnFcNext.disabled = false;
  });
}

if (document.getElementById('btn-fc-know')) {
  document.getElementById('btn-fc-know').addEventListener('click', () => {
    if (words.length === 0) return;
    revealCardDetails();
    speakChinese(words[fcIdx].hanzi);
    if (!fcRecorded) {
      recordReview(words[fcIdx], true, { isWriting: false });
      fcRecorded = true;
    }
    if (btnFcNext) btnFcNext.disabled = false;
  });
}

if (btnFcNext) {
  btnFcNext.addEventListener('click', () => {
    if (btnFcNext.disabled || words.length === 0) return;
    fcIdx = pickNextWordIndex(words, fcIdx);
    showFlashcard();
  });
}

// ================== МОДАЛЬНОЕ ОКНО СЛОВА ==================
const wordModal = document.getElementById('word-modal');
const modalTopic = document.getElementById('modal-topic');
const modalHanzi = document.getElementById('modal-hanzi');
const modalPinyin = document.getElementById('modal-pinyin');
const modalRu = document.getElementById('modal-ru');
const modalUsage = document.getElementById('modal-usage');
const modalExamples = document.getElementById('modal-examples');
let currentModalWord = null;

function openWordModal(index) {
  const w = words[index];
  if (!w || !wordModal) return;
  currentModalWord = w;
  if (modalTopic) modalTopic.textContent = w.topic || 'Без темы';
  if (modalHanzi) modalHanzi.textContent = w.hanzi || '';
  if (modalPinyin) modalPinyin.textContent = w.pinyin || '';
  if (modalRu) modalRu.textContent = w.ru || '';
  if (modalUsage) modalUsage.textContent = w.usage || '—';
  if (modalExamples) modalExamples.textContent = w.examples || '—';
  wordModal.classList.remove('hidden');
  speakChinese(w.hanzi);
}

function closeWordModal() {
  if (wordModal) wordModal.classList.add('hidden');
  currentModalWord = null;
}

if (document.getElementById('modal-close')) {
  document.getElementById('modal-close').addEventListener('click', closeWordModal);
}
if (wordModal) {
  wordModal.addEventListener('click', e => {
    if (e.target === wordModal) closeWordModal();
  });
}
if (document.getElementById('modal-audio-btn')) {
  document.getElementById('modal-audio-btn').addEventListener('click', () => {
    if (currentModalWord) speakChinese(currentModalWord.hanzi);
  });
}

// ================== ВКЛАДКА "СЛОВА" ==================
const addForm = document.getElementById('add-word-form');
const wordsList = document.getElementById('words-list');
const topicsList = document.getElementById('topics-list');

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
        <div class="word-item-info"><strong>${item.hanzi}</strong> <span style="color:var(--text-soft)">${item.pinyin}</span> — ${item.ru}</div>
        <button class="word-delete" data-index="${item._index}" title="Удалить">×</button>
      `;
      row.addEventListener('click', () => openWordModal(item._index));
      groupDiv.appendChild(row);
    });

    wordsList.appendChild(groupDiv);
  });

  wordsList.querySelectorAll('.word-delete').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const idx = Number(btn.dataset.index);
      words.splice(idx, 1);
      saveWords();
      try { renderWordsList(); } catch (err) {}
      try { renderProgressList(); } catch (err) {}

      if (words.length === 0) {
        currentWordIdx = 0;
        fcIdx = 0;
      } else {
        if (currentWordIdx >= words.length) currentWordIdx = 0;
        if (fcIdx >= words.length) fcIdx = 0;
      }
      try { loadWritingWord(); } catch (err) {}
      try { showFlashcard(); } catch (err) {}
    });
  });
}

if (addForm) {
  addForm.addEventListener('submit', e => {
    e.preventDefault();
    const newWord = normalizeWord({
      topic: document.getElementById('input-topic').value.trim() || 'Без темы',
      hanzi: document.getElementById('input-hanzi').value.trim(),
      pinyin: document.getElementById('input-pinyin').value.trim(),
      ru: document.getElementById('input-ru').value.trim(),
      usage: document.getElementById('input-usage').value.trim(),
      examples: document.getElementById('input-examples').value.trim()
    }, words.length);

    words.push(newWord);
    saveWords();
    try { renderWordsList(); } catch (err) {}
    try { renderProgressList(); } catch (err) {}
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
let editingNoteIndex = -1;

const notesEditBanner = document.getElementById('notes-edit-banner');
const toolSaveBtn = document.getElementById('tool-save');

function clearCanvasPixels() {
  if (!canvas || !ctx) return;
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.restore();
}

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
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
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
    clearCanvasPixels();
  });
}

function exitEditNoteMode() {
  editingNoteIndex = -1;
  if (notesEditBanner) notesEditBanner.classList.add('hidden');
  if (toolSaveBtn) toolSaveBtn.textContent = 'Сохранить';
}

if (document.getElementById('btn-cancel-edit')) {
  document.getElementById('btn-cancel-edit').addEventListener('click', () => {
    exitEditNoteMode();
    clearCanvasPixels();
  });
}

const savedNotesDiv = document.getElementById('saved-notes');
let notes = [];
try { notes = JSON.parse(safeStorageGet(NOTES_KEY) || '[]'); } catch (e) { notes = []; }

function loadNoteIntoCanvas(idx) {
  if (!canvas || !ctx || idx < 0 || idx >= notes.length) return;
  const img = new Image();
  img.onload = () => {
    const r = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    if (canvas.width !== Math.round(r.width * dpr) || canvas.height !== Math.round(r.height * dpr)) {
      canvas.width = Math.round(r.width * dpr);
      canvas.height = Math.round(r.height * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.clearRect(0, 0, r.width, r.height);
    ctx.drawImage(img, 0, 0, r.width, r.height);

    editingNoteIndex = idx;
    if (notesEditBanner) notesEditBanner.classList.remove('hidden');
    if (toolSaveBtn) toolSaveBtn.textContent = 'Обновить';
    canvas.scrollIntoView({ behavior: 'smooth', block: 'center' });
  };
  img.src = notes[idx];
}

function renderNotes() {
  if (!savedNotesDiv) return;
  savedNotesDiv.innerHTML = '';
  notes.forEach((dataUrl, idx) => {
    const card = document.createElement('div');
    card.className = 'note-card';
    card.innerHTML = `
      <img src="${dataUrl}" alt="Заметка">
      <div class="note-actions">
        <button class="note-edit" data-idx="${idx}" title="Редактировать">✎</button>
        <button class="note-delete" data-idx="${idx}" title="Удалить">×</button>
      </div>
    `;
    savedNotesDiv.appendChild(card);
  });

  savedNotesDiv.querySelectorAll('.note-edit').forEach(btn => {
    btn.addEventListener('click', () => {
      loadNoteIntoCanvas(Number(btn.dataset.idx));
    });
  });

  savedNotesDiv.querySelectorAll('.note-delete').forEach(btn => {
    btn.addEventListener('click', () => {
      const idx = Number(btn.dataset.idx);
      notes.splice(idx, 1);
      if (editingNoteIndex === idx) {
        exitEditNoteMode();
      } else if (editingNoteIndex > idx) {
        editingNoteIndex--;
      }
      safeStorageSet(NOTES_KEY, JSON.stringify(notes));
      renderNotes();
    });
  });
}

if (toolSaveBtn) {
  toolSaveBtn.addEventListener('click', () => {
    if (!canvas || !ctx) return;
    const dataUrl = canvas.toDataURL('image/png');
    if (editingNoteIndex >= 0 && editingNoteIndex < notes.length) {
      notes[editingNoteIndex] = dataUrl;
      exitEditNoteMode();
    } else {
      notes.unshift(dataUrl);
    }
    safeStorageSet(NOTES_KEY, JSON.stringify(notes));
    renderNotes();
    clearCanvasPixels();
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