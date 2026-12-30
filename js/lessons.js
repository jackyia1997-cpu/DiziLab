    // ==================== 7. 第一关：麦克风检测 ====================
    let micStream = null;
    let micAudioCtx = null;
    let micAnalyser = null;
    let micRafId = null;
    let isMicOn = false;
    let steadyMs = 0;
    let lastFrameTime = 0;
    let passedLevel1 = false;

    const toggleMicBtn = document.getElementById('toggle-mic-btn');
    const micStatusText = document.getElementById('mic-status-text');
    const micVolumeText = document.getElementById('mic-volume-text');
    const micVolumeBar = document.getElementById('mic-volume-bar');
    const micFreqText = document.getElementById('mic-freq-text');
    const micPitchText = document.getElementById('mic-pitch-text');
    const micHoldText = document.getElementById('mic-hold-text');
    const micProgressBar = document.getElementById('mic-progress-bar');
    const micProgressPct = document.getElementById('mic-progress-pct');
    const micBadge = document.getElementById('mic-badge');
    const micBadgeDot = document.getElementById('mic-badge-dot');
    const micBadgeText = document.getElementById('mic-badge-text');

    function freqToNoteName(freq) {
      if (!freq || freq < 100) return '--';
      const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
      const noteNum = Math.round(12 * (Math.log(freq / 440) / Math.log(2))) + 69;
      const name = noteNames[(noteNum + 120) % 12];
      const oct = Math.floor(noteNum / 12) - 1;
      return `${name}${oct}`;
    }

    function stopMic() {
      cancelListening();
      isMicOn = false;
      if (micRafId) cancelAnimationFrame(micRafId);
      if (micStream) {
        micStream.getTracks().forEach(t => t.stop());
        micStream = null;
      }
      if (micAudioCtx) {
        micAudioCtx.close();
        micAudioCtx = null;
      }
      toggleMicBtn.textContent = '开启麦克风检测';
      toggleMicBtn.classList.remove('is-recording');
      micStatusText.textContent = '已暂停检测';
    }
    // ==================== 8. 第二关：稳笛倒计时 + 指法对照 ====================
    let holdInterval = null;
    const holdTimerBtn = document.getElementById('hold-timer-btn');
    const holdTimerBox = document.getElementById('hold-timer-box');
    const holdTimerCount = document.getElementById('hold-timer-count');
    const holdTimerMsg = document.getElementById('hold-timer-msg');

    holdTimerBtn.addEventListener('click', () => {
      if (holdInterval) {
        clearInterval(holdInterval);
        holdInterval = null;
      }
      let left = 10;
      holdTimerBox.classList.remove('hidden');
      holdTimerCount.textContent = `${left}s`;
      holdTimerMsg.textContent = '抬起 6 根按孔手指悬空，仅靠下巴、左食指根、右大拇指架稳！';
      holdTimerBtn.textContent = '重新开始 10 秒检验';
      holdInterval = setInterval(() => {
        left -= 1;
        if (left <= 0) {
          clearInterval(holdInterval);
          holdInterval = null;
          holdTimerCount.textContent = '完成';
          holdTimerMsg.textContent = '太棒了！如果笛身没晃动，你的三点支撑架已经稳了！';
          showToast('10 秒悬空稳笛检验完成！');
        } else {
          holdTimerCount.textContent = `${left}s`;
        }
      }, 1000);
    });

    let currentTab2NoteKey = '1';
    const tab2NoteButtons = document.getElementById('tab2-note-buttons');
    const fingeringDiagramTab2 = document.getElementById('fingering-diagram-tab2');
    const tab2NoteTitle = document.getElementById('tab2-note-title');
    const tab2NoteFingers = document.getElementById('tab2-note-fingers');
    const tab2NoteBreath = document.getElementById('tab2-note-breath');

    function renderTab2(shouldPlay = false) {
      const note = NOTE_DATA[currentTab2NoteKey];
      tab2NoteButtons.innerHTML = NOTE_ORDER.map(key => {
        const n = NOTE_DATA[key];
        const active = key === currentTab2NoteKey;
        return `
          <button type="button" data-note="${key}" class="tab2-note-btn ${active ? 'is-active' : ''}">
            ${n.shortLabel}
          </button>
        `;
      }).join('');

      document.querySelectorAll('.tab2-note-btn').forEach(btn => {
        btn.addEventListener('click', () => {
          currentTab2NoteKey = btn.dataset.note;
          renderTab2(true);
        });
      });

      tab2NoteTitle.textContent = `${note.label} (${note.solfege})`;
      tab2NoteFingers.textContent = note.fingers;
      tab2NoteBreath.textContent = note.breath;
      fingeringDiagramTab2.innerHTML = createDiziHTML(note, false);

      if (shouldPlay) {
        playFluteTone(note.freq, 0.75);
      }
    }

    document.getElementById('tab2-play-btn').addEventListener('click', () => {
      playFluteTone(NOTE_DATA[currentTab2NoteKey].freq, 0.85);
    });
