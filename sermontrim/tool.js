'use strict';

(function (root) {
  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  const MIN_CUE_MS = 50;
  const MIN_CHAPTER_GAP_MS = 10000;
  const SHARE_URL = 'https://roughtrim.com/sermontrim/';

  const BIBLE_BOOKS = [
    'Genesis', 'Exodus', 'Leviticus', 'Numbers', 'Deuteronomy', 'Joshua', 'Judges', 'Ruth',
    '1 Samuel', '2 Samuel', '1 Kings', '2 Kings', '1 Chronicles', '2 Chronicles', 'Ezra',
    'Nehemiah', 'Esther', 'Job', 'Psalm', 'Psalms', 'Proverbs', 'Ecclesiastes',
    'Song of Solomon', 'Song of Songs',
    'Isaiah', 'Jeremiah', 'Lamentations', 'Ezekiel', 'Daniel', 'Hosea', 'Joel', 'Amos',
    'Obadiah', 'Jonah', 'Micah', 'Nahum', 'Habakkuk', 'Zephaniah', 'Haggai', 'Zechariah', 'Malachi',
    'Matthew', 'Mark', 'Luke', 'John', 'Acts', 'Romans', '1 Corinthians', '2 Corinthians',
    'Galatians', 'Ephesians', 'Philippians', 'Colossians', '1 Thessalonians', '2 Thessalonians',
    '1 Timothy', '2 Timothy', 'Titus', 'Philemon', 'Hebrews', 'James', '1 Peter', '2 Peter',
    '1 John', '2 John', '3 John', 'Jude', 'Revelation'
  ];

  const BOOK_MAP = new Map(BIBLE_BOOKS.map(b => [b.toLowerCase(), b]));

  const BOOK_ALT = [...BIBLE_BOOKS]
    .sort((a, b) => b.length - a.length)
    .map(b => b.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'))
    .join('|');

  const MISSPELLINGS = [
    [/\brevelations\b/gi, 'Revelation'],
    [/\bsalms\b/gi, 'Psalms'],
    [/\b(?:fillipians|phillipians|phelippians)\b/gi, 'Philippians'],
    [/\bcorintians\b/gi, 'Corinthians'],
    [/\bgalations\b/gi, 'Galatians'],
    [/\bcolosians\b/gi, 'Colossians'],
    [/\bthesalonians\b/gi, 'Thessalonians'],
    [/\bdeutoronomy\b/gi, 'Deuteronomy'],
    [/\bhabakuk\b/gi, 'Habakkuk']
  ];

  const ORDINAL_RULES = [
    [/\b(?:first|1st)\s+(Samuel|Kings|Chronicles|Corinthians|Thessalonians|Timothy|Peter|John)\b/gi, '1 $1'],
    [/\b(?:second|2nd)\s+(Samuel|Kings|Chronicles|Corinthians|Thessalonians|Timothy|Peter|John)\b/gi, '2 $1'],
    [/\b(?:third|3rd)\s+(John)\b/gi, '3 $1']
  ];

  const SCRIPTURE_NORM_RULES = [
    [new RegExp(`\\b(${BOOK_ALT})\\s+chapter\\s+(\\d{1,3})\\s*,?\\s*verses?\\s+(\\d{1,3})\\s*(?:to|through|-)\\s*(\\d{1,3})\\b`, 'gi'), (_, bk, ch, v1, v2) => `${canonicalBook(bk)} ${ch}:${v1}-${v2}`],
    [new RegExp(`\\b(${BOOK_ALT})\\s+chapter\\s+(\\d{1,3})\\s*,?\\s*verses?\\s+(\\d{1,3})\\b`, 'gi'), (_, bk, ch, v1) => `${canonicalBook(bk)} ${ch}:${v1}`],
    [new RegExp(`\\b(${BOOK_ALT})\\s+(\\d{1,3})\\s*,?\\s*verses?\\s+(\\d{1,3})\\s*(?:to|through|-)\\s*(\\d{1,3})\\b`, 'gi'), (_, bk, ch, v1, v2) => `${canonicalBook(bk)} ${ch}:${v1}-${v2}`],
    [new RegExp(`\\b(${BOOK_ALT})\\s+(\\d{1,3})\\s*,?\\s*verses?\\s+(\\d{1,3})\\b`, 'gi'), (_, bk, ch, v1) => `${canonicalBook(bk)} ${ch}:${v1}`],
    [new RegExp(`\\b(${BOOK_ALT})\\s+(\\d{1,3})(?:\\s*\\.\\s*|\\s*,\\s*|\\s+)(\\d{1,3})\\b`, 'gi'), (_, bk, ch, v1) => `${canonicalBook(bk)} ${ch}:${v1}`]
  ];

  const SCRIPTURE_REF_RX = new RegExp(`\\b(${BOOK_ALT})\\s+(\\d{1,3}:\\d{1,3}(?:-\\d{1,3})?)\\b`, 'gi');

  function canonicalBook(raw) {
    return BOOK_MAP.get(String(raw).toLowerCase()) || raw;
  }

  function parseTimestamp(str) {
    const clean = String(str || '').trim();
    if (!clean) return NaN;
    const m = /^(?:(\d{1,3}):)?(\d{1,2}):(\d{1,2})(?:[.,](\d{1,3}))?$/.exec(clean);
    if (!m) return NaN;
    const hasHours = m[1] !== undefined;
    const hours = hasHours ? Number(m[1]) : 0;
    const minutes = Number(m[2]);
    const seconds = Number(m[3]);
    const fracRaw = m[4] || '';
    const ms = fracRaw ? Number(fracRaw.padEnd(3, '0')) : 0;
    if (hasHours && minutes >= 60) return NaN;
    if (seconds >= 60) return NaN;
    return ((hours * 60 + minutes) * 60 + seconds) * 1000 + ms;
  }

  function pad(n, width) {
    return String(Math.max(0, Math.floor(n))).padStart(width, '0');
  }

  function formatSRTTime(ms) {
    const safe = Math.max(0, Math.round(ms));
    const h = Math.floor(safe / 3600000);
    const m = Math.floor((safe % 3600000) / 60000);
    const s = Math.floor((safe % 60000) / 1000);
    const rem = safe % 1000;
    return `${pad(h, 2)}:${pad(m, 2)}:${pad(s, 2)},${pad(rem, 3)}`;
  }

  function formatVTTTime(ms) {
    return formatSRTTime(ms).replace(',', '.');
  }

  function formatChapterTime(ms) {
    const totalSec = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(totalSec / 3600);
    const m = Math.floor((totalSec % 3600) / 60);
    const s = totalSec % 60;
    return h > 0 ? `${h}:${pad(m, 2)}:${pad(s, 2)}` : `${pad(m, 2)}:${pad(s, 2)}`;
  }

  function normalizeScripture(text) {
    let out = String(text || '');
    for (const [rx, rep] of MISSPELLINGS) out = out.replace(rx, rep);
    for (const [rx, rep] of ORDINAL_RULES) out = out.replace(rx, rep);
    for (const [rx, fn] of SCRIPTURE_NORM_RULES) out = out.replace(rx, fn);
    return out;
  }

  function stripTags(text) {
    return String(text || '').replace(/<[^>]*>/g, '');
  }

  function parseSubtitles(text) {
    const cleaned = String(text || '')
      .replace(/^\uFEFF/, '')
      .replace(/\r\n?/g, '\n')
      .trim();
    if (!cleaned) return { cues: [], skipped: 0, format: 'unknown' };

    const isVTT = /^WEBVTT(?:\s|$)/m.test(cleaned.slice(0, 20));
    const blocks = cleaned.split(/\n[ \t]*\n+/);
    const cues = [];
    let skipped = 0;

    for (const block of blocks) {
      const lines = block.split('\n').map(l => l.trim()).filter(Boolean);
      if (!lines.length) continue;
      if (/^(?:WEBVTT|NOTE|STYLE|REGION)(?:\s|$)/.test(lines[0]) && !block.includes('-->')) {
        continue;
      }
      const timeIdx = lines.findIndex(l => l.includes('-->'));
      if (timeIdx < 0 || timeIdx > 1) {
        skipped++;
        continue;
      }
      const timeParts = lines[timeIdx].split('-->');
      if (timeParts.length !== 2) {
        skipped++;
        continue;
      }
      const startToken = timeParts[0].trim().split(/\s+/)[0];
      const endToken = timeParts[1].trim().split(/\s+/)[0];
      const startMs = parseTimestamp(startToken);
      const endMs = parseTimestamp(endToken);
      const bodyLines = lines.slice(timeIdx + 1)
        .filter(l => !l.includes('-->'))
        .map(l => stripTags(l).trim())
        .filter(Boolean);
      if (!(Number.isFinite(startMs) && Number.isFinite(endMs) && endMs > startMs && bodyLines.length)) {
        skipped++;
        continue;
      }
      cues.push({ startMs, endMs, text: bodyLines.join('\n') });
    }

    cues.sort((a, b) => a.startMs - b.startMs || a.endMs - b.endMs);
    return { cues, skipped, format: isVTT ? 'vtt' : 'srt' };
  }

  function trimCues(cues, startMs, endMs) {
    const out = [];
    for (const cue of cues) {
      if (cue.endMs <= startMs || cue.startMs >= endMs) continue;
      const newStart = Math.max(0, cue.startMs - startMs);
      const newEnd = Math.min(endMs, cue.endMs) - startMs;
      if (newEnd - newStart < MIN_CUE_MS) continue;
      const normalizedText = normalizeScripture(cue.text);
      out.push({ startMs: newStart, endMs: newEnd, text: normalizedText });
    }
    return out;
  }

  function toSRT(cues) {
    return cues
      .map((c, idx) => `${idx + 1}\n${formatSRTTime(c.startMs)} --> ${formatSRTTime(c.endMs)}\n${c.text}`)
      .join('\n\n') + (cues.length ? '\n' : '');
  }

  function toVTT(cues) {
    const body = cues
      .map(c => `${formatVTTTime(c.startMs)} --> ${formatVTTTime(c.endMs)}\n${c.text}`)
      .join('\n\n');
    return 'WEBVTT\n\n' + body + (cues.length ? '\n' : '');
  }

  function extractScriptureHits(retimedCues) {
    const hits = [];
    const seen = new Set();

    function scan(rawText, timestampMs) {
      const normalized = normalizeScripture(rawText.replace(/\n/g, ' '));
      SCRIPTURE_REF_RX.lastIndex = 0;
      let m;
      while ((m = SCRIPTURE_REF_RX.exec(normalized)) !== null) {
        const ref = `${canonicalBook(m[1])} ${m[2]}`;
        const key = ref.toLowerCase();
        if (!seen.has(key)) {
          seen.add(key);
          hits.push({ reference: ref, startMs: timestampMs });
        }
      }
    }

    for (let i = 0; i < retimedCues.length; i++) {
      scan(retimedCues[i].text, retimedCues[i].startMs);
      if (i + 1 < retimedCues.length) {
        const pairText = `${retimedCues[i].text} ${retimedCues[i + 1].text}`;
        const prevCount = hits.length;
        scan(pairText, retimedCues[i].startMs);
        // Only keep cross-cue hits if they actually span cue i and i+1 (cue i+1 alone will be scanned next).
        if (hits.length > prevCount) {
          const singleNext = normalizeScripture(retimedCues[i + 1].text.replace(/\n/g, ' '));
          for (let j = hits.length - 1; j >= prevCount; j--) {
            SCRIPTURE_REF_RX.lastIndex = 0;
            const targetKey = hits[j].reference.toLowerCase();
            let foundInNext = false;
            let nm;
            while ((nm = SCRIPTURE_REF_RX.exec(singleNext)) !== null) {
              if (`${canonicalBook(nm[1])} ${nm[2]}`.toLowerCase() === targetKey) {
                foundInNext = true;
                break;
              }
            }
            if (foundInNext) {
              seen.delete(targetKey);
              hits.splice(j, 1);
            }
          }
        }
      }
    }
    return hits.sort((a, b) => a.startMs - b.startMs);
  }

  function extractChapters(retimedCues, totalDurationMs) {
    const hits = extractScriptureHits(retimedCues);
    const chapters = [{ startMs: 0, title: 'Opening' }];
    let lastMs = 0;

    for (const hit of hits) {
      if (hit.startMs < MIN_CHAPTER_GAP_MS) continue;
      if (totalDurationMs > 0 && hit.startMs > totalDurationMs - 2000) continue;
      if (hit.startMs - lastMs < MIN_CHAPTER_GAP_MS) continue;
      chapters.push({ startMs: hit.startMs, title: `Scripture: ${hit.reference}` });
      lastMs = hit.startMs;
    }

    let usedPlaceholders = false;
    if (chapters.length < 3 && totalDurationMs >= 180000) {
      usedPlaceholders = true;
      const slots = [
        { frac: 0.33, title: 'Main teaching (edit title)' },
        { frac: 0.70, title: 'Application & closing (edit title)' }
      ];
      for (const s of slots) {
        if (chapters.length >= 3) break;
        const t = Math.round((totalDurationMs * s.frac) / 1000) * 1000;
        if (t >= MIN_CHAPTER_GAP_MS && chapters.every(c => Math.abs(c.startMs - t) >= MIN_CHAPTER_GAP_MS)) {
          chapters.push({ startMs: t, title: s.title });
        }
      }
      chapters.sort((a, b) => a.startMs - b.startMs);
    }

    const text = chapters.map(c => `${formatChapterTime(c.startMs)} ${c.title}`).join('\n');
    return { chapters, hits, usedPlaceholders, text };
  }

  function validateChapters(text) {
    const lines = String(text || '').split('\n').map(l => l.trim()).filter(Boolean);
    const parsed = [];
    const warnings = [];
    for (let i = 0; i < lines.length; i++) {
      const m = /^(\S+)\s+(.+)$/.exec(lines[i]);
      if (!m) {
        warnings.push(`Line ${i + 1} needs a timestamp and title.`);
        continue;
      }
      const ms = parseTimestamp(m[1]);
      if (!Number.isFinite(ms)) {
        warnings.push(`Invalid timestamp "${m[1]}" on line ${i + 1}.`);
        continue;
      }
      parsed.push({ ms, title: m[2].trim() });
    }
    if (!parsed.length) return { ok: false, count: 0, message: 'No chapters yet.' };
    if (parsed[0].ms !== 0) warnings.push('First chapter should start at 00:00.');
    if (parsed.length < 3) warnings.push('YouTube needs at least 3 chapters.');
    for (let i = 1; i < parsed.length; i++) {
      const gap = parsed[i].ms - parsed[i - 1].ms;
      if (gap < 0) warnings.push(`Chapter ${i + 1} is out of order.`);
      else if (gap < MIN_CHAPTER_GAP_MS) warnings.push(`Chapter ${i + 1} is less than 10 seconds after the previous chapter.`);
    }
    if (warnings.length) return { ok: false, count: parsed.length, warnings, message: warnings[0] };
    return { ok: true, count: parsed.length, warnings: [], message: `${parsed.length} YouTube-ready chapters (00:00 start, ≥10s gaps). Edit titles before posting.` };
  }

  const SAMPLE_SRT = [
    '1', '00:02:15,000 --> 00:02:20,000', '♪ Praise the Lord, all you nations ♪', '',
    '2', '00:23:40,000 --> 00:23:45,000', 'Thank you worship team. Please take your seats.', '',
    '3', '00:24:00,000 --> 00:24:05,000', 'Good morning church. Today we open our study on steady faith.', '',
    '4', '00:25:10,000 --> 00:25:16,000', 'Let us read Luke 2:41 together from the Gospel of Luke.', '',
    '5', '00:31:20,000 --> 00:31:26,000', 'David reminds us in Psalm 23 verse 1 that the Lord is our shepherd.', '',
    '6', '00:39:05,000 --> 00:39:11,000', 'Hold onto the encouragement in Philippians 4.13 during hard weeks.', '',
    '7', '00:46:30,000 --> 00:46:37,000', 'And look at the promise in Romans chapter 8 verse 28.', '',
    '8', '00:51:50,000 --> 00:51:58,000', 'Let us pray together as we close today’s message. Amen.', '',
    '9', '00:52:30,000 --> 00:52:36,000', '♪ Amazing grace, how sweet the sound ♪'
  ].join('\n');

  const api = {
    parseTimestamp,
    formatSRTTime,
    formatVTTTime,
    formatChapterTime,
    normalizeScripture,
    parseSubtitles,
    trimCues,
    toSRT,
    toVTT,
    extractScriptureHits,
    extractChapters,
    validateChapters,
    SAMPLE_SRT
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = api;
  }

  if (typeof document === 'undefined') return;

  const $ = id => document.getElementById(id);
  let lastSRT = '';
  let lastVTT = '';
  let sourceStem = 'sermon';

  function setOutputsEnabled(enabled) {
    $('srt').disabled = !enabled;
    $('vtt').disabled = !enabled;
    $('copy').disabled = !enabled;
  }

  function updateQuality() {
    const val = validateChapters($('chapters').value);
    $('quality').textContent = val.message;
  }

  function runTrim() {
    const raw = $('raw').value;
    if (!raw.trim()) {
      $('notice').textContent = 'Paste captions or open an SRT / VTT file first.';
      return;
    }
    const parsed = parseSubtitles(raw);
    if (!parsed.cues.length) {
      $('notice').textContent = 'No valid SRT or WebVTT cues found.';
      setOutputsEnabled(false);
      $('preview').value = '';
      $('count').textContent = '0 cues';
      return;
    }

    const startMs = parseTimestamp($('start').value || '00:00:00');
    const lastEndMs = parsed.cues[parsed.cues.length - 1].endMs;
    const endRaw = $('end').value.trim();
    const endMs = endRaw ? parseTimestamp(endRaw) : lastEndMs;

    if (!Number.isFinite(startMs) || startMs < 0) {
      $('notice').textContent = 'Enter a valid start time (hh:mm:ss or mm:ss).';
      return;
    }
    if (!Number.isFinite(endMs) || endMs <= startMs) {
      $('notice').textContent = 'End time must be after the start time.';
      return;
    }

    const retimed = trimCues(parsed.cues, startMs, endMs);
    if (!retimed.length) {
      $('notice').textContent = 'No captions fall inside that start/end range.';
      setOutputsEnabled(false);
      $('preview').value = '';
      $('count').textContent = '0 cues';
      return;
    }

    lastSRT = toSRT(retimed);
    lastVTT = toVTT(retimed);
    $('preview').value = lastSRT.slice(0, 12000) + (lastSRT.length > 12000 ? '\n…(download for full track)' : '');
    $('count').textContent = `${retimed.length} ${retimed.length === 1 ? 'cue' : 'cues'}`;

    const durationMs = Math.max(endMs - startMs, retimed[retimed.length - 1].endMs);
    const ch = extractChapters(retimed, durationMs);
    $('chapters').value = ch.text;
    setOutputsEnabled(true);

    const skippedNote = parsed.skipped ? ` · skipped ${parsed.skipped} invalid block(s)` : '';
    const refNote = ch.hits.length ? ` · found ${ch.hits.length} Bible reference(s)` : '';
    $('notice').textContent = `Trimmed ${formatChapterTime(startMs)} → ${formatChapterTime(endMs)} and reset to 00:00:00${refNote}${skippedNote}.`;
    updateQuality();
  }

  function downloadFile(content, filename, mime) {
    if (!content) return;
    const blob = new Blob([content], { type: mime });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function loadFile(file) {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      $('notice').textContent = 'File exceeds the 5 MB browser limit.';
      return;
    }
    try {
      const text = await file.text();
      sourceStem = file.name.replace(/\.[^.]+$/, '').replace(/[^\w-]+/g, '-').replace(/^-|-$/g, '') || 'sermon';
      $('raw').value = text;
      $('source').textContent = `Loaded ${file.name} locally (never uploaded).`;
      $('notice').textContent = '';
    } catch {
      $('notice').textContent = 'Could not read that file as UTF-8 text.';
    }
  }

  $('file').addEventListener('change', e => {
    const file = e.target.files && e.target.files[0];
    loadFile(file);
    e.target.value = '';
  });

  const dropSection = document.querySelector('section');
  if (dropSection) {
    dropSection.addEventListener('dragover', e => { e.preventDefault(); });
    dropSection.addEventListener('drop', e => {
      e.preventDefault();
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) loadFile(file);
    });
  }

  $('demo').addEventListener('click', () => {
    sourceStem = 'sunday-sample';
    $('raw').value = SAMPLE_SRT;
    $('start').value = '00:24:00';
    $('end').value = '00:52:00';
    $('source').textContent = 'Sample Sunday service loaded (worship + sermon + closing song).';
    runTrim();
  });

  $('trim').addEventListener('click', runTrim);
  $('chapters').addEventListener('input', updateQuality);
  $('srt').addEventListener('click', () => downloadFile(lastSRT, `${sourceStem}-sermon.srt`, 'application/x-subrip;charset=utf-8'));
  $('vtt').addEventListener('click', () => downloadFile(lastVTT, `${sourceStem}-sermon.vtt`, 'text/vtt;charset=utf-8'));

  $('copy').addEventListener('click', async () => {
    const text = $('chapters').value;
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      $('quality').textContent = 'Chapters copied to clipboard.';
    } catch {
      $('chapters').select();
      document.execCommand('copy');
      $('quality').textContent = 'Chapters copied to clipboard.';
    }
  });

  $('share').addEventListener('click', async () => {
    if (navigator.share) {
      try {
        await navigator.share({ title: 'Free Sermon Subtitle Trimmer — SermonTrim', url: SHARE_URL });
        $('shareStatus').textContent = 'Shared.';
        return;
      } catch { /* user cancelled or fallback */ }
    }
    try {
      await navigator.clipboard.writeText(SHARE_URL);
      $('shareStatus').textContent = 'Link copied!';
      setTimeout(() => { $('shareStatus').textContent = ''; }, 2500);
    } catch {
      $('shareStatus').textContent = SHARE_URL;
    }
  });

  root.SermonTrimTool = api;
})(typeof window !== 'undefined' ? window : globalThis);
