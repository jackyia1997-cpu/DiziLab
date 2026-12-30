    const NOTE_ORDER = ['5L', '6L', '7L', '1', '2', '3', '4', '5', '6', '7', '1H'];

    const NOTE_DATA = {
      '5L': { key: '5L', num: '5', octave: -1, shortLabel: '5低', label: '低音 5', solfege: 'Sol', freq: 523.25, holes: [1, 1, 1, 1, 1, 1], breath: '缓气（嘴唇放松，温柔吹）', fingers: '6 个孔全部按严实' },
      '6L': { key: '6L', num: '6', octave: -1, shortLabel: '6低', label: '低音 6', solfege: 'La',  freq: 587.33, holes: [1, 1, 1, 1, 1, 0], breath: '缓气（轻缓平稳）',         fingers: '抬起右手无名指（第1孔开）' },
      '7L': { key: '7L', num: '7', octave: -1, shortLabel: '7低', label: '低音 7', solfege: 'Si',  freq: 659.25, holes: [1, 1, 1, 1, 0, 0], breath: '缓气（保持气息均匀）',     fingers: '右手只按食指（第1、2孔开）' },
      '1':  { key: '1',  num: '1', octave: 0,  shortLabel: '1',   label: '中音 1', solfege: 'Do',  freq: 698.46, holes: [1, 1, 1, 0, 0, 0], breath: '平气（最舒服的自然气息）', fingers: '左手 3 指全按，右手 3 指全开' },
      '2':  { key: '2',  num: '2', octave: 0,  shortLabel: '2',   label: '中音 2', solfege: 'Re',  freq: 783.99, holes: [1, 1, 0, 0, 0, 0], breath: '平气（口风略收紧）',       fingers: '只按左手食指、中指' },
      '3':  { key: '3',  num: '3', octave: 0,  shortLabel: '3',   label: '中音 3', solfege: 'Mi',  freq: 880.00, holes: [1, 0, 0, 0, 0, 0], breath: '平气（轻松通透）',         fingers: '只按左手食指（第6孔按）' },
      '4':  { key: '4',  num: '4', octave: 0,  shortLabel: '4',   label: '中音 4', solfege: 'Fa',  freq: 932.33, holes: [0, 1, 1, 0, 0, 0], breath: '平气（注意左手无名指按严）', fingers: '叉指：左手抬食指，按中/无名指' },
      '5':  { key: '5',  num: '5', octave: 0,  shortLabel: '5',   label: '中音 5', solfege: 'Sol', freq: 1046.50, holes: [1, 1, 1, 1, 1, 1], breath: '急气（口风集中，气流更快）', fingers: '6 孔全按（靠急气吹高八度）' },
      '6':  { key: '6',  num: '6', octave: 0,  shortLabel: '6',   label: '中音 6', solfege: 'La',  freq: 1174.66, holes: [1, 1, 1, 1, 1, 0], breath: '急气（气流集中细长）',     fingers: '抬起右手无名指（急气）' },
      '7':  { key: '7',  num: '7', octave: 0,  shortLabel: '7',   label: '中音 7', solfege: 'Si',  freq: 1318.51, holes: [1, 1, 1, 1, 0, 0], breath: '急气（保持吹孔角度稳定）', fingers: '右手只按食指（急气）' },
      '1H': { key: '1H', num: '1', octave: 1,  shortLabel: '1高', label: '高音 1', solfege: 'Do',  freq: 1396.91, holes: [1, 1, 1, 0, 0, 0], breath: '急气（口风收小、气速加快）', fingers: '左手 3 指全按，右手全开（急气）' },
    };

    // 纯 HTML + CSS 简谱数字渲染（带高低音圆点，绝无乱码）
    function renderJianpuHTML(note) {
      const topDot = note.octave > 0 ? '<span class="jianpu-dot"></span>' : '<span class="jianpu-spacer"></span>';
      const bottomDot = note.octave < 0 ? '<span class="jianpu-dot"></span>' : '<span class="jianpu-spacer"></span>';
      return `<span class="jianpu-note">${topDot}<span class="jianpu-num">${note.num}</span>${bottomDot}</span>`;
    }

    // ==================== 3. 纯 HTML + CSS 6 孔竹笛指法图 ====================
    function createDiziHTML(note, compact = false) {
      const fingerNames = ['左食', '左中', '左无', '右食', '右中', '右无'];
      const holesHTML = note.holes.map((closed, i) => {
        const cls = closed ? 'hole-closed' : 'hole-open';
        const stateText = closed ? '按' : '开';
        return `
          <div class="dz-hole-col">
            <div class="dz-hole ${cls}" title="第${6 - i}孔 ${fingerNames[i]}：${stateText}"></div>
            <span class="dz-fn">${fingerNames[i]}·${6-i}</span>
            <span class="dz-st ${closed ? 'on' : ''}">${stateText}</span>
          </div>`;
      }).join('');
      return `
        <div class="dz ${compact ? 'dz-compact' : ''}">
          <div class="bamboo-pipe">
            <div class="dz-mouth"><div class="dz-blow"></div><span>吹孔</span></div>
            <div class="dz-mouth"><div class="dz-mem"></div><span>膜位</span></div>
            <div class="dz-sep"></div>
            <div class="dz-holes">${holesHTML}</div>
          </div>
          <div class="dz-legend">
            <span>吹口端（靠嘴唇）</span>
            <span><span><i class="hole-closed"></i>按严</span><span><i class="hole-open"></i>松开</span></span>
          </div>
        </div>`;
    }

