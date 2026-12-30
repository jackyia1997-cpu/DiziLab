const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const read=p=>fs.readFileSync(require('node:path').join(__dirname,'..',p),'utf8');
const mock={value:'F'};
const ctx=vm.createContext({document:{getElementById:()=>mock},localStorage:{getItem:()=>null},assert});
for(const p of ['js/notes.js','data/studies.js','js/catalog.js'])vm.runInContext(read(p),ctx);
vm.runInContext(read('js/pitch.js').split('let micPending')[0],ctx);
vm.runInContext(`
const library=loadLibrary();
assert.equal(Object.keys(library).length,12);
for(const s of validate(library)){
  for(const b of s.bars)assert.equal(b.reduce((v,n)=>v+n[1],0),4);
}
assert.throws(()=>validate({...library.air,title:'<img>'}));
assert.throws(()=>validate({...library.air,bars:[[['3',-1]]]}));
for(const sr of [44100,48000,96000]){
  for(const key of 'CDEFG'){
    tuning.value=key;transpose();
    for(const n of Object.values(NOTE_DATA)){
      const phase=2*Math.PI*n.freq/sr;
      const signal=Float32Array.from({length:2048},(_,i)=>.2*Math.sin(i*phase)+.05*Math.sin(i*phase*2));
      assert.ok(Math.abs(cents(detectPitch(signal,sr),n.freq))<3,key+' '+n.label);
    }
  }
}
assert.equal(detectPitch(new Float32Array(2048),48000),0);
let stable=tracker(),unstable=tracker();
for(let t=0;t<=2000;t+=50){
  assert.equal(stable(523.25,t),t);
  assert.equal(unstable(t%100?440:880,t),0);
}
assert.equal(stable(0,2050),0);
assert.equal(stable(523.25,2100),0);
assert.equal(stable(523.25,3100),0);
`,ctx);
console.log('PASS · 12 studies, data validation, 165 pitch cases, silence, octave jumps and dropouts');
vm.runInContext(`
const strong=Float32Array.from({length:2048},(_,i)=>{
  const phase=2*Math.PI*523.25*i/48000;
  return .05*Math.sin(phase)+.2*Math.sin(phase*2);
});
assert.ok(Math.abs(cents(detectPitch(strong,48000),523.25))<3);
const median=smooth();
median(523);median(523);
assert.equal(median(659),523);
tuning.value='F';transpose();
assert.deepEqual([523.25,587.33,659.25,698.46].map(reading),['低音 5','低音 6','低音 7','中音 1']);
`,ctx);
console.log('PASS · F fingering labels, strong second harmonic and single-frame spike');
