// Keep playback independent of scrolling. An explicit pause survives scrolling,
// a background tab and a trip back from an activity.
export function campusFilm(video,motion) {
  const controls=document.querySelector('.film-controls');
  const toggle=document.querySelector('#film-toggle');
  const caption=controls.querySelector('.film-caption span');
  const bars=[...controls.querySelectorAll('i')];
  const lines=['Find your people.','Ask a better question.','Make the first pitch.','Celebrate together.'];
  let wanted=!motion.matches && !navigator.connection?.saveData;
  let visible=false,ready=!document.documentElement.classList.contains('opening'),last=-1;
  let frame=0;

  function progress() {
    const position=video.duration ? video.currentTime/video.duration*lines.length : 0;
    const scene=Math.min(lines.length-1,Math.floor(position));
    bars.forEach((bar,i)=>bar.style.setProperty('--played',Math.max(0,Math.min(1,position-i))));
    if (last!==scene) {
      video.dataset.scene=String(scene);
      caption.textContent=lines[scene];
      if (last>=0 && !motion.matches) caption.animate([{opacity:0,transform:'translateY(6px)'},{opacity:1,transform:'none'}],{duration:340});
      last=scene;
    }
    if (!video.paused) frame=requestAnimationFrame(progress);
  }
  function playback() {
    toggle.classList.toggle('playing',!video.paused);
    toggle.setAttribute('aria-label',video.paused?'Play video':'Pause video');
    cancelAnimationFrame(frame);
    if (!video.paused) progress();
  }
  function sync() {
    if (!ready || !visible || !wanted || document.hidden) {
      video.pause();
      return;
    }
    video.muted=true;
    video.play().catch(error=>{
      if (error.name==='AbortError') return;
      wanted=false;
      playback();
    });
  }
  controls.hidden=false;
  video.addEventListener('play',playback);
  video.addEventListener('pause',playback);
  video.addEventListener('error',()=>{
    cancelAnimationFrame(frame);
    controls.hidden=true;
    video.hidden=true;
  });
  toggle.addEventListener('click',()=>{ wanted=video.paused; sync(); });
  document.addEventListener('visibilitychange',sync);
  window.addEventListener('pageshow',sync);
  document.addEventListener('club-ready',()=>{ready=true; sync();},{once:true});
  motion.addEventListener('change',()=>{if (motion.matches) {wanted=false;sync();}});
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(([entry])=>{
      visible=entry.intersectionRatio>=.08;
      sync();
    },{threshold:[0,.08]}).observe(document.querySelector('.cinema'));
  } else {visible=true;sync();}
}

export function scrollMotion(motion) {
  const progress=document.querySelector('.page-progress');
  if (!progress) return;
  const hero=document.querySelector('.cinema');
  const art=document.querySelector('.manifesto');
  const words=[...document.querySelectorAll('.manifesto h2 span')];
  const clamp=value=>Math.min(1,Math.max(0,value));
  let pending=false;
  function render() {
    pending=false;
    const height=window.innerHeight;
    const extent=document.documentElement.scrollHeight-height;
    const film=hero?.getBoundingClientRect();
    const panel=art?.getBoundingClientRect();
    progress.style.setProperty('--read',extent>0?clamp(window.scrollY/extent):0);
    if (!hero || motion.matches) return;
    // Move the picture and title in opposite directions without locking the page.
    const leave=clamp(-film.top/film.height);
    hero.style.setProperty('--zoom',1+.14*leave);
    hero.style.setProperty('--drift',leave*15+'%');
    hero.style.setProperty('--copy-drift',leave*-60+'px');
    hero.style.setProperty('--copy-opacity',1-clamp((leave-.13)*2));
    // The paint follows the scroll position in either direction, including on touch.
    const distance=panel.height*.48+height*.29;
    const arrive=clamp((height*.95-panel.top)/distance);
    art.classList.add('filling');
    art.style.setProperty('--sketch-y',(1-arrive)*32+'px');
    art.style.setProperty('--sketch-angle',(arrive-1)*5+'deg');
    words.forEach((line,index)=>{
      line.style.setProperty('--filled',clamp(arrive*3.5-index*.92)*115-13+'%');
    });
  }
  function schedule() {
    if (!pending) {pending=true;requestAnimationFrame(render);}
  }
  window.addEventListener('scroll',schedule,{passive:true});
  window.addEventListener('resize',schedule);
  window.addEventListener('pageshow',schedule);
  motion.addEventListener('change',()=>{
    if (motion.matches) {
      art?.classList.remove('filling');
      for (const key of ['--zoom','--drift','--copy-drift','--copy-opacity']) hero?.style.removeProperty(key);
    }
    schedule();
  });
  document.fonts.ready.then(schedule);
  render();
}
