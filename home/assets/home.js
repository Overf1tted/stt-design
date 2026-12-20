'use strict';
const $ = (s,el=document) => el.querySelector(s);
const $$ = (s,el=document) => [...el.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const pad = n => String(n).padStart(2,'0');
const format = amount => amount.toLocaleString('ru-RU')+' ₽';
const topbar = $('.top');
const compact = () => {
 const pinned=scrollY>12;
 if(pinned!==topbar.classList.contains('compact'))topbar.classList.toggle('compact',pinned);
 if(scrollY>110 && $('.popover:not([hidden])') && !$('.tools').contains(document.activeElement))dismiss();
};
addEventListener('scroll',compact,{passive:true});
compact();
const brand = $('.mark video');
function playMark(){
  if(reduce.matches || document.hidden || !brand.paused || brand.classList.contains("active")) return;
  if(!brand.hasAttribute('src')) brand.src=brand.dataset.src;
  brand.currentTime=0;
  brand.play().catch(()=>{});
}
brand.addEventListener('playing',()=>brand.classList.add('active'));
function stopMark(){
  brand.classList.remove('active');
  brand.pause();
}
brand.addEventListener('ended',stopMark);

$('.brand').addEventListener('pointerenter',e=>{if(e.pointerType==='mouse') playMark()});
reduce.addEventListener('change',()=>{if(reduce.matches)stopMark()});
let played=false;
brand.addEventListener('playing',()=>{played=true});
const introPlay=()=>{if(!played)playMark()};
document.addEventListener('visibilitychange',introPlay);
introPlay();
const menu=$('#menu'),request=$('#request');
$('.menu').onclick=()=>{
 menu.showModal();
 $('.menu').setAttribute('aria-expanded','true');
};
menu.onclose=()=>$('.menu').setAttribute('aria-expanded','false');
for(const d of $$('dialog')){
 d.addEventListener('click',e=>{
   if(e.target.closest('[data-close],a')) d.close();
   if(e.target!==d) return;
   const r=d.getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom) d.close();
 });
}
function drag(el,change,ongoing=()=>{}){
 let x,y,id,horizontal,suppress=false;
 el.addEventListener('pointerdown',e=>{
   if(!e.isPrimary || e.button!==0 || e.target.closest('button,select,input'))return;
   id=e.pointerId; x=e.clientX; y=e.clientY; horizontal=false; suppress=false;
 });
 el.addEventListener('dragstart',e=>e.preventDefault());
 el.addEventListener('pointermove',e=>{
   if(e.pointerId!==id)return;
   const dx=e.clientX-x,dy=e.clientY-y;
   if(!horizontal && Math.abs(dy)>9 && Math.abs(dy)>Math.abs(dx)){id=null;return;}
   if(!horizontal&&Math.abs(dx)>8){
    horizontal=true;
    el.setPointerCapture(id);
    el.classList.add('dragging');
   }
   if(horizontal)ongoing(dx);
 });
 function release(e){
   if(e.pointerId!==id)return;
   id=null;
   if(!horizontal)return;
   suppress=true;
   setTimeout(()=>suppress=false,400);
   el.classList.remove('dragging'); ongoing(0);
   if(e.type==='pointerup'&&Math.abs(x-e.clientX)>32)change(Math.sign(x-e.clientX));
 }
 el.addEventListener('pointerup',release);
 el.addEventListener('pointercancel',release);
 el.addEventListener('lostpointercapture',e=>{if(e.target===el)release(e)});
 el.addEventListener('click',e=>{if(suppress&&e.detail){e.preventDefault();e.stopImmediatePropagation()}},true);
}
// Use the same three photos for the pager, arrows, keyboard and touch.
const slides=JSON.parse($('#banners').textContent);
const hero=$('.hero');
const autoplay=$('[data-autoplay]',hero);
const copy=$('.copy',hero);
const intervalMs=6000;
let current=0, timer, inView=false, holding=false, paused=reduce.matches;

// One timeout per visible banner. A manual change always starts a full interval.
function schedule(){
 clearTimeout(timer);
 if(paused || !inView || holding || document.hidden || $('dialog[open]'))return;
 timer=setTimeout(()=>slide(current+1,true),intervalMs);
}
function togglePlayback(stop){
 paused=stop;
 autoplay.classList.toggle('paused',paused);
 autoplay.setAttribute('aria-label',paused?'Включить смену слайдов':'Приостановить смену слайдов');
 schedule();
}
function slide(index,automatic=false){
 const n=(index+slides.length)%slides.length;
 schedule();
 if(n===current)return;
 current=n;
 const [,first,accent,last]=slides[n];
 copy.setAttribute('aria-live',automatic?'off':'polite');
 $$('h1 span',copy).forEach((s,k)=>s.textContent=[first,accent,last][k]);
 $$('p span',copy).forEach((s,k)=>s.setAttribute('aria-hidden',String(k!==n)));
 $$('.scene',hero).forEach((s,k)=>s.classList.toggle('active',k===n));
 $$('[data-slide]',hero).forEach((b,k)=>b.setAttribute('aria-pressed',String(k===n)));
 if(!reduce.matches){
  copy.animate([{opacity:0,transform:'translateY(9px)'},{opacity:1,transform:'none'}],{duration:345,easing:'ease-out'});
  const path=$('.ink path',copy);
  if(path)for(const animation of path.getAnimations()){animation.currentTime=0;animation.play()}
 }
}
togglePlayback(paused);
autoplay.onclick=()=>togglePlayback(!paused);
reduce.addEventListener('change',()=>togglePlayback(reduce.matches));
document.addEventListener('visibilitychange',schedule);
const dialogs=new MutationObserver(schedule);
for(const dialog of $$('dialog'))dialogs.observe(dialog,{attributes:true,attributeFilter:['open']});
const observeCover=new IntersectionObserver(([entry])=>{
 inView=entry.intersectionRatio>=.3;
 $('.intro').classList.toggle('away',!entry.isIntersecting);
 schedule();
},{threshold:[0,.3]});
observeCover.observe(hero);
hero.addEventListener('pointerdown',e=>{
 if(e.isPrimary){holding=true;clearTimeout(timer)}
});
function releaseBanner(e){
 if(holding && e.isPrimary){holding=false;schedule()}
}
window.addEventListener('pointerup',releaseBanner);
window.addEventListener('pointercancel',releaseBanner);
window.addEventListener('blur',()=>{holding=false;schedule()});
hero.addEventListener('focusin',e=>{
 // Escape restores focus to the opener, which is not a new keyboard interaction.
 if(e.relatedTarget?.closest('dialog'))return;
 if(e.target!==autoplay && e.target.matches(':focus-visible'))togglePlayback(true);
});
$$('[data-slide]').forEach((b,j)=>b.onclick=()=>slide(j));
$$('[data-pan]').forEach(b=>b.onclick=()=>slide(current+Number(b.dataset.pan)));
drag($('.hero'),d=>slide(current+d));
$('.hero').addEventListener('keydown',e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();slide(current+(e.key==='ArrowLeft'?-1:1))}
});
for(const b of $$('[data-perk]')){
 b.onclick=()=>{
  $('#perk-title').textContent=$('b',b).textContent;
  $('#perk p').textContent=b.dataset.perk;
  $('#perk').showModal();
 };
}
function dismiss(skip){
 for(const d of $$('.tools .popover')){
   if(d===skip)continue;
   d.hidden=true;
   $('button[aria-controls]',d.parentElement)?.setAttribute('aria-expanded','false');
 }
}
for(const button of $$('.drop button')){
 button.onclick=()=>{
  const box=button.nextElementSibling;
  dismiss(box);box.hidden=!box.hidden;
  button.setAttribute('aria-expanded',String(!box.hidden));
 };
}
const search=$('.search'),input=$('input',search),results=$('#results');
const dict=$$('#catalog a,.unit a,.triplet a').map(a=>[($('h3',a)||a).textContent,a.getAttribute('href'),a.dataset.model]);
const normalize=t=>t.trim().toLowerCase().replaceAll('ё','е').replace(/[^а-яa-z0-9]+/g,' ');
function suggest(){
 dismiss(results);
 const terms=normalize(input.value).split(' ').filter(Boolean);
 const found=dict.filter(([t])=>terms.every(term=>normalize(t).includes(term))).slice(0,9);
 results.replaceChildren();
 for(const [label,url,k] of found){
  const a=document.createElement('a');a.href=url;a.textContent=label;
  if(k)a.dataset.model=k;
  results.append(a);
 }
 if(!found.length){
  const p=document.createElement('p');p.textContent='Ничего не нашли. Попробуйте «экскаватор» или «перевозки».';
  results.append(p);
 }
 results.hidden=false;
}
input.oninput=suggest;
input.onfocus=suggest;
search.onsubmit=e=>{e.preventDefault();suggest();$('a',results)?.focus()};
document.addEventListener('click',e=>{if(!e.target.closest('.tools')||e.target.closest('a'))dismiss()});
document.addEventListener('focusin',e=>{if(!e.target.closest('.tools'))dismiss()});
document.addEventListener('keydown',e=>{if(e.key==='Escape')dismiss()});
const waiting=new IntersectionObserver((entries,io)=>{
 for(const {target,isIntersecting} of entries)if(isIntersecting){
   target.classList.add('arrived');
   io.unobserve(target);
 }
},{rootMargin:'0px 0px 10px'});
for(const el of $$('[data-appear]')){
 el.classList.add('reveal');
 waiting.observe(el);
}
for(const rail of $$('.rail')){
 const list=$$('.unit',rail),dots=$$('[data-goto]',rail),n=list.length;
 const frame=$('.viewport',rail),track=$('.track',rail);
 let idx=0,seen=0;
 const unitWidth=()=>list[0].getBoundingClientRect().width+parseFloat(getComputedStyle(track).columnGap);
 function show(p,reset=false){
   const next=(p+n)%n,dir=(next-idx+n)%n;
   const delta=dir>n/2?dir-n:dir;
   idx=next;
   seen=Number(getComputedStyle(rail).getPropertyValue('--visible'));
   const dx=unitWidth();
   for(const temp of $$('.ghost',track))temp.remove();
   const focus=document.activeElement;
   list.forEach((el,j)=>{
     const order=(j-idx+n)%n;
     const prev=Number(el.dataset.order);
     const wrap=prev-delta!==order;
     el.classList.toggle('jump',reset||wrap);
     el.dataset.order=order;
     el.style.setProperty('--pos',order-j);
     el.inert=order>=seen;
     el.setAttribute('aria-hidden',String(el.inert));
     dots[j].setAttribute('aria-pressed',String(idx===j));
     // A temporary non-interactive copy keeps the outgoing edge filled on wrap.
     if(!reset && wrap && !reduce.matches){
       const motion={duration:410,easing:'cubic-bezier(.21,.74,.25,1)'};
       if(prev<seen+1){
         const ghost=el.cloneNode(true);
         ghost.classList.add('ghost');ghost.inert=true;ghost.setAttribute('aria-hidden','true');
         track.append(ghost);
         const a=ghost.animate([{transform:'translateX('+prev*dx+'px)'},{transform:'translateX('+(prev-delta)*dx+'px)'}],motion);
         a.onfinish=()=>ghost.remove();
       }
       if(order<seen+1){
        el.animate([{translate:delta*dx+'px 0'},{translate:'0 0'}],motion);
       }
     }
   });
   $('.count',rail).textContent=pad(idx+1)+' / '+pad(n);
   if(list.some(l=>l.inert&&l.contains(focus)))$('a',list[idx]).focus({preventScroll:true});
 }
 $$('[data-move]',rail).forEach(b=>b.onclick=()=>show(idx+Number(b.dataset.move)));
 dots.forEach((b,j)=>b.onclick=()=>show(j));
 rail.addEventListener('keydown',e=>{
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
    e.preventDefault();
    show(idx+(e.key==='ArrowRight'?1:-1));
    if(e.target.closest('.unit'))$('a',list[idx]).focus({preventScroll:true});
   }
 });
 drag(frame,d=>show(idx+d),dx=>track.style.setProperty('--drag',Math.min(140,Math.max(-140,dx))+'px'));
 frame.onclick=e=>{
  const btn=e.target.closest('[data-zoom]');
  if(!btn){
   if(e.target===track && seen===1)show(idx+1);
   return;
  }
  const unit=btn.closest('.unit');
  $('#photo-title').textContent=$('h3',unit).textContent;
  $('#photo img').src=$('img',unit).src;
  $('#photo').showModal();
 };
 show(0,true);
 new ResizeObserver(()=>{if(seen!==Number(getComputedStyle(rail).getPropertyValue('--visible')))show(idx,true)}).observe(frame);
}
for(const b of $$('.question button')){
 b.onclick=()=>b.setAttribute('aria-expanded',String(b.getAttribute('aria-expanded')!=='true'));
}
let requestText='Хочу заказать спецтехнику в аренду.';
const vehicle=$('#vehicle');
if(vehicle){
 let qty=1;
 function update(){
   const opt=vehicle.selectedOptions[0];
   const amount=+opt.dataset.price*qty;
   $('#qty').textContent=qty;
   $('.total strong').textContent=format(amount);
   $('[data-step="-1"]').disabled=qty===1;
   $('[data-step="1"]').disabled=qty===99;
   $('.quote .more').href=opt.dataset.url;
   const photo=$('.calcphoto img');
   photo.src='../assets/'+opt.value+'.webp';
   photo.alt=opt.text;
   $('.switch span').textContent=pad(vehicle.selectedIndex+1)+' / '+pad(vehicle.options.length);
   requestText=opt.text+'. Смен — '+qty+'. Предварительная стоимость '+format(amount)+' без подачи.';
 }
 const pick=d=>{vehicle.selectedIndex=(vehicle.selectedIndex+d+vehicle.length)%vehicle.length;update()};
 $$('[data-pick]').forEach(b=>b.onclick=()=>pick(Number(b.dataset.pick)));
 $$('[data-step]').forEach(b=>b.onclick=()=>{qty=Math.min(99,Math.max(1,qty+Number(b.dataset.step)));update()});
 vehicle.addEventListener('change',update);
 drag($('.calcphoto'),pick);
 update();
}
document.addEventListener('click',e=>{
 const model=e.target.closest('[data-model]');
 if(model){
  e.preventDefault();vehicle.value=model.dataset.model;
  vehicle.dispatchEvent(new Event('change'));
  $('#calculator').showModal();
 }
 const button=e.target.closest('[data-request]');
 if(!button)return;
 const help=button.dataset.request==='help';
 const subject=button.dataset.request==='calc'?requestText:'Интересует услуга «'+slides[current][5]+'».';
 $('#dialog-title').textContent=help?'Задать вопрос':'Оставить заявку';
 $('.info',request).textContent=help?'Выберите, как вам удобно связаться со специалистом.':
   subject+' Укажите адрес объекта и желаемую дату в сообщении. Менеджер уточнит условия.';
 const msg=encodeURIComponent('Добрый день! '+(help?'Подскажите, пожалуйста, ':subject));
 $('[data-channel="wa"]').href='https://wa.me/79637508470?text='+msg;
 $('[data-channel="tg"]').href='https://t.me/STT_SERVIS?text='+msg;
 $('[data-channel="mail"]').href='mailto:7416877@mail.ru?subject='+encodeURIComponent(help?'Вопрос по услугам':'Заявка с сайта')+'&body='+msg;
 request.showModal();
});
const narrow=matchMedia('(max-width:740px)');
function hint(){input.placeholder=narrow.matches?'Поиск':'Поиск техники, услуг и запчастей'}
hint();narrow.addEventListener('change',hint);
