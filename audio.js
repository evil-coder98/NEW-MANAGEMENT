/* Centralized music/effects manager. Music keys may fall back to the configured
   inactive track when a dedicated calm/neutral track has not been supplied. */
const AudioManager = {
  tracks:{}, current:null, currentKey:null, enabled:true,
  musicKeys:new Set(["inactive","neutral","neutral2","neutral3","trumpet1","trumpet2","trumpet3","tooManyTrumpets"]),
  init(){
    this.stopMusic(); this.tracks={};
    for(const [key,path] of Object.entries(CONFIG.audio||{})){
      if(typeof path!=="string"||!path.trim()) continue;
      const audio=new Audio(path); audio.preload="auto";
      if(this.musicKeys.has(key)){audio.loop=true;audio.volume=.35;} else audio.volume=.65;
      this.tracks[key]=audio;
    }
  },
  resolve(key){
    if(this.tracks[key])return key;
    if(["neutral","neutral2","neutral3"].includes(key)&&this.tracks.inactive)return "inactive";
    return null;
  },
  playNeutral(){
    const options=["neutral","neutral2","neutral3"].filter(k=>this.tracks[k]);
    // updateTrumpets() runs every simulation tick. Keep the current calm track
    // instead of randomly selecting another track (and restarting it) each tick.
    if(options.length){
      if(options.includes(this.currentKey)&&this.current&&!this.current.paused)return;
      const pool=options.filter(k=>k!==this.currentKey);
      this.play(pool.length?pool[Math.floor(Math.random()*pool.length)]:options[0]);
      return;
    }
    if(this.tracks.inactive){
      if(this.currentKey==="inactive"&&this.current&&!this.current.paused)return;
      this.play("inactive");
    }else this.stopMusic();
  },
  play(key){
    if(!this.enabled)return;
    const resolved=this.resolve(key);
    if(!resolved){this.stopMusic();return;}
    if(this.currentKey===resolved&&this.current&&!this.current.paused)return;
    this.stopMusic();
    const a=this.tracks[resolved];this.current=a;this.currentKey=resolved;
    try{a.currentTime=0;}catch(e){}
    a.play().catch(()=>{if(this.current===a){this.current=null;this.currentKey=null;}});
  },
  stopMusic(){
    if(this.current){this.current.pause();try{this.current.currentTime=0;}catch(e){}}
    this.current=null;this.currentKey=null;
  },
  effect(key){
    if(!this.enabled||!this.tracks[key])return;
    const a=this.tracks[key].cloneNode();a.volume=this.tracks[key].volume;a.play().catch(()=>{});
  },
  setPanic(level){
    if(level<=0){this.playNeutral();return;}
    const key=level>=3?"trumpet3":level===2?"trumpet2":"trumpet1";
    this.play(key);
  }
};
AudioManager.init();
