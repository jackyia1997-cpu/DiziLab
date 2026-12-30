// Normalized autocorrelation. Select the first strong local peak, then interpolate.
function detectPitch(buf,sr) {
  const limit=Math.floor(sr/235), n=buf.length-limit;
  let energy=0;
  for(let i=0;i<n;i++) energy+=buf[i]**2;
  if(n<128||energy/n<0.000144)return 0;
  let left=0,mid=0;
  const peaks=[];
  for(let lag=Math.floor(sr/2200);lag<=limit;lag++){
    let dot=0,power=0;
    for(let i=0;i<n;i++){const y=buf[i+lag];dot+=buf[i]*y;power+=y*y}
    const right=2*dot/(energy+power);
    if(mid>.84 && mid>right && mid>=left && left>0)
      peaks.push({score:mid,hz:sr/(lag-1+.5*(left-right)/(left-2*mid+right))});
    left=mid;mid=right;
  }
  // A strong overtone can create an earlier, weaker correlation peak.
  const best=Math.max(0,...peaks.map(p=>p.score));
  return peaks.find(p=>p.score>=best-.032)?.hz||0;
}
const cents=(hz,ref)=>1200*Math.log2(hz/ref);
function tracker(){
  let ref=0,first=0,last=0;
  return (hz,t)=>{
    if(!hz||!ref||t-last>150||Math.abs(cents(hz,ref))>35){ref=hz;first=t}
    last=t;
    return t-first;
  }
}
function reading(hz){
  if(!hz)return '—';
  const near=NOTE_ORDER.map(k=>NOTE_DATA[k]).sort((a,b)=>Math.abs(cents(hz,a.freq))-Math.abs(cents(hz,b.freq)))[0];
  return Math.abs(cents(hz,near.freq))<=50?near.label:'音阶外';
}
function smooth(){
  const batch=[];
  return hz=>{
    if(!hz){batch.length=0;return 0}
    batch.push(hz);if(batch.length>3)batch.shift();
    return [...batch].sort((a,b)=>a-b)[Math.floor(batch.length/2)];
  }
}
let micPending=false,micGeneration=0,following=false,track=tracker();
let filterHz=smooth();
const aim=el('aim');
for(const k of NOTE_ORDER)aim.add(new Option(NOTE_DATA[k].label,k));
function resetAim(){
  filterHz=smooth();track=tracker();passedLevel1=false;
  const goal=NOTE_DATA[aim.value];
  el('aimInfo').textContent=goal?goal.fingers+' · '+freqToNoteName(goal.freq)+' · '+goal.freq.toFixed(1)+' Hz':tuning.value+' 调 · 筒音作 5 · 任意稳定单音';
  micBadge.classList.remove('is-passed');
  micBadgeText.textContent='保持稳定 2 秒';
  micProgressPct.textContent=micProgressBar.style.width='0%';
  micHoldText.textContent='连续稳定 0.0 / 2.0 秒';
  micPitchText.textContent=micFreqText.textContent='—';
  el('tune').textContent='A4 = 440 Hz';
  el('pitchHint').textContent=goal?'按目标指法吹奏，音高进入 ±40 音分后开始计时。':'字母表示音名，数字表示八度。例如 C5 和 D5 是同一八度的两个音。';
}
aim.onchange=resetAim;tuning.addEventListener('change',resetAim);
resetAim();
let previousHit='',hitStart=null,restStart=null;
function cancelListening(){
  micGeneration++;micPending=false;following=false;track=tracker();filterHz=smooth();
  previousHit='';hitStart=restStart=null;
  el('follow').textContent='听音跟练';
  el('feedback').textContent='';
  toggleMicBtn.disabled=false;
}
function listenStep(hz,t){
  const song=SONGS[currentSongKey], step=song.steps[currentSongIndex];
  const feedback=el('feedback');
  if(step.note==='0'){
    restStart??=t;
    feedback.textContent='休止 · 换气';
    if(t-restStart<step.beats*60000/getEffectiveBpm())return;
    previousHit='';
  }else{
    const goal=NOTE_DATA[step.note], delta=cents(hz,goal.freq);
    if(!hz||Math.abs(delta)>40){
      previousHit=''; hitStart=null;
      feedback.textContent='目标 '+goal.label+' '+freqToNoteName(goal.freq)+(hz?' · 实测 '+reading(hz)+' '+freqToNoteName(hz):'')+' · '+(!hz?'等你吹响':(delta>0?'偏高 ':'偏低 ')+Math.round(Math.abs(delta))+' 音分');
      return;
    }
    if(previousHit===step.note){feedback.textContent='同音再吹 · 先断气再起音';return}
    hitStart??=t;feedback.textContent='音准合适 · 保持';
    if(t-hitStart<240)return;
    previousHit=step.note;
  }
  hitStart=restStart=null;
  let next=currentSongIndex+1;
  while(song.steps[next]?.hold)next++;
  if(loopB!==null && (!song.steps[next]||song.steps[next].bar>loopB))next=firstOf(loopA);
  if(next>=song.steps.length){stopMic();showToast('逐音跟练完成');return}
  currentSongIndex=next;renderSongUI(false);savePractice();
}
function analyzeMic(t){
  if(!isMicOn)return;
  micRafId=requestAnimationFrame(analyzeMic);
  if(t-lastFrameTime<35)return;
  lastFrameTime=t;
  const buf=new Float32Array(micAnalyser.fftSize);
  micAnalyser.getFloatTimeDomainData(buf);
  const raw=detectPitch(buf,micAudioCtx.sampleRate);
  const hz=filterHz(raw);
  if(following){listenStep(hz,t);return}
  const vol=Math.min(100,Math.round(Math.sqrt(buf.reduce((s,v)=>s+v*v,0)/buf.length)*360))+'%';
  micVolumeText.textContent=micVolumeBar.style.width=vol;
  const goal=NOTE_DATA[aim.value];
  micFreqText.textContent=hz?freqToNoteName(hz)+' · '+hz.toFixed(1)+' Hz':'—';
  micPitchText.textContent=reading(hz);
  const dev=hz?Math.round(goal?cents(hz,goal.freq):cents(hz,440)-100*Math.round(cents(hz,440)/100)):0;
  el('tune').textContent=hz?(goal?'相对目标 ':'相对最近音 ')+(dev>0?'+':'')+dev+' 音分':'等待稳定单音';
  el('pitchHint').textContent=!hz?'请吹一个持续的单音':goal?
    (Math.abs(dev)<=40?'已对准 '+goal.label+'，保持气息。':'目标 '+goal.label+' · 当前偏'+(dev>0?'高':'低')+Math.abs(dev)+' 音分。请核对笛调、孔位和按孔密封。'):
    '当前按 '+tuning.value+' 调换算。'+(reading(hz)==='音阶外'?'该音超出当前指法表，请核对笛调。':'音名中的数字代表八度，简谱显示在右侧。');
  const ms=Math.min(2000,track(goal&&Math.abs(cents(raw,goal.freq))>40?0:raw,t));
  micProgressPct.textContent=micProgressBar.style.width=Math.floor(ms/20)+'%';
  micHoldText.textContent='连续稳定 '+(ms/1000).toFixed(1)+' / 2.0 秒';
  if(ms>=2000&&!passedLevel1){
    passedLevel1=true;micBadge.classList.add('is-passed');micBadgeText.textContent='已通关 · 长音 2 秒';
    showToast('长音达标，试试下一关的指法练习');
  }
}
async function listen(mode){
  if(micPending||isMicOn){stopMic();return}
  stopAutoPlay();
  if(!mode)resetAim();
  const token=++micGeneration;
  micPending=true;following=mode;
  const button=mode?el('follow'):toggleMicBtn;
  button.textContent='等待麦克风…';
  try{
    const ctx=micAudioCtx=new AudioContext();
    await ctx.resume();
    if(token!==micGeneration)return;
    const stream=await navigator.mediaDevices.getUserMedia({audio:{echoCancellation:false,noiseSuppression:false,autoGainControl:false}});
    if(token!==micGeneration){stream.getTracks().forEach(t=>t.stop());return}
    micStream=stream;
    micAnalyser=ctx.createAnalyser();micAnalyser.fftSize=ctx.sampleRate>96000?8192:2048;
    ctx.createMediaStreamSource(stream).connect(micAnalyser);
    micPending=false;isMicOn=true;
    button.textContent=mode?'停止听音':'关闭麦克风';
    micStatusText.textContent='本机实时分析 · 保持同一音高 2 秒';
    if(mode)alignLoop();
    micRafId=requestAnimationFrame(analyzeMic);
  }catch(err){
    if(token!==micGeneration)return;
    stopMic();showToast('请检查麦克风权限，并使用 Chrome 或 Edge 打开');
  }
}
toggleMicBtn.onclick=()=>listen(false);
el('follow').onclick=()=>listen(true);
window.addEventListener('pagehide',()=>{stopAutoPlay();if(isMicOn||micPending)stopMic()});

