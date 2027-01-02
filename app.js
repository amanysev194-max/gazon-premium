'use strict';

const CONFIG = {
  rate: 200,
  maxArea: 100000,
  // Existing public Google Apps Script endpoint, verified in original site's code.
  endpoint: 'https://script.google.com/macros/s/AKfycbwCc18bYAcbiPP5DxzhRKi11mMu2yJ_h5Dg2Awueyi5FrBt-h5ZwWJ7y41MpBP69wQ6VA/exec'
};

const $ = id => document.getElementById(id);
const area = $('area'), range = $('areaRange'), total = $('total'), detail = $('totalDetails');
const format = value => new Intl.NumberFormat('ru-RU', {maximumFractionDigits:2}).format(value);
let unit = 'm2';

function readArea() {
  const raw = area.valueAsNumber;
  const m2 = unit === 'sot' ? raw * 100 : raw;
  if (!Number.isFinite(m2) || m2 < 1 || m2 > CONFIG.maxArea || Math.abs(m2 - Math.round(m2)) > 1e-6) return null;
  return Math.round(m2);
}
function render() {
  const m2 = readArea();
  area.setCustomValidity(m2 === null ? 'Укажите целое число квадратных метров от 1 до 100 000.' : '');
  total.textContent = m2 === null ? '—' : format(m2 * CONFIG.rate) + ' ₽';
  detail.textContent = m2 === null ? 'Введите корректную площадь' : format(m2) + ' м² × ' + CONFIG.rate + ' ₽';
  if(m2 !== null) range.value = Math.min(2000, Math.max(50, m2));
  document.querySelectorAll('[data-area]').forEach(btn => btn.classList.toggle('selected', Number(btn.dataset.area) === m2));
}
function setArea(m2) {
  area.value = unit === 'sot' ? String(m2 / 100) : String(m2);
  render();
}
document.querySelectorAll('[data-unit]').forEach(btn => btn.addEventListener('click', () => {
  const previous = readArea();
  unit = btn.dataset.unit;
  area.min = unit === 'sot' ? '0.01' : '1';
  area.max = unit === 'sot' ? '1000' : String(CONFIG.maxArea);
  area.step = unit === 'sot' ? '0.01' : '1';
  $('unitLabel').textContent = unit === 'sot' ? 'сот.' : 'м²';
  document.querySelectorAll('[data-unit]').forEach(b => {
    const active = b === btn; b.classList.toggle('active',active); b.setAttribute('aria-pressed',String(active));
  });
  setArea(previous ?? 100);
}));
area.addEventListener('input',render);
range.addEventListener('input', () => setArea(Number(range.value)));
document.querySelectorAll('[data-area]').forEach(btn => btn.addEventListener('click',() => setArea(Number(btn.dataset.area))));
render();

const compare = $('compareRange');
compare.addEventListener('input', () => $('comparison').style.setProperty('--split', compare.value + '%'));

const menu = document.querySelector('.nav-toggle'), nav = $('nav');
function closeMenu() { nav.classList.remove('open'); menu.setAttribute('aria-expanded','false'); menu.setAttribute('aria-label','Открыть меню'); }
menu.addEventListener('click', () => { const opened=nav.classList.toggle('open'); menu.setAttribute('aria-expanded',String(opened)); menu.setAttribute('aria-label',opened?'Закрыть меню':'Открыть меню'); });
nav.querySelectorAll('a').forEach(a => a.addEventListener('click', closeMenu));
document.addEventListener('keydown', e => { if(e.key==='Escape') closeMenu(); });

const form=$('leadForm'), status=$('formStatus'), submit=form.querySelector('button[type=submit]');
let pending=false;
form.addEventListener('submit',async e=>{
  e.preventDefault();
  if(pending) return;
  if(!form.reportValidity()) return;
  const m2=readArea();
  if(m2===null) { area.reportValidity(); area.focus(); return; }
  const name=$('name').value.trim(), phone=$('phone').value.trim();
  const digits=phone.replace(/\D/g,'');
  if(!name || !/^[+\d\s().-]+$/.test(phone) || digits.length < 10 || digits.length > 15){
    status.textContent='Укажите имя и корректный номер телефона.'; return;
  }
  if(form.elements.website.value) return;
  if(location.protocol === 'file:' || ['localhost','127.0.0.1'].includes(location.hostname)) {
    status.textContent='Режим предварительного просмотра: заявка не отправлена. После публикации на HTTPS форма будет работать.'; return;
  }
  const payload={
    name, tel:phone, service:'GAZON PREMIUM — посев газона',
    message:'Заявка с сайта GAZON PREMIUM\nПлощадь: '+format(m2)+' м²\nПредварительная стоимость: '+format(m2*CONFIG.rate)+' ₽\nЦена: 200 ₽/м². Семена, привозная земля и её распределение оплачиваются отдельно.\nКомментарий: '+($('comment').value.trim()||'Не указан')
  };
  pending=true; submit.disabled=true; submit.textContent='Отправляем…'; status.textContent='';
  const controller=new AbortController();
  const timer=setTimeout(()=>controller.abort(),15000);
  try{
    // Existing GAS deployment has no readable cross-origin response.
    // Avoid claiming delivery or resetting the form until actual confirmation is possible.
    await fetch(CONFIG.endpoint,{method:'POST',mode:'no-cors',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify(payload),signal:controller.signal});
    status.textContent='Запрос отправлен, но подтверждение доставки недоступно. Если не перезвоним, свяжитесь с нами по телефону.';
  }catch(err){
    status.textContent='Не удалось подтвердить отправку. Позвоните +7 (996) 564-78-91, чтобы оставить заявку.';
  }finally{clearTimeout(timer);pending=false;submit.disabled=false;submit.textContent='Отправить заявку ↗';}
});
