'use strict';
(() => {
  const $ = selector => document.querySelector(selector);
  const all = selector => [...document.querySelectorAll(selector)];
  window.addEventListener('load',()=>requestAnimationFrame(()=>document.documentElement.classList.add('ready')));
  const reel = $('.reel');
  if (reel) {
    const reduce = matchMedia('(prefers-reduced-motion: reduce)');
    const order = [6,2,13,7,11,1,5,12,8,14,3,10,9,4];
    const positions = [57,48,49,47,43,50,45,46,50,52,49,50,46,55];
    const brightness = [.64,.68,.61,.83,.65,.69,.77,.74,.65,.95,.68,.64,.91,.72];
    const frames = order.map((id,i) => {
      if(!i) return reel.firstElementChild;
      const img = new Image();
      img.style.setProperty('--pos',positions[id-1]+'%');
      img.style.setProperty('--light',brightness[id-1]);
      img.alt = ''; img.decoding = 'async';
      img.src = 'photos/'+String(id).padStart(2,'0')+'.webp';
      reel.append(img);
      return img;
    });
    let i=0, paused=reduce.matches, visible=true, ticker;
    const toggle=$('.motion');
    function change(dir) {
      for(let skip=1;skip<frames.length;skip++) {
        const next=(i+dir*skip+frames.length)%frames.length;
        if (!frames[next].naturalWidth) continue;
        reel.querySelector('.before')?.classList.remove('before');
        frames[i].className='before';frames[next].className='now';
        i=next;
        break;
      }
    }
    function run() {
      clearInterval(ticker);
      toggle.setAttribute('aria-label',paused?'Продолжить смену фотографий':'Приостановить смену фотографий');
      toggle.classList.toggle('still',paused);
      if(!paused && visible && !document.hidden && !$('dialog[open]')) ticker=setInterval(()=>change(1),820);
    }
    reduce.addEventListener('change',e=>{paused=e.matches;run()});
    toggle.onclick=()=>{paused=!paused;run()};
    document.addEventListener('visibilitychange',run);
    document.addEventListener('modal-change',run);
    new IntersectionObserver(([e])=>{visible=e.isIntersecting;run()}).observe(reel);
    let start;
    const hero=$('.hero');
    hero.addEventListener('touchstart',e=>{start=e.touches[0]}, {passive:true});
    hero.addEventListener('touchend',e=>{
      if(!start)return;
      let t=e.changedTouches[0],x=t.clientX-start.clientX,y=t.clientY-start.clientY;
      if(Math.abs(x)>45 && Math.abs(x)>Math.abs(y)*1.6){change(x<0?1:-1);run()}
      start=null;
    });
    document.addEventListener('keydown',e=>{
      if(!visible||$('dialog[open]')||e.target.matches('input,button,a'))return;
      if (e.key==='ArrowLeft'||e.key==='ArrowRight'){change(e.key==='ArrowLeft'?-1:1);run()}
    });
    run();
  }

  // The invisible native slider keeps full keyboard support.
  for (const input of all('[data-heal] input')) {
    const block=input.closest('[data-heal]');
    const apply=()=>{
      block.style.setProperty('--split',input.value+'%');
      input.setAttribute('aria-valuetext',input.value+'% кадра сразу после сеанса');
    };
    input.addEventListener('input',apply); apply();
  }

  const signal=()=>document.dispatchEvent(new Event('modal-change'));
  function show(dialog){
    dialog.showModal();
    dialog.scrollTop=0;
    signal();
  }
  for(const trigger of all('[data-dialog]')) trigger.onclick=()=>show(document.getElementById(trigger.dataset.dialog));
  for(const dialog of all('dialog')) {
    dialog.querySelector('.dismiss').onclick=()=>dialog.close();
    dialog.addEventListener('close',signal);
    dialog.addEventListener('click',e=>{
      if(e.target===dialog || e.target.closest('a[href*="#"]')) dialog.close();
    });
  }
  const linkedDialog = document.getElementById(location.hash.slice(1));
  if (linkedDialog instanceof HTMLDialogElement) show(linkedDialog);
  const lightbox=$('#photo');
  for(const photo of all('[data-enlarge]')) {
    photo.onclick=()=>{
      const view=lightbox.querySelector('img'), current=photo.querySelector('img');
      view.src=current.src;view.alt=current.alt;
      lightbox.querySelector('p').textContent=current.alt;
      show(lightbox);
    };
  }
})();
