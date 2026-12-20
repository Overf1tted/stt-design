'use strict';
const $ = (s,el=document) => el.querySelector(s);
const $$ = (s,el=document) => [...el.querySelectorAll(s)];
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const pad = n => String(n).padStart(2,'0');
const format = amount => amount.toLocaleString('ru-RU')+' ₽';
const topbar = $('.top');
const compact = () => topbar.classList.toggle('compact',scrollY > 45);
addEventListener('scroll',compact,{passive:true});
compact();
const brand = $('.mark video');
function playMark(){
  if(reduce.matches || document.hidden || !brand.paused) return;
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
brand.addEventListener('timeupdate',()=>{if(brand.currentTime>4.5) stopMark()});
$('.brand').addEventListener('pointerenter',e=>{if(e.pointerType==='mouse') playMark()});
reduce.addEventListener('change',()=>{if(reduce.matches)stopMark()});
if(!navigator.connection?.saveData) setTimeout(playMark,750);
const menu=$('#menu'),request=$('#request');
$('.menu').onclick=()=>{
 menu.showModal();
 $('.menu').setAttribute('aria-expanded','true');
};
menu.onclose=()=>$('.menu').setAttribute('aria-expanded','false');
for(const d of [menu,request]){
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
for(const rail of $$('.rail')){
 const list=$$('.unit',rail), dots=$$('[data-goto]',rail), n=list.length;
 const frame=$('.viewport',rail),track=$('.track',rail);
 let idx=0, seen=0;
 function show(p,reset=false){
   idx=(p+n)%n;
   seen=Number(getComputedStyle(rail).getPropertyValue('--visible'));
   list.forEach((el,j)=>{
     let order=(j-idx+n)%n;
     if(order>=n-(seen===1?Math.floor((n-1)/2):1))order-=n;
     const prev=Number(el.dataset.order);
     el.classList.toggle('jump',reset||Math.abs(prev-order)>1);
     el.dataset.order=order;
     el.style.setProperty('--pos',order);
     el.inert=order<0||order>=seen;
     el.setAttribute('aria-hidden',String(el.inert));
     dots[j].setAttribute('aria-pressed',String(idx===j));
   });
   $('.count',rail).textContent=pad(idx+1)+' / '+pad(n);
 }
 $$('[data-move]',rail).forEach(b=>b.onclick=()=>show(idx+Number(b.dataset.move)));
 dots.forEach((b,j)=>b.onclick=()=>show(j));
 rail.addEventListener('keydown',e=>{
   if(e.key==='ArrowRight'||e.key==='ArrowLeft'){
     e.preventDefault();
     const link=e.target.closest('.unit');
     show(idx+(e.key==='ArrowRight'?1:-1));
     if(link) list[idx].focus({preventScroll:true});
   }
 });
 drag(frame,d=>show(idx+d),dx=>track.style.setProperty('--drag', Math.min(170,Math.max(-170,dx))+'px'));
 frame.addEventListener('click',e=>{
   if(seen!==1||e.target.closest('a'))return;
   const r=list[idx].getBoundingClientRect();
   if(e.clientX<r.left||e.clientX>r.right)show(idx+(e.clientX<r.left?-1:1));
 });
 show(0,true);
 new ResizeObserver(()=>{if(seen!==Number(getComputedStyle(rail).getPropertyValue('--visible')))show(idx,true)}).observe(frame);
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
if($('#banners')){
 const slides=JSON.parse($('#banners').textContent);
 let idx=0;
 function slide(p){
   idx=(p+slides.length)%slides.length;
   const [src,first,last,info,href,cta,name]=slides[idx];
   const title=$('h1');
   const accent=document.createElement('em');accent.textContent=last;
   title.replaceChildren(first,document.createElement('br'),accent);
   title.classList.toggle('long',first.length>14);
   $('.lead p').textContent=info;
   $('.pan-photo img').src='../assets/'+src+'.webp';
   $('.lead .main').href=href;
   $('.lead .main').firstChild.textContent=cta+' ';
   $('.pan-mob span').textContent=pad(idx+1)+' / '+pad(slides.length);
   $$('[data-slide]').forEach((b,k)=>b.setAttribute('aria-pressed',String(k===idx)));
   requestText='Интересует услуга «'+name+'».';
 }
 $$('[data-slide]').forEach((b,j)=>b.onclick=()=>slide(j));
 $$('[data-pan]').forEach(b=>b.onclick=()=>slide(idx+Number(b.dataset.pan)));
 drag($('.stage'),d=>slide(idx+d));
}
for(const btn of $$('[data-request]')){
 btn.addEventListener('click',()=>{
  const help=btn.dataset.request==='help';
  $('#dialog-title').textContent=help?'Задать вопрос':'Оставить заявку';
  $('.info',request).textContent=help?'Выберите, как вам удобно связаться со специалистом.':
   (vehicle?requestText+' ':'')+'Укажите адрес объекта и желаемую дату в сообщении. Менеджер уточнит условия.';
  const msg=encodeURIComponent('Добрый день! '+(help?'Подскажите, пожалуйста, ':requestText));
  $('[data-channel="wa"]').href='https://wa.me/79637508470?text='+msg;
  $('[data-channel="tg"]').href='https://t.me/STT_SERVIS?text='+msg;
  $('[data-channel="mail"]').href='mailto:7416877@mail.ru?subject='+encodeURIComponent(help?'Вопрос по услугам':'Заявка с сайта')+'&body='+msg;
  request.showModal();
 });
}
for(const row of $$('[data-model]')){
 row.addEventListener('click',()=>{
  vehicle.value=row.dataset.model;
  vehicle.dispatchEvent(new Event('change'));
  vehicle.focus({preventScroll:true});
  $('#calculator').scrollIntoView({block:'start'});
 });
}
// Start loading the rest of each strip just before it comes into view.
const loadStrip=new IntersectionObserver((entries,observer)=>{
 for(const entry of entries) if(entry.isIntersecting){
  $$('img',entry.target).forEach(img=>{img.loading='eager'});
  observer.unobserve(entry.target);
 }
},{rootMargin:'300px'});
$$('.rail').forEach(e=>loadStrip.observe(e));
