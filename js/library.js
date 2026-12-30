    // bars: 每小节一组 [音, 拍数]；拍数以四分音符为 1 拍。'0' = 休止。
    const LEVELS = {
      1: { name: 'Lv.1 入门', short: 'Easy', cls: 'lv1' },
      2: { name: 'Lv.2 进阶', short: 'Normal', cls: 'lv2' },
      3: { name: 'Lv.3 熟练', short: 'Hard', cls: 'lv3' },
      4: { name: 'Lv.4 挑战', short: 'Master', cls: 'lv4' },
    };
const SONGS = loadLibrary();

    // 把小节展开成逐步序列；长音拆成「本音 + 延音格」，延音格不重新起音
    function expandSong(song) {
      if (song.steps) return song.steps;
      const steps = [];
      song.bars.forEach((bar, barIdx) => {
        bar.forEach(([note, beats]) => {
          let remaining = beats;
          let first = true;
          while (remaining > 1e-6) {
            const chunk = remaining > 1 + 1e-6 && Math.abs(remaining - 1.5) > 1e-6 ? 1 : remaining;
            steps.push({ note, beats: chunk, hold: !first, bar: barIdx, tieStart: first && beats > chunk + 1e-6 });
            remaining -= chunk;
            first = false;
          }
        });
      });
      song.steps = steps;
      return steps;
    }
    Object.keys(SONGS).forEach(k => expandSong(SONGS[k]));
    const SONG_KEYS = Object.keys(SONGS);
    const groups = {2: SONG_KEYS.filter(k=>!k.startsWith('local')),3: SONG_KEYS.filter(k=>k.startsWith('local'))};
    let group='2';
    function activeKeys(){return groups[group]}

    function songNotes(song) {
      return song.steps.filter(s => s.note !== '0').map(s => s.note);
    }
    function songNeedsOverblow(song) {
      return songNotes(song).some(n => ['5', '6', '7', '1H'].includes(n));
    }
    function noteText(key) {
      const n = NOTE_DATA[key];
      if (!n) return key;
      return n.num + (n.octave < 0 ? '̣' : n.octave > 0 ? '̇' : '');
    }
    function songRangeText(song) {
      const notes = songNotes(song);
      let lo = notes[0], hi = notes[0];
      notes.forEach(n => {
        if (NOTE_ORDER.indexOf(n) < NOTE_ORDER.indexOf(lo)) lo = n;
        if (NOTE_ORDER.indexOf(n) > NOTE_ORDER.indexOf(hi)) hi = n;
      });
      return noteText(lo) + ' – ' + noteText(hi);
    }
    function songTechTags(song) {
      return song.tags || [];
    }
    function starsHTML(n) {
      let s = '';
      for (let i = 1; i <= 5; i++) s += i <= n ? '★' : '<span class="off">★</span>';
      return '<span class="lv-stars" title="难度 ' + n + ' / 5">' + s + '</span>';
    }

    // ==================== 9. 第三关：曲库筛选 + 小节分页 + 慢速跟练 ====================
    
    let filterCategory = 'all';
    let filterSearch = '';
    let filterProgress = 'all';
    let currentSongKey = 'air';
    let currentSongIndex = 0;
    let currentPage = 0;
    let autoPlayTimer = null;
    let baseBpm = 72;
    let playbackRate = 0.5;
    let playSession = 0;
    const IDLE_PLAY_LABEL = '● 开始跟练';
    let filterLevel = 0;
    // region dropdown removed; country shown on cards, ethnicity/tradition in origin & story
    let filterEasyOnly = false;
    const scoreScrollContainer = document.getElementById('score-scroll-container');
    const scorePagePrevBtn = document.getElementById('score-page-prev-btn');
    const scorePageNextBtn = document.getElementById('score-page-next-btn');
    const scorePageIndicator = document.getElementById('score-page-indicator');
    const scorePageDots = document.getElementById('score-page-dots');
    const scoreGrid = document.getElementById('score-grid');
    const songTitleBadge = document.getElementById('song-title-badge');
    const songProgress = document.getElementById('song-progress');
    const fingeringDiagramTab3 = document.getElementById('fingering-diagram-tab3');
    const songCurrentNoteLabel = document.getElementById('song-current-note-label');
    const songCurrentBreath = document.getElementById('song-current-breath');
    const songCurrentFingers = document.getElementById('song-current-fingers');
    const songOctaveBadge = document.getElementById('song-octave-badge');
    const songOctaveTip = document.getElementById('song-octave-tip');
    const autoPlayBtn = document.getElementById('auto-play-btn');
    const bpmSlider = document.getElementById('bpm-slider');
    const bpmValue = document.getElementById('bpm-value');
    const effectiveSpeedLabel = document.getElementById('effective-speed-label');
    const songLibrary = document.getElementById('song-library');
    const songDetail = document.getElementById('song-detail');

    function getEffectiveBpm() {
      return baseBpm * playbackRate;
    }

    function updateSpeedDisplay() {
      effectiveSpeedLabel.textContent = playbackRate + 'x · ' + getEffectiveBpm() + ' BPM';
    }

    // ---------- 曲库 ----------
    function songMatchesFilter(song) {
      if (filterCategory !== 'all' && song.category !== filterCategory) return false;
      const done = isMastered(songId(song));
      if (filterProgress === 'unmastered' && done) return false;
      if (filterProgress === 'mastered' && !done) return false;
      if (filterSearch) {
        const hay = [song.title, song.country || song.region, song.origin || '', song.category || '', song.summary || '', song.story || ''].join(' ').toLowerCase();
        if (!hay.includes(filterSearch)) return false;
      }
      if (filterLevel && song.level !== filterLevel) return false;
      if (filterEasyOnly && songNeedsOverblow(song)) return false;
      return true;
    }

    const MASTERY_KEY = 'dizilab.1.done';
    let mastered = new Set();
    try {
      const stored = JSON.parse(localStorage.getItem(MASTERY_KEY) || '[]');
      if (Array.isArray(stored)) mastered = new Set(stored.filter(k => Object.hasOwn(SONGS, k)));
    } catch (e) { mastered = new Set(); }
    function songId(song) { return SONG_KEYS.find(k => SONGS[k] === song); }
    function isMastered(key) { return mastered.has(key); }
    function durationText(song) {
      const sec = Math.round(song.metrics.duration);
      return sec >= 60 ? Math.floor(sec / 60) + ':' + String(sec % 60).padStart(2, '0') : sec + 's';
    }
    function updateMasteryUI() {
      const done = isMastered(currentSongKey);
      const btn = document.getElementById('p3-mastery-btn');
      btn.setAttribute('aria-pressed', String(done));
      btn.textContent = done ? '✓ 已通关 · 熟练掌握' : '○ 标记已通关';
      btn.title = done ? '再次点击取消通关标记' : '标记当前曲目为熟练掌握';
      document.getElementById('p3-completion-title').textContent =
        '《' + SONGS[currentSongKey].title + '》' + (done ? '已通关' : '练习打卡');
      document.getElementById('p3-completion-text').textContent =
        done ? '你已将这段练习标记为熟练掌握，再次点击按钮可以取消。' : '吹顺整段后点这里打卡，进度会保存在本机浏览器中。';
      document.getElementById('p3-mastery-count').textContent = activeKeys().filter(isMastered).length + ' / ' + activeKeys().length;
    }
    document.getElementById('p3-mastery-btn').addEventListener('click', () => {
      if (mastered.has(currentSongKey)) mastered.delete(currentSongKey);
      else mastered.add(currentSongKey);
      try { localStorage.setItem(MASTERY_KEY, JSON.stringify([...mastered])); }
      catch (e) { showToast('当前浏览器无法保存进度，请检查浏览器存储设置。'); }
      updateMasteryUI();
      renderLibrary();
    });
    document.getElementById('p3-next-song-btn').addEventListener('click', () => {
      const SONG_KEYS=activeKeys();
      const start = SONG_KEYS.indexOf(currentSongKey);
      const candidates = SONG_KEYS.slice(start + 1).concat(SONG_KEYS.slice(0, start));
      const same = candidates.find(k => !isMastered(k) && SONGS[k].level === SONGS[currentSongKey].level);
      const next = same || candidates.find(k => !isMastered(k));
      if (!next) { showToast('所有曲目都已通关！'); return; }
      selectSong(next, true);
      const activeRow = songLibrary.querySelector('.song-card.active');
      if (activeRow) activeRow.scrollIntoView({ block: 'nearest' });
    });

    

    function renderLibrary() {
      const SONG_KEYS=activeKeys();
      const keys = SONG_KEYS.filter(k => songMatchesFilter(SONGS[k]));
      document.getElementById('p3-filter-count').textContent = '显示 ' + keys.length + ' / ' + SONG_KEYS.length + (group==='2'?' 组':' 首');
      if (keys.length === 0) {
        songLibrary.innerHTML = '<div class="p3-empty">没有符合条件的曲目，换个筛选或搜索词试试。</div>';
      } else {
        songLibrary.innerHTML = keys.map(k => {
          const s = SONGS[k];
          const lv = LEVELS[s.level];
          const done = isMastered(k);
          const country = s.country || s.region;
          const allTags = songTechTags(s);
          const primaryTag = allTags.find(([t]) => t === '免超吹' || t === '需中音5') || allTags[0];
          const cue = primaryTag ? primaryTag[0] : '';
          const origin = s.origin || country;
          const sub = (origin && origin !== country ? origin : country) + (cue ? ' · ' + cue : '');
          return '<button type="button" class="song-card song-btn ' + lv.cls + (done ? ' mastered' : '') + (k === currentSongKey ? ' active' : '') + '" data-song="' + k + '" title="' + origin + ' · ' + s.tip.replace(/"/g, '&quot;') + '">' +
            '<span class="tr-lv">L' + s.level + '</span>' +
            '<span style="min-width:0">' +
              '<span class="song-card-title">' + s.title + '</span>' +
              '<span class="tr-sub"><span class="song-card-country">' + country + '</span>' + (sub.startsWith(country) ? sub.slice(country.length) : ' · ' + sub) + '</span>' +
            '</span>' +
            '<span class="tr-right"><span class="song-duration">' + durationText(s) + '</span>' + (done ? '<span class="tr-ok" title="已通关">✓</span>' : '') + '</span>' +
          '</button>';
        }).join('');
      }
      songLibrary.querySelectorAll('.song-btn').forEach(btn => {
        btn.addEventListener('click', () => selectSong(btn.dataset.song, true));
      });
      document.querySelectorAll('#p3-level-filters .p3-chip').forEach(b => {
        b.classList.toggle('active', parseInt(b.dataset.level, 10) === filterLevel);
      });
    }

    function renderSongDetail() {
      const s = SONGS[currentSongKey];
      const lv = LEVELS[s.level];
      const m = s.metrics;
      const origin = s.origin || s.country || s.region;
      const tags = songTechTags(s).map(([t, c]) => '<span class="tech-tag ' + c + '">' + t + '</span>').join('');
      const stars = '★'.repeat(s.stars) + '☆'.repeat(Math.max(0, 5 - s.stars));
      songDetail.innerHTML =
        '<div class="p3-detail-head">' +
          '<div class="p3-detail-title-row">' +
            '<span class="p3-detail-title">' + s.title + '</span>' +
            '<span class="p3-detail-origin">' + origin + '</span>' +
            '<span class="p3-detail-cat">' + (s.category || '民俗') + '</span>' +
          '</div>' +
          '<div class="p3-detail-meta">' +
            '<div class="tele"><span class="k">LEVEL</span><span class="v">L' + s.level + '<small>' + stars + '</small></span></div>' +
            '<div class="tele"><span class="k">METER</span><span class="v">' + s.meter + '</span></div>' +
            '<div class="tele"><span class="k">TEMPO</span><span class="v">' + s.bpm + '<small>BPM</small></span></div>' +
            '<div class="tele"><span class="k">LENGTH</span><span class="v">' + durationText(s) + '</span></div>' +
            '<div class="tele"><span class="k">RANGE</span><span class="v">' + songRangeText(s) + '</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="p3-summary"><b>' + s.summary + '</b><span class="p3-summary-sep">·</span><span>' + s.tip + '</span></div>' +
        '<details class="p3-story" id="p3-story"><summary><span class="open-label">练习说明</span><span class="close-label">收起说明</span></summary>' +
          '<div class="story-body"><div class="story-k">PRACTICE · 《' + s.title + '》 · ' + origin + '</div>' +
          '<p>' + s.story + '</p>' +
          '<p class="p3-difficulty">' + s.arrangement + '，共 ' + s.bars.length + ' 小节、' + m.notes + ' 个音。原速每秒约 ' +
          m.notesPerSec + ' 个音，每秒移动约 ' + m.holesPerSec + ' 个音孔；同时开闭 3 个及以上音孔的换指有 ' + m.jumps + ' 次。' +
          '难度综合气息与特殊指法、换指速度、指法跨度和全曲时长。</p></div>' +
        '</details>';
      updateMasteryUI();
    }

    function selectSong(key, resetPosition) {
      if (!Object.hasOwn(SONGS, key)) return;
      stopAutoPlay();
      clearLoop(); currentSongKey = key;
      baseBpm = SONGS[key].bpm;
      bpmSlider.value = baseBpm;
      bpmValue.textContent = baseBpm;
      updateSpeedDisplay();
      if (resetPosition) {
        currentSongIndex = 0;
        currentPage = 0;
      }
      if (scoreScrollContainer) scoreScrollContainer.scrollLeft = 0;
      renderLibrary();
      renderSongDetail();
      renderSongUI(false);
      const activeRow = songLibrary.querySelector('.song-card.active');
      if (activeRow) activeRow.scrollIntoView({ block: 'nearest' });
    }

