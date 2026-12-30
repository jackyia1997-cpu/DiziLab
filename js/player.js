let loopA=null,loopB=null;
const voices=new Set();
const firstOf=bar=>SONGS[currentSongKey].steps.findIndex(s=>s.bar===bar);
function refreshLoop(){
  el('loopA').textContent=loopA===null?'设 A':'A · '+(loopA+1);
  el('loopB').textContent=loopB===null?'设 B':'B · '+(loopB+1)+' ↻';
  el('clear').hidden=loopA===null;
  el('loopB').disabled=loopA===null;
}
function clearLoop(){loopA=loopB=null;refreshLoop()}
function alignLoop(){
  const bar=SONGS[currentSongKey].steps[currentSongIndex].bar;
  if(loopB!==null&&(bar<loopA||bar>loopB)){
    currentSongIndex=firstOf(loopA);renderSongUI(false);
  }
}
el('loopA').onclick=()=>{
  stopAutoPlay();loopA=SONGS[currentSongKey].steps[currentSongIndex].bar;loopB=null;
  refreshLoop();showToast('起点已选 · 点击结束小节中的任意音，再按「设 B」');
};
el('loopB').onclick=()=>{
  stopAutoPlay();loopB=SONGS[currentSongKey].steps[currentSongIndex].bar;
  if(loopB<loopA)[loopA,loopB]=[loopB,loopA];
  currentSongIndex=firstOf(loopA);renderSongUI(false);
  showToast('循环第 '+(loopA+1)+' 至 '+(loopB+1)+' 小节');
};
el('clear').onclick=()=>{stopAutoPlay();clearLoop()};
function cancelTransport(){
  if(following)stopMic();
  for(const oscillator of voices){oscillator.stop();oscillator.disconnect()}
  voices.clear();
}
function voice(ctx,hz,start,length,click=false){
  const osc=ctx.createOscillator(),amp=ctx.createGain();
  osc.type=click?'sine':'triangle';osc.frequency.value=hz;
  const peak=click ? .095 : .14;
  amp.gain.setValueAtTime(0,start);
  amp.gain.linearRampToValueAtTime(peak,start+Math.min(.018,length/4));
  amp.gain.exponentialRampToValueAtTime(.0001,start+length);
  if(!click)amp.gain.setValueAtTime(peak*.85,start+length*.83);
  osc.connect(amp).connect(ctx.destination);
  voices.add(osc);osc.onended=()=>{voices.delete(osc);amp.disconnect()};
  osc.start(start);osc.stop(start+length);
}
// Queue audio on the context clock. UI refreshes never determine note onset.
async function startAutoPlay(withPrep=true){
  stopAutoPlay();
  const token=playSession,ctx=ensureAudioContext();
  const song=SONGS[currentSongKey],steps=song.steps;
  if(withPrep && autoPlayBtn.dataset.finished===currentSongKey && currentSongIndex===steps.length-1 && loopB===null)currentSongIndex=0;
  delete autoPlayBtn.dataset.finished;
  alignLoop();
  autoPlayBtn.classList.add('is-busy');autoPlayBtn.textContent='暂停';
  autoPlayTimer=-1;
  try{await ctx.resume()}catch{stopAutoPlay();showToast('请启用浏览器音频');return}
  if(token!==playSession)return;
  const beat=60/getEffectiveBpm(),[top,unit]=song.meter.split('/').map(parseFloat);
  const pulse=4/unit;
  let lead=withPrep&&el('prep').checked?top:0;
  let time=ctx.currentTime+.055,index=currentSongIndex,first=true;
  const queue=[];
  function tick(){
    if(token!==playSession)return;
    const now=ctx.currentTime;
    if(time<now-.25){stopAutoPlay();showToast('播放已暂停，点击继续');return}
    while(time<now+.15 && index<steps.length){
      if(lead){
        voice(ctx,lead===top?1550:1050,time,.055,true);
        queue.push({time,label:'预备 '+lead--});time+=beat*pulse;continue;
      }
      const st=steps[index];
      queue.push({time,index});
      if(st.note!=='0'&&(!st.hold||first))
        voice(ctx,NOTE_DATA[st.note].freq,time,getSustainedBeats(steps,index)*beat*.95);
      let offset=0;
      for(let j=index-1;j>=0&&steps[j].bar===st.bar;j--)offset+=steps[j].beats;
      if(el('metro').checked){
        for(let pos=Math.ceil(offset/pulse)*pulse;pos<offset+st.beats;pos+=pulse)
          voice(ctx,pos?950:1550,time+(pos-offset)*beat,.045,true);
      }
      first=false;time+=st.beats*beat;index++;
      if(loopB!==null&&(!steps[index]||steps[index].bar>loopB))index=firstOf(loopA);
    }
    while(queue.length&&queue[0].time<=now){
      const event=queue.shift();
      autoPlayBtn.textContent=event.label||'Ⅱ 暂停';
      if(!event.label){currentSongIndex=event.index;renderSongUI(false);savePractice()}
    }
    if(index>=steps.length&&now>=time){autoPlayBtn.dataset.finished=currentSongKey;stopAutoPlay();showToast('本次跟练完成');return}
    autoPlayTimer=setTimeout(tick,18);
  }
  tick();
}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){stopAutoPlay();if(micPending||isMicOn)stopMic()}
});

