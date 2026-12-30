    // ==================== 1. 全局提示消息 ====================
    let toastTimer = null;
    function showToast(msg) {
      const box = document.getElementById('toast-box');
      if (!box) return;
      box.textContent = msg;
      box.classList.remove('hidden');
      if (toastTimer) clearTimeout(toastTimer);
      toastTimer = setTimeout(() => {
        box.classList.add('hidden');
      }, 2800);
    }

    // ==================== 6. 标签页切换 ====================
    let section='drills';
    const resume={};
    function switchTab(tabNum,view){
      stopAutoPlay();
      if(isMicOn||micPending)stopMic();
      if(holdInterval){clearInterval(holdInterval);holdInterval=null;holdTimerBox.classList.add('hidden')}
      if(view)section=view;
      const usePlayer=tabNum==='3'||(tabNum==='2'&&section==='drills');
      el('subnav').classList.toggle('hidden',tabNum!=='2');
      for(const id of ['chart','drills'])el(id).setAttribute('aria-pressed',String(section===id));
      document.querySelectorAll('.tab-btn').forEach(btn=>{
        const active=btn.dataset.tab===tabNum;
        btn.classList.toggle('is-active',active);
        btn.setAttribute('aria-selected',String(active));
      });
      document.querySelectorAll('.tab-panel').forEach(p=>p.classList.toggle('hidden',p.id!=='tab-panel-'+(usePlayer?'3':tabNum)));
      document.querySelector('.tb-stat').classList.toggle('hidden',!usePlayer);
      if(!usePlayer)return;
      if(group!==tabNum){
        if(activeKeys().includes(currentSongKey))resume[group]={key:currentSongKey,index:currentSongIndex,bpm:baseBpm};
        group=tabNum;
        clearLoop();
        filterCategory=filterProgress='all';filterLevel=0;filterEasyOnly=false;filterSearch='';
        el('p3-search').value='';el('p3-easy-toggle').checked=false;
        document.querySelectorAll('#p3-category-filters button,#p3-progress-filters button').forEach(b=>b.classList.toggle('active',b.dataset.category==='all'||b.dataset.progress==='all'));
        const pos=resume[group];
        if(activeKeys().length){
          currentSongKey=pos?.key||activeKeys()[0];
          currentSongIndex=pos?.index||0;
          baseBpm=pos?.bpm||SONGS[currentSongKey].bpm;
          bpmSlider.value=baseBpm;bpmValue.textContent=baseBpm;updateSpeedDisplay();
        }
      }
      const empty=!activeKeys().length;
      document.querySelector('.stage').classList.toggle('hidden',empty);
      el('emptySongs').classList.toggle('hidden',!empty);
      document.querySelector('.import').classList.toggle('hidden',group==='2');
      el('p3-category-filters').parentElement.classList.toggle('hidden',group==='3');
      el('p3-category-filters').querySelector('[data-category="本地"]').hidden=true;
      el('p3-search').placeholder=group==='2'?'搜索专项练习或技巧':'搜索歌曲、地区或风格';
      el('p3-song-count').textContent=activeKeys().length;
      el('p3-next-song-btn').textContent=group==='2'?'下一组未通关 ›':'下一首未通关 ›';
      renderLibrary();updateMasteryUI();
      if(empty)return;
      renderSongDetail();renderSongUI(false);
      songLibrary.scrollTop=0;
      const row=songLibrary.querySelector('.active');
      if(row)songLibrary.scrollTop=row.offsetTop-songLibrary.firstElementChild.offsetTop;
    }
    el('chart').onclick=()=>switchTab('2','chart');
    el('drills').onclick=()=>switchTab('2','drills');
    document.querySelectorAll('.tab-btn').forEach(btn => {
      btn.addEventListener('click', () => switchTab(btn.dataset.tab));
    });

    function stopAutoPlay() {
      cancelTransport();
      if (autoPlayTimer) {
        clearTimeout(autoPlayTimer);
        autoPlayTimer = null;
      }
      playSession += 1; // 让尚未完成的异步启动失效
      stopActiveTone(0.05);
      autoPlayBtn.textContent = IDLE_PLAY_LABEL;
      autoPlayBtn.classList.remove('is-busy');
    }

    function restartAutoPlayIfRunning() {
      if (autoPlayTimer) startAutoPlay(false);
    }

    autoPlayBtn.addEventListener('click', () => {
      if (autoPlayTimer) stopAutoPlay();
      else startAutoPlay();
    });

    function moveNote(delta) {
      const song = SONGS[currentSongKey];
      const next = currentSongIndex + delta;
      stopAutoPlay();
      if (next < 0 || next >= song.steps.length) return;
      currentSongIndex = next;
      renderSongUI(true);
    }

    document.getElementById('prev-note-btn').addEventListener('click', () => moveNote(-1));
    document.getElementById('next-note-btn').addEventListener('click', () => moveNote(1));

    document.getElementById('stop-reset-btn').addEventListener('click', () => {
      stopAutoPlay();
      currentSongIndex = 0;
      currentPage = 0;
      renderSongUI(false);
    });

    document.querySelectorAll('.rate-btn').forEach(btn => {
      btn.addEventListener('click', () => {
        playbackRate = parseFloat(btn.dataset.rate);
        document.querySelectorAll('.rate-btn').forEach(b => {
          const active = parseFloat(b.dataset.rate) === playbackRate;
          b.className = active ? 'rate-btn is-active' : 'rate-btn';
        });
        updateSpeedDisplay();
        restartAutoPlayIfRunning();
      });
    });

    bpmSlider.addEventListener('input', () => {
      baseBpm = parseInt(bpmSlider.value, 10);
      bpmValue.textContent = baseBpm;
      updateSpeedDisplay();
      restartAutoPlayIfRunning();
    });

    scorePagePrevBtn.addEventListener('click', () => goToPage(currentPage - 1));
    scorePageNextBtn.addEventListener('click', () => goToPage(currentPage + 1));

    document.querySelectorAll('#p3-level-filters .p3-chip').forEach(b => {
      b.addEventListener('click', () => {
        filterLevel = parseInt(b.dataset.level, 10);
        renderLibrary();
      });
    });
    document.querySelectorAll('#p3-category-filters .p3-chip').forEach(b => {
      b.addEventListener('click', () => {
        filterCategory = b.dataset.category;
        document.querySelectorAll('#p3-category-filters .p3-chip').forEach(x => x.classList.toggle('active', x === b));
        renderLibrary();
      });
    });
    document.getElementById('p3-search').addEventListener('input', e => {
      filterSearch = e.target.value.trim().toLowerCase();
      renderLibrary();
    });
    document.querySelectorAll('#p3-progress-filters .p3-chip').forEach(b => {
      b.addEventListener('click', () => {
        filterProgress = b.dataset.progress;
        document.querySelectorAll('#p3-progress-filters .p3-chip').forEach(x => x.classList.toggle('active', x === b));
        renderLibrary();
      });
    });

    document.getElementById('p3-easy-toggle').addEventListener('change', (e) => {
      filterEasyOnly = e.target.checked;
      renderLibrary();
    });

    document.addEventListener('keydown', (e) => {
      const panel = document.getElementById('tab-panel-3');
      if (!activeKeys().length || !panel || panel.classList.contains('hidden')) return;
      const tag = (e.target && e.target.tagName) || '';
      if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || e.target.isContentEditable) return;
      if (e.key === 'ArrowLeft') { e.preventDefault(); goToPage(currentPage - 1); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); goToPage(currentPage + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); moveNote(-1); }
      else if (e.key === 'ArrowDown') { e.preventDefault(); moveNote(1); }
      else if (e.key === ' ' && tag !== 'BUTTON' && tag !== 'SUMMARY') {
        e.preventDefault();
        if (autoPlayTimer) stopAutoPlay(); else startAutoPlay();
      }
    });

    window.addEventListener('resize', () => { renderSongUI(false); });

    function savePractice() {
      const activeTab = document.querySelector('.tab-btn.is-active');
      const tab = activeTab ? activeTab.dataset.tab : '1';
      localStorage.setItem('dizilab.1.position', JSON.stringify({
        tab, section, currentTab2NoteKey, currentSongKey, currentSongIndex, baseBpm, playbackRate, libraryVersion: 3
      }));
    }
    window.addEventListener('DOMContentLoaded', () => {
      let saved = {};
      try { saved = JSON.parse(localStorage.getItem('dizilab.1.position') || '{}'); } catch (e) { saved = {}; }
      if (NOTE_ORDER.includes(saved.currentTab2NoteKey)) currentTab2NoteKey = saved.currentTab2NoteKey;
      renderTab2(false);
      document.getElementById('p3-song-count').textContent = String(SONG_KEYS.length);
      const key = Object.hasOwn(SONGS, saved.currentSongKey) ? saved.currentSongKey : 'air';
      currentSongKey = key; group=key.startsWith('local')?'3':'2';
      if (saved.libraryVersion === 3 && Number.isInteger(saved.currentSongIndex) && saved.currentSongIndex >= 0 &&
          saved.currentSongIndex < SONGS[key].steps.length) currentSongIndex = saved.currentSongIndex;
      currentPage = pageOfIndex(SONGS[key], currentSongIndex);
      if (saved.libraryVersion !== 3) bpmSlider.value = SONGS[key].bpm;
      else if (saved.baseBpm >= 40 && saved.baseBpm <= 120) bpmSlider.value = saved.baseBpm;
      baseBpm = parseInt(bpmSlider.value, 10);
      bpmValue.textContent = baseBpm;
      const rate = [0.25, 0.5, 0.75, 1].includes(saved.playbackRate) ? saved.playbackRate : 0.5;
      playbackRate = rate;
      document.querySelectorAll('.rate-btn').forEach(b => {
        const active = parseFloat(b.dataset.rate) === playbackRate;
        b.className = active ? 'rate-btn is-active' : 'rate-btn';
      });
      updateSpeedDisplay();
      renderLibrary();
      renderSongDetail();
      renderSongUI(false);
      switchTab(['1','2','3'].includes(saved.tab) ? saved.tab : '2',saved.section==='chart'?'chart':'drills');
      document.addEventListener('click', savePractice);
      bpmSlider.addEventListener('input', savePractice);
      window.addEventListener('pagehide', savePractice);
    });
  