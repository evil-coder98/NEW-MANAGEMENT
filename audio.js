/* =========================================================
   AUDIO CONFIGURATION
   Put audio file paths in CONFIG.audio in data.js.
   Empty paths are intentionally silent. Browsers require a user
   gesture before audio can begin.
   ========================================================= */
const AudioManager = {
  tracks:{}, current:null, currentKey:null, enabled:true,
  init(){
    for(const [key,path] of Object.entries(CONFIG.audio)){
      if(!path) continue;
      const audio=new Audio(path); audio.preload="auto";
      if(["inactive","neutral","neutral2","neutral3","trumpet1","trumpet2","trumpet3","tooManyTrumpets"].includes(key)){
        audio.loop=true; audio.volume=.35;
      } else audio.volume=.65;
      this.tracks[key]=audio;
    }
  },
  playNeutral(){
    const options=["neutral","neutral2","neutral3"].filter(k=>this.tracks[k]);
    if(!options.length){this.stopMusic();return;}
    const last=this.currentKey;const pool=options.filter(k=>k!==last);this.play(pool.length?pool[Math.floor(Math.random()*pool.length)]:options[0]);
  },
  play(key){
    if(!this.enabled)return;
    if(!this.tracks[key]){this.stopMusic();return;}
    if(this.currentKey===key && this.current && !this.current.paused) return;
    this.stopMusic();
    const a=this.tracks[key]; this.current=a; this.currentKey=key;
    a.currentTime=0; a.play().catch(()=>{if(this.current===a){this.current=null;this.currentKey=null;}});
  },
  stopMusic(){
    if(this.current){this.current.pause();this.current.currentTime=0;}
    this.current=null;this.currentKey=null;
  },
  effect(key){
    if(!this.enabled || !this.tracks[key]) return;
    const a=this.tracks[key].cloneNode();a.volume=this.tracks[key].volume;a.play().catch(()=>{});
  },
  setPanic(level){
    if(level<=0){if(!["neutral","neutral2","neutral3"].includes(this.currentKey))this.playNeutral();return;}
    const key=level>=3?"trumpet3":level===2?"trumpet2":"trumpet1";
    this.play(key);
  }
};
AudioManager.init();
