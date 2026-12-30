    // ==================== 4. 浏览器内置 Web Audio 合成笛音 ====================
    let audioCtx = null;
    let activeOscNodes = [];

    function ensureAudioContext() {
      if (!audioCtx) {
        const Ctx = window.AudioContext || window.webkitAudioContext;
        if (Ctx) audioCtx = new Ctx();
      }
      if (audioCtx && audioCtx.state === 'suspended') {
        audioCtx.resume();
      }
      return audioCtx;
    }

    function stopActiveTone(fadeSec = 0.04) {
      if (!audioCtx || activeOscNodes.length === 0) return;
      const now = audioCtx.currentTime;
      activeOscNodes.forEach(({ osc, osc2, master }) => {
        try {
          master.gain.cancelScheduledValues(now);
          const currentGain = Math.max(0.001, master.gain.value);
          master.gain.setValueAtTime(currentGain, now);
          master.gain.exponentialRampToValueAtTime(0.0001, now + fadeSec);
          osc.stop(now + fadeSec + 0.02);
          osc2.stop(now + fadeSec + 0.02);
        } catch (e) {
          // 忽略已停止的节点
        }
      });
      activeOscNodes = [];
    }

    function playFluteTone(freq, duration = 0.65, startDelaySec = 0.02) {
      const ctx = ensureAudioContext();
      if (!ctx) return;

      // 停止上一音，避免叠音爆音
      stopActiveTone(0.03);

      const now = ctx.currentTime + Math.max(0.005, startDelaySec);
      const osc = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      const gain = ctx.createGain();
      const gain2 = ctx.createGain();
      const master = ctx.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      osc2.type = 'triangle';
      osc2.frequency.setValueAtTime(freq * 2, now);

      gain.gain.setValueAtTime(0.85, now);
      gain2.gain.setValueAtTime(0.12, now);

      const attack = Math.min(0.08, duration * 0.15);
      const release = Math.min(0.16, duration * 0.25);

      master.gain.setValueAtTime(0.0001, now);
      master.gain.exponentialRampToValueAtTime(0.26, now + attack);
      master.gain.setValueAtTime(0.22, now + Math.max(attack + 0.01, duration - release));
      master.gain.exponentialRampToValueAtTime(0.0001, now + duration);

      osc.connect(gain).connect(master);
      osc2.connect(gain2).connect(master);
      master.connect(ctx.destination);

      osc.start(now);
      osc2.start(now);
      osc.stop(now + duration + 0.03);
      osc2.stop(now + duration + 0.03);

      const nodeBundle = { osc, osc2, master };
      activeOscNodes.push(nodeBundle);
      osc.onended = () => {
        activeOscNodes = activeOscNodes.filter(item => item !== nodeBundle);
      };
    }
