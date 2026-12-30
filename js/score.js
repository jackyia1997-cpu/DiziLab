    // ---------- 分页（按小节） ----------
    function getSongBars(song) {
      const bars = [];
      song.steps.forEach((st, idx) => {
        if (!bars[st.bar]) bars[st.bar] = [];
        bars[st.bar].push(idx);
      });
      return bars;
    }
    function scoreStepWeight(st) {
      return st.hold ? 0.5 : st.note === '0' ? 0.72 : 1;
    }
    function scoreLayoutWidth() {
      const w = scoreScrollContainer ? scoreScrollContainer.clientWidth : 0;
      return w > 0 ? Math.round(w) : 792;
    }
    function getScorePages(song) {
      const width = scoreLayoutWidth();
      // 桌面宽度下使用稳定的标准分组；较窄窗口按实际宽度重新分行。
      const available = width >= 740 ? 792 : width;
      if (song.scorePages && song.scoreLayoutWidth === available) return song.scorePages;

      const bars = getSongBars(song);
      const n = song.bars.length;
      const costs = song.bars.map((_, b) => {
        const list = bars[b] || [];
        return 12 + list.reduce((sum, idx) => {
          const st = song.steps[idx];
          return sum + (st.hold ? 17 : st.note === '0' ? 23 : 30);
        }, 0);
      });
      const capacity = Math.max(120, available - 62);
      const fits = (a, b) => {
        let cost = 0;
        for (let i = a; i < b; i++) cost += costs[i];
        return cost <= capacity;
      };
      const average = song.steps.length / Math.max(1, n);
      let preferred = average <= 4.15 ? 4 : average <= 5.2 ? 3 : 2;

      const build = g => {
        const out = [];
        for (let a = 0; a < n; a += g) out.push([a, Math.min(n, a + g)]);
        return out;
      };

      // 优先使用整首统一的 2、3 或 4 小节分行。
      let chosen = preferred;
      for (const g of [4, 3, 2, 1]) {
        if (g > preferred) continue;
        chosen = g;
        if (build(g).every(([a, b]) => fits(a, b))) break;
      }

      let lines = build(chosen);

      // 弱起小节附在第一个乐句前，使后续各行与乐句对齐，并避免末行只剩一小节。
      const meter = parseFloat(song.meter) || 4;
      const firstBeats = song.bars[0] ? song.bars[0].reduce((sum, x) => sum + x[1], 0) : meter;
      if (n > chosen && n % chosen === 1 && firstBeats < meter - 1e-6) {
        if (chosen === 2 || chosen === 3 || chosen === 4) {
          const pickupLines = [[0, chosen + 1]];
          for (let a = chosen + 1; a < n; a += chosen) pickupLines.push([a, Math.min(n, a + chosen)]);
          if (pickupLines.every(([a, b]) => fits(a, b))) lines = pickupLines;
        }
      }
      // 其他以单独一小节结尾的情况，平衡最后两行。
      if (lines.length > 1 && lines[lines.length - 1][1] - lines[lines.length - 1][0] === 1) {
        const prev = lines[lines.length - 2];
        const last = lines[lines.length - 1];
        const total = last[1] - prev[0];
        if (chosen === 2 && fits(prev[0], last[1])) {
          lines.splice(lines.length - 2, 2, [prev[0], last[1]]);
        } else if (chosen > 2) {
          const mid = prev[0] + Math.ceil(total / 2);
          if (fits(prev[0], mid) && fits(mid, last[1])) {
            lines.splice(lines.length - 2, 2, [prev[0], mid], [mid, last[1]]);
          }
        }
      }

      // 窄屏兜底：仍放不下时继续按小节拆分，保证每个音都在同一行内。
      const finalLines = [];
      lines.forEach(([a, b]) => {
        let start = a;
        while (start < b) {
          let end = b;
          while (end > start + 1 && !fits(start, end)) end--;
          finalLines.push([start, end]);
          start = end;
        }
      });

      song.scorePages = finalLines.length ? finalLines : [[0, 0]];
      song.scoreLayoutWidth = available;
      return song.scorePages;
    }
    function getTotalPages(song) {
      return getScorePages(song).length;
    }
    function pageOfIndex(song, idx) {
      const bar = song.steps[idx].bar;
      return Math.max(0, getScorePages(song).findIndex(([a, b]) => bar >= a && bar < b));
    }

    let renderedPagerSignature = '';
    function updateScorePageIndicator() {
      const song = SONGS[currentSongKey];
      const totalPages = getTotalPages(song);
      if (currentPage >= totalPages) currentPage = totalPages - 1;
      if (currentPage < 0) currentPage = 0;
      const pageRange = getScorePages(song)[currentPage];
      const from = pageRange[0] + 1;
      const to = pageRange[1];
      const barText = from === to ? String(from) : from + '–' + to;
      scorePageIndicator.textContent = '第 ' + (currentPage + 1) + ' / ' + totalPages + ' 行 · 第 ' + barText + ' 小节';
      scorePagePrevBtn.disabled = currentPage <= 0;
      scorePageNextBtn.disabled = currentPage >= totalPages - 1;

      const signature = currentSongKey + ':' + currentPage + ':' + totalPages;
      if (signature === renderedPagerSignature) return;
      renderedPagerSignature = signature;
      let indices = [];
      if (totalPages <= 7) {
        for (let p = 0; p < totalPages; p++) indices.push(p);
      } else {
        const set = new Set([0, totalPages - 1]);
        const start = Math.max(1, Math.min(currentPage - 1, totalPages - 4));
        for (let p = start; p < start + 3; p++) set.add(p);
        indices = [...set].filter(p => p >= 0 && p < totalPages).sort((a, b) => a - b);
      }
      let dots = '';
      indices.forEach((p, i) => {
        if (i > 0 && p - indices[i - 1] > 1) dots += '<span class="p3-page-ellipsis" aria-hidden="true">…</span>';
        dots += '<button type="button" class="p3-page-dot' + (p === currentPage ? ' active' : '') + '" data-page="' + p + '" aria-label="第 ' + (p + 1) + ' 行"' +
          (p === currentPage ? ' aria-current="true"' : '') + '>' + (p + 1) + '</button>';
      });
      scorePageDots.innerHTML = dots;
      scorePageDots.querySelectorAll('.p3-page-dot').forEach(d => {
        d.addEventListener('click', () => goToPage(parseInt(d.dataset.page, 10)));
      });
    }

    function goToPage(p) {
      const song = SONGS[currentSongKey];
      const totalPages = getTotalPages(song);
      p = Math.min(totalPages - 1, Math.max(0, p));
      if (p === currentPage) return;
      stopAutoPlay();
      currentPage = p;
      const bars = getSongBars(song);
      const firstBar = bars[getScorePages(song)[p][0]];
      currentSongIndex = firstBar ? firstBar[0] : 0;
      renderSongUI(false);
    }

    // ---------- 简谱时值标记 ----------
    function durationMarks(beats) {
      let under = 0;
      if (Math.abs(beats - 0.5) < 1e-6) under = 1;
      else if (Math.abs(beats - 0.25) < 1e-6) under = 2;
      else if (Math.abs(beats - 0.75) < 1e-6) under = 1;
      const dotted = Math.abs(beats - 1.5) < 1e-6 || Math.abs(beats - 0.75) < 1e-6 || Math.abs(beats - 3) < 1e-6;
      let html = '<span class="dur">';
      for (let i = 0; i < under; i++) html += '<i></i>';
      html += '</span>';
      return { html, dotted };
    }

    const SCORE_NOTE_STATES = {
      current: 'is-current-note',
      past: 'is-past-note',
      future: 'is-future-note'
    };
    let renderedScoreKey = '';
    let renderedScoreLines = null;
    let renderedScoreNotes = [];

    function buildRollingScore(song) {
      const steps = song.steps;
      const bars = getSongBars(song);
      const lines = getScorePages(song);
      let html = '<div class="p3-roll-slot is-edge" data-edge="start"><div class="p3-edge-marker">— 准备开始 —</div></div>';
      lines.forEach(([startBar, endBar], lineIdx) => {
        html += '<div class="p3-roll-slot" data-line="' + lineIdx + '"><div class="p3-row"><span class="p3-line-label"></span><div class="p3-line-bars">';
        for (let b = startBar; b < endBar; b++) {
          const list = bars[b] || [];
          const weight = list.reduce((sum, idx) => sum + scoreStepWeight(steps[idx]), 0) || 1;
          html += '<div class="p3-bar' + (b === song.bars.length - 1 ? ' final-bar' : '') + '" style="flex:' + weight.toFixed(2) + ' 1 12px" data-bar="' + (b + 1) + '"><span class="p3-bar-no">' + (b + 1) + '</span>';
          list.forEach(idx => {
            const step = steps[idx];
            const dm = durationMarks(step.beats);
            let content;
            let extra = '';
            if (step.hold) {
              content = '<span class="ext">–</span>';
              extra = ' tie';
            } else if (step.note === '0') {
              content = '<span class="jn">0</span>' + dm.html;
              extra = ' rest';
            } else {
              const n = NOTE_DATA[step.note];
              content = '<span class="jn">' + renderJianpuHTML(n) + '</span>' + dm.html;
              if (step.note === '5') extra += ' is-over';
              if (step.note === '5L') extra += ' is-low5';
            }
            const title = step.hold ? '延音保持' : step.note === '0' ? '休止' : NOTE_DATA[step.note].label;
            html += '<button type="button" data-idx="' + idx + '" data-state="future" title="' + title + '" style="flex-grow:' + scoreStepWeight(step) + '" class="score-note-btn p3-note border flex flex-col items-center justify-center transition-all ' + SCORE_NOTE_STATES.future + extra + '">' +
              content + (dm.dotted && !step.hold ? '<span class="dur-dot"></span>' : '') + '</button>';
          });
          html += '</div>';
        }
        html += '</div></div></div>';
      });
      html += '<div class="p3-roll-slot is-edge" data-edge="end"><div class="p3-edge-marker">— 曲终 —</div></div>';
      scoreGrid.classList.add('no-roll-transition');
      scoreGrid.innerHTML = html;
      renderedScoreKey = currentSongKey;
      renderedScoreLines = lines;
      renderedScoreNotes = [...scoreGrid.querySelectorAll('.score-note-btn')];
    }

    scoreGrid.addEventListener('click', e => {
      const btn = e.target.closest('.score-note-btn');
      if (!btn || !scoreGrid.contains(btn)) return;
      stopAutoPlay();
      currentSongIndex = parseInt(btn.dataset.idx, 10);
      renderSongUI(true, { respectHold: false });
    });

    function renderSongUI(shouldPlay = false, options = {}) {
      const { respectHold = false, startDelaySec = 0.02 } = options;
      const song = SONGS[currentSongKey];
      const steps = song.steps;
      if (currentSongIndex >= steps.length) currentSongIndex = steps.length - 1;
      if (currentSongIndex < 0) currentSongIndex = 0;
      songTitleBadge.textContent = 'ROLLING SCORE · 《' + song.title + '》 · ' + song.meter + ' 拍 · ' + LEVELS[song.level].name;
      songProgress.textContent = '第 ' + (currentSongIndex + 1) + ' / ' + steps.length + ' 格 · 第 ' + (steps[currentSongIndex].bar + 1) + ' 小节';

      const targetPage = pageOfIndex(song, currentSongIndex);
      if (targetPage !== currentPage) currentPage = targetPage;
      updateScorePageIndicator();

      const lines = getScorePages(song);
      const rebuild = renderedScoreKey !== currentSongKey || renderedScoreLines !== lines;
      if (rebuild) buildRollingScore(song);

      renderedScoreNotes.forEach((btn, idx) => {
        const state = idx === currentSongIndex ? 'current' : idx < currentSongIndex ? 'past' : 'future';
        if (btn.dataset.state !== state) {
          const classes = [...SCORE_NOTE_STATES.current.split(' '), ...SCORE_NOTE_STATES.past.split(' '), ...SCORE_NOTE_STATES.future.split(' ')];
          btn.classList.remove(...classes);
          btn.classList.add(...SCORE_NOTE_STATES[state].split(' '));
          btn.dataset.state = state;
          if (state === 'current') btn.setAttribute('aria-current', 'true');
          else btn.removeAttribute('aria-current');
        }
      });

      [...scoreGrid.children].forEach((slot, i) => {
        const line = i - 1;
        const offset = line - currentPage;
        const visible = offset >= -1 && offset <= 1;
        if (!slot.classList.contains('is-edge')) {
          const position = offset < 0 ? 'is-previous' : offset === 0 ? 'is-current' : 'is-next';
          if (!slot.classList.contains(position)) {
            slot.classList.remove('is-previous', 'is-current', 'is-next');
            slot.classList.add(position);
            slot.querySelector('.p3-line-label').textContent = offset < 0 ? '上一行' : offset === 0 ? '当前' : '下一行';
          }
          if (offset === 0) slot.setAttribute('aria-current', 'true');
          else slot.removeAttribute('aria-current');
        }
        slot.inert = !visible;
        slot.setAttribute('aria-hidden', visible ? 'false' : 'true');
      });

      scoreGrid.style.transform = 'translateY(calc(' + (-currentPage) + ' * var(--p3-slot-h)))';
      scoreScrollContainer.scrollTop = 0;
      scoreScrollContainer.scrollLeft = 0;
      if (rebuild) {
        void scoreGrid.offsetHeight;
        scoreGrid.classList.remove('no-roll-transition');
      }

      const currentStep = steps[currentSongIndex];
      updateFingeringPanel(currentStep);
      refreshLoop();

      if (shouldPlay) {
        if (currentStep.note === '0') { stopActiveTone(0.03); return; }
        if (respectHold && currentStep.hold) return;
        const n = NOTE_DATA[currentStep.note];
        const totalBeats = respectHold ? getSustainedBeats(steps, currentSongIndex) : currentStep.beats;
        const beatSec = 60 / getEffectiveBpm();
        const toneDuration = Math.max(0.16, beatSec * totalBeats * 0.94);
        playFluteTone(n.freq, toneDuration, startDelaySec);
      }
    }

    function updateFingeringPanel(step) {
      if (step.note === '0') {
        fingeringDiagramTab3.innerHTML = '<div class="rest">0　休止 · 放松换气</div>';
        songCurrentNoteLabel.textContent = '休止（不吹）';
        songOctaveBadge.textContent = '休止 · 换气';
        songOctaveBadge.className = 'octave-badge mid';
        songCurrentBreath.textContent = '休止：放松，准备换气';
        songCurrentFingers.textContent = '保持手型，等下一音';
        songOctaveTip.textContent = '遇到 0 不吹，正好利用这一拍换气。';
        return;
      }
      const n = NOTE_DATA[step.note];
      fingeringDiagramTab3.innerHTML = createDiziHTML(n, true);
      songCurrentNoteLabel.textContent = (step.hold ? n.label + '（保持延音）' : n.label + ' (' + n.solfege + ')');
      if (step.note === '5L') {
        songOctaveBadge.textContent = '低音 5̣ · 缓气';
        songOctaveBadge.className = 'octave-badge low';
        songOctaveTip.innerHTML = '<b>低音 5̣</b>：6 孔全按，嘴唇放松、缓气轻吹。数字下面有一点。';
      } else if (step.note === '5') {
        songOctaveBadge.textContent = '中音 5 · 急气超吹';
        songOctaveBadge.className = 'octave-badge over';
        songOctaveTip.innerHTML = '<b>中音 5</b>：指法与低音 5̣ 完全相同（6 孔全按），但要口风集中、气流加快，超吹高八度。';
      } else if (['6', '7', '1H'].includes(step.note)) {
        songOctaveBadge.textContent = n.label + ' · 急气超吹';
        songOctaveBadge.className = 'octave-badge over';
        songOctaveTip.textContent = n.label + ' 属于超吹音区，口风要集中、气速加快。';
      } else if (step.note === '4') {
        songOctaveBadge.textContent = '叉指 4 · 平气';
        songOctaveBadge.className = 'octave-badge half';
        songOctaveTip.textContent = '中音 4 用叉指：左手抬起食指，按住中指和无名指，无名指要按严。';
      } else if (n.octave < 0) {
        songOctaveBadge.textContent = '低音 · 缓气';
        songOctaveBadge.className = 'octave-badge low';
        songOctaveTip.textContent = n.label + '：低音区，气息放缓放轻，孔要按严。';
      } else {
        songOctaveBadge.textContent = '中音 · 平气';
        songOctaveBadge.className = 'octave-badge mid';
        songOctaveTip.textContent = n.label + '：中音区，用自然平稳的气息。';
      }
      songCurrentBreath.textContent = n.breath;
      songCurrentFingers.textContent = n.fingers;
    }

    // 从某个起始格开始，连续延音一共持续多少拍
    function getSustainedBeats(steps, startIdx) {
      let beats = steps[startIdx].beats;
      for (let i = startIdx + 1; i < steps.length; i++) {
        if (steps[i].hold) beats += steps[i].beats;
        else break;
      }
      return beats;
    }

    function scrollActiveNoteIntoView() {
      const song = SONGS[currentSongKey];
      if (renderedScoreKey !== currentSongKey || renderedScoreLines !== getScorePages(song)) renderSongUI(false);
    }



