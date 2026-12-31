/* ==========================================================================
   翰林技英 Choice 第四冊｜單字互動練習平台 (v2)
   零建置依賴、純原生 ES + vocab-data.js，保留既有 Google Sheets 與 GAS 回傳契約。
   ========================================================================== */
(function (global) {
  'use strict';

  // ------------------------------------------------------------------------
  // 1. 雲端端點與常數（維持與原版 100% 相容）
  // ------------------------------------------------------------------------
  var SPREADSHEET_ID = '12t8fmbzQq3H9-aUjzhR8fl4RjgWQrelEuYirn1E_aI0';
  var SHEETS_API_KEY = 'AIzaSyDdJq1VjPxf31EuzT8TqWSFhw8ceL1IAMk';
  var RECORD_SHEET_NAME = '作答紀錄';
  var GAS_WEB_APP_URL = 'https://script.google.com/macros/s/AKfycbx3hyuQ3NEJMVYhyoj5Ga0df2RpPv4hVj78eb6-JnOMBReqIJLyrG8HNyE9RHK7jQb2/exec';

  var MISTAKES_KEY_PREFIX = 'zhlc4_mistakes_';
  var SCORES_KEY_PREFIX = 'zhlc4_scores_';
  var PROFILE_KEY = 'zhlc4_user_profile';
  var PREFS_KEY = 'zhlc4_prefs';

  var LEVELS = [
    { id: 'L2-A', title: '聽音選字（純聽力）', cat: '辨識', type: 'audio-only', hint: '聽發音辨識單字' },
    { id: 'L2-B', title: '聽音選字（IPA）', cat: '辨識', type: 'audio-word', hint: '結合 KK 音標辨識' },
    { id: 'L3', title: '聽音選義', cat: '辨識', type: 'audio-def', hint: '聽音配對英文釋義' },
    { id: 'L4', title: '英中配對', cat: '辨識', type: 'en-ch', hint: '看英文選中文意思' },
    { id: 'L5', title: '中英配對', cat: '辨識', type: 'ch-en', hint: '看中文選對應英文' },
    { id: 'L10', title: '音節與重音', cat: '拼字', type: 'syllable', hint: '判斷音節數與主重音' },
    { id: 'L6', title: '拼字重組', cat: '拼字', type: 'anagram', hint: '重組打亂的字母' },
    { id: 'L1', title: '聽音拼字（無提示）', cat: '拼字', type: 'spelling', hint: '純聽音拼出單字' },
    { id: 'L7', title: '文意字彙', cat: '語境', type: 'context', hint: '依例句選出正確詞' },
    { id: 'L8', title: '翻譯填空', cat: '語境', type: 'cloze', hint: '依中譯填入單字或片語' },
    { id: 'L9', title: '句子重組', cat: '語境', type: 'sentence', hint: '排列詞塊還原例句' },
    { id: 'L11', title: '詞性辨識（選擇）', cat: '文法', type: 'pos-select', hint: '判斷單字基本詞性' },
    { id: 'L12', title: '詞性大風吹（點選）', cat: '文法', type: 'pos-click', hint: '找出指定詞性的詞' },
    { id: 'L13', title: '文意詞性（判斷）', cat: '文法', type: 'pos-context', hint: '依句意推斷空格詞性' }
  ];

  var CATEGORIES = [
    { key: '辨識', title: '一、辨識與配對' },
    { key: '拼字', title: '二、進階拼字與分析' },
    { key: '語境', title: '三、語境應用' },
    { key: '文法', title: '四、文法與詞性' }
  ];

  // ------------------------------------------------------------------------
  // 2. 純邏輯核心模組（供瀏覽器與 Node 自動化驗證共用）
  // ------------------------------------------------------------------------
  var IRREG_FORMS = {
    be: ['am', 'is', 'are', 'was', 'were', 'been', 'being'],
    have: ['has', 'had', 'having'],
    do: ['does', 'did', 'done', 'doing'],
    go: ['goes', 'went', 'gone', 'going'],
    sell: ['sold'], pay: ['paid'], run: ['ran', 'running'], try: ['tries', 'tried'],
    make: ['made', 'making'], take: ['took', 'taken', 'taking'],
    give: ['gave', 'given', 'giving'], get: ['got', 'gotten', 'getting'],
    come: ['came', 'coming'], become: ['became', 'becoming'],
    see: ['saw', 'seen'], find: ['found'], hold: ['held'], stand: ['stood'],
    draw: ['drew', 'drawn'], shake: ['shook', 'shaken'],
    bring: ['brought'], buy: ['bought'], catch: ['caught'],
    feel: ['felt'], keep: ['kept'], leave: ['left'], spend: ['spent'],
    teach: ['taught'], tell: ['told'], think: ['thought'], wear: ['wore', 'worn'],
    lose: ['lost'], meet: ['met'], read: ['read'], say: ['said'],
    speak: ['spoke', 'spoken'], steal: ['stole', 'stolen'],
    wake: ['woke', 'woken'], eat: ['ate', 'eaten'], write: ['wrote', 'written'],
    swim: ['swam', 'swum'], sing: ['sang', 'sung'], break: ['broke', 'broken'],
    choose: ['chose', 'chosen'], drink: ['drank', 'drunk'],
    drive: ['drove', 'driven'], fly: ['flew', 'flown'], know: ['knew', 'known'],
    throw: ['threw', 'thrown'], begin: ['began', 'begun'],
    grow: ['grew', 'grown'], hide: ['hid', 'hidden'], lie: ['lay', 'lain'],
    rise: ['rose', 'risen'], sit: ['sat'], sleep: ['slept'], win: ['won'],
    send: ['sent'], build: ['built'], cost: ['cost'], cut: ['cut'],
    hurt: ['hurt'], put: ['put'], set: ['set'], spread: ['spread'],
    spit: ['spat', 'spit'], bet: ['bet'], overcome: ['overcame'],
    turn: ['turns', 'turned', 'turning']
  };

  function escReg(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  function shuffle(arr) {
    var copy = arr.slice();
    for (var i = copy.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = copy[i];
      copy[i] = copy[j];
      copy[j] = tmp;
    }
    return copy;
  }

  function normalizeText(s) {
    return String(s || '').trim().toLowerCase().replace(/\s+/g, ' ');
  }

  function normalizeAlphaNum(s) {
    return String(s || '').toLowerCase().replace(/[^a-z0-9]/g, '');
  }

  function mistakesKey(cls, seat, unit) {
    return MISTAKES_KEY_PREFIX + String(cls || '').trim() + '_' + String(seat || '').trim() + '_' + String(unit || '').trim();
  }

  function scoresKey(cls, seat, unit) {
    return SCORES_KEY_PREFIX + String(cls || '').trim() + '_' + String(seat || '').trim() + '_' + String(unit || '').trim();
  }

  function getPOS(typeStr) {
    if (!typeStr) return '其他';
    var t = String(typeStr).toLowerCase();
    if (t.indexOf('phr') !== -1 || t.indexOf('phrase') !== -1) return '片語';
    if (t.indexOf('n.') !== -1 || t.indexOf('noun') !== -1) return '名詞';
    if (t.indexOf('v.') !== -1 || t.indexOf('vi') !== -1 || t.indexOf('vt') !== -1 || t.indexOf('verb') !== -1) return '動詞';
    if (t.indexOf('adj') !== -1 || t.indexOf('adjective') !== -1) return '形容詞';
    if (t.indexOf('adv') !== -1 || t.indexOf('adverb') !== -1) return '副詞';
    return '其他';
  }

  function parseUnitLabel(code, rawLabel) {
    var label = String(rawLabel || code || '').trim();
    var m = label.match(/^(B\d+L\d+)\s+(.+?)(?:[（(]([^）)]+)[）)])?$/);
    if (m) {
      return { code: m[1], title: m[2].trim(), theme: (m[3] || '').trim() };
    }
    return { code: String(code || '').trim(), title: label, theme: '' };
  }

  function wordInflectionRegex(w) {
    var low = String(w).toLowerCase();
    var alts = [escReg(w)];
    var irr = IRREG_FORMS[low] || [];
    for (var i = 0; i < irr.length; i++) alts.push(escReg(irr[i]));
    if (low.length >= 3) {
      if (/e$/.test(low)) {
        var dropE = low.slice(0, -1);
        alts.push(escReg(dropE) + '(?:ing|ed|er|est|es|s)');
      }
      if (/[^aeiou]y$/.test(low)) {
        var dropY = low.slice(0, -1);
        alts.push(escReg(dropY) + '(?:ies|ied|ier|iest)');
      }
      alts.push(escReg(w) + '(?:s|es|ed|ing|er|est|ly|d|n|r)?');
    } else {
      alts.push(escReg(w));
    }
    return '(?:' + alts.join('|') + ')';
  }

  function maskAndExtract(sentence, word, placeholder) {
    var sent = String(sentence || '');
    var target = String(word || '').trim();
    var ph = placeholder || '_______';
    if (!sent || !target) return { masked: sent, matchedText: '', ok: false };

    function tryMatch(re) {
      var m = sent.match(re);
      if (m && m[0]) {
        return {
          masked: sent.replace(re, ph),
          matchedText: m[0],
          ok: true
        };
      }
      return null;
    }

    // 1. 直接完整詞界比對（保留片語優先）
    var res = tryMatch(new RegExp('\\b' + escReg(target) + '\\b', 'i'));
    if (res) return res;

    // 2. 含省略號之片語（如 "as soon as … can"、"have … in common"）
    if (target.indexOf('…') !== -1 || target.indexOf('...') !== -1) {
      var parts = target.replace(/\.\.\./g, '…').split('…').map(function (p) { return p.trim(); }).filter(Boolean);
      if (parts.length > 1) {
        var partPatterns = parts.map(function (p) {
          return p.split(/\s+/).map(wordInflectionRegex).join('\\s+');
        });
        var gapPattern = '\\b' + partPatterns.join('\\s+(?:\\S+\\s+){0,3}?\\S+?\\s+') + '\\b';
        res = tryMatch(new RegExp(gapPattern, 'i'));
        if (res) return res;
      }
    }

    // 3. 多字片語（允許動詞/名詞詞形變化）
    var tokens = target.split(/\s+/).filter(Boolean);
    if (tokens.length > 1) {
      var phrasePattern = '\\b' + tokens.map(wordInflectionRegex).join('\\s+') + '\\b';
      res = tryMatch(new RegExp(phrasePattern, 'i'));
      if (res) return res;

      // 4. 可拆式雙字片語動詞（例如 "check out" -> "check it out"）
      if (tokens.length === 2) {
        var sepPattern = '\\b' + wordInflectionRegex(tokens[0]) + '\\s+(?:\\w+\\s+){1,2}' + wordInflectionRegex(tokens[1]) + '\\b';
        res = tryMatch(new RegExp(sepPattern, 'i'));
        if (res) return res;
      }
    }

    // 5. 單字規則／不規則詞形變化
    if (tokens.length === 1) {
      res = tryMatch(new RegExp('\\b' + wordInflectionRegex(tokens[0]) + '\\b', 'i'));
      if (res) return res;
    }

    // 6. 最後降級：無詞界直接包含（避免標點邊界誤失）
    res = tryMatch(new RegExp(escReg(target), 'i'));
    if (res) return res;

    return { masked: sent, matchedText: '', ok: false };
  }

  function isClozeCorrect(userInput, baseWord, matchedText) {
    var ans = normalizeText(userInput);
    if (!ans) return false;
    var base = normalizeText(baseWord).replace(/…|\.\.\./g, '').replace(/\s+/g, ' ').trim();
    if (ans === normalizeText(baseWord) || (base && ans === base)) return true;
    if (matchedText && ans === normalizeText(matchedText)) return true;
    return false;
  }

  function smartChunk(sentence) {
    if (!sentence) return [];
    var tokens = sentence.match(/[A-Za-z0-9]+(?:'[A-Za-z0-9]+)?|[^A-Za-z0-9\s]/g) || [];
    var words = [];
    tokens.forEach(function (tok) {
      if (/^[^A-Za-z0-9]$/.test(tok)) {
        if (words.length) words[words.length - 1] += tok;
        else words.push(tok);
      } else {
        words.push(tok);
      }
    });
    if (words.length <= 7) return words;
    var target = Math.max(5, Math.min(7, Math.round(words.length / 2.5)));
    var base = Math.floor(words.length / target);
    var rem = words.length % target;
    var chunks = [];
    var pos = 0;
    for (var i = 0; i < target; i++) {
      var len = base + (i < rem ? 1 : 0);
      chunks.push(words.slice(pos, pos + len).join(' '));
      pos += len;
    }
    return chunks;
  }

  function getEligibleItems(levelType, items) {
    var list = items || [];
    if (levelType === 'audio-word') {
      return list.filter(function (w) { return String(w.ipa || '').trim().length > 0; });
    }
    if (levelType === 'anagram') {
      return list.filter(function (w) { return /^[A-Za-z]+$/.test(String(w.word || '').trim()); });
    }
    if (levelType === 'syllable') {
      return list.filter(function (w) {
        return Number(w.syllables) > 0 && Number(w.stress) > 0;
      });
    }
    if (levelType === 'pos-select' || levelType === 'pos-context' || levelType === 'pos-click') {
      return list.filter(function (w) {
        var pos = getPOS(w.type);
        return pos === '名詞' || pos === '動詞' || pos === '形容詞' || pos === '副詞';
      });
    }
    return list.slice();
  }

  function buildPosClickQuestions(activeDb, fullDb, count) {
    var n = count || 5;
    var candidatePool = getEligibleItems('pos-click', activeDb);
    if (!candidatePool.length) return [];

    // 用同單元其他詞補齊干擾選項（確保滿 9 張不重複）
    var fallbackPool = getEligibleItems('pos-click', fullDb);
    var posTypes = ['名詞', '動詞', '形容詞', '副詞'].filter(function (pos) {
      return candidatePool.some(function (w) { return getPOS(w.type) === pos; });
    });
    if (!posTypes.length) return [];

    var qs = [];
    for (var i = 0; i < n; i++) {
      var targetPos = posTypes[i % posTypes.length];
      var matchingInActive = shuffle(candidatePool.filter(function (w) { return getPOS(w.type) === targetPos; }));
      var chosen = matchingInActive.slice(0, Math.min(3, matchingInActive.length));
      var usedIds = {};
      chosen.forEach(function (w) { usedIds[String(w.id)] = true; });

      var distractors = shuffle(fallbackPool.filter(function (w) {
        return !usedIds[String(w.id)] && getPOS(w.type) !== targetPos;
      }));
      var others = shuffle(fallbackPool.filter(function (w) {
        return !usedIds[String(w.id)];
      }));

      // 先加非目標詞性，再視需要補齊至 9 張
      var board = chosen.slice();
      for (var d = 0; d < distractors.length && board.length < 9; d++) {
        if (!usedIds[String(distractors[d].id)]) {
          usedIds[String(distractors[d].id)] = true;
          board.push(distractors[d]);
        }
      }
      for (var o = 0; o < others.length && board.length < 9; o++) {
        if (!usedIds[String(others[o].id)]) {
          usedIds[String(others[o].id)] = true;
          board.push(others[o]);
        }
      }
      var targetLabel = targetPos;
      qs.push({
        id: 'pos-' + (i + 1) + '-' + targetLabel,
        word: targetLabel,
        target: targetLabel,
        items: shuffle(board)
      });
    }
    return qs;
  }

  function formatTime(sec) {
    var s = Math.max(0, Math.floor(Number(sec) || 0));
    var m = Math.floor(s / 60);
    var r = s % 60;
    return m + 'm ' + (r < 10 ? '0' : '') + r + 's';
  }

  function formatDuration(sec) {
    var s = Math.max(0, Math.floor(Number(sec) || 0));
    var h = Math.floor(s / 3600);
    var m = Math.floor((s % 3600) / 60);
    var r = s % 60;
    if (h > 0) return h + '時' + m + '分' + r + '秒';
    if (m > 0) return m + '分' + r + '秒';
    return r + '秒';
  }

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  var CORE_EXPORT = {
    mistakesKey: mistakesKey,
    scoresKey: scoresKey,
    getPOS: getPOS,
    parseUnitLabel: parseUnitLabel,
    maskAndExtract: maskAndExtract,
    isClozeCorrect: isClozeCorrect,
    smartChunk: smartChunk,
    getEligibleItems: getEligibleItems,
    buildPosClickQuestions: buildPosClickQuestions,
    formatTime: formatTime,
    formatDuration: formatDuration,
    LEVELS: LEVELS
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = CORE_EXPORT;
  }
  if (!global || typeof document === 'undefined') {
    return;
  }
  global.__VOCAB_CORE__ = CORE_EXPORT;

  // ------------------------------------------------------------------------
  // 3. SVG 圖示庫（統一 2px 線性 Lucide 風格，全面取代 Emoji）
  // ------------------------------------------------------------------------
  var ICON_PATHS = {
    arrowLeft: '<path d="M19 12H5"/><path d="m12 19-7-7 7-7"/>',
    arrowRight: '<path d="M5 12h14"/><path d="m12 5 7 7-7 7"/>',
    bookOpen: '<path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/><path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>',
    trophy: '<path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6"/><path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18"/><path d="M4 22h16"/><path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22"/><path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22"/><path d="M18 2H6v7a6 6 0 0 0 12 0V2Z"/>',
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    shield: '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/>',
    trash: '<path d="M3 6h18"/><path d="M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6"/><path d="M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2"/>',
    volume: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/>',
    volumeX: '<polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/>',
    upload: '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><polyline points="17 8 12 3 7 8"/><line x1="12" y1="3" x2="12" y2="15"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    checkCircle: '<circle cx="12" cy="12" r="10"/><path d="m9 12 2 2 4-4"/>',
    xCircle: '<circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/>',
    alert: '<path d="m21.73 18-8-14a2 2 0 0 0-3.48 0l-8 14A2 2 0 0 0 4 21h16a2 2 0 0 0 1.73-3Z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/>',
    clock: '<circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/>',
    x: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    eye: '<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
    eyeOff: '<path d="M9.88 9.88a3 3 0 1 0 4.24 4.24"/><path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68"/><path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61"/><line x1="2" y1="2" x2="22" y2="22"/>',
    bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
    user: '<path d="M19 21v-2a4 4 0 0 0-4-4H9a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/>',
    rotateCcw: '<path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8"/><path d="M3 3v5h5"/>',
    deleteKey: '<path d="M21 4H8l-7 8 7 8h13a2 2 0 0 0 2-2V6a2 2 0 0 0-2-2z"/><line x1="18" y1="9" x2="12" y2="15"/><line x1="12" y1="9" x2="18" y2="15"/>'
  };

  function icon(name, size) {
    var s = size || 18;
    var body = ICON_PATHS[name] || '';
    return '<svg class="icon" width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + body + '</svg>';
  }

  // ------------------------------------------------------------------------
  // 4. 儲存、音效與 TTS 語音
  // ------------------------------------------------------------------------
  function loadLocalJSON(key, fallback) {
    try {
      var v = global.localStorage.getItem(key);
      return v ? JSON.parse(v) : fallback;
    } catch (e) {
      return fallback;
    }
  }

  function saveLocalJSON(key, value) {
    try {
      global.localStorage.setItem(key, JSON.stringify(value));
    } catch (e) {
      // 忽略私密模式配額例外
    }
  }

  var AudioEngine = {
    ctx: null,
    muted: false,
    init: function () {
      if (!this.ctx) {
        var AC = global.AudioContext || global.webkitAudioContext;
        if (AC) this.ctx = new AC();
      }
    },
    setMuted: function (m) {
      this.muted = Boolean(m);
    },
    playTone: function (type) {
      if (this.muted) return;
      try {
        this.init();
        if (!this.ctx) return;
        if (this.ctx.state === 'suspended') this.ctx.resume();
        var osc = this.ctx.createOscillator();
        var gain = this.ctx.createGain();
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        var now = this.ctx.currentTime;
        if (type === 'correct') {
          osc.type = 'sine';
          osc.frequency.setValueAtTime(523.25, now);
          osc.frequency.exponentialRampToValueAtTime(1046.5, now + 0.11);
          gain.gain.setValueAtTime(0.22, now);
          gain.gain.exponentialRampToValueAtTime(0.01, now + 0.28);
          osc.start(now);
          osc.stop(now + 0.28);
        } else {
          osc.type = 'sawtooth';
          osc.frequency.setValueAtTime(160, now);
          osc.frequency.linearRampToValueAtTime(105, now + 0.2);
          gain.gain.setValueAtTime(0.18, now);
          gain.gain.exponentialRampToValueAtTime(0.01, now + 0.26);
          osc.start(now);
          osc.stop(now + 0.26);
        }
      } catch (e) {
        // 音效播放失敗不影響流程
      }
    }
  };

  var TTS = {
    token: 0,
    speak: function (text, onDone) {
      var clean = String(text || '').trim();
      var doneCalled = false;
      function finish() {
        if (!doneCalled) {
          doneCalled = true;
          if (typeof onDone === 'function') onDone();
        }
      }
      if (!clean || !global.speechSynthesis) {
        finish();
        return;
      }
      var myToken = ++this.token;
      try {
        global.speechSynthesis.cancel();
      } catch (e) {}
      var fallbackTimer = global.setTimeout(function () {
        if (myToken === TTS.token) finish();
      }, 3200);
      global.setTimeout(function () {
        if (myToken !== TTS.token) {
          global.clearTimeout(fallbackTimer);
          return;
        }
        try {
          var u = new SpeechSynthesisUtterance(clean);
          u.lang = 'en-US';
          u.rate = 0.88;
          u.onend = function () { global.clearTimeout(fallbackTimer); finish(); };
          u.onerror = function () { global.clearTimeout(fallbackTimer); finish(); };
          global.speechSynthesis.speak(u);
        } catch (e) {
          global.clearTimeout(fallbackTimer);
          finish();
        }
      }, 40);
    },
    cancel: function () {
      this.token++;
      if (global.speechSynthesis) {
        try { global.speechSynthesis.cancel(); } catch (e) {}
      }
    }
  };

  // ------------------------------------------------------------------------
  // 5. 雲端 API（金榜讀取 & 成績回傳）
  // ------------------------------------------------------------------------
  function fetchLeaderboard(unit) {
    var url = 'https://sheets.googleapis.com/v4/spreadsheets/' + SPREADSHEET_ID +
      '/values/' + encodeURIComponent(RECORD_SHEET_NAME) + '!A1:F2000?key=' + SHEETS_API_KEY;
    return fetch(url).then(function (res) {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    }).then(function (data) {
      var rows = data.values || [];
      if (rows.length < 2) return [];
      var h = rows[0].map(function (v) { return String(v).trim(); });
      var iu = h.indexOf('Game Title');
      var ic = h.indexOf('Class');
      var ise = h.indexOf('Seat');
      var isc = h.indexOf('Total Score');
      var it = h.indexOf('Total Time');
      if (iu < 0 || ic < 0 || ise < 0 || isc < 0 || it < 0) return [];
      var best = {};
      rows.slice(1).forEach(function (r) {
        var u = String(r[iu] || '').trim();
        if (u !== String(unit).trim()) return;
        var cls = String(r[ic] || '').trim();
        var seat = String(r[ise] || '').trim();
        if (!cls || !seat) return;
        var score = Number(r[isc]) || 0;
        var time = Number(r[it]) || 0;
        var key = cls + '|' + seat;
        var cur = best[key];
        if (!cur || score > cur.score || (score === cur.score && time < cur.time)) {
          best[key] = { class: cls, seat: seat, score: score, time: time };
        }
      });
      return Object.keys(best).map(function (k) { return best[k]; })
        .sort(function (a, b) { return b.score - a.score || a.time - b.time; })
        .slice(0, 5)
        .map(function (e, idx) {
          return { rank: idx + 1, class: e.class, seat: e.seat, score: e.score, time: e.time };
        });
    });
  }

  function postRecord(payload) {
    if (!GAS_WEB_APP_URL) {
      return Promise.reject(new Error('尚未設定成績回傳端點'));
    }
    return fetch(GAS_WEB_APP_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(payload)
    }).then(function (res) {
      return res.text().then(function (text) {
        var json;
        try { json = JSON.parse(text); } catch (e) { json = { ok: false, error: text || '回應格式錯誤' }; }
        if (!res.ok || !json.ok) {
          throw new Error(json.error || ('HTTP ' + res.status));
        }
        return json;
      });
    });
  }

  // ------------------------------------------------------------------------
  // 6. 題庫資料載入
  // ------------------------------------------------------------------------
  var RAW_DATA = Array.isArray(global.B4_VOCAB_DATA) ? global.B4_VOCAB_DATA : [];
  var UNIT_LABELS = global.B4_UNIT_LABELS || {};
  var ALL_UNITS = (function () {
    var seen = {};
    var out = [];
    RAW_DATA.forEach(function (r) {
      var u = String(r.unit || '').trim();
      if (u && !seen[u]) {
        seen[u] = true;
        out.push(u);
      }
    });
    return out;
  })();

  function getUnitData(unit) {
    return RAW_DATA.filter(function (r) {
      return String(r.unit || '').trim() === String(unit || '').trim();
    }).map(function (r) {
      var chunks = Array.isArray(r.chunks)
        ? r.chunks.slice()
        : String(r.chunks || '').split('|').map(function (s) { return s.trim(); }).filter(Boolean);
      return {
        unit: r.unit,
        id: r.id,
        word: r.word,
        type: r.type,
        meaning: r.meaning,
        def: r.def,
        ipa: r.ipa || '',
        syllables: Number(r.syllables) || 0,
        stress: Number(r.stress) || 0,
        sentence: r.sentence || '',
        sentenceTrans: r.sentenceTrans || '',
        chunks: chunks
      };
    });
  }

  // ------------------------------------------------------------------------
  // 7. 應用程式狀態
  // ------------------------------------------------------------------------
  var savedProfile = loadLocalJSON(PROFILE_KEY, { className: '', seatNumber: '' });
  var savedPrefs = loadLocalJSON(PREFS_KEY, { soundMuted: false, pauseOnWrong: true });
  AudioEngine.setMuted(Boolean(savedPrefs.soundMuted));

  var state = {
    view: 'unit-select', // unit-select | login | dashboard | wordlist | game | summary
    selectedUnit: '',
    db: [],
    user: {
      className: String(savedProfile.className || ''),
      seatNumber: String(savedProfile.seatNumber || '')
    },
    loginDraft: {
      className: String(savedProfile.className || ''),
      seatNumber: String(savedProfile.seatNumber || ''),
      errors: { className: '', seatNumber: '' }
    },
    scores: {},
    mistakes: [],
    mistakeMode: false,
    attemptLog: [],
    hasUnsavedChanges: false,
    exportStatus: 'idle',
    prefs: {
      soundMuted: Boolean(savedPrefs.soundMuted),
      pauseOnWrong: savedPrefs.pauseOnWrong !== false
    },
    leaderboard: [],
    lbStatus: 'idle',
    // Wordlist view state
    wl: {
      query: '',
      filter: 'all', // all | mistakes | words | phrases
      hideMeaning: false,
      hideWord: false,
      revealedIds: {}
    },
    // Active quiz session state
    game: null,
    // Last session summary state
    summary: null
  };

  var timerInterval = null;
  var advanceTimeout = null;
  var reviewLockUntil = 0;

  var appEl = document.getElementById('app');
  var toastRoot = document.getElementById('toast-root');
  var modalRoot = document.getElementById('modal-root');

  function clearQuizTimers() {
    if (timerInterval) {
      global.clearInterval(timerInterval);
      timerInterval = null;
    }
    if (advanceTimeout) {
      global.clearTimeout(advanceTimeout);
      advanceTimeout = null;
    }
    TTS.cancel();
  }

  function persistPrefs() {
    saveLocalJSON(PREFS_KEY, state.prefs);
    AudioEngine.setMuted(state.prefs.soundMuted);
  }

  function persistScores(unitScores) {
    if (!state.user.className || !state.user.seatNumber || !state.selectedUnit) return;
    saveLocalJSON(scoresKey(state.user.className, state.user.seatNumber, state.selectedUnit), unitScores);
  }

  function persistMistakes(list) {
    if (!state.user.className || !state.user.seatNumber || !state.selectedUnit) return;
    saveLocalJSON(mistakesKey(state.user.className, state.user.seatNumber, state.selectedUnit), list);
  }

  function totalScoreOf(scoresObj) {
    return Object.keys(scoresObj || {}).reduce(function (sum, k) {
      return sum + (Number((scoresObj[k] || {}).score) || 0);
    }, 0);
  }

  function totalTimeOf(scoresObj) {
    return Object.keys(scoresObj || {}).reduce(function (sum, k) {
      return sum + (Number((scoresObj[k] || {}).time) || 0);
    }, 0);
  }

  function activeDb() {
    if (!state.mistakeMode) return state.db;
    var set = {};
    state.mistakes.forEach(function (id) { set[String(id)] = true; });
    return state.db.filter(function (w) { return Boolean(set[String(w.id)]); });
  }

  function findWord(id) {
    for (var i = 0; i < state.db.length; i++) {
      if (String(state.db[i].id) === String(id)) return state.db[i];
    }
    return null;
  }

  function findLevel(id) {
    for (var i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].id === id) return LEVELS[i];
    }
    return null;
  }

  // 條件式離開警告（僅測驗進行中或有未上傳新成績）
  global.addEventListener('beforeunload', function (e) {
    if (state.view === 'game' || state.hasUnsavedChanges) {
      e.preventDefault();
      e.returnValue = '';
    }
  });

  // ------------------------------------------------------------------------
  // 8. 非阻斷 Toast 與 Modal
  // ------------------------------------------------------------------------
  function showToast(message, type) {
    var el = document.createElement('div');
    var cls = 'toast-item';
    var ic = 'checkCircle';
    if (type === 'success') { cls += ' toast-item--success'; ic = 'checkCircle'; }
    else if (type === 'error') { cls += ' toast-item--error'; ic = 'xCircle'; }
    else if (type === 'warning') { cls += ' toast-item--warning'; ic = 'alert'; }
    else { ic = 'bookOpen'; }
    el.className = cls;
    el.innerHTML = icon(ic, 18) + '<span>' + escapeHtml(message) + '</span>';
    toastRoot.appendChild(el);
    global.setTimeout(function () {
      el.style.opacity = '0';
      el.style.transform = 'translateY(6px)';
      el.style.transition = 'opacity 180ms ease, transform 180ms ease';
      global.setTimeout(function () {
        if (el.parentNode) el.parentNode.removeChild(el);
      }, 200);
    }, 3200);
  }

  var modalOnConfirm = null;
  function openConfirmModal(opts) {
    modalOnConfirm = opts.onConfirm || null;
    modalRoot.innerHTML =
      '<div class="modal-card" role="dialog" aria-modal="true" aria-labelledby="modal-title">' +
        '<h3 id="modal-title" class="modal-title">' + escapeHtml(opts.title || '請確認') + '</h3>' +
        '<p class="modal-body">' + escapeHtml(opts.message || '') + '</p>' +
        '<div class="modal-actions">' +
          '<button type="button" class="btn btn-secondary" data-action="modal-cancel">' + escapeHtml(opts.cancelText || '取消') + '</button>' +
          '<button type="button" class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-action="modal-confirm">' + escapeHtml(opts.confirmText || '確定') + '</button>' +
        '</div>' +
      '</div>';
    modalRoot.classList.add('is-open');
    modalRoot.setAttribute('aria-hidden', 'false');
    var confirmBtn = modalRoot.querySelector('[data-action="modal-confirm"]');
    if (confirmBtn) confirmBtn.focus();
  }

  function closeModal() {
    modalRoot.classList.remove('is-open');
    modalRoot.setAttribute('aria-hidden', 'true');
    modalRoot.innerHTML = '';
    modalOnConfirm = null;
  }

  modalRoot.addEventListener('click', function (e) {
    if (e.target === modalRoot || e.target.closest('[data-action="modal-cancel"]')) {
      closeModal();
      return;
    }
    if (e.target.closest('[data-action="modal-confirm"]')) {
      var cb = modalOnConfirm;
      closeModal();
      if (typeof cb === 'function') cb();
    }
  });

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && modalRoot.classList.contains('is-open')) {
      closeModal();
      return;
    }
    if (state.view === 'game' && state.game && state.game.phase === 'review' && e.key === 'Enter') {
      if (Date.now() >= reviewLockUntil) {
        e.preventDefault();
        advanceQuestion();
      }
    }
  });

  // ------------------------------------------------------------------------
  // 9. 核心動作（單元切換、登入、錯題、上傳）
  // ------------------------------------------------------------------------
  function selectUnit(unit) {
    clearQuizTimers();
    state.selectedUnit = unit;
    state.db = getUnitData(unit);
    state.scores = {};
    state.mistakes = [];
    state.mistakeMode = false;
    state.attemptLog = [];
    state.hasUnsavedChanges = false;
    state.summary = null;
    state.game = null;
    state.loginDraft.className = state.user.className;
    state.loginDraft.seatNumber = state.user.seatNumber;
    state.loginDraft.errors = { className: '', seatNumber: '' };
    state.view = 'login';
    render();
    loadLeaderboard(unit);
    global.scrollTo(0, 0);
  }

  function loadLeaderboard(unit) {
    var targetUnit = unit || state.selectedUnit;
    if (!targetUnit) return;
    state.lbStatus = 'loading';
    if (state.view === 'login') renderLeaderboardOnly();
    fetchLeaderboard(targetUnit).then(function (rows) {
      if (state.selectedUnit !== targetUnit) return;
      state.leaderboard = rows;
      state.lbStatus = 'ok';
      if (state.view === 'login') renderLeaderboardOnly();
    }).catch(function () {
      if (state.selectedUnit !== targetUnit) return;
      state.leaderboard = [];
      state.lbStatus = 'error';
      if (state.view === 'login') renderLeaderboardOnly();
    });
  }

  function submitLogin() {
    var clsEl = document.getElementById('login-class');
    var seatEl = document.getElementById('login-seat');
    var cls = clsEl ? clsEl.value.trim() : state.loginDraft.className.trim();
    var seat = seatEl ? seatEl.value.trim() : state.loginDraft.seatNumber.trim();
    state.loginDraft.className = cls;
    state.loginDraft.seatNumber = seat;
    state.loginDraft.errors = { className: '', seatNumber: '' };

    if (!cls) state.loginDraft.errors.className = '請輸入班級（例：資二忠 / 201）';
    if (!seat) state.loginDraft.errors.seatNumber = '請輸入座號（例：05）';
    if (state.loginDraft.errors.className || state.loginDraft.errors.seatNumber) {
      render();
      var focusId = state.loginDraft.errors.className ? 'login-class' : 'login-seat';
      var fEl = document.getElementById(focusId);
      if (fEl) fEl.focus();
      return;
    }

    AudioEngine.init();
    state.user = { className: cls, seatNumber: seat };
    saveLocalJSON(PROFILE_KEY, state.user);
    // 嚴格以 班級 + 座號 + 單元 讀取本機成績與錯題
    state.scores = loadLocalJSON(scoresKey(cls, seat, state.selectedUnit), {});
    state.mistakes = loadLocalJSON(mistakesKey(cls, seat, state.selectedUnit), []);
    state.mistakeMode = false;
    state.attemptLog = [];
    state.hasUnsavedChanges = false;
    state.wl = { query: '', filter: 'all', hideMeaning: false, hideWord: false, revealedIds: {} };
    state.view = 'dashboard';
    render();
    global.scrollTo(0, 0);
  }

  function goBackToUnits() {
    clearQuizTimers();
    state.view = 'unit-select';
    state.selectedUnit = '';
    state.db = [];
    state.scores = {};
    state.mistakes = [];
    state.mistakeMode = false;
    state.attemptLog = [];
    state.hasUnsavedChanges = false;
    state.game = null;
    state.summary = null;
    render();
    global.scrollTo(0, 0);
  }

  function toggleMute() {
    state.prefs.soundMuted = !state.prefs.soundMuted;
    persistPrefs();
    showToast(state.prefs.soundMuted ? '已靜音提示音效（保留單字朗讀發音）' : '已開啟提示音效', 'info');
    render();
  }

  function toggleMistakeMode() {
    if (!state.mistakeMode && state.mistakes.length === 0) {
      showToast('目前還沒有錯題紀錄，完成練習答錯的字會自動加入這裡。', 'info');
      return;
    }
    state.mistakeMode = !state.mistakeMode;
    render();
  }

  function requestClearMistakes() {
    if (state.mistakes.length === 0) return;
    openConfirmModal({
      title: '清空本單元錯題',
      message: '確定要清空 ' + state.selectedUnit + ' 的 ' + state.mistakes.length + ' 個錯題嗎？此動作無法復原。',
      confirmText: '確定清空',
      cancelText: '取消',
      danger: true,
      onConfirm: function () {
        state.mistakes = [];
        state.mistakeMode = false;
        persistMistakes([]);
        showToast('已清空 ' + state.selectedUnit + ' 錯題紀錄', 'success');
        render();
      }
    });
  }

  function toggleWordMistake(wordId) {
    var idStr = String(wordId);
    var exists = state.mistakes.some(function (id) { return String(id) === idStr; });
    if (exists) {
      state.mistakes = state.mistakes.filter(function (id) { return String(id) !== idStr; });
      if (state.mistakes.length === 0) state.mistakeMode = false;
      showToast('已從錯題本移出', 'info');
    } else {
      var w = findWord(wordId);
      state.mistakes = state.mistakes.concat(w ? w.id : wordId);
      showToast('已加入錯題本', 'success');
    }
    persistMistakes(state.mistakes);
    render();
  }

  function handleExport() {
    if (state.exportStatus === 'sending') return;
    var totalScore = totalScoreOf(state.scores);
    var totalTime = totalTimeOf(state.scores);
    var mistakeWords = state.mistakes.map(function (id) {
      var w = findWord(id);
      return w ? w.word : String(id);
    });

    var record = {
      className: state.user.className,
      seatNumber: state.user.seatNumber,
      totalScore: totalScore,
      totalTime: totalTime,
      gameTitle: state.selectedUnit,
      levelDetails: state.scores,
      exportedAt: new Date().toISOString()
    };
    saveLocalJSON(scoresKey(state.user.className, state.user.seatNumber, state.selectedUnit) + '_export', record);

    state.exportStatus = 'sending';
    render();

    postRecord({
      className: state.user.className,
      seatNumber: state.user.seatNumber,
      unit: state.selectedUnit,
      type: '總成績',
      totalScore: totalScore,
      totalTime: totalTime,
      mistakeWords: mistakeWords,
      levelDetails: state.scores,
      attemptLog: state.attemptLog
    }).then(function () {
      state.exportStatus = 'idle';
      state.hasUnsavedChanges = false;
      showToast('成績與錯題紀錄已上傳至單元金榜，本機亦已備份。', 'success');
      render();
    }).catch(function (err) {
      state.exportStatus = 'idle';
      showToast('上傳失敗：' + err.message + '（成績仍已保存於本機，稍後可重試）', 'error');
      render();
    });
  }

  // ------------------------------------------------------------------------
  // 10. 測驗引擎
  // ------------------------------------------------------------------------
  function startLevel(levelId, customPool) {
    var level = findLevel(levelId);
    if (!level) return;
    clearQuizTimers();

    var sourcePool = Array.isArray(customPool) && customPool.length ? customPool : activeDb();
    var questions;
    if (level.type === 'pos-click') {
      questions = buildPosClickQuestions(sourcePool, state.db, 5);
    } else {
      questions = shuffle(getEligibleItems(level.type, sourcePool));
    }

    if (!questions.length) {
      var msg = state.mistakeMode
        ? '目前的錯題不適用於「' + level.title + '」，建議改選文意字彙或翻譯填空。'
        : '此單元沒有適用於「' + level.title + '」的題目。';
      showToast(msg, 'warning');
      return;
    }

    state.game = {
      level: level,
      isDrill: Boolean(state.mistakeMode || (Array.isArray(customPool) && customPool.length)),
      qList: questions,
      idx: 0,
      score: 0,
      correctCount: 0,
      answeredCount: 0,
      startTime: Date.now(),
      elapsed: 0,
      phase: 'question', // question | feedback-correct | review
      input: '',
      selectedOption: null,
      isCorrect: false,
      userAnswerText: '',
      correctAnswerText: '',
      baseWordHint: '',
      currentOptions: [],
      clozeInfo: null,
      sylCount: null,
      stressIdx: null,
      scrambleChunks: [],
      userChunks: [],
      anagramBank: [],
      selectedPosIds: [],
      posBoardResult: null,
      sessionMistakes: [],
      sessionCorrected: [],
      sessionAttemptLog: [],
      drillPool: Array.isArray(customPool) && customPool.length ? customPool : null
    };

    state.view = 'game';
    prepareCurrentQuestion();
    render();
    global.scrollTo(0, 0);

    timerInterval = global.setInterval(function () {
      if (!state.game) return;
      state.game.elapsed = Math.floor((Date.now() - state.game.startTime) / 1000);
      var tEl = document.getElementById('quiz-timer-val');
      if (tEl) tEl.textContent = formatTime(state.game.elapsed);
    }, 1000);
  }

  function prepareCurrentQuestion() {
    var g = state.game;
    if (!g) return;
    var q = g.qList[g.idx];
    if (!q) return;

    g.phase = 'question';
    g.input = '';
    g.selectedOption = null;
    g.isCorrect = false;
    g.userAnswerText = '';
    g.correctAnswerText = '';
    g.baseWordHint = '';
    g.sylCount = null;
    g.stressIdx = null;
    g.userChunks = [];
    g.scrambleChunks = [];
    g.anagramBank = [];
    g.selectedPosIds = [];
    g.posBoardResult = null;
    g.clozeInfo = null;
    g.currentOptions = [];

    var type = g.level.type;
    if (type === 'pos-select' || type === 'pos-context') {
      g.currentOptions = ['名詞', '動詞', '形容詞', '副詞'];
    } else if (['audio-only', 'audio-word', 'audio-def', 'en-ch', 'ch-en', 'context'].indexOf(type) !== -1) {
      var others = state.db.filter(function (x) { return String(x.id) !== String(q.id); });
      if (type === 'context') {
        var samePos = others.filter(function (x) { return getPOS(x.type) === getPOS(q.type); });
        if (samePos.length >= 3) others = samePos;
      }
      g.currentOptions = shuffle([q].concat(shuffle(others).slice(0, 3)));
    }

    if (type === 'context' || type === 'cloze' || type === 'pos-context') {
      var ph = type === 'cloze' ? '___CLZ___' : '_______';
      g.clozeInfo = maskAndExtract(q.sentence, q.word, ph);
    }

    if (type === 'sentence') {
      var baseChunks = (q.chunks && q.chunks.length > 1) ? q.chunks.slice() : smartChunk(q.sentence);
      g.scrambleChunks = shuffle(baseChunks);
    }

    if (type === 'anagram') {
      g.anagramBank = shuffle(String(q.word || '').split(''));
    }

    if (['audio-only', 'audio-word', 'audio-def', 'syllable', 'spelling'].indexOf(type) !== -1) {
      TTS.speak(q.word);
    }
  }

  function recordMistakeOrCorrection(q, isCorrect) {
    var g = state.game;
    if (!g || !q || q.id == null) return;
    if (isCorrect) {
      var inMistakes = state.mistakes.some(function (id) { return String(id) === String(q.id); });
      if (inMistakes && !g.sessionCorrected.some(function (id) { return String(id) === String(q.id); })) {
        g.sessionCorrected.push(q.id);
      }
    } else {
      if (!g.sessionMistakes.some(function (id) { return String(id) === String(q.id); })) {
        g.sessionMistakes.push(q.id);
      }
    }
  }

  function handleOptionSubmit(val) {
    var g = state.game;
    if (!g || g.phase !== 'question') return;
    var q = g.qList[g.idx];
    var type = g.level.type;
    var isCorrect = false;
    var userLabel = String(val);
    var correctLabel = '';

    if (type === 'pos-select' || type === 'pos-context') {
      var pos = getPOS(q.type);
      isCorrect = val === pos;
      correctLabel = pos;
    } else {
      isCorrect = String(val) === String(q.id);
      var picked = g.currentOptions.find(function (o) { return String(o.id) === String(val); });
      if (type === 'audio-def') {
        userLabel = picked ? picked.def : '';
        correctLabel = q.def;
      } else if (type === 'en-ch') {
        userLabel = picked ? picked.meaning : '';
        correctLabel = q.meaning;
      } else {
        userLabel = picked ? picked.word : '';
        correctLabel = q.word;
      }
    }

    g.selectedOption = String(val);
    finalizeAnswer(q, isCorrect, userLabel, correctLabel, '');
  }

  function handleSpellingOrClozeSubmit() {
    var g = state.game;
    if (!g || g.phase !== 'question') return;
    var inputEl = document.getElementById('quiz-text-input');
    var raw = inputEl ? inputEl.value : g.input;
    g.input = raw;
    if (!String(raw).trim()) {
      showToast('請先輸入答案再送出', 'warning');
      if (inputEl) inputEl.focus();
      return;
    }
    var q = g.qList[g.idx];
    var type = g.level.type;
    var isCorrect = false;
    var correctLabel = q.word;
    var baseHint = '';

    if (type === 'spelling') {
      isCorrect = normalizeText(raw) === normalizeText(q.word);
    } else {
      var matched = g.clozeInfo ? g.clozeInfo.matchedText : '';
      isCorrect = isClozeCorrect(raw, q.word, matched);
      if (matched && normalizeText(matched) !== normalizeText(q.word)) {
        correctLabel = matched;
        baseHint = q.word;
      }
    }
    finalizeAnswer(q, isCorrect, raw.trim(), correctLabel, baseHint);
  }

  function handleAnagramSubmit() {
    var g = state.game;
    if (!g || g.phase !== 'question') return;
    var q = g.qList[g.idx];
    if (!g.input) {
      showToast('請先點選字母完成拼字', 'warning');
      return;
    }
    var isCorrect = normalizeText(g.input) === normalizeText(q.word);
    finalizeAnswer(q, isCorrect, g.input, q.word, '');
  }

  function handleSentenceSubmit() {
    var g = state.game;
    if (!g || g.phase !== 'question') return;
    var q = g.qList[g.idx];
    if (g.scrambleChunks.length > 0) return;
    var userStr = g.userChunks.join(' ');
    var isCorrect = normalizeAlphaNum(g.userChunks.join('')) === normalizeAlphaNum(q.sentence);
    finalizeAnswer(q, isCorrect, userStr, q.sentence, '');
  }

  function handleSyllableSubmit() {
    var g = state.game;
    if (!g || g.phase !== 'question') return;
    var q = g.qList[g.idx];
    if (!g.sylCount || !g.stressIdx) return;
    var isCorrect = Number(g.sylCount) === Number(q.syllables) && Number(g.stressIdx) === Number(q.stress);
    var userLabel = g.sylCount + ' 音節・第 ' + g.stressIdx + ' 重音';
    var correctLabel = q.syllables + ' 音節・第 ' + q.stress + ' 重音';
    finalizeAnswer(q, isCorrect, userLabel, correctLabel, '');
  }

  function handlePosClickSubmit() {
    var g = state.game;
    if (!g || g.phase !== 'question') return;
    var q = g.qList[g.idx];
    var correctIds = q.items.filter(function (i) { return getPOS(i.type) === q.target; }).map(function (i) { return String(i.id); }).sort();
    var userIds = g.selectedPosIds.map(String).sort();
    var isMatch = correctIds.length === userIds.length && correctIds.every(function (v, idx) { return v === userIds[idx]; });

    g.answeredCount += 1;
    g.sessionAttemptLog.push({ id: q.id, word: q.target, correct: isMatch, at: new Date().toISOString() });
    g.isCorrect = isMatch;
    g.posBoardResult = {
      correctIds: correctIds,
      userIds: userIds
    };
    g.correctAnswerText = q.items.filter(function (i) { return getPOS(i.type) === q.target; }).map(function (i) { return i.word; }).join('、');
    g.userAnswerText = q.items.filter(function (i) { return userIds.indexOf(String(i.id)) !== -1; }).map(function (i) { return i.word; }).join('、') || '（未選擇）';

    if (isMatch) {
      g.score += 20;
      g.correctCount += 1;
      g.phase = 'feedback-correct';
      AudioEngine.playTone('correct');
      q.items.forEach(function (item) {
        if (getPOS(item.type) === q.target) recordMistakeOrCorrection(item, true);
      });
      render();
      advanceTimeout = global.setTimeout(advanceQuestion, 950);
    } else {
      AudioEngine.playTone('wrong');
      q.items.forEach(function (item) {
        if (getPOS(item.type) === q.target) recordMistakeOrCorrection(item, false);
      });
      g.phase = 'review';
      reviewLockUntil = Date.now() + 260;
      render();
      if (!state.prefs.pauseOnWrong) {
        advanceTimeout = global.setTimeout(advanceQuestion, 2200);
      }
    }
  }

  function finalizeAnswer(q, isCorrect, userLabel, correctLabel, baseHint) {
    var g = state.game;
    g.answeredCount += 1;
    g.isCorrect = isCorrect;
    g.userAnswerText = userLabel;
    g.correctAnswerText = correctLabel;
    g.baseWordHint = baseHint || '';
    g.sessionAttemptLog.push({ id: q.id, word: q.word, correct: isCorrect, at: new Date().toISOString() });
    recordMistakeOrCorrection(q, isCorrect);

    var isSentenceLevel = ['context', 'cloze', 'sentence', 'pos-context'].indexOf(g.level.type) !== -1;
    var readText = isSentenceLevel ? (q.sentence || q.word) : q.word;

    if (isCorrect) {
      g.score += 10;
      g.correctCount += 1;
      g.phase = 'feedback-correct';
      AudioEngine.playTone('correct');
      render();
      TTS.speak(readText, function () {
        if (state.view === 'game' && state.game === g) {
          advanceTimeout = global.setTimeout(advanceQuestion, isSentenceLevel ? 700 : 420);
        }
      });
    } else {
      AudioEngine.playTone('wrong');
      g.phase = 'review';
      reviewLockUntil = Date.now() + 260;
      render();
      if (!state.prefs.pauseOnWrong) {
        TTS.speak(readText, function () {
          if (state.view === 'game' && state.game === g) {
            advanceTimeout = global.setTimeout(advanceQuestion, 1300);
          }
        });
      } else {
        TTS.speak(readText);
      }
    }
  }

  function advanceQuestion() {
    var g = state.game;
    if (!g) return;
    if (advanceTimeout) {
      global.clearTimeout(advanceTimeout);
      advanceTimeout = null;
    }
    TTS.cancel();
    if (g.idx < g.qList.length - 1) {
      g.idx += 1;
      prepareCurrentQuestion();
      render();
      var inputEl = document.getElementById('quiz-text-input');
      if (inputEl) inputEl.focus();
    } else {
      finishSession();
    }
  }

  function requestExitQuiz() {
    var g = state.game;
    if (!g) return;
    if (g.answeredCount === 0) {
      clearQuizTimers();
      state.game = null;
      state.view = 'dashboard';
      render();
      return;
    }
    openConfirmModal({
      title: '提前結束本關練習？',
      message: '你已完成 ' + g.answeredCount + ' 題，目前得分 ' + g.score + ' 分。確定要現在結算並返回大廳嗎？',
      confirmText: '結算並離開',
      cancelText: '繼續作答',
      onConfirm: finishSession
    });
  }

  function finishSession() {
    var g = state.game;
    if (!g) return;
    clearQuizTimers();
    var elapsed = Math.max(0, Math.floor((Date.now() - g.startTime) / 1000));
    var levelId = g.level.id;

    // 同步計算並立刻存進 localStorage（根治 Stale Closure 遺失問題）
    var prevEntry = state.scores[levelId] || { score: 0, time: 0 };
    var isNewRecord = false;
    var nextScores = {};
    Object.keys(state.scores).forEach(function (k) { nextScores[k] = state.scores[k]; });
    if (g.score > prevEntry.score || (g.score === prevEntry.score && g.score > 0 && elapsed < prevEntry.time)) {
      nextScores[levelId] = { score: g.score, time: elapsed };
      isNewRecord = g.score > 0;
    } else if (!state.scores[levelId] && g.answeredCount > 0) {
      nextScores[levelId] = { score: g.score, time: elapsed };
    }
    state.scores = nextScores;
    persistScores(nextScores);

    // 更新錯題本
    if (g.sessionMistakes.length > 0 || g.sessionCorrected.length > 0) {
      var correctedSet = {};
      g.sessionCorrected.forEach(function (id) { correctedSet[String(id)] = true; });
      var merged = [];
      var seen = {};
      state.mistakes.forEach(function (id) {
        if (!correctedSet[String(id)] && !seen[String(id)]) {
          seen[String(id)] = true;
          merged.push(id);
        }
      });
      g.sessionMistakes.forEach(function (id) {
        if (!seen[String(id)]) {
          seen[String(id)] = true;
          merged.push(id);
        }
      });
      state.mistakes = merged;
      persistMistakes(merged);
      if (state.mistakes.length === 0) state.mistakeMode = false;
    }

    if (g.sessionAttemptLog.length > 0) {
      state.attemptLog = state.attemptLog.concat(g.sessionAttemptLog);
    }
    if (g.answeredCount > 0) {
      state.hasUnsavedChanges = true;
    }

    var missedWords = g.sessionMistakes.map(findWord).filter(Boolean);
    var correctedWords = g.sessionCorrected.map(findWord).filter(Boolean);

    state.summary = {
      level: g.level,
      score: g.score,
      correctCount: g.correctCount,
      answeredCount: g.answeredCount,
      totalQuestions: g.qList.length,
      elapsed: elapsed,
      isNewRecord: isNewRecord,
      missedWords: missedWords,
      correctedWords: correctedWords,
      drillPool: g.drillPool
    };

    state.game = null;
    state.view = 'summary';
    render();
    global.scrollTo(0, 0);
  }

  // ------------------------------------------------------------------------
  // 11. 視圖渲染器
  // ------------------------------------------------------------------------
  function render() {
    if (state.view === 'unit-select') renderUnitSelect();
    else if (state.view === 'login') renderLogin();
    else if (state.view === 'dashboard') renderDashboard();
    else if (state.view === 'wordlist') renderWordList();
    else if (state.view === 'game') renderGame();
    else if (state.view === 'summary') renderSummary();
  }

  function renderUnitSelect() {
    var hasProfile = Boolean(state.user.className && state.user.seatNumber);
    var cardsHtml = ALL_UNITS.map(function (unit) {
      var info = parseUnitLabel(unit, UNIT_LABELS[unit]);
      var count = getUnitData(unit).length;
      var savedScore = 0;
      var savedMistakes = 0;
      if (hasProfile) {
        savedScore = totalScoreOf(loadLocalJSON(scoresKey(state.user.className, state.user.seatNumber, unit), {}));
        savedMistakes = (loadLocalJSON(mistakesKey(state.user.className, state.user.seatNumber, unit), []) || []).length;
      }
      return (
        '<button type="button" class="unit-card" data-action="select-unit" data-unit="' + escapeHtml(unit) + '">' +
          '<div class="unit-card__top">' +
            '<div class="unit-card__badges">' +
              '<span class="badge badge-accent">' + escapeHtml(info.code) + '</span>' +
              (info.theme ? '<span class="badge badge-neutral">' + escapeHtml(info.theme) + '</span>' : '') +
            '</div>' +
            '<span class="unit-card__arrow">' + icon('arrowRight', 18) + '</span>' +
          '</div>' +
          '<h2 class="unit-card__title">' + escapeHtml(info.title) + '</h2>' +
          '<div class="unit-card__meta">' +
            '<span class="unit-card__stat"><span>詞彙</span><strong class="num">' + count + '</strong></span>' +
            (hasProfile
              ? '<span class="unit-card__stat unit-card__stat--accent"><span>本機最高</span><strong class="num">' + savedScore + '</strong></span>' +
                '<span class="unit-card__stat ' + (savedMistakes > 0 ? 'unit-card__stat--danger' : '') + '"><span>待複習</span><strong class="num">' + savedMistakes + '</strong></span>'
              : '<span class="unit-card__stat"><span>14 種題型・預習表</span></span>') +
          '</div>' +
        '</button>'
      );
    }).join('');

    appEl.innerHTML =
      '<main class="container landing-wrap fade-in">' +
        '<div class="landing-top-bar">' +
          '<a class="back-link" href="https://rightwomlvs.github.io/115hlc4/">' + icon('arrowLeft', 16) + '<span>返回第四冊互動教材首頁</span></a>' +
          (hasProfile
            ? '<span class="profile-pill">' + icon('user', 15) + '<span>' + escapeHtml(state.user.className) + ' - ' + escapeHtml(state.user.seatNumber) + '</span></span>'
            : '') +
        '</div>' +
        '<header class="landing-hero">' +
          '<h1 class="landing-title">翰林技英 Choice 第四冊｜單字互動練習</h1>' +
          '<p class="landing-subtitle">全冊六課 ' + RAW_DATA.length + ' 個單字與片語，先預習再挑戰 14 種題型，答錯自動收入錯題特訓。</p>' +
        '</header>' +
        '<section class="unit-grid" aria-label="課程單元列表">' + cardsHtml + '</section>' +
      '</main>';
  }

  function renderLeaderboardHtml() {
    var inner = '';
    if (state.lbStatus === 'loading') {
      inner = '<div class="skeleton-list" aria-label="金榜讀取中">' +
        '<div class="skeleton-row"></div><div class="skeleton-row"></div><div class="skeleton-row"></div>' +
      '</div>';
    } else if (state.lbStatus === 'error') {
      inner = '<div class="state-box">' +
        icon('alert', 24) +
        '<div class="state-box__title">目前無法讀取金榜</div>' +
        '<p class="state-box__desc">請確認網路連線，或稍後按右上角重新整理；仍可正常進行本機練習。</p>' +
      '</div>';
    } else if (state.leaderboard.length === 0) {
      inner = '<div class="state-box">' +
        icon('trophy', 24) +
        '<div class="state-box__title">尚無成績紀錄</div>' +
        '<p class="state-box__desc">完成練習後點擊「上傳成績」，即可登上 ' + escapeHtml(state.selectedUnit) + ' 金榜。</p>' +
      '</div>';
    } else {
      var rows = state.leaderboard.map(function (entry) {
        var isMe = entry.class === state.loginDraft.className.trim() && String(entry.seat) === String(state.loginDraft.seatNumber.trim());
        var rankCls = entry.rank <= 3 ? ' rank-circle--' + entry.rank : '';
        return (
          '<tr class="' + (isMe ? 'is-me' : '') + '">' +
            '<td><span class="rank-circle' + rankCls + ' num">' + entry.rank + '</span></td>' +
            '<td><strong>' + escapeHtml(entry.class) + '</strong>' + (isMe ? ' <span class="badge badge-accent">我</span>' : '') + '</td>' +
            '<td class="num">' + escapeHtml(entry.seat) + '</td>' +
            '<td class="num-col num lb-score">' + entry.score + '</td>' +
            '<td class="num-col num">' + escapeHtml(formatDuration(entry.time)) + '</td>' +
          '</tr>'
        );
      }).join('');
      inner =
        '<div class="lb-table-wrap">' +
          '<table class="lb-table">' +
            '<thead><tr><th>名次</th><th>班級</th><th>座號</th><th class="num-col">總分</th><th class="num-col">總時數</th></tr></thead>' +
            '<tbody>' + rows + '</tbody>' +
          '</table>' +
        '</div>';
    }

    return (
      '<div class="lb-header">' +
        '<div>' +
          '<h2 class="lb-title">' + icon('trophy', 18) + '<span>' + escapeHtml(state.selectedUnit) + ' 金榜前五名</span></h2>' +
          '<p class="lb-subtitle">依總分排序，同分以較短總時數優先</p>' +
        '</div>' +
        '<button type="button" class="btn btn-secondary" data-action="refresh-lb" ' + (state.lbStatus === 'loading' ? 'disabled' : '') + '>' +
          icon('refresh', 15) + '<span>重新整理</span>' +
        '</button>' +
      '</div>' + inner
    );
  }

  function renderLeaderboardOnly() {
    var slot = document.getElementById('lb-panel');
    if (slot) slot.innerHTML = renderLeaderboardHtml();
  }

  function renderLogin() {
    var info = parseUnitLabel(state.selectedUnit, UNIT_LABELS[state.selectedUnit]);
    var d = state.loginDraft;
    var hasSaved = Boolean(state.user.className || state.user.seatNumber);

    appEl.innerHTML =
      '<main class="container fade-in">' +
        '<div class="landing-top-bar">' +
          '<button type="button" class="back-link" data-action="back-units" style="border:none;background:transparent;">' +
            icon('arrowLeft', 16) + '<span>返回單元列表</span>' +
          '</button>' +
          '<a class="back-link" href="https://rightwomlvs.github.io/115hlc4/" style="margin-left:0;">' +
            '<span>返回教材首頁 ↗</span>' +
          '</a>' +
        '</div>' +
        '<div class="login-grid">' +
          '<section class="surface login-card" aria-label="輸入班級與座號">' +
            '<div class="login-unit-row">' +
              '<span class="badge badge-accent">' + escapeHtml(info.code) + '</span>' +
              (info.theme ? '<span class="badge badge-neutral">' + escapeHtml(info.theme) + '</span>' : '') +
            '</div>' +
            '<h1 class="login-title">' + escapeHtml(info.title) + '</h1>' +
            '<p class="login-desc">輸入班級與座號即可開始預習與測驗，系統會自動保存本機進度。</p>' +
            '<form id="login-form" novalidate>' +
              '<div class="form-field">' +
                '<label class="form-label" for="login-class">班級</label>' +
                '<input id="login-class" class="form-input' + (d.errors.className ? ' form-input--error' : '') + '" type="text" placeholder="例：資二忠 / 201" value="' + escapeHtml(d.className) + '" autocomplete="organization" required>' +
                (d.errors.className ? '<p class="form-error">' + escapeHtml(d.errors.className) + '</p>' : '') +
              '</div>' +
              '<div class="form-field">' +
                '<label class="form-label" for="login-seat">座號</label>' +
                '<input id="login-seat" class="form-input' + (d.errors.seatNumber ? ' form-input--error' : '') + '" type="text" inputmode="numeric" placeholder="例：05" value="' + escapeHtml(d.seatNumber) + '" autocomplete="off" required>' +
                (d.errors.seatNumber ? '<p class="form-error">' + escapeHtml(d.errors.seatNumber) + '</p>' : '') +
              '</div>' +
              '<button type="submit" class="btn btn-primary btn-block">' +
                '<span>開始練習</span>' + icon('arrowRight', 16) +
              '</button>' +
            '</form>' +
            (hasSaved
              ? '<div class="form-helper-row"><span>已自動帶入上次身分</span><button type="button" class="link-btn" data-action="clear-profile">切換其他人</button></div>'
              : '') +
          '</section>' +
          '<section id="lb-panel" class="surface lb-card" aria-label="單元金榜前五名">' + renderLeaderboardHtml() + '</section>' +
        '</div>' +
      '</main>';
  }

  function renderDashboard() {
    var info = parseUnitLabel(state.selectedUnit, UNIT_LABELS[state.selectedUnit]);
    var totalScore = totalScoreOf(state.scores);
    var pool = activeDb();
    var mCount = state.mistakes.length;

    var sectionsHtml = CATEGORIES.map(function (cat) {
      var catLevels = LEVELS.filter(function (l) { return l.cat === cat.key; });
      var completedInCat = catLevels.filter(function (l) {
        return state.scores[l.id] && state.scores[l.id].score > 0;
      }).length;
      var cards = catLevels.map(function (l) {
        var eligibleCount = l.type === 'pos-click'
          ? (buildPosClickQuestions(pool, state.db, 1).length > 0 ? Math.min(5, pool.length) : 0)
          : getEligibleItems(l.type, pool).length;
        var isEmpty = state.mistakeMode && eligibleCount === 0;
        var rec = state.scores[l.id] || { score: 0, time: 0 };
        var cls = 'level-card';
        if (state.mistakeMode) cls += isEmpty ? ' level-card--empty' : ' level-card--drill';
        return (
          '<button type="button" class="' + cls + '" data-action="start-level" data-level="' + l.id + '">' +
            '<div>' +
              '<h4 class="level-card__title">' + escapeHtml(l.title) + '</h4>' +
              '<p class="level-card__hint">' + escapeHtml(l.hint) + '</p>' +
            '</div>' +
            '<div class="level-card__footer">' +
              (state.mistakeMode
                ? (isEmpty
                  ? '<span>無適用錯題</span>'
                  : '<span class="level-card__score num">' + eligibleCount + ' 題可練</span>')
                : '<span class="level-card__score num">最高 ' + rec.score + ' 分</span>' +
                  (rec.time > 0 ? '<span class="level-card__time num">' + escapeHtml(formatDuration(rec.time)) + '</span>' : '')) +
            '</div>' +
          '</button>'
        );
      }).join('');

      return (
        '<section class="cat-section">' +
          '<div class="cat-header">' +
            '<h3 class="cat-title">' + escapeHtml(cat.title) + '</h3>' +
            '<span class="cat-count num">已挑戰 ' + completedInCat + ' / ' + catLevels.length + '</span>' +
          '</div>' +
          '<div class="level-grid">' + cards + '</div>' +
        '</section>'
      );
    }).join('');

    appEl.innerHTML =
      '<header class="hub-header">' +
        '<div class="hub-header__inner">' +
          '<div class="hub-header__left">' +
            '<button type="button" class="btn btn-ghost" data-action="back-units" aria-label="換單元">' + icon('arrowLeft', 16) + '<span>換單元</span></button>' +
            '<h2 class="hub-unit-title">' + escapeHtml(info.code) + '</h2>' +
            '<span class="hub-user-chip">' + escapeHtml(state.user.className) + '-' + escapeHtml(state.user.seatNumber) + '</span>' +
          '</div>' +
          '<div class="hub-header__right">' +
            '<button type="button" class="btn btn-secondary sound-btn" data-action="toggle-mute" title="僅靜音提示音效，聽力題發音仍保留" aria-label="' + (state.prefs.soundMuted ? '開啟提示音效' : '靜音提示音效') + '">' +
              icon(state.prefs.soundMuted ? 'volumeX' : 'volume', 17) +
              '<span class="sound-btn__label">' + (state.prefs.soundMuted ? '音效關' : '音效開') + '</span>' +
            '</button>' +
            '<div class="score-readout"><span>總分</span><strong class="num">' + totalScore + '</strong></div>' +
            '<button type="button" class="btn btn-success" data-action="export" ' + (state.exportStatus === 'sending' ? 'disabled' : '') + '>' +
              (state.exportStatus === 'sending' ? '<span class="spinner"></span><span>上傳中</span>' : icon('upload', 16) + '<span>上傳成績</span>') +
            '</button>' +
          '</div>' +
        '</div>' +
      '</header>' +
      '<main class="container fade-in">' +
        '<div class="hub-unit-banner">' +
          (info.theme ? '<span class="badge badge-neutral">' + escapeHtml(info.theme) + '</span>' : '') +
          '<h1 class="hub-unit-banner__title">' + escapeHtml(info.title) + '</h1>' +
        '</div>' +
        '<div class="hub-bento-row">' +
          '<section class="surface action-card" aria-label="本課單字預習表">' +
            '<div>' +
              '<h3 class="action-card__title">' + icon('bookOpen', 18) + '<span>本課單字總表</span></h3>' +
              '<p class="action-card__desc">共 <strong class="num">' + state.db.length + '</strong> 個單字與片語，支援發音、遮罩自測與搜尋。</p>' +
            '</div>' +
            '<div class="action-card__actions">' +
              '<button type="button" class="btn btn-primary" data-action="open-wordlist">' + icon('bookOpen', 16) + '<span>進入預習</span></button>' +
            '</div>' +
          '</section>' +
          '<section class="surface action-card' + (state.mistakeMode ? ' action-card--danger-active' : '') + '" aria-label="專屬錯題特訓">' +
            '<div>' +
              '<h3 class="action-card__title">' + icon('shield', 18) + '<span>專屬錯題特訓</span></h3>' +
              '<p class="action-card__desc">本單元累積 <strong class="num">' + mCount + '</strong> 個待加強單字，答對即自動移出。</p>' +
            '</div>' +
            '<div class="action-card__actions">' +
              '<button type="button" class="btn ' + (state.mistakeMode ? 'btn-danger' : 'btn-danger-soft') + '" data-action="toggle-mistake-mode" ' + (mCount === 0 && !state.mistakeMode ? 'disabled' : '') + '>' +
                (state.mistakeMode ? '關閉特訓模式' : '啟動特訓') +
              '</button>' +
              '<button type="button" class="btn btn-secondary" data-action="clear-mistakes" ' + (mCount === 0 ? 'disabled' : '') + '>' +
                icon('trash', 15) + '<span>清空</span>' +
              '</button>' +
            '</div>' +
          '</section>' +
        '</div>' +
        (state.mistakeMode
          ? '<div class="drill-notice" role="status">' +
              '<span>目前為「錯題特訓模式」，下方僅練習你尚未掌握的 ' + mCount + ' 個單字。</span>' +
              '<button type="button" class="btn btn-secondary" data-action="toggle-mistake-mode">返回全部題庫</button>' +
            '</div>'
          : '') +
        sectionsHtml +
      '</main>';
  }

  function renderWordList() {
    var wl = state.wl;
    var mistakeSet = {};
    state.mistakes.forEach(function (id) { mistakeSet[String(id)] = true; });
    var qText = wl.query.trim().toLowerCase();

    var filtered = state.db.filter(function (item) {
      var isPhrase = getPOS(item.type) === '片語';
      if (wl.filter === 'mistakes' && !mistakeSet[String(item.id)]) return false;
      if (wl.filter === 'words' && isPhrase) return false;
      if (wl.filter === 'phrases' && !isPhrase) return false;
      if (qText) {
        var hay = (item.word + ' ' + item.meaning + ' ' + item.sentence + ' ' + item.sentenceTrans).toLowerCase();
        if (hay.indexOf(qText) === -1) return false;
      }
      return true;
    });

    var listHtml = '';
    if (filtered.length === 0) {
      listHtml =
        '<div class="surface state-box">' +
          '<div class="state-box__title">找不到符合條件的單字</div>' +
          '<p class="state-box__desc">試著清除搜尋字或切換篩選條件。</p>' +
          '<div style="margin-top:14px;"><button type="button" class="btn btn-secondary" data-action="wl-reset">清除篩選條件</button></div>' +
        '</div>';
    } else {
      listHtml = '<div class="wl-list">' + filtered.map(function (item) {
        var isM = Boolean(mistakeSet[String(item.id)]);
        var rev = wl.revealedIds[String(item.id)] || {};
        var showEn = !wl.hideWord || rev.en;
        var showZh = !wl.hideMeaning || rev.zh;
        return (
          '<article class="surface wl-item' + (isM ? ' wl-item--mistake' : '') + '">' +
            '<div class="wl-item__head">' +
              '<div class="wl-word-block">' +
                '<div class="wl-word-row">' +
                  (showEn
                    ? '<span class="wl-word selectable">' + escapeHtml(item.word) + '</span>' +
                      '<span class="badge badge-neutral">' + escapeHtml(item.type) + '</span>' +
                      (item.ipa ? '<span class="wl-ipa ipa-font selectable">' + escapeHtml(item.ipa) + '</span>' : '')
                    : '<button type="button" class="wl-mask-btn" data-action="wl-reveal" data-id="' + item.id + '" data-part="en">' + icon('eye', 14) + '<span>點擊顯示英文</span></button>') +
                '</div>' +
                (showZh
                  ? '<p class="wl-meaning selectable">' + escapeHtml(item.meaning) + '</p>'
                  : '<div style="margin-top:6px;"><button type="button" class="wl-mask-btn" data-action="wl-reveal" data-id="' + item.id + '" data-part="zh">' + icon('eye', 14) + '<span>點擊顯示中文</span></button></div>') +
              '</div>' +
              '<div class="wl-actions">' +
                '<button type="button" class="btn btn-secondary btn-icon" data-action="speak" data-text="' + escapeHtml(item.word) + '" aria-label="朗讀單字 ' + escapeHtml(item.word) + '">' + icon('volume', 18) + '</button>' +
                '<button type="button" class="btn ' + (isM ? 'btn-danger-soft' : 'btn-secondary') + ' btn-icon" data-action="wl-toggle-mistake" data-id="' + item.id + '" title="' + (isM ? '從錯題本移出' : '加入錯題本') + '" aria-label="' + (isM ? '從錯題本移出' : '加入錯題本') + '">' + icon('bookmark', 17) + '</button>' +
              '</div>' +
            '</div>' +
            (item.sentence
              ? '<div class="wl-sentence-row">' +
                  '<div style="min-width:0;">' +
                    '<p class="wl-sentence selectable">' + escapeHtml(item.sentence) + '</p>' +
                    (showZh ? '<p class="wl-sentence-zh selectable">' + escapeHtml(item.sentenceTrans) + '</p>' : '') +
                  '</div>' +
                  '<button type="button" class="btn btn-ghost btn-icon" data-action="speak" data-text="' + escapeHtml(item.sentence) + '" aria-label="朗讀例句">' + icon('volume', 17) + '</button>' +
                '</div>'
              : '') +
          '</article>'
        );
      }).join('') + '</div>';
    }

    appEl.innerHTML =
      '<header class="wl-toolbar">' +
        '<div class="wl-toolbar__inner">' +
          '<div class="wl-toolbar__top">' +
            '<div class="hub-header__left">' +
              '<button type="button" class="btn btn-ghost" data-action="open-dashboard">' + icon('arrowLeft', 16) + '<span>返回大廳</span></button>' +
              '<h1 class="hub-unit-title">' + escapeHtml(state.selectedUnit) + ' 單字總表</h1>' +
            '</div>' +
            '<span class="badge badge-neutral num">顯示 ' + filtered.length + ' / ' + state.db.length + ' 筆</span>' +
          '</div>' +
          '<div class="wl-controls">' +
            '<input id="wl-search-input" class="wl-search" type="search" placeholder="搜尋英文、中文或例句…" value="' + escapeHtml(wl.query) + '" aria-label="搜尋單字">' +
            '<div class="pill-group" role="group" aria-label="篩選類別">' +
              '<button type="button" class="pill-btn' + (wl.filter === 'all' ? ' is-active' : '') + '" data-action="wl-filter" data-val="all">全部</button>' +
              '<button type="button" class="pill-btn' + (wl.filter === 'mistakes' ? ' is-active' : '') + '" data-action="wl-filter" data-val="mistakes">只看錯題 (' + state.mistakes.length + ')</button>' +
              '<button type="button" class="pill-btn' + (wl.filter === 'words' ? ' is-active' : '') + '" data-action="wl-filter" data-val="words">單字</button>' +
              '<button type="button" class="pill-btn' + (wl.filter === 'phrases' ? ' is-active' : '') + '" data-action="wl-filter" data-val="phrases">片語</button>' +
            '</div>' +
            '<div class="pill-group" role="group" aria-label="遮罩自測">' +
              '<button type="button" class="pill-btn pill-btn--accent' + (wl.hideMeaning ? ' is-active' : '') + '" data-action="wl-toggle-mask" data-mask="zh">' + icon(wl.hideMeaning ? 'eyeOff' : 'eye', 14) + '<span>隱藏中文</span></button>' +
              '<button type="button" class="pill-btn pill-btn--accent' + (wl.hideWord ? ' is-active' : '') + '" data-action="wl-toggle-mask" data-mask="en">' + icon(wl.hideWord ? 'eyeOff' : 'eye', 14) + '<span>隱藏英文</span></button>' +
            '</div>' +
          '</div>' +
        '</div>' +
      '</header>' +
      '<main class="container fade-in" id="wl-results">' + listHtml + '</main>';
  }

  function renderGameOptions(labelFn, stacked) {
    var g = state.game;
    var q = g.qList[g.idx];
    var type = g.level.type;
    var locked = g.phase !== 'question';
    return (
      '<div class="options-grid' + (stacked ? ' options-grid--stack' : '') + '">' +
      g.currentOptions.map(function (opt) {
        var isObj = typeof opt === 'object' && opt !== null;
        var val = isObj ? String(opt.id) : String(opt);
        var isCorrectOpt = (type === 'pos-select' || type === 'pos-context')
          ? (val === getPOS(q.type))
          : (val === String(q.id));
        var cls = 'option-btn' + (stacked ? ' option-btn--left' : '');
        if (locked) {
          if (isCorrectOpt) cls += ' is-correct';
          else if (g.selectedOption === val) cls += ' is-wrong';
        }
        return '<button type="button" class="' + cls + '" data-action="quiz-option" data-val="' + escapeHtml(val) + '" ' + (locked ? 'disabled' : '') + '>' + escapeHtml(labelFn ? labelFn(opt) : val) + '</button>';
      }).join('') +
      '</div>'
    );
  }

  function renderFeedbackPanel() {
    var g = state.game;
    if (g.phase === 'question') return '';
    var q = g.qList[g.idx];
    var isPosClick = g.level.type === 'pos-click';
    var readText = isPosClick ? '' : (['context', 'cloze', 'sentence', 'pos-context'].indexOf(g.level.type) !== -1 ? (q.sentence || q.word) : q.word);

    if (g.phase === 'feedback-correct') {
      return (
        '<div class="feedback-banner feedback-banner--correct" role="status">' +
          '<div class="feedback-banner__head">' + icon('checkCircle', 20) + '<span>答對了！＋' + (isPosClick ? 20 : 10) + ' 分</span></div>' +
        '</div>'
      );
    }

    // phase === 'review'
    return (
      '<div class="feedback-banner feedback-banner--wrong" role="alert">' +
        '<div class="feedback-banner__head">' + icon('xCircle', 20) + '<span>答錯了，先看一下解析</span></div>' +
        '<div class="review-body">' +
          (g.userAnswerText
            ? '<div class="review-row"><span class="review-label">你的作答</span><span class="review-user-wrong">' + escapeHtml(g.userAnswerText) + '</span></div>'
            : '') +
          '<div class="review-row"><span class="review-label">正確答案</span><span class="review-answer selectable">' + escapeHtml(g.correctAnswerText) + '</span>' +
            (g.baseWordHint ? '<span class="badge badge-neutral">原型：' + escapeHtml(g.baseWordHint) + '</span>' : '') +
          '</div>' +
          (!isPosClick
            ? '<div class="review-row"><span class="review-label">詞性／釋義</span><span class="selectable">' + escapeHtml(q.type) + '・' + escapeHtml(q.meaning) + '</span></div>' +
              (q.sentence
                ? '<div><p class="review-sentence selectable">' + escapeHtml(q.sentence) + '</p><p class="review-sentence-zh selectable">' + escapeHtml(q.sentenceTrans) + '</p></div>'
                : '')
            : '') +
        '</div>' +
        '<div class="review-actions">' +
          (readText ? '<button type="button" class="btn btn-secondary" data-action="speak" data-text="' + escapeHtml(readText) + '">' + icon('volume', 16) + '<span>重聽發音</span></button>' : '') +
          '<button type="button" class="btn btn-primary" data-action="quiz-next"><span>' + (g.idx < g.qList.length - 1 ? '下一題' : '查看結算') + '</span>' + icon('arrowRight', 16) + '</button>' +
        '</div>' +
      '</div>'
    );
  }

  function renderGameBody() {
    var g = state.game;
    var q = g.qList[g.idx];
    var type = g.level.type;
    var locked = g.phase !== 'question';

    if (type === 'pos-select') {
      return '<p class="quiz-prompt-label">請選出正確的詞性</p>' +
        '<h2 class="quiz-word-hero selectable">' + escapeHtml(q.word) + '</h2>' +
        '<p class="quiz-meaning-cue">' + escapeHtml(q.meaning) + '</p>' +
        renderGameOptions(null, false);
    }

    if (type === 'pos-context') {
      var masked = g.clozeInfo ? g.clozeInfo.masked : q.sentence;
      var failed = g.clozeInfo && !g.clozeInfo.ok;
      return '<p class="quiz-prompt-label">依句意判斷空格處應填入何種詞性</p>' +
        '<div class="quiz-sentence-box selectable">' + escapeHtml(masked) + '</div>' +
        (failed ? '<p class="quiz-prompt-label" style="color:var(--status-danger)">目標單字：' + escapeHtml(q.word) + '</p>' : '') +
        renderGameOptions(null, false);
    }

    if (type === 'pos-click') {
      var res = g.posBoardResult;
      return '<p class="quiz-prompt-label">詞性大風吹・已選 <strong class="num">' + g.selectedPosIds.length + '</strong> 項</p>' +
        '<h2 class="quiz-word-hero" style="font-size:clamp(1.35rem,4vw,1.75rem);margin-bottom:20px;">請找出所有的 <span style="color:var(--accent-primary)">' + escapeHtml(q.target) + '</span></h2>' +
        '<div class="pos-click-grid">' +
          q.items.map(function (item) {
            var idStr = String(item.id);
            var sel = g.selectedPosIds.indexOf(idStr) !== -1;
            var cls = 'pos-tile';
            if (res) {
              var shouldPick = res.correctIds.indexOf(idStr) !== -1;
              if (shouldPick && sel) cls += ' is-correct-pick';
              else if (shouldPick && !sel) cls += ' is-missed';
              else if (!shouldPick && sel) cls += ' is-wrong-pick';
            } else if (sel) {
              cls += ' is-selected';
            }
            return '<button type="button" class="' + cls + '" data-action="pos-toggle" data-id="' + escapeHtml(idStr) + '" ' + (locked ? 'disabled' : '') + '>' + escapeHtml(item.word) + '</button>';
          }).join('') +
        '</div>' +
        '<button type="button" class="btn btn-primary btn-block" data-action="pos-submit" ' + (locked ? 'disabled' : '') + '>確認送出</button>';
    }

    if (type === 'audio-only') {
      return '<p class="quiz-prompt-label">聽發音，選出正確的單字或片語</p>' +
        '<div class="quiz-audio-wrap">' +
          '<button type="button" class="audio-btn" data-action="speak" data-text="' + escapeHtml(q.word) + '" aria-label="播放發音">' + icon('volume', 32) + '</button>' +
          '<span class="audio-caption">點擊重聽發音</span>' +
        '</div>' +
        renderGameOptions(function (o) { return o.word; }, false);
    }

    if (type === 'audio-word') {
      return '<p class="quiz-prompt-label">對照 KK 音標與發音，選出正確單字</p>' +
        '<div style="text-align:center;">' +
          '<div class="quiz-ipa-box ipa-font selectable">' + escapeHtml(q.ipa) + '</div>' +
        '</div>' +
        '<div class="quiz-audio-wrap">' +
          '<button type="button" class="audio-btn audio-btn--sm" data-action="speak" data-text="' + escapeHtml(q.word) + '" aria-label="播放發音">' + icon('volume', 26) + '</button>' +
          '<span class="audio-caption">點擊重聽發音</span>' +
        '</div>' +
        renderGameOptions(function (o) { return o.word; }, false);
    }

    if (type === 'audio-def') {
      return '<p class="quiz-prompt-label">聽發音，選出對應的英文釋義</p>' +
        '<div class="quiz-audio-wrap">' +
          '<button type="button" class="audio-btn audio-btn--sm" data-action="speak" data-text="' + escapeHtml(q.word) + '" aria-label="播放發音">' + icon('volume', 26) + '</button>' +
          '<span class="audio-caption">點擊重聽發音</span>' +
        '</div>' +
        renderGameOptions(function (o) { return o.def; }, true);
    }

    if (type === 'en-ch') {
      return '<p class="quiz-prompt-label">選出最適合的中文釋義</p>' +
        '<h2 class="quiz-word-hero selectable" style="margin-bottom:24px;">' + escapeHtml(q.word) + '</h2>' +
        renderGameOptions(function (o) { return o.meaning; }, true);
    }

    if (type === 'ch-en') {
      return '<p class="quiz-prompt-label">選出對應的英文單字或片語</p>' +
        '<h2 class="quiz-word-hero" style="font-size:clamp(1.45rem,4.5vw,2rem);margin-bottom:24px;">' + escapeHtml(q.meaning) + '</h2>' +
        renderGameOptions(function (o) { return o.word; }, true);
    }

    if (type === 'spelling') {
      return '<p class="quiz-prompt-label">聽發音，拼出完整單字或片語</p>' +
        '<div class="quiz-audio-wrap">' +
          '<button type="button" class="audio-btn" data-action="speak" data-text="' + escapeHtml(q.word) + '" aria-label="播放發音">' + icon('volume', 32) + '</button>' +
          '<span class="audio-caption">點擊重聽發音</span>' +
        '</div>' +
        '<form id="quiz-text-form" novalidate>' +
          '<input id="quiz-text-input" class="spell-input" type="text" value="' + escapeHtml(g.input) + '" placeholder="輸入英文拼字" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done" ' + (locked ? 'disabled' : '') + '>' +
          '<div class="quiz-submit-row">' +
            '<button type="submit" class="btn btn-primary" style="min-width:168px;" ' + (locked ? 'disabled' : '') + '>確認答案</button>' +
          '</div>' +
        '</form>';
    }

    if (type === 'context') {
      var cMasked = g.clozeInfo ? g.clozeInfo.masked : q.sentence;
      return '<p class="quiz-prompt-label">依上下文選出最適合填入空格的詞</p>' +
        '<div class="quiz-sentence-box selectable">' + escapeHtml(cMasked) + '</div>' +
        renderGameOptions(function (o) { return o.word; }, false);
    }

    if (type === 'cloze') {
      var rawMasked = g.clozeInfo ? g.clozeInfo.masked : q.sentence;
      var parts = rawMasked.split('___CLZ___');
      var sentenceHtml = '';
      if (parts.length >= 2) {
        sentenceHtml = escapeHtml(parts[0]) +
          '<input id="quiz-text-input" class="cloze-inline-input" type="text" value="' + escapeHtml(g.input) + '" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done" aria-label="填入單字或片語" ' + (locked ? 'disabled' : '') + '>' +
          escapeHtml(parts.slice(1).join('___CLZ___'));
      } else {
        sentenceHtml = escapeHtml(q.sentence) +
          '<div style="margin-top:14px;"><input id="quiz-text-input" class="cloze-inline-input" style="width:min(240px,80%);" type="text" value="' + escapeHtml(g.input) + '" autocomplete="off" autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="done" ' + (locked ? 'disabled' : '') + '></div>';
      }
      return '<p class="quiz-prompt-label">依中文提示填入正確英文（原型或變化形皆可）</p>' +
        '<p class="quiz-meaning-cue">' + escapeHtml(q.sentenceTrans) + '</p>' +
        '<form id="quiz-text-form" novalidate>' +
          '<div class="cloze-sentence">' + sentenceHtml + '</div>' +
          '<div class="quiz-submit-row">' +
            '<button type="submit" class="btn btn-primary" style="min-width:168px;" ' + (locked ? 'disabled' : '') + '>確認答案</button>' +
          '</div>' +
        '</form>';
    }

    if (type === 'sentence') {
      return '<p class="quiz-prompt-label">依中文提示點擊詞塊還原句子</p>' +
        '<p class="quiz-meaning-cue">' + escapeHtml(q.sentenceTrans) + '</p>' +
        '<div class="tile-zone">' +
          (g.userChunks.length
            ? g.userChunks.map(function (c, i) {
              return '<button type="button" class="tile-btn tile-btn--placed" data-action="chunk-remove" data-idx="' + i + '" ' + (locked ? 'disabled' : '') + '>' + escapeHtml(c) + '</button>';
            }).join('')
            : '<span class="tile-zone__placeholder">點選下方詞塊排列句子</span>') +
        '</div>' +
        '<div class="tile-bank">' +
          g.scrambleChunks.map(function (c, i) {
            return '<button type="button" class="tile-btn" data-action="chunk-add" data-idx="' + i + '" ' + (locked ? 'disabled' : '') + '>' + escapeHtml(c) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="quiz-submit-row">' +
          '<button type="button" class="btn btn-secondary" data-action="chunk-reset" ' + (locked || g.userChunks.length === 0 ? 'disabled' : '') + '>' + icon('rotateCcw', 15) + '<span>重設</span></button>' +
          '<button type="button" class="btn btn-primary" style="min-width:168px;" data-action="sentence-submit" ' + (locked || g.scrambleChunks.length > 0 ? 'disabled' : '') + '>確認答案</button>' +
        '</div>';
    }

    if (type === 'syllable') {
      var sylBtns = [1, 2, 3, 4, 5, 6].map(function (num) {
        return '<button type="button" class="syl-btn num' + (g.sylCount === num ? ' is-selected' : '') + '" data-action="syl-count" data-val="' + num + '" ' + (locked ? 'disabled' : '') + '>' + num + '</button>';
      }).join('');
      var stressBtns = [1, 2, 3, 4, 5, 6].map(function (num) {
        var impossible = Boolean(g.sylCount && num > g.sylCount);
        return '<button type="button" class="syl-btn num' + (g.stressIdx === num ? ' is-selected' : '') + '" data-action="syl-stress" data-val="' + num + '" ' + (locked || impossible ? 'disabled' : '') + '>' + num + '</button>';
      }).join('');
      return '<p class="quiz-prompt-label">聽發音並對照音標，判斷音節數與主重音位置</p>' +
        '<div style="text-align:center;">' +
          '<div class="quiz-ipa-box ipa-font selectable">' + escapeHtml(q.ipa) + '</div>' +
        '</div>' +
        '<div class="quiz-audio-wrap">' +
          '<button type="button" class="audio-btn audio-btn--sm" data-action="speak" data-text="' + escapeHtml(q.word) + '" aria-label="播放發音">' + icon('volume', 26) + '</button>' +
          '<span class="audio-caption">點擊重聽發音</span>' +
        '</div>' +
        '<div class="syl-group">' +
          '<p class="syl-label">1. 這個單字有幾個音節？</p>' +
          '<div class="syl-num-grid">' + sylBtns + '</div>' +
        '</div>' +
        '<div class="syl-group">' +
          '<p class="syl-label">2. 主重音在第幾個音節？</p>' +
          '<div class="syl-num-grid">' + stressBtns + '</div>' +
        '</div>' +
        '<button type="button" class="btn btn-primary btn-block" data-action="syl-submit" ' + (locked || !g.sylCount || !g.stressIdx ? 'disabled' : '') + '>確認答案</button>';
    }

    if (type === 'anagram') {
      var letters = g.input.split('');
      return '<p class="quiz-prompt-label">依中文釋義重組字母</p>' +
        '<p class="quiz-meaning-cue">' + escapeHtml(q.meaning) + '</p>' +
        '<div class="tile-zone">' +
          (letters.length
            ? letters.map(function (ch, i) {
              return '<button type="button" class="tile-btn tile-btn--placed tile-btn--letter" data-action="ana-remove" data-idx="' + i + '" ' + (locked ? 'disabled' : '') + '>' + escapeHtml(ch) + '</button>';
            }).join('')
            : '<span class="tile-zone__placeholder">點選下方字母拼出單字</span>') +
        '</div>' +
        '<div class="tile-bank">' +
          g.anagramBank.map(function (ch, i) {
            return '<button type="button" class="tile-btn tile-btn--letter" data-action="ana-add" data-idx="' + i + '" ' + (locked ? 'disabled' : '') + '>' + escapeHtml(ch) + '</button>';
          }).join('') +
        '</div>' +
        '<div class="quiz-submit-row">' +
          '<button type="button" class="btn btn-secondary" data-action="ana-backspace" ' + (locked || !letters.length ? 'disabled' : '') + '>' + icon('deleteKey', 15) + '<span>退格</span></button>' +
          '<button type="button" class="btn btn-secondary" data-action="ana-reset" ' + (locked || !letters.length ? 'disabled' : '') + '>' + icon('rotateCcw', 15) + '<span>重設</span></button>' +
          '<button type="button" class="btn btn-primary" style="min-width:140px;" data-action="ana-submit" ' + (locked || !letters.length ? 'disabled' : '') + '>確認答案</button>' +
        '</div>';
    }

    return '';
  }

  function renderGame() {
    var g = state.game;
    if (!g) return;
    var pct = g.qList.length ? Math.round((g.idx / g.qList.length) * 100) : 0;

    appEl.innerHTML =
      '<div class="quiz-shell">' +
        '<header class="quiz-header">' +
          '<div class="quiz-header__inner">' +
            '<div class="quiz-header__row">' +
              '<button type="button" class="btn btn-ghost" data-action="exit-quiz" aria-label="退出測驗">' + icon('x', 18) + '<span>退出</span></button>' +
              '<button type="button" class="pause-toggle' + (state.prefs.pauseOnWrong ? ' is-on' : '') + '" data-action="toggle-pause-wrong" aria-pressed="' + state.prefs.pauseOnWrong + '">' +
                icon(state.prefs.pauseOnWrong ? 'check' : 'clock', 14) +
                '<span>答錯暫停</span>' +
              '</button>' +
              '<div class="quiz-meta num">' +
                '<span>' + icon('clock', 15) + ' <span id="quiz-timer-val">' + escapeHtml(formatTime(g.elapsed)) + '</span></span>' +
                '<span class="quiz-meta__score">' + g.score + ' 分</span>' +
              '</div>' +
            '</div>' +
            '<div class="quiz-progress-row">' +
              '<div class="progress-track"><div class="progress-fill' + (g.isDrill ? ' progress-fill--drill' : '') + '" style="width:' + pct + '%"></div></div>' +
              '<span class="progress-text num">第 ' + (g.idx + 1) + ' / ' + g.qList.length + ' 題</span>' +
            '</div>' +
          '</div>' +
        '</header>' +
        '<main class="quiz-main">' +
          '<section class="surface quiz-card fade-in">' +
            renderGameBody() +
            renderFeedbackPanel() +
          '</section>' +
        '</main>' +
      '</div>';
  }

  function renderSummary() {
    var s = state.summary;
    if (!s) {
      state.view = 'dashboard';
      renderDashboard();
      return;
    }
    var acc = s.answeredCount > 0 ? Math.round((s.correctCount / s.answeredCount) * 100) : 0;

    appEl.innerHTML =
      '<main class="container container--narrow fade-in" style="padding-top:32px;">' +
        '<section class="surface summary-hero">' +
          '<span class="badge ' + (s.isNewRecord ? 'badge-warning' : 'badge-accent') + '">' +
            (s.isNewRecord ? icon('trophy', 14) + ' 刷新本關最高分' : escapeHtml(s.level.title)) +
          '</span>' +
          '<div class="summary-score num">' + s.score + ' 分</div>' +
          '<p class="login-desc" style="margin:0;">已完成 ' + s.answeredCount + ' / ' + s.totalQuestions + ' 題（本機進度已自動保存）</p>' +
        '</section>' +
        '<div class="summary-metrics">' +
          '<div class="surface metric-card"><div class="metric-card__label">答對題數</div><div class="metric-card__value num">' + s.correctCount + ' / ' + s.answeredCount + '</div></div>' +
          '<div class="surface metric-card"><div class="metric-card__label">正確率</div><div class="metric-card__value num">' + acc + '%</div></div>' +
          '<div class="surface metric-card"><div class="metric-card__label">花費時間</div><div class="metric-card__value num">' + escapeHtml(formatDuration(s.elapsed)) + '</div></div>' +
        '</div>' +
        (s.missedWords.length > 0
          ? '<section class="surface summary-list-card">' +
              '<h3 class="summary-list-title" style="color:var(--status-danger)">' + icon('alert', 18) + '<span>本輪待加強單字（' + s.missedWords.length + '）</span></h3>' +
              '<div class="summary-list">' +
                s.missedWords.map(function (w) {
                  return '<div class="summary-item">' +
                    '<div><div class="summary-item__word selectable">' + escapeHtml(w.word) + '</div><div class="summary-item__meaning">' + escapeHtml(w.meaning) + '</div></div>' +
                    '<button type="button" class="btn btn-secondary btn-icon" data-action="speak" data-text="' + escapeHtml(w.word) + '" aria-label="朗讀 ' + escapeHtml(w.word) + '">' + icon('volume', 17) + '</button>' +
                  '</div>';
                }).join('') +
              '</div>' +
            '</section>'
          : '') +
        (s.correctedWords.length > 0
          ? '<section class="surface summary-list-card">' +
              '<h3 class="summary-list-title" style="color:var(--status-success)">' + icon('checkCircle', 18) + '<span>已從錯題本移出（' + s.correctedWords.length + '）</span></h3>' +
              '<div class="summary-list">' +
                s.correctedWords.map(function (w) {
                  return '<div class="summary-item">' +
                    '<div><div class="summary-item__word">' + escapeHtml(w.word) + '</div><div class="summary-item__meaning">' + escapeHtml(w.meaning) + '</div></div>' +
                    '<span class="badge badge-success">已掌握</span>' +
                  '</div>';
                }).join('') +
              '</div>' +
            '</section>'
          : '') +
        '<div class="summary-actions">' +
          (s.missedWords.length > 0
            ? '<button type="button" class="btn btn-danger" data-action="summary-drill">' + icon('shield', 16) + '<span>特訓本輪錯題</span></button>'
            : '') +
          '<button type="button" class="btn btn-secondary" data-action="summary-retry">' + icon('rotateCcw', 16) + '<span>再挑戰一次</span></button>' +
          '<button type="button" class="btn btn-primary" data-action="open-dashboard">返回關卡大廳</button>' +
        '</div>' +
      '</main>';
  }

  // ------------------------------------------------------------------------
  // 12. 事件委派
  // ------------------------------------------------------------------------
  appEl.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-action]');
    if (!btn || btn.disabled) return;
    var action = btn.getAttribute('data-action');

    switch (action) {
      case 'select-unit':
        selectUnit(btn.getAttribute('data-unit'));
        break;
      case 'back-units':
        goBackToUnits();
        break;
      case 'clear-profile':
        state.user = { className: '', seatNumber: '' };
        state.loginDraft = { className: '', seatNumber: '', errors: { className: '', seatNumber: '' } };
        saveLocalJSON(PROFILE_KEY, state.user);
        render();
        break;
      case 'refresh-lb':
        loadLeaderboard(state.selectedUnit);
        break;
      case 'toggle-mute':
        toggleMute();
        break;
      case 'export':
        handleExport();
        break;
      case 'open-wordlist':
        state.view = 'wordlist';
        render();
        global.scrollTo(0, 0);
        break;
      case 'open-dashboard':
        clearQuizTimers();
        state.game = null;
        state.view = 'dashboard';
        render();
        global.scrollTo(0, 0);
        break;
      case 'toggle-mistake-mode':
        toggleMistakeMode();
        break;
      case 'clear-mistakes':
        requestClearMistakes();
        break;
      case 'start-level':
        startLevel(btn.getAttribute('data-level'));
        break;
      case 'speak':
        TTS.speak(btn.getAttribute('data-text') || '');
        break;
      // Wordlist actions
      case 'wl-filter':
        state.wl.filter = btn.getAttribute('data-val') || 'all';
        renderWordList();
        break;
      case 'wl-toggle-mask':
        var maskKey = btn.getAttribute('data-mask');
        if (maskKey === 'zh') state.wl.hideMeaning = !state.wl.hideMeaning;
        if (maskKey === 'en') state.wl.hideWord = !state.wl.hideWord;
        state.wl.revealedIds = {};
        renderWordList();
        break;
      case 'wl-reveal':
        var rid = btn.getAttribute('data-id');
        var part = btn.getAttribute('data-part');
        if (!state.wl.revealedIds[rid]) state.wl.revealedIds[rid] = {};
        state.wl.revealedIds[rid][part] = true;
        renderWordList();
        break;
      case 'wl-reset':
        state.wl.query = '';
        state.wl.filter = 'all';
        renderWordList();
        break;
      case 'wl-toggle-mistake':
        toggleWordMistake(btn.getAttribute('data-id'));
        break;
      // Quiz actions
      case 'exit-quiz':
        requestExitQuiz();
        break;
      case 'toggle-pause-wrong':
        state.prefs.pauseOnWrong = !state.prefs.pauseOnWrong;
        persistPrefs();
        btn.classList.toggle('is-on', state.prefs.pauseOnWrong);
        btn.setAttribute('aria-pressed', String(state.prefs.pauseOnWrong));
        btn.innerHTML = icon(state.prefs.pauseOnWrong ? 'check' : 'clock', 14) + '<span>答錯暫停</span>';
        showToast(state.prefs.pauseOnWrong ? '已開啟：答錯時暫停顯示解析' : '已關閉：答錯後自動換題', 'info');
        break;
      case 'quiz-option':
        handleOptionSubmit(btn.getAttribute('data-val'));
        break;
      case 'quiz-next':
        advanceQuestion();
        break;
      case 'pos-toggle':
        if (state.game && state.game.phase === 'question') {
          var pid = btn.getAttribute('data-id');
          var posIdx = state.game.selectedPosIds.indexOf(pid);
          if (posIdx === -1) state.game.selectedPosIds.push(pid);
          else state.game.selectedPosIds.splice(posIdx, 1);
          renderGame();
        }
        break;
      case 'pos-submit':
        handlePosClickSubmit();
        break;
      case 'chunk-add':
        if (state.game && state.game.phase === 'question') {
          var cAddIdx = Number(btn.getAttribute('data-idx'));
          var chunk = state.game.scrambleChunks.splice(cAddIdx, 1)[0];
          if (chunk != null) state.game.userChunks.push(chunk);
          renderGame();
        }
        break;
      case 'chunk-remove':
        if (state.game && state.game.phase === 'question') {
          var cRemIdx = Number(btn.getAttribute('data-idx'));
          var backChunk = state.game.userChunks.splice(cRemIdx, 1)[0];
          if (backChunk != null) state.game.scrambleChunks.push(backChunk);
          renderGame();
        }
        break;
      case 'chunk-reset':
        if (state.game && state.game.phase === 'question') {
          state.game.scrambleChunks = shuffle(state.game.scrambleChunks.concat(state.game.userChunks));
          state.game.userChunks = [];
          renderGame();
        }
        break;
      case 'sentence-submit':
        handleSentenceSubmit();
        break;
      case 'syl-count':
        if (state.game && state.game.phase === 'question') {
          var sc = Number(btn.getAttribute('data-val'));
          state.game.sylCount = sc;
          if (state.game.stressIdx && state.game.stressIdx > sc) state.game.stressIdx = null;
          renderGame();
        }
        break;
      case 'syl-stress':
        if (state.game && state.game.phase === 'question') {
          state.game.stressIdx = Number(btn.getAttribute('data-val'));
          renderGame();
        }
        break;
      case 'syl-submit':
        handleSyllableSubmit();
        break;
      case 'ana-add':
        if (state.game && state.game.phase === 'question') {
          var aIdx = Number(btn.getAttribute('data-idx'));
          var ch = state.game.anagramBank.splice(aIdx, 1)[0];
          if (ch != null) state.game.input += ch;
          renderGame();
        }
        break;
      case 'ana-remove':
        if (state.game && state.game.phase === 'question') {
          var rIdx = Number(btn.getAttribute('data-idx'));
          var arr = state.game.input.split('');
          var remCh = arr.splice(rIdx, 1)[0];
          state.game.input = arr.join('');
          if (remCh != null) state.game.anagramBank.push(remCh);
          renderGame();
        }
        break;
      case 'ana-backspace':
        if (state.game && state.game.phase === 'question' && state.game.input.length > 0) {
          var lastCh = state.game.input.slice(-1);
          state.game.input = state.game.input.slice(0, -1);
          state.game.anagramBank.push(lastCh);
          renderGame();
        }
        break;
      case 'ana-reset':
        if (state.game && state.game.phase === 'question') {
          state.game.anagramBank = shuffle(state.game.anagramBank.concat(state.game.input.split('')));
          state.game.input = '';
          renderGame();
        }
        break;
      case 'ana-submit':
        handleAnagramSubmit();
        break;
      // Summary actions
      case 'summary-drill':
        if (state.summary && state.summary.missedWords.length > 0) {
          var targetLvl = state.summary.level.id;
          var drillWords = state.summary.missedWords.slice();
          startLevel(targetLvl, drillWords);
        }
        break;
      case 'summary-retry':
        if (state.summary) {
          startLevel(state.summary.level.id, state.summary.drillPool);
        }
        break;
      default:
        break;
    }
  });

  appEl.addEventListener('submit', function (e) {
    if (e.target.id === 'login-form') {
      e.preventDefault();
      submitLogin();
    } else if (e.target.id === 'quiz-text-form') {
      e.preventDefault();
      handleSpellingOrClozeSubmit();
    }
  });

  appEl.addEventListener('input', function (e) {
    if (e.target.id === 'login-class') {
      state.loginDraft.className = e.target.value;
      if (state.loginDraft.errors.className) {
        state.loginDraft.errors.className = '';
        e.target.classList.remove('form-input--error');
      }
    } else if (e.target.id === 'login-seat') {
      state.loginDraft.seatNumber = e.target.value;
      if (state.loginDraft.errors.seatNumber) {
        state.loginDraft.errors.seatNumber = '';
        e.target.classList.remove('form-input--error');
      }
    } else if (e.target.id === 'quiz-text-input' && state.game) {
      state.game.input = e.target.value;
    } else if (e.target.id === 'wl-search-input') {
      state.wl.query = e.target.value;
      // 保留搜尋框焦點，僅局部重繪清單區域
      var pos = e.target.selectionStart;
      renderWordList();
      var nextInput = document.getElementById('wl-search-input');
      if (nextInput) {
        nextInput.focus();
        try { nextInput.setSelectionRange(pos, pos); } catch (err) {}
      }
    }
  });

  // 啟動
  if (ALL_UNITS.length === 0) {
    appEl.innerHTML = '<main class="container container--narrow" style="padding-top:64px;"><div class="surface state-box">' +
      icon('alert', 28) +
      '<div class="state-box__title">找不到單字資料庫</div>' +
      '<p class="state-box__desc">請確認 vocab-data.js 是否與 index.html 位於同一資料夾。</p>' +
    '</div></main>';
  } else {
    render();
  }
})(typeof window !== 'undefined' ? window : null);
