'use strict';
(() => {
  const room = document.getElementById('fitting');
  const $ = s => room.querySelector(s), all = s => [...room.querySelectorAll(s)];
  const canvas = $('#view'), ctx = canvas.getContext('2d', {alpha:false});
  const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
  const wider = $('.wider'), compare = $('.replay'), pins = $('.hotspots');
  const parts = all('[data-part]'), inks = all('[data-ink]'), angles = all('[data-view]');
  const size = $('#inkSize'), rotation = $('#inkAngle'), hint = $('#fitHint');
  const pointer = document.createElement('button');
  pointer.className = 'move-ink';
  pointer.setAttribute('aria-label','Сдвинуть рисунок. Используй клавиши со стрелками или перетащи мышью.');
  pointer.hidden=true;
  canvas.after(pointer);
  const load = file => {
    const image = new Image();
    image.onload = () => paint();
    image.src = 'model/'+file+'.webp';
    return image;
  };
  // Full-body landmarks and the corresponding high-resolution skin frames.
  // The last four parameters describe the width/height of the placement area,
  // the direction along the limb, and the percentage of the full image in the crop.
  const areas=[
    ['front','collar',.497,.200,.50,.604,.56,.316,0,.61],
    ['side','arm',.531,.226,.504,.502,.425,.55,6,.34],
    ['front','wrist',.262,.406,.50,.495,.39,.585,18,.22],
    ['back','back',.50,.201,.49,.49,.57,.62,0,.66],
    ['back','leg',.377,.769,.47,.475,.321,.575,3,.325],
    ['side','ankle',.645,.875,.477,.455,.348,.461,-5,.256]
  ].map(([view,name,x,y,cx,cy,w,h,tilt,span],i)=>({
    view,photo:load('detail-'+name),name,x,y,cx,cy,w,h,tilt,span,label:parts[i].textContent
  }));
  const models = {front:load('front'),back:load('back'),side:load('side')};
  let view='front', place=null, target=null, ink=inks[0], zoom=0;
  let lastHit=null, down=null, offsetX=0, offsetY=0, hidden=false;
  let plan=0, reveal=1, blend=1, oldView=null;
  let w=0,h=0;
  const lerp=(a,b,t)=>a+(b-a)*t;
  const clamp=(x,l=0,r=1)=>Math.max(l,Math.min(r,x));
  const ramp=t=>(t=clamp(t),t*t*(3-2*t));
  const ready=im=>im.complete && im.naturalWidth>0;
  const angleName={front:'спереди',side:'сбоку',back:'сзади'};
  function fitCanvas(){
    const bounds=canvas.getBoundingClientRect();
    const dpr=Math.min(window.devicePixelRatio||1,2.5,1800/Math.max(bounds.width,bounds.height));
    canvas.width=w=Math.max(1,Math.round(bounds.width*dpr));
    canvas.height=h=Math.max(1,Math.round(bounds.height*dpr));
    ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
    paint();
  }
  function bodyBox(dir, part, t) {
    const image=models[dir];
    const baseH=Math.min(h*.925,w*1.7), baseW=baseH*941/1672;
    const fw=part ? Math.min(9.5,Math.max(2.6,w/(baseW*part.span))) : 1;
    const z=fw**t;
    const bw=baseW*z, bh=baseH*z;
    const centerX=part?.x??.5,centerY=part?.y??.5;
    const fx=w*.5;
    const x=fx-lerp(.50,centerX,t)*bw;
    const y=lerp(baseH*.5,h*.5,t)-lerp(.5,centerY,t)*bh;
    return {x,y,bw,bh,image};
  }
  function drawBody(box){
    const {image,x,y,bw,bh}=box;
    if(!ready(image))return;
    const iw=image.naturalWidth,ih=image.naturalHeight;
    // Mirror the seamless background outward from the same pixel on either side.
    const edge=iw*.055;
    ctx.save();
    ctx.translate(x,y);
    if (y>0)ctx.drawImage(image,0,0,iw,4,0,-y,bw,y+1);
    if (y+bh<h)ctx.drawImage(image,0,ih-8,iw,8,0,bh-1,bw,h-y-bh+2);
    ctx.scale(-1,1);
    for (const [sx,dx,length] of [[0,-1,x+1],[iw-edge,-(w-x),w-x-bw+1]]) {
      if(length<1)continue;
      ctx.drawImage(image,sx,0,edge,ih,dx,0,length,bh);
      if(y+bh<h)ctx.drawImage(image,sx,ih-8,edge,8,dx,bh-1,length,h-y-bh+2);
      if(y>0)ctx.drawImage(image,sx,0,edge,4,dx,-y,length,y+1);
    }
    ctx.restore();
    ctx.drawImage(image,x,y,bw,bh);
  }
  function detailBox(a){
    const r=a.photo.naturalHeight/a.photo.naturalWidth||1;
    const dw=Math.max(w,h/r)*(1+.055*(1-zoom)),dh=dw*r;
    return {dw,dh,x:(w-dw)/2,y:(h-dh)/2};
  }
  const move=(x,y,r)=>[x*Math.cos(r)-y*Math.sin(r),x*Math.sin(r)+y*Math.cos(r)];
  // Keep the entire rotated design within skin, including at the largest scale.
  function placement(a,b,im){
    const axis=a.tilt*Math.PI/180;
    let relative=Number(rotation.value)*Math.PI/180;
    const horizontal=im.naturalWidth/im.naturalHeight>1.5;
    if(horizontal && ['wrist','leg','ankle'].includes(a.name)) relative-=Math.PI/2;
    const maxW=Math.min(a.w*b.dw,.77*w),maxH=Math.min(a.h*b.dh,.68*h);
    const sine=Math.abs(Math.sin(relative)),cosine=Math.abs(Math.cos(relative));
    const width=im.naturalWidth||1,height=im.naturalHeight||1;
    const s=Math.min(maxW/(width*cosine+height*sine),maxH/(height*cosine+width*sine))*Number(size.value)/126;
    const iw=width*s,ih=height*s;
    const limX=(maxW-iw*cosine-ih*sine)/2;
    const limY=(maxH-ih*cosine-iw*sine)/2;
    const [dx,dy]=move(clamp(offsetX*b.dw,-limX,limX),clamp(offsetY*b.dh,-limY,limY),axis);
    return {x:b.x+a.cx*b.dw+dx,y:b.y+a.cy*b.dh+dy,iw,ih,angle:relative+axis,axis,dx,dy,b};
  }
  function drawInk(im,pos,t,opacity){
    if(!ready(im)||hidden||opacity<.001)return;
    const {x,y,iw,ih,angle}=pos;
    ctx.save();
    ctx.translate(x,y);ctx.rotate(angle);
    ctx.globalCompositeOperation='multiply';
    ctx.globalAlpha=opacity*.86;
    if(t<1){
      // Sweep the pigment across the surface with a slightly uneven wet edge.
      ctx.beginPath();ctx.moveTo(-iw,-ih);ctx.lineTo(iw,-ih);
      for(let n=30;n>=0;n--){
        const f=n/30;
        ctx.lineTo((f-.5)*iw,ih*(t*1.23-.625+.045*Math.sin(n*.38)+.025*Math.cos(n*.76)));
      }
      ctx.closePath();ctx.clip();
    }
    if(iw>42 && ih>22){
      // Narrow strips around the sides follow the curvature of an arm or a leg.
      const strips=Math.min(68,Math.ceil(iw/3));
      const radius=.48, k=Math.sin(radius);
      for(let n=0;n<strips;n++){
        const f=n/strips, next=(n+1)/strips;
        const x1=Math.sin((f*2-1)*radius)/k*.50*iw;
        const x2=Math.sin((next*2-1)*radius)/k*.50*iw;
        const bend=(f-.5)**2;
        const height=ih*(1-.058*bend);
        ctx.drawImage(im,im.naturalWidth*f,0,im.naturalWidth/strips,im.naturalHeight,
          x1,-.5*height+bend*Math.min(iw,ih)*.063,x2-x1+.48,height);
      }
    }else ctx.drawImage(im,-iw*.5,-ih*.5,iw,ih);
    ctx.restore();
  }
  function paint(){
    if(!w || !h)return;
    ctx.fillStyle='#c9b19e';ctx.fillRect(0,0,w,h);
    const a=place!==null&&areas[place].view===view?areas[place]:null;
    const body=bodyBox(view,a,zoom);
    if(oldView && blend<1)drawBody(bodyBox(oldView,null,0));
    ctx.globalAlpha=blend;drawBody(body);ctx.globalAlpha=1;
    const im=ink.firstElementChild;
    const close=a && ready(a.photo) ? ramp((zoom-.62)/.365) : 0;
    if(a && ready(im)){
      const b=detailBox(a),pos=placement(a,b,im);
      if(close<1) {
        const ratio=body.bw*a.span/b.dw;
        drawInk(im,{...pos,x:body.x+a.x*body.bw+pos.dx*ratio,y:body.y+a.y*body.bh+pos.dy*ratio,
          iw:pos.iw*ratio,ih:pos.ih*ratio},1,(1-close)*reveal);
      }
      if(close>0) {
        ctx.globalAlpha=close;ctx.drawImage(a.photo,b.x,b.y,b.dw,b.dh);ctx.globalAlpha=1;
        drawInk(im,pos,reveal,close);
        lastHit=pos;
      }
    }
    canvas.classList.toggle('closeup',zoom>.995);
    pointer.hidden=zoom<.995||!a||hidden||!lastHit;
    if(!pointer.hidden){
      const {x,y,iw,ih,angle}=lastHit;
      Object.assign(pointer.style,{left:x/w*100+'%',top:y/h*100+'%',width:iw/w*100+'%',height:ih/h*100+'%',transform:'translate(-50%,-50%) rotate('+angle+'rad)'});
    }
    pins.hidden=zoom>.001||blend<.99||target!==null||!ready(models[view]);
    if(!pins.hidden){
      for(const btn of pins.children) {
        const area=areas[btn.dataset.at];
        btn.hidden=area.view!==view;
        btn.style.left=(body.x+area.x*body.bw)/w*100+'%';
        btn.style.top=(body.y+area.y*body.bh)/h*100+'%';
      }
    }
  }
  function ui(){
    parts.forEach((button,i)=>button.setAttribute('aria-pressed',i===target));
    angles.forEach(btn=>btn.setAttribute('aria-pressed',btn.dataset.view===(target!==null?areas[target].view:view)));
    inks.forEach(btn=>btn.setAttribute('aria-pressed',btn===ink));
    const name=ink.getAttribute('aria-label');
    $('#inkName').textContent=name;
    wider.hidden=target===null;
    compare.hidden=target===null;
    compare.setAttribute('aria-pressed',hidden);
    compare.lastChild.textContent=hidden?' С тату':' Без тату';
    compare.setAttribute('aria-label',hidden?'Вернуть татуировку':'Показать без татуировки');
    const a=target!==null?areas[target]:null;
    canvas.setAttribute('aria-label',a?a.label+' — '+(hidden?'без татуировки':name):'Модель '+angleName[view]);
    hint.textContent=a?(hidden?'Верни татуировку, чтобы переместить рисунок.':'Перетащи рисунок по коже, чтобы выбрать место точнее.'):'Нажми на точку на модели или выбери место в меню.';
  }
  async function play(ms,step,ticket){
    if(ticket!==plan)return;
    if(reduced.matches){step(1);paint();return}
    const begin=performance.now();
    return new Promise(resolve=>{
      function tick(now){
        if(ticket!==plan){resolve();return}
        const t=clamp((now-begin)/ms);
        step(ramp(t));paint();
        if(t<1)requestAnimationFrame(tick);else resolve();
      }
      requestAnimationFrame(tick);
    });
  }
  // All controls share a cancellable dolly. A new request starts at the
  // current zoom, so quickly switching between body parts never locks the UI.
  async function go(index,dir,stamp=false){
    const ticket=++plan;
    const box=canvas.getBoundingClientRect();
    if(index!==null && innerWidth>720 && (box.top< -8 || box.bottom>innerHeight+10)){
      const head=room.querySelector('.fit-head').offsetHeight;
      const shift=box.top - Math.max(0,Math.min(head,innerHeight-box.height));
      window.scrollBy({top:shift,behavior:reduced.matches?'instant':'smooth'});
    }
    target=index;hidden=false;down=null;
    const a=index===null?null:areas[index];
    const nextView=a?a.view:dir||view;
    ui();
    if(index!==place || nextView!==view || index===null){
      const z=zoom;
      if(z>.001)await play(510*z,t=>{zoom=z*(1-t)},ticket);
      if(ticket!==plan)return;
      zoom=0;
      if(index!==null && index!==place){offsetX=0;offsetY=0}
      if(view!==nextView){
        oldView=view;view=nextView;place=null;blend=0;
        await play(345,t=>{blend=t},ticket);
        if(ticket!==plan)return;
        oldView=null;
      }
      blend=1;
      if(index!==null)place=index;
      else if (areas[place]?.view!==view)place=null;
    }
    if(index===null){reveal=1;blend=1;ui();paint();return}
    if(!ready(a.photo)){
      try {await a.photo.decode()}catch{}
      if(ticket!==plan)return;
    }
    const z=zoom;
    if(stamp || z<.98)reveal=0;
    if(z<.999)await play(1040*(1-z),t=>{zoom=lerp(z,1,t)},ticket);
    if(ticket!==plan)return;
    zoom=1;
    if(reveal<1)await play(590,t=>{reveal=t},ticket);
    if(ticket!==plan)return;
    reveal=1;ui();paint();
  }
  parts.forEach((btn,i)=>{
    const button=document.createElement('button');
    button.setAttribute('aria-label','Приблизить — '+areas[i].label);
    button.dataset.at=i;
    const label=document.createElement('span');label.textContent=areas[i].label;
    button.append(label);pins.append(button);
    btn.onclick=button.onclick=()=>go(i,null,true);
  });
  function defaultPart(){return {front:0,back:3,side:1}[view]}
  angles.forEach(btn=>btn.onclick=()=>go(null,btn.dataset.view));
  inks.forEach(btn=>{
    btn.firstElementChild.addEventListener('load',paint);
    btn.onclick=()=>{ink=btn;go(target??(areas[place]?.view===view?place:defaultPart()),null,true)};
  });
  wider.onclick=()=>go(null,view);
  compare.onclick=()=>{hidden=!hidden;ui();paint()};
  for (const input of [size,rotation]) input.oninput=()=>{
    if(target===null)go(areas[place]?.view===view?place:defaultPart());
    hidden=false;ui();paint();
  };
  $('#fitReset').onclick=()=>{
    ink=inks[0];size.value=95;rotation.value=0;offsetX=offsetY=0;
    go(null,'front').then(()=>{if(target===null){place=null;paint()}});
  };
  function shift(dx,dy){
    if(!lastHit)return;
    const {axis,b}=lastHit;
    const [x,y]=move(dx,dy,-axis);
    offsetX=x/b.dw;offsetY=y/b.dh;paint();
  }
  pointer.onpointerdown=e=>{
    if(!lastHit)return;
    e.preventDefault();
    pointer.setPointerCapture(e.pointerId);
    down={x:e.clientX,y:e.clientY,dx:lastHit.dx,dy:lastHit.dy};
  };
  pointer.onpointermove=e=>{
    if(!down)return;
    shift(down.dx+(e.clientX-down.x)*w/canvas.clientWidth,down.dy+(e.clientY-down.y)*h/canvas.clientHeight);
  };
  pointer.onlostpointercapture=()=>{down=null};
  pointer.onkeydown=e=>{
    if(!e.key.startsWith('Arrow')||!lastHit)return;
    e.preventDefault();
    const unit=w*.012;
    shift(lastHit.dx+unit*((e.key==='ArrowRight')-(e.key==='ArrowLeft')),lastHit.dy+unit*((e.key==='ArrowDown')-(e.key==='ArrowUp')));
  };
  canvas.onclick=e=>{
    if(zoom<.99||!lastHit||hidden)return;
    const {x,y,dx,dy}=lastHit;
    shift(e.offsetX*w/canvas.clientWidth-x+dx,e.offsetY*h/canvas.clientHeight-y+dy);
  };
  new ResizeObserver(fitCanvas).observe(canvas);
  const chosen=new URLSearchParams(location.search).get('ink');
  const entry=inks.find(btn=>btn.dataset.ink===chosen);
  if(entry)ink=entry;
  ui();fitCanvas();
  if(entry){
    const enter=new IntersectionObserver(([e])=>{
      if(e.isIntersecting){enter.disconnect();if(!plan)go(1,null,true)}
    },{threshold:.15});
    enter.observe(canvas);
  }
})();
