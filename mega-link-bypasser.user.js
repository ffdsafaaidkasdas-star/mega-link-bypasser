// ==UserScript==
// @name         mega-link-bypasser
// @namespace    https://github.com/ffdsafaaidkasdas-star/mega-link-bypasser
// @version      0.8
// @description  Local-first ad-link bypasser. Full BASS port (both engines) primary; Evade (skipped.lol) backend primary for work.ink/Linkvertise with own-account work.ink login; local LootLabs/lockr/rekonise; optional bypass.vip fallback; heuristic detection.
// @author       ffdsafaaidkasdas-star
// @license      Unlicense
// @homepageURL  https://github.com/ffdsafaaidkasdas-star/mega-link-bypasser
// @match        *://*/*
// @exclude      /^(https?:\/\/)([^/]+\.)?(cloudflare|github|gitlab|aliyun|reddit|bing|yahoo|microsoft|apple|whatsapp|amazon|ebay|paypal|payoneer|skrill|stripe|stripecdn|tipalti|wise|discord|tokopedia|taobao|taboola|aliexpress|netflix|citigroup|spotify|bankofamerica|hsbc|blogger|atlassian|pinterest|twitter|x|live|linkedin|fastbull|tradingview|deepseek|chatgpt|openai|grok|bilibili|indodax|bmcdn6|fbsbx|googlesyndication|amazon-adsystem|pubmatic|gstatic)\.(com|org|net|me|ai|co|tv)\//
// @exclude      /^(https?:\/\/)([^/]+\.)?(greasyfork|openuserjs|telegram|wikipedia|lichess|codeberg|stackoverflow)\.org\//
// @exclude      /^https?:\/\/([^/]+\.)?(edu|gov)(\.[a-z]{2})?\//
// @exclude      /^https?:\/\/(accounts|studio|mail|drive|docs)\.google\.com\//
// @exclude      /^https?:\/\/(facebook|instagram|tiktok)\.com\/(?!(flx\/warn|linkshim|link\/v2))/
// @run-at       document-start
// @grant        GM_setValue
// @grant        GM_getValue
// @grant        GM_addStyle
// @grant        GM_openInTab
// @grant        GM_setClipboard
// @grant        GM_xmlhttpRequest
// @grant        GM_registerMenuCommand
// @grant        unsafeWindow
// @connect      skipped.lol
// @connect      work.ink
// @connect      publisher.linkvertise.com
// @connect      api.rekonise.com
// @connect      lockr.so
// @connect      lockr.net
// @connect      bstlar.com
// @connect      bypass.vip
// @connect      adbypass.org
// @connect      self
// @connect      *
// @downloadURL  https://raw.githubusercontent.com/ffdsafaaidkasdas-star/mega-link-bypasser/main/mega-link-bypasser.user.js
// @updateURL    https://raw.githubusercontent.com/ffdsafaaidkasdas-star/mega-link-bypasser/main/mega-link-bypasser.user.js
// ==/UserScript==

(() => {
'use strict';
const VERSION = '0.8';
const W = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : window;
const HOST = location.hostname.toLowerCase().replace(/^www\./, '');
const HREF = location.href;
const BpParams = new URLSearchParams(location.search);
const state = { finished: false, tier: 0, engine: '', report: null };
const TOP = window.self === window.top;

/* ============================ config ============================ */
const CFG_DEFAULTS = { BlogDelay:false, SetDelay:5, TimerFC:false, TDelay:1000, RightFC:false, BlockFC:true, BlockPop:false, AntiDebug:false, Audio:false, Adblock:true, Prompt:false, Anima:false, hCaptcha:false, SameTab:false, AutoDL:true, remoteFallback:false, heuristics:true, vipKey:'', premiumKey:'', lvDelay:30, openNewTab:true, pendingWorkinkLogin:false };
const cfg = { get(k){ return GM_getValue('mlb_'+k, CFG_DEFAULTS[k]); }, set(k,v){ GM_setValue('mlb_'+k, v); } };
const REMOTE = () => cfg.get('remoteFallback');
const log = (...m) => console.log('[MLB]', ...m);
const sleep = ms => new Promise(r => setTimeout(r, ms));

/* ============================ BASS helper layer ============================ */
function CloudPS(checkFrames=false, captchaSite=false, checkFlare=true){
  if (checkFrames && window.self !== window.top) return true;
  if (checkFlare && (document.title === 'Just a moment...' || elementExists('.spacer-top.spacer.core-msg'))) return true;
  if (captchaSite){ const h = location.host.toLowerCase(); if (/[.](google|recaptcha\.net|hcaptcha|cloudflare)\./.test(h) || /^(newassets\.)?hcaptcha\.com$/.test(h)) return true; }
  return false;
}
function bp(query, all=false){
  let base=query, text=null, child=null, useInner=false;
  const c=query.match(/:contains\("([^"]+)"\)$/), i=query.match(/:innerText\("([^"]+)"\)$/), h=query.match(/:has\(([^)]+)\)$/);
  if(c){ base=query.replace(/:contains\("[^"]+"\)$/,''); text=c[1]; }
  else if(i){ base=query.replace(/:innerText\("[^"]+"\)$/,''); text=i[1]; useInner=true; }
  else if(h){ base=query.replace(/:has\([^)]+\)$/,''); child=h[1]; }
  let els; try{ els=document.querySelectorAll(base); }catch{ return all?[]:null; }
  if(!text && !child) return all?els:document.querySelector(base);
  let f=[...els];
  if(child) f=f.filter(el=>el.querySelector(child));
  if(text) f=f.filter(el=>((useInner?el.innerText:el.textContent)||'').trim().toLowerCase().includes(text.toLowerCase()));
  return all?f:(f[0]||null);
}
const elementExists = q => bp(q) !== null;
const BpT = q => document.getElementsByTagName(q);
function BpBlock(){ return 1; }
function fakeHidden(){ try{ Object.defineProperty(document,'hidden',{get:()=>true,configurable:true}); }catch{} }
function meta(href){ try{ document.head.appendChild(Object.assign(document.createElement('meta'),{name:'referrer',content:'origin'})); Object.assign(document.createElement('a'),{href}).click(); state.finished=true; }catch{ location.assign(href); } }
function redirect(url, blog=false){
  console.log('[MLB] redirect called:', url, '| already finished =', state.finished);
  if(!url || state.finished) return;
  if(!/^https?:\/\//i.test(url) && !url.startsWith('//')) return;
  state.finished = true;
  uiStatus('Redirecting: ' + String(url).slice(0,90));
  setTimeout(()=>{ location.assign(url); }, (blog && cfg.get('BlogDelay')) ? cfg.get('SetDelay')*1000 : 120);
}
function setActiveElement(selector){ elementReady(selector).then(el=>{ const t=el.tabIndex; el.tabIndex=0; el.focus(); el.tabIndex=t; }); }
function elementReady(selector){
  return new Promise(res=>{
    const el=bp(selector); if(el) return res(el);
    const o=new MutationObserver(()=>{ const e=bp(selector); if(e){ o.disconnect(); res(e); } });
    o.observe(document.documentElement,{childList:true,subtree:true});
  });
}
function DecodeBase64(s,times=1){ let d=s; for(let i=0;i<times;i++) d=atob(d); return d; }
function Decrypter(s,shift=13){ return s.replace(/[a-z]/gi,c=>{ const b=c<='Z'?90:122; const n=c.charCodeAt(0)+shift; return String.fromCharCode(n<=b?n:n-26); }); }
function waitForElm(query,cb,maxWait=15,initialDelay=5){
  const start=Date.now(), maxMs=maxWait*1000+initialDelay*1000;
  setTimeout(()=>{
    const check=()=>{ if(elementExists(query)){ cb(bp(query)); return true; } return false; };
    if(check()) return;
    const o=new MutationObserver(()=>{ if(check()||Date.now()-start>=maxMs) o.disconnect(); });
    o.observe(document.body||document.documentElement,{childList:true,subtree:true});
    setTimeout(()=>o.disconnect(),maxMs);
  }, initialDelay*1000);
}
function SameTab(){
  try{ Object.defineProperty(W,'open',{value:u=>{ if(u){ location.href=u; } return null; },writable:false,configurable:false}); }catch{}
  document.addEventListener('click',e=>{ const a=e.target.closest('a[target="_blank"]'); if(a?.href){ e.preventDefault(); location.href=a.href; } },true);
  document.addEventListener('submit',e=>{ const f=e.target; if(f.target==='_blank' && f.action){ e.preventDefault(); location.href=f.action; } },true);
}
function BlockRead(SearchString,nameFunc){
  if(CloudPS(true,true,false)) return;
  try{
    if(typeof window[nameFunc]!=='function') return;
    const t=window[nameFunc];
    window[nameFunc]=function(...a){
      try{ const cb=a[0]; const s=(cb&&typeof cb==='function')?cb.toString():''; if(new RegExp(SearchString,'i').test(s)) a[0]=function(){}; }catch{}
      return t.call(this,...a);
    };
  }catch{}
}
function strBetween(s,front,back,trim=false){
  if(typeof s!=='string'||!s.includes(front)||!s.includes(back)) return '';
  const st=s.indexOf(front)+front.length, en=s.indexOf(back,st);
  if(st>=en) return '';
  let r=s.slice(st,en);
  r = trim ? r.replace(/ /g,'').trim().replace(/\n/g,' ') : r.trim();
  return r.replace(/['"]/g,'');
}
function ReadytoClick(selector,sleepTime=0){
  const sels=selector.split(', ');
  if(sels.length>1) return sels.forEach(s=>ReadytoClick(s,sleepTime));
  if(sleepTime>0) return sleep(sleepTime*1000).then(()=>ReadytoClick(selector,0));
  ['mousemove','touchstart'].forEach(ev=>document.dispatchEvent(new Event(ev,{bubbles:true})));
  elementReady(selector).then(el=>{
    el.removeAttribute('disabled'); el.removeAttribute('target');
    ['mouseover','mousedown','mouseup','click'].forEach(ev=>el.dispatchEvent(new MouseEvent(ev,{bubbles:true,cancelable:true})));
  });
}
function StopAnima(){
  const add=()=>{ const s=document.createElement('style'); s.textContent='*{animation:none!important;transition:none!important}'; (document.head||document.documentElement).appendChild(s); };
  ready().then(add);
}
function BpNote(m,l='info'){ const t=new Date().toLocaleTimeString(); const msg=`[MLB/BASS ${VERSION}] ${t} ${l.toUpperCase()}: ${m}`; (l==='warn'?console.warn:l==='error'?console.error:console.log)(msg); }
function EnableRCF(){ if(CloudPS(true,true,false)) return; ['contextmenu','copy','cut','paste','select','selectstart','dragstart','drop'].forEach(ev=>document.addEventListener(ev,e=>e.stopPropagation(),true)); }
function Request(url,o={}){ return new Promise(res=>{ GM_xmlhttpRequest({method:o.method||'GET',url,responseType:o.responseType||'json',headers:o.headers,data:o.data,onload:r=>res(r.response)}); }); }
function Listener(cb){
  if(CloudPS(true,true,true)) return;
  const o=XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open=function(m,u){ this.addEventListener('load',()=>{ this.method=m; this.url=u; try{ cb(this); }catch{} }); return o.apply(this,arguments); };
}
function hookFetch(path,cb){
  const of=W.fetch;
  W.fetch=async function(...a){
    const r=await of.apply(this,a);
    try{ const u=a[0] instanceof Request?a[0].url:String(a[0]); if(u.includes(path)) r.clone().json().then(cb).catch(()=>{}); }catch{}
    return r;
  };
}
function RSCookie(action,name,value=null,days=null){
  if(action==='set'){ const d=new Date(); d.setTime(d.getTime()+(days||0)*864e5); document.cookie=`${name}=${value}${days?'; expires='+d.toUTCString():''}; path=/`; }
  else { const m=document.cookie.match(new RegExp('(^| )'+name+'=([^;]+)')); return m?m[2]:''; }
}
function notify(txt,duration=cfg.get('SetDelay')){
  ready().then(()=>{
    const m=document.createElement('div');
    m.style.cssText='position:fixed;top:10px;left:50%;transform:translateX(-50%);z-index:2147483647;background:rgba(0,0,0,.85);color:#fff;padding:10px 20px;border-radius:6px;font:14px Arial;max-width:90%;text-align:center';
    m.textContent=txt.replace('@',duration); document.body.appendChild(m);
    let d=duration;
    const id=setInterval(()=>{ d--; if(d<=0){ clearInterval(id); m.remove(); } else m.textContent=txt.replace('@',d); },1000);
    m.onclick=()=>{ m.remove(); clearInterval(id); };
  });
}
function NoFocus(){
  if(CloudPS(true,true,false)) return;
  try{
    W.mouseleave=true; W.onmouseover=true; document.hasFocus=()=>true;
    ['webkitVisibilityState','visibilityState'].forEach(p=>{ if(!Object.getOwnPropertyDescriptor(document,p)?.get) Object.defineProperty(document,p,{get:()=>'visible',configurable:true}); });
    if(!Object.getOwnPropertyDescriptor(document,'hidden')?.get) Object.defineProperty(document,'hidden',{get:()=>false,configurable:true});
    const o={capture:true,passive:true};
    W.addEventListener('focus',e=>e.stopImmediatePropagation(),o);
    W.addEventListener('blur',e=>e.stopImmediatePropagation(),o);
  }catch{}
}
function CaptchaDone(cb,gap=1000){
  if(CloudPS()) return;
  const id=setInterval(()=>{ try{
    if(elementExists('.iconcaptcha-modal__body-checkmark')){ clearInterval(id); cb(); return; }
    if(elementExists("iframe[src^='https://newassets.hcaptcha.com']") && W.hcaptcha?.getResponse?.().length){ clearInterval(id); cb(); return; }
    if(elementExists("input[name='cf-turnstile-response']") && W.turnstile?.getResponse?.().length){ clearInterval(id); cb(); return; }
    if(elementExists("iframe[title='reCAPTCHA']") && W.grecaptcha?.getResponse?.().length){ clearInterval(id); cb(); return; }
  }catch{} },gap);
}
function captchaPresent(){ return !!bp('.g-recaptcha,.h-captcha,.cf-turnstile,#captchaShortlink,#invisibleCaptchaShortlink,.iconcaptcha-modal,iframe[src*="hcaptcha.com"],iframe[title="reCAPTCHA"],input[name="cf-turnstile-response"]'); }
function captchaSolved(){
  try{
    if(bp('.iconcaptcha-modal__body-checkmark')) return true;
    let need=false, ok=true;
    if(bp('.g-recaptcha,iframe[title="reCAPTCHA"],#captchaShortlink')){ need=true; ok=ok&&!!W.grecaptcha?.getResponse?.().length; }
    if(bp('.h-captcha,iframe[src*="hcaptcha.com"]')){ need=true; ok=ok&&!!W.hcaptcha?.getResponse?.().length; }
    if(bp('.cf-turnstile,input[name="cf-turnstile-response"]')){ need=true; ok=ok&&!!W.turnstile?.getResponse?.().length; }
    return need?ok:true;
  }catch{ return false; }
}
function BpAnswer(input,mode='math'){
  if(mode==='math'){
    let t=input.replace(/^(Solve:|What is)\s*/i,'').replace(/[=?]/g,'').trim().replace(/[x×]/g,'*').replace(/÷/g,'/').replace(/\^/g,'**');
    if(t.startsWith('sqrt(')){ const n=parseFloat(t.match(/sqrt\((\d+\.?\d*)\)/)?.[1]); return {result:n?Math.floor(Math.sqrt(n)):null,op:null,a:null,b:null}; }
    const m=t.match(/(\d+\.?\d*)\s*(\*\*|[+\-*\/%])\s*(\d+\.?\d*)/);
    if(!m) return {result:null,op:null,a:null,b:null};
    const a=parseFloat(m[1]), op=m[2], b=parseFloat(m[3]), round=t.includes('rounded to integer');
    let r;
    switch(op){
      case '+': r=a+b; break;
      case '-': r=a-b; break;
      case '*': r=a*b; break;
      case '/': r=round?Math.floor(a/b):a/b; break;
      case '%': r=a%b; break;
      case '**': r=Math.pow(a,b); break;
      default: r=null;
    }
    return {result:r,op,a,b};
  }
  if(mode==='sum'){ const n=input.replace(/\s/g,'').match(/[+-]?(\d+\.?\d*)/g)||[]; return n.reduce((s,v)=>parseFloat(s)+parseFloat(v),0); }
  if(mode==='captcha'){
    const nc=bp('input.captcha_code'); if(!nc) return null;
    const d=nc.parentElement.previousElementSibling.children[0].children;
    return Array.from(d).sort((x,y)=>parseInt(x.style.paddingLeft)-parseInt(y.style.paddingLeft)).map(x=>x.textContent).join('');
  }
  return null;
}
function CheckVisibility(selector,opOrCb,textCond,cb,onVisible=true){
  if(CloudPS()) return;
  const vis=el=>!!el&&!!(el.offsetHeight||el.offsetWidth)&&getComputedStyle(el).visibility!=='hidden';
  const txt=cond=>{ try{
    const p=cond.split(/(==|!=)/); if(p.length!==3) return false;
    const sel=p[0].trim().replace("bp('",'').replace("').innerText",'').trim();
    const exp=p[2].trim().replace(/['"]/g,'');
    const el=bp(sel); if(!el) return false;
    const act=el.innerText.trim();
    return p[1].trim()==='=='?act.includes(exp):!act.includes(exp);
  }catch{ return false; } };
  const id=setInterval(()=>{ try{
    const el=bp(selector), v=vis(el);
    if(typeof opOrCb==='function'){ if((onVisible&&v)||(!onVisible&&!v)){ clearInterval(id); opOrCb(); } }
    else if(opOrCb==='&&'||opOrCb==='||'){ const t=textCond?txt(textCond):true; if((opOrCb==='&&'&&v&&t)||(opOrCb==='||'&&(v||t))){ clearInterval(id); cb(); } }
  }catch{} },1000);
}
function TrustMe(){
  if(CloudPS(true,true,true)) return;
  const orig=EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener=function(type,listener,options){
    if(type==='message'||typeof listener!=='function') return orig.call(this,type,listener,options);
    const wrapped=function(event){
      let cloned;
      try{
        if(event instanceof MessageEvent) cloned=new MessageEvent(event.type,{data:event.data,origin:event.origin,source:event.source,lastEventId:event.lastEventId,ports:event.ports,bubbles:event.bubbles,cancelable:event.cancelable,composed:event.composed});
        else if(event instanceof MouseEvent) cloned=new MouseEvent(event.type,{bubbles:event.bubbles,cancelable:event.cancelable,composed:event.composed,clientX:event.clientX,clientY:event.clientY,button:event.button,buttons:event.buttons,relatedTarget:event.relatedTarget});
        else if(event instanceof KeyboardEvent) cloned=new KeyboardEvent(event.type,{bubbles:event.bubbles,cancelable:event.cancelable,composed:event.composed,key:event.key,code:event.code,ctrlKey:event.ctrlKey,shiftKey:event.shiftKey,altKey:event.altKey,metaKey:event.metaKey});
        else { cloned=new Event(event.type,{bubbles:event.bubbles,cancelable:event.cancelable,composed:event.composed}); ['target','currentTarget','eventPhase','timeStamp'].forEach(p=>{ if(event[p]!==undefined) Object.defineProperty(cloned,p,{value:event[p],writable:true,configurable:true}); }); }
        cloned=new Proxy(cloned,{get:(t,p)=>p==='isTrusted'?true:Reflect.get(t,p)});
      }catch{ return listener.call(this,event); }
      return listener.call(this,cloned);
    };
    return orig.call(this,type,wrapped,options);
  };
}
function NoPrompts(){
  try{
    W.onbeforeunload=null; W.alert=()=>{}; W.confirm=()=>true; W.prompt=()=>null;
    if(W.Notification){ Notification.requestPermission=()=>Promise.resolve('denied'); Object.defineProperty(W,'Notification',{value:null,writable:false}); }
    bp('[class*="cookie"],[id*="cookie"],[class*="consent"],[id*="consent"],[class*="banner"],[id*="banner"],[class*="gdpr"],[class*="privacy"],[role="dialog"],[class*="notice"],[id*="notice"]',true).forEach(b=>{
      if(/cookie|consent|tracking|gdpr|privacy|accept|agree|decline|manage|preferences/i.test(b.textContent)){ b.style.display='none'; b.remove(); }
    });
  }catch{}
}
function BoostTimers(target){
  if(CloudPS(true,true,true)) return;
  const wrap=orig=>(fn,delay,...a)=>orig(fn,(typeof delay==='number'&&delay>=target)?50:delay,...a);
  try{ Object.defineProperties(W,{setTimeout:{value:wrap(W.setTimeout),writable:true,configurable:true},setInterval:{value:wrap(W.setInterval),writable:true,configurable:true}}); }
  catch{ W.setTimeout=wrap(W.setTimeout); W.setInterval=wrap(W.setInterval); }
}
function AIORemover(action,target=null,attributes=null){
  if(action==='removeRef'){ try{ delete document.referrer; document.__defineGetter__('referrer',()=>target||''); }catch{} }
  else if(action==='removeBp'){ if(target) bp(target,true).forEach(el=>el.remove()); }
  else if(action==='delCookie'){ if(target) document.cookie=`${target}=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;`; }
  else if(action==='removeAttr'){ if(!target||!attributes) return; const attrs=[].concat(attributes); bp(target,true).forEach(el=>attrs.forEach(a=>el.removeAttribute(a))); }
  else if(action==='noAdb'){
    const pat = target instanceof RegExp ? target : target?.blockPattern;
    if(!pat) return;
    const re=new RegExp(pat);
    new MutationObserver(ms=>ms.forEach(m=>m.addedNodes.forEach(n=>{
      if(n.tagName==='SCRIPT'||n.tagName==='IFRAME'){ if(re.test(n.src||n.textContent||'')) n.remove(); }
    }))).observe(document,{childList:true,subtree:true});
    ready().then(()=>bp('script,iframe',true).forEach(el=>{ if(re.test(el.src||el.textContent||'')) el.remove(); }));
  }
}
function DoIfExists(query,actionOrTime='click',timeInSec=1,funcName='setTimeout'){
  let action='click', time=1, tf='setTimeout';
  if(typeof actionOrTime==='number'){ time=actionOrTime; tf=typeof timeInSec==='string'?timeInSec:'setTimeout'; }
  else if(typeof actionOrTime==='string'){ action=actionOrTime; time=typeof timeInSec==='number'?timeInSec:1; tf=typeof funcName==='string'?funcName:'setTimeout'; }
  const getEl=()=>{
    if(query==='mdn'||query==='Allin1'){
      for(const f of document.forms){ if(query==='mdn'?f.innerHTML.includes('Step'):!/bypass\.html|adblock\.html/.test(f.action)) return f; }
      return null;
    }
    return bp(query);
  };
  const el=getEl();
  if(!el||typeof el[action]!=='function') return;
  if(tf==='setInterval'){
    const id=setInterval(()=>{ const e=getEl(); if(e&&typeof e[action]==='function'){ try{ e[action](); }catch{} } else clearInterval(id); },time*1000);
  } else setTimeout(()=>{ try{ el[action](); }catch(e){ log('DoIfExists',e.message); } },time*1000);
}
function BlockPopup(){ const orig=W.open; W.open=(url,name,feat)=>{ if(url&&/^(https?:)?\/\//.test(url)&&!/(ad|doubleclick|pop|banner)/i.test(url)) return orig(url,name,feat); return null; }; }
function extractFlexibleUrl(dataString){
  const parts=HREF.split('&url=');
  if(parts.length<2) return null;
  let take=1; const m=dataString.match(/url\+(\d+)/); if(m) take=parseInt(m[1]);
  if(take>parts.length-1) take=parts.length-1;
  let out = take===1 ? parts[parts.length-1] : parts.slice(parts.length-take).join('&url=');
  try{ out=decodeURIComponent(out); }catch{}
  return out;
}
function BP(match,exclude,data,url='',blog=false,all=false){
  if(CloudPS()) return;
  if(typeof exclude==='function'){ data=exclude; exclude=null; url=''; blog=false; all=false; }
  if(!new RegExp(match).test(location.host)) return;
  if(exclude && new RegExp(exclude).test(location.host)) return;
  state.tier=1;
  if(typeof data==='function'){ try{ data(); }catch(e){ log('BP fn',e.message); } return; }
  if(typeof data==='string'){
    const params=data.split(',');
    if(params.every(p=>BpParams.has(p.replace(/\+[0-9]+/,'')))){
      const use=params[0].replace(/\+[0-9]+/,'');
      let value = all ? BpParams.getAll(use).find(u=>new RegExp(match).test(u)) : BpParams.get(use);
      if(!value||value.includes('st?')) value=extractFlexibleUrl(params[0]);
      if(value) redirect(url+value,blog);
    } else { const v=extractFlexibleUrl(data); if(v) redirect(url+v,blog); }
    return;
  }
  const obj = Array.isArray(data) ? {'/':data} : data;
  if(!obj||!(location.pathname in obj)) return;
  const [key,value]=obj[location.pathname];
  let final='';
  if(typeof key==='object' && key.test(location.search)) final=value+RegExp.$1;
  else if(BpParams.has(key)) final=value+BpParams.get(key);
  else final=extractFlexibleUrl('url');
  if(final) redirect(url+final,blog);
}
const ready = () => new Promise(res=>{ if(document.readyState!=='loading') res(); else document.addEventListener('DOMContentLoaded',()=>res(),{once:true}); });

/* ============================ status UI ============================ */
let uiRoot=null, uiText=null;
function ui(){
  if(uiRoot?.isConnected) return uiRoot;
  const host=document.createElement('div');
  host.style.cssText='position:fixed;bottom:14px;right:14px;z-index:2147483647;';
  const sh=host.attachShadow({mode:'open'});
  sh.innerHTML=`<style>.pill{font:12px/1.5 monospace;background:#101418;color:#9fe8d8;border:1px solid #2a343c;border-radius:10px;padding:8px 12px;max-width:360px;box-shadow:0 6px 24px rgba(0,0,0,.5)}.row{display:flex;gap:8px;align-items:center;justify-content:space-between}b{color:#fff}button{background:#22303a;color:#cfe;border:0;border-radius:6px;padding:2px 8px;cursor:pointer;font:11px monospace;margin-left:4px}#t{word-break:break-all;margin-top:4px;display:block;color:#8aa}</style><div class="pill"><div class="row"><b>mega-link-bypasser v${VERSION}</b><span><button id="r">remote</button><button id="x">stop</button></span></div><span id="t"></span></div>`;
  (document.body||document.documentElement).appendChild(host);
  sh.getElementById('x').onclick=()=>{ state.finished=true; host.remove(); };
  sh.getElementById('r').onclick=()=>{ state.finished=false; adbypass(); };
  uiText=sh.getElementById('t'); uiRoot=host;
  return host;
}
function uiStatus(t){ try{ ui(); uiText.textContent=t; }catch{} }

/* ============================ BASS ENGINE 1: early registrations ============================ */
function bassEarly(){
  BP('gocmod.com',null,'urls'); BP('api.gplinks.com',null,'url'); BP('rfaucet.com',null,'linkAlias');
  BP('maloma3arbi.blogspot.com',null,'link'); BP('financenuz.com',null,'url','https://financenuz.com/?web=');
  BP(/coinilium\.net/,()=>{ if(BpParams.has('id')) redirect(atob(BpParams.get('id'))); });
  BP('(inshort|youlinks|adrinolinks).in|(linkcents|nitro-link).com|clk.sh',null,'url+2');
  BP('thepragatishilclasses.com',null,'url','https://thepragatishilclasses.com/?adlinkfly=');
  BP(/blog\.klublog\.com/,()=>{ if(BpParams.has('safe')) redirect(atob(BpParams.get('safe'))); });
  BP(/t\.me/,()=>{ if(BpParams.has('url')) redirect(decodeURIComponent(BpParams.get('url'))); });
  BP(/dutchycorp\.space/,()=>{ if(BpParams.has('code')) redirect(BpParams.getAll('code')+'?verif=0'); });
  BP(/financedoze\.com/,()=>{ if(BpParams.has('id')) redirect('https://www.google.com/url?q=https://financedoze.com'); });
  BP(/vk\.com/,()=>{ if(BpParams.has('to')&&HREF.includes('/away.php')) redirect(decodeURIComponent(BpParams.get('to'))); });
  BP(/shortfaster\.net/,()=>localStorage.setItem('lastRedirectTime_site1',String(Date.now()-12e4)));
  BP(/(g34new|dlgamingvn|v34down|phimsubmoi|almontsf)\.com|(nashib|timbertales)\.xyz/,()=>waitForElm('#wpsafegenerate > #wpsafe-link > a[href]',a=>redirect(a.href)));
  BP(/earnbee\.xyz|zippynest\.online|getunic\.info/,()=>localStorage.setItem('earnbee_visit_data',JSON.stringify({firstUrl:HREF,timestamp:Date.now()-18e4})));
  BP(/triggeredplay\.com/,()=>{ if(HREF.includes('#')){ const u=new URLSearchParams(location.hash.slice(1)).get('url'); if(u) redirect(DecodeBase64(u)); } });
  BP(/ouo\.io/,()=>{ if(BpParams.has('s')) redirect(HREF.includes('link.nevcoins.club')?'https://'+BpParams.getAll('s'):BpParams.getAll('s')); });
  BP(/linkbox\.to/,()=>Listener(o=>{ if(o.url.includes('api/file/detail?itemId')){ try{ redirect(JSON.parse(o.responseText).data.itemInfo.url); }catch{} } }));
  BP(/.*/,()=>{
    if(CloudPS(true,true,true)) return;
    if(cfg.get('Adblock')) AIORemover('noAdb',/adblock|AdbModel|AdblockReg|AntiAdblock|blockAdBlock|checkAdBlock|detectAnyAdb|detectAdBlock|justDetectAdb|FuckAdBlock|TestAdBlock|DisableDevtool|devtools/);
    if(cfg.get('Anima')) StopAnima();
    if(cfg.get('Prompt')){ ready().then(NoPrompts); new MutationObserver(NoPrompts).observe(document,{childList:true,subtree:true}); }
    if(cfg.get('SameTab')) SameTab();
    if(cfg.get('TimerFC')) BoostTimers(cfg.get('TDelay'));
    if(cfg.get('BlockFC')) NoFocus();
    if(cfg.get('RightFC')) EnableRCF();
    if(cfg.get('BlockPop')) BlockPopup();
  });
  BP('(cryptowidgets|melodyspot|carsmania|cookinguide|tvseriescentral|cinemascene|hobbymania|plantsguide|furtnitureplanet|petsguide|gputrends|gamestopia|ountriesguide|carstopia|makeupguide|gadgetbuzz|coinsvalue|coinstrend|coinsrise|webfreetools|wanderjourney|languagefluency|giftmagic|bitwidgets|virtuous-tech|retrocove|vaultfind|geotides|renovatehub|playallgames|countriesguide).net|(freeoseocheck|insurancexguide|funplayarcade|origamiarthub|fitbodygenius|illustrationmaster|selfcareinsights|constructorspro|ecofriendlyz|virtualrealitieshub|wiki-topia|techiephone|brewmasterly|teknoasian|lifeprovy|chownest|mythnest|homesteadfeast|gizmoera|tastywhiz|speakzyo).com|(bubblix|dailytech-news).eu|(biit|carfocus).site|coinscap.info|insurancegold.in|wii.si',TrustMe);

  /* --- sl quick cases (www-safe, path-anchored, loop-safe) --- */
  (() => {
    const h = new URL(HREF);
    const host = h.hostname.toLowerCase().replace(/^www\./, '');
    const path = h.pathname;
    const go = (u, viaMeta = false) => {
      if (!u) return false;
      console.log('[MLB] sl hit:', host, path, '->', u);
      state.tier = 1;
      viaMeta ? meta(u) : redirect(u);
      return true;
    };
    if (host === 'go.paylinks.cloud') {
      const m = path.match(/^\/([a-zA-Z0-9]{10,12})\/?$/);
      if (m) return go('https://paylinks.cloud/' + m[1]);
    }
    if (host === 'multiup.io' || host === 'multiup.org' || host === 'multiup.eu') {
      const m = path.match(/^\/(?:[a-z]{2}\/)?download\/(.+)$/i);
      if (m) return go(h.origin + '/en/mirror/' + m[1] + h.search);
    }
    if (host === 'social-unlock.com') {
      const m = path.match(/^\/([^/]+)\/?$/);
      if (m && m[1] !== 'redirect') return go('https://social-unlock.com/redirect/' + m[1] + h.search);
    }
    if (host === 'pixeldrain.com') {
      const m = path.match(/^\/u\/([A-Za-z0-9]+)\/?$/);
      if (m) return go(h.origin + '/api/file/' + m[1] + '?download');
    }
    if (/(^|\.)google\.[a-z.]{2,6}$/.test(host) && path === '/url') {
      const q = h.searchParams.get('q') || h.searchParams.get('url');
      if (q && /^https?:\/\//i.test(q)) return go(q);
    }
    if (host === 'shrs.link' || host === 'shareus.io') {
      const m = path.match(/^\/old\/([^/]+)/);
      if (m) return go('https://jobform.in/?link=' + encodeURIComponent(m[1]));
    }
    if (host === 'gamezigg.com' && path === '/verify/') {
      const m = h.search.match(/^\?([^&]+)/);
      if (m) return go('https://get.megafly.in/' + m[1], true);
    }
  })();
}

/* ============================ BASS ENGINE 1: DOM registrations ============================ */
function bassDom(){
  BP(/the2\.link/,()=>DoIfExists('#get-link-btn',3)); BP(/keeplinks\.org/,()=>DoIfExists('#btnchange',2));
  BP(/forex-22\.com/,()=>DoIfExists('#continuebutton',3)); BP(/1shortlink\.com/,()=>DoIfExists('#redirect-link',3));
  BP(/1ink\.cc|cuturl\.cc/,()=>DoIfExists('#countingbtn',1)); BP(/1short\.io/,()=>DoIfExists('#countDownForm','submit',7));
  BP(/disheye\.com/,()=>DoIfExists('#redirectForm','submit',3)); BP(/aysodamag\.com/,()=>DoIfExists('#link1s-form','submit',3));
  BP(/cryptonewssite\.rf\.gd/,()=>DoIfExists('#dynamic-button a',2)); BP(/1bitspace\.com/,()=>DoIfExists('.button-element-verification',3));
  BP(/cshort\.org/,()=>DoIfExists('.timer.redirect',3,'setInterval')); BP(/revlink\.pro/,()=>DoIfExists('#main-content-wrapper > button',2));
  BP(/panyhealth\.com/,()=>DoIfExists("form[method='get']",'submit',3)); BP(/minhapostagem\.top/,()=>ReadytoClick('#alf_continue.alf_button',3));
  BP(/playpaste\.com/,()=>CaptchaDone(()=>DoIfExists('button.btn')));
  BP(/sfl\.gl/,()=>{ if(BpParams.has('u')) meta(atob(BpParams.get('u'))); DoIfExists('button:innerText("OPEN LINK")',2); });
  BP(/lanza\.me/,()=>waitForElm('a#botonGo',a=>redirect(a.href)));
  BP(/jioupload\.icu/,()=>CaptchaDone(()=>DoIfExists('#continueBtn')));
  BP(/lolinez\.com/,()=>waitForElm('p#url a',a=>redirect(a.href)));
  BP(/(fc-lc|thotpacks)\.xyz/,()=>DoIfExists('#invisibleCaptchaShortlink',3));
  BP(/offerwall\.me|ewall\.biz/,()=>CaptchaDone(()=>DoIfExists('#submitBtn')));
  BP(/shortlinks2btc\.somee\.com/,()=>CaptchaDone(()=>DoIfExists('#btLogin')));
  BP(/kisalt\.digital/,()=>{ if(BpParams.has('u')) meta(atob(BpParams.get('u'))); });
  BP(/linksly\.co/,()=>waitForElm('div.col-md-12 a',a=>redirect(a.href)));
  BP(/surl\.li|surl\.gd/,()=>waitForElm('#redirect-button',a=>redirect(a.href)));
  BP(/dogefury\.com|thanks\.tinygo\.co/,()=>DoIfExists('#form-continue','submit',2));
  BP(/lksfy\.com/,()=>CaptchaDone(()=>DoIfExists('.get-link.btn-primary.btn',1)));
  BP(/almontsf\.com/,()=>{ ReadytoClick('#nextBtn',2); ReadytoClick('a.btn-moobiedat',3); });
  BP(/rotizer\.net/,()=>CaptchaDone(()=>DoIfExists('button:innerText("Confirm")')));
  BP(/(blogsward|coinjest)\.com|coinsimulator\.(io|online)/,()=>waitForElm('#continueBtn',b=>b.click()));
  BP(/render-state\.to/,()=>{ SameTab(); if(BpParams.has('link')) W.goToLink?.(); });
  BP(/linkforearn\.com/,()=>waitForElm('#shortLinkSection a',a=>redirect(a.href)));
  BP(/downfile\.site/,()=>{ DoIfExists('button.h-captcha',2); DoIfExists('#megaurl-submit',3); });
  BP(/enlacito\.com/,()=>setTimeout(()=>redirect(W.DYykkzwP),2000));
  BP(/adtival\.network/,()=>{ if(BpParams.has('shortid')) meta(atob(BpParams.get('shortid'))); });
  BP(/imagereviser\.com/,()=>CheckVisibility('.tick.wgicon',()=>DoIfExists('.bottom_btn')));
  BP(/amanguides\.com/,()=>waitForElm('#wpsafe-link > .bt-success',a=>redirect(a.href)));
  BP(/stockmarg\.com/,()=>{ DoIfExists('#codexa','submit',3); DoIfExists('#open-continue-btn',4); });
  BP(/michaelemad\.com|7misr4day\.com/,()=>waitForElm('a.s-btn-f',a=>redirect(a.href)));
  BP(/(dramaticqueen|emubliss)\.com/,()=>{ DoIfExists('#notarobot.button',3); DoIfExists('#btn7',4); });
  BP(/(grtjobs|jksb)\.in/,()=>CheckVisibility('.step',()=>W.handleContinueClick?.()));
  BP(/tii\.la|oei\.la|iir\.la|tvi\.la|oii\.la|tpi\.li|lnbz\.la/,()=>CaptchaDone(()=>DoIfExists('#continue')));
  BP(/8tm\.net/,()=>waitForElm('a.btn.btn-secondary.btn-block.redirect',a=>redirect(a.href)));
  BP(/bestfonts\.pro/,()=>waitForElm('.download-font-button > a:nth-child(1)',a=>redirect(a.href)));
  BP(/ouo\.io|ouo\.press/,async()=>{ await sleep(4000); ReadytoClick('button#btn-main.btn.btn-main'); });
  BP(/cpmlink\.net/,()=>waitForElm('a#btn-main.btn.btn-warning.btn-lg',a=>redirect(a.href)));
  BP(/noodlemagazine\.com/,()=>waitForElm('a#downloadLink.downloadBtn',a=>redirect(a.href)));
  BP(/paycut\.pro/,()=>{ if(HREF.includes('/ad/')) redirect(HREF.replace('ad/','')); });
  BP(/askpaccosi\.com|cryptomonitor\.in/,()=>CaptchaDone(()=>DoIfExists('form[name="dsb"]','submit')));
  BP(/forex-trnd\.com/,()=>elementReady('#exfoary-snp').then(()=>DoIfExists('#exfoary-form','submit',3)));
  BP(/(kongutoday|proappapk|hipsonyc)\.com/,()=>{ if(BpParams.has('safe')) meta(atob(BpParams.get('safe'))); });
  BP(/mohtawaa\.com/,()=>waitForElm('a.btn.btn-success.btn-lg.get-link.enabled',a=>redirect(a.href)));
  BP(/knowiz0\.blogspot\.com/,()=>CheckVisibility('.postBody.post-body.pS',()=>DoIfExists('button#nextBtn',2)));
  BP(/(viralxns|uploadsoon)\.com/,()=>{ DoIfExists('#tp-snp2.tp-blue.tp-btn',2); DoIfExists('.tp-white.tp-btn',3); });
  BP(/(techleets|bonloan)\.xyz|sharphindi\.in|nyushuemu\.com/,()=>waitForElm('a#tp-snp2',a=>redirect(a.href)));
  BP(/(jobmatric|carjankaari)\.com|techsl\.online/,()=>{ DoIfExists("form[name='rtg']",'submit',3); DoIfExists('#btn6',4); });
  BP(/sharetext\.me/,()=>{ if(HREF.includes('/redirect')&&BpParams.has('url')) meta(atob(BpParams.get('url'))); });
  BP(/usersdrive\.com|ddownload\.com/,()=>{ CaptchaDone(()=>DoIfExists('#downloadbtn')); DoIfExists('.btn-download.btn',1); });
  BP(/apkw\.ru/,()=>{ if(HREF.includes('/away')) redirect(atob(HREF.split('/').slice(-1))); });
  BP(/(devnote|formshelp|rcccn)\.in|djbassking\.live/,()=>CheckVisibility('.top.step',()=>DoIfExists('#getlinks.btn',2)));
  BP(/comohoy\.com/,()=>{ if(HREF.includes('/view/out.html')&&BpParams.has('url')) meta(atob(BpParams.get('url'))); });
  BP(/cutnet\.net|(cutyion|cutynow|cuttlinks|cuttty)\.com|(exego|cety)\.app|(jixo|jizo|gamco)\.online/,()=>{ ReadytoClick('#submit-button:not([disabled])',0); CaptchaDone(()=>DoIfExists('#submit-button:not([disabled])')); });
  BP(/xonnews\.net|toilaquantri\.com|share4u\.men|camnangvay\.com/,()=>waitForElm('div#traffic_result a',a=>redirect(a.href)));
  BP(/4fnet\.org/,()=>{ if(HREF.includes('/goto')) redirect(atob(HREF.split('/').slice(-1))); });
  BP(/oxy\./,()=>{ if(elementExists('#divdownload')) redirect(bp('.ocdsf233').getAttribute('data-source_url')); });
  BP(/alorra\.com/,()=>CheckVisibility('.ast-post-format- > button',()=>DoIfExists('.single-layout-1.ast-post-format- > button')));
  BP(/largestpanel\.in|(djremixganna|financebolo|emubliss)\.com|(earnme|usanewstoday)\.club|earningtime\.in/,()=>DoIfExists('#tp-snp2',1));
  BP(/adoc\.pub/,()=>{ DoIfExists('.btn-block.btn-success.btn',2); CaptchaDone(()=>DoIfExists('.mt-15.btn-block.btn-success.btn-lg.btn')); });
  BP(/programasvirtualespc\.net/,()=>{ if(HREF.includes('out/')) redirect(atob(HREF.split('?')[1])); });
  BP(/pdfcoffee\.com/,()=>{ DoIfExists('.btn-block.btn-success.btn',2); CaptchaDone(()=>DoIfExists('.my-2.btn-block.btn-primary.btn-lg.btn')); });
  BP(/(zygina|jansamparks)\.com|(loanifyt|getknldgg)\.site|topshare\.in|btcon\.online/,()=>{ DoIfExists("form[name='tp']",'submit',3); DoIfExists('#btn6',4); });
  BP(/(financewada|utkarshonlinetest)\.com|financenova\.online/,()=>{ DoIfExists('.get_btn.step_box > .btn',2); ReadytoClick('.get_btn a[href]',3); });
  BP(/boost\.ink/,()=>fetch(HREF).then(r=>r.text()).then(h=>redirect(atob(h.split('bufpsvdhmjybvgfncqfa="')[1].split('"')[0]))));
  BP(/setroom\.biz\.id|travelinian\.com/,()=>{ DoIfExists("form[name='dsb']",'submit',3); waitForElm('a:nth-child(1) > button',b=>b.click()); });
  BP(/fansonlinehub\.com/,()=>setInterval(()=>{ W.scrollBy(0,1); W.scrollTo(0,-1); ReadytoClick('.active.btn > span'); },3000));
  BP(/wp\.thunder-appz\.eu\.org|blog\.adscryp\.com/,()=>{ DoIfExists("form[name='dsb']",'submit',3); waitForElm('#button3 > a',a=>redirect(a.href)); });
  BP(/(howifx|vocalley|financerites|yogablogfit|healthfirstweb|junkyponk|mythvista|blog-myst|webhostsec)\.com|ss7\.info|sololevelingmanga\.pics/,()=>DoIfExists('#getlink',3));
  BP(/mirrored\.to/,()=>{ waitForElm('div.col-sm.centered.extra-top a',a=>redirect(a.href)); waitForElm('div.centerd > a',a=>redirect(a.href)); });
  BP(/(fourlinez|newsonnline|phonesparrow|creditcarred|stockmarg)\.com|(alljntuworld|updatewallah|vyaapaarguru|viralmp3\.com|sarkarins)\.in/,()=>ReadytoClick('#continue-show',3));
  BP(/(financenube|mixrootmods|pastescript|trimorspacks)\.com/,()=>waitForElm('#wpsafe-link a',a=>redirect(strBetween(a.onclick.toString(),"window.open('","', '_self')"))));
  BP(/(keedabankingnews|aceforce2apk)\.com|themezon\.net|healthvainsure\.site|rokni\.xyz|bloggingwow\.store|dsmusic\.in|vi-music\.app/,()=>{ DoIfExists("form[name='tp']",'submit',3); DoIfExists('#tp-snp2',4); });
  BP(/mboost\.me/,()=>{ if(elementExists('#firstsection')){ const d=JSON.parse(bp('#__NEXT_DATA__').textContent).props.pageProps.data.targeturl; setTimeout(()=>redirect(d),2000); } });
  BP(/(aduzz|tutorialsaya|baristakesehatan|merekrut|indobo)\.com|deltabtc\.xyz|bit4me\.info/,()=>waitForElm('div[id^=wpsafe] > a[rel=nofollow]',a=>redirect(strBetween(a.onclick.toString(),"window.open('","', '_self')"))));
  BP(/karyawan\.co\.id/,()=>DoIfExists('button#btn.bg-blue-100.text-blue-600',3));
  BP(/yoshare\.net|olhonagrana\.com/,()=>{ DoIfExists('#yuidea','submit',2); DoIfExists('#btn6',2); });
  BP(/slink\.bid/,()=>{ DoIfExists('#btn-generate',1); DoIfExists('.btn-success.btn',5); });
  BP(/blog\.yurasu\.xyz/,()=>{ DoIfExists('#wcGetLink',2); DoIfExists('#gotolink',3); });
  BP(/coincroco\.com|surflink\.tech|cointox\.net/,()=>waitForElm('.mb-sm-0.mt-3.btnBgRed',b=>b.click()));
  BP(/solidcoins\.net|fishingbreeze\.com/,()=>{ CaptchaDone(()=>DoIfExists('form[action]','submit')); if(!elementExists('.g-recaptcha')) DoIfExists('mdn','submit',17); });
  BP(/creditsgoal\.com/,()=>{ DoIfExists('#tp-snp2',3); DoIfExists('button:innerText("Continue")',4); });
  BP(/adfoc\.us/,()=>{ if(elementExists('#skip')) redirect(bp('.skip').href); });
  BP(/zegtrends\.com/,()=>{ DoIfExists('#cln','submit',5); DoIfExists('#bt1',5); DoIfExists('#go',5); });
  BP(/ac\.totsugeki\.com/,()=>{ const $=W.jQuery; if($) $("a[target='_blank']").removeAttr('target'); DoIfExists('.btn-lg.btn-success.btn',2); });
  BP(/newassets\.hcaptcha\.com/,async()=>{ if(!cfg.get('hCaptcha')) return; await sleep(2000); ReadytoClick('#checkbox'); });
  BP(/bigbtc\.win/,()=>{ CaptchaDone(()=>DoIfExists('#claimbutn')); if(HREF.includes('/bonus')) DoIfExists('#clickhere',2); });
  BP(/linkspy\.cc/,()=>{ if(elementExists('.skipButton')) redirect(bp('.skipButton').href); });
  BP(/(superheromaniac|spatsify|mastkhabre|ukrupdate)\.com/,()=>{ DoIfExists('#tp98',10); DoIfExists('#btn6',12); DoIfExists("form[name='tp']",'submit',11); });
  BP(/(bestloansoffers|worldzc)\.com|earningtime\.in/,()=>{ DoIfExists('#rtg','submit',2); DoIfExists('#rtg-form','submit',3); DoIfExists('.rtg-blue.rtg-btn',4); DoIfExists('#rtg-snp21 > button',5); });
  BP(/(exeo|exego)\.app|(falpus|exe-urls|exnion|exe-links|exeygo)\.com|4ace\.online/,()=>{ DoIfExists('#invisibleCaptchaShortlink',1); DoIfExists('#before-captcha','submit',1); CaptchaDone(()=>{ DoIfExists('#submit-button:not([disabled])'); DoIfExists('#invisibleCaptchaShortlink',0); }); ReadytoClick('#go-submit:not([disabled])',6); });
  BP(/dinheiromoney\.com/,()=>{ DoIfExists("div[id^='button'] form",'submit',3); waitForElm("div[id^='button'] center a",a=>redirect(a.href)); });
  BP(/writedroid\.eu\.org|modmania\.eu\.org|writedroid\.in/,()=>{ DoIfExists('#shortPostLink',3); waitForElm('#shortGoToLink',a=>redirect(a.href)); });
  BP(/flamebook\.eu\.org/,async()=>{ for(const s of ['#button1','#button2','#button3']){ await sleep(3000); ReadytoClick(s); } });
  BP(/techkhulasha\.com|itijobalert\.in/,()=>{ ReadytoClick('#waiting > div > .bt-success',2); DoIfExists('button:innerText("Open-Continue")',3); });
  BP(/(lakhisarainews|vahanmitra24)\.in/,()=>{ DoIfExists("form[name='dsb']",'submit',3); waitForElm('a#btn7',a=>redirect(a.href)); });
  BP(/rekonise\.com/,()=>evadeRekonise());
  BP(/vosan\.co/,()=>{ bp('.elementor-size-lg')?.removeAttribute('target'); DoIfExists('.elementor-size-lg',2); DoIfExists('.wpdm-download-link',2); });
  BP(/exblog\.jp/,()=>{ AIORemover('removeAttr','div.post-main div a','target'); DoIfExists('a:innerText("NEST ARTICLE")',3); DoIfExists('a:innerText("Continue To")',4); });
  BP(/modcombo\.com/,()=>{ if(HREF.includes('download/')){ waitForElm('div.item.item-apk a',a=>redirect(a.href)); DoIfExists('a.btn.btn-submit',6); } else DoIfExists('a.btn.btn-red.btn-icon.btn-download.br-50',2); });
  BP(/autodime\.com|cryptorex\.net/,()=>{ CaptchaDone(()=>DoIfExists('#button1')); elementReady('#fexkominhidden2').then(()=>ReadytoClick('.mb-sm-0.mt-3.btnBgRed',2)); });
  BP(/(bchlink|usdlink)\.xyz/,()=>{ AIORemover('removeAttr','#antiBotBtnBeta','onclick'); DoIfExists('#antiBotBtnBeta > strong',2); CaptchaDone(()=>DoIfExists('#invisibleCaptchaShortlink')); });
  BP(/pubghighdamage\.com|anmolbetiyojana\.in/,()=>{ SameTab(); DoIfExists('#robot',2); DoIfExists('#notarobot.button',2); ReadytoClick('#gotolink.bt-success.btn',3); });
  BP(/aylink\.co|cpmlink\.pro/,()=>{ DoIfExists('.btn.btn-go',2); ReadytoClick('.btn-go',3); waitForElm('#main',a=>redirect(strBetween(a.onclick.toString(),'window.open("','"'))); });
  BP(/sub2get\.com/,()=>{ if(elementExists('#butunlock')) redirect(bp('#butunlock > a:nth-child(1)').href); });
  BP(/o-pro\.online/,()=>{ waitForElm('#newbutton > a',a=>redirect(a.href)); waitForElm('a.btn.btn-default.btn-sm',a=>redirect(a.href)); });
  BP(/jobzhub\.store/,()=>{ DoIfExists('#surl',5); if(elementExists('#next')){ W.startCountdown?.(); DoIfExists('form.text-center','submit',15); } });
  BP(/curto\.win/,()=>{ DoIfExists('#get-link',2); CheckVisibility('span:contains("Your link is ready")',()=>redirect(bp('#get-link').href)); });
  BP(/nishankhatri\.xyz|(bebkub|owoanime|hyperkhabar)\.com/,()=>{ DoIfExists('#pro-continue',3); waitForElm('a#pro-btn',a=>redirect(a.href)); DoIfExists('#my-btn',5); });
  BP(/infonerd\.org/,()=>{ EnableRCF(); CheckVisibility('#redirectButton','||',"bp('#countdown').innerText == '0'",()=>W.redirectToUrl?.()); });
  BP(/(blogmado|kredilerim|insuranceleadsinfo)\.com/,()=>{ CaptchaDone(()=>DoIfExists('button.btn')); waitForElm('a.get-link.disabled a',a=>redirect(a.href)); });
  BP(/litecoin\.host|cekip\.site/,()=>{ CaptchaDone(()=>DoIfExists('#ibtn')); if(elementExists('.pt-5.card-header')) CheckVisibility('.btn-primary.btn',()=>DoIfExists('.btn-primary.btn')); });
  BP(/gocmod\.com/,()=>{ if(elementExists('.view-app')){ bp('#no-link').removeAttribute('target'); DoIfExists('.download-line-title',2); } });
  BP(/yitarx\.com/,()=>{ if(HREF.includes('enlace/')) redirect(DecodeBase64(HREF.split('#!')[1],3)); });
  BP(/(travelironguide|businesssoftwarehere|softwaresolutionshere|freevpshere|masrawytrend)\.com/,()=>{ CaptchaDone(()=>DoIfExists('#lview > form','submit')); waitForElm('.get-link > a',a=>redirect(a.href)); });
  BP(/videolyrics\.in/,()=>{ ReadytoClick('a:contains("Continue")',3); CheckVisibility("button[class^='py-2 px-4 font-semibold']",()=>DoIfExists('div[x-html="isTCompleted"] button')); });
  BP(/(tmail|labgame)\.io|(gamezizo|fitdynamos)\.com/,()=>{ DoIfExists('#surl',5); if(elementExists('#next')){ DoIfExists('form.text-center','submit',3); DoIfExists('#next',2); DoIfExists('#glink',15); } });
  BP(/dbree\.me/,()=>DoIfExists('.center-block.btn-default.btn',2)); BP(/upload\.ee/,()=>DoIfExists('#d_l',2));
  BP(/gofile\.io/,()=>elementReady('#filemanager').then(()=>ReadytoClick('button.item_download',2)));
  BP(/dddrive\.me/,()=>DoIfExists('.btn-outline-primary',2));
  BP(/1fichier\.com/,()=>{ if(!elementExists('#pass')){ DoIfExists('.btn-orange.btn-general.ok',1); DoIfExists('.alc','submit',1); } });
  BP(/mp4upload\.com/,()=>{ DoIfExists('#todl',2); DoIfExists("form[name='F1']",'submit',1); });
  BP(/takefile\.link/,()=>{ if(elementExists('#F1')) DoIfExists('div.no-gutter:nth-child(2) > form:nth-child(1)','submit',1); });
  BP(/drop\.download/,()=>{ DoIfExists('#method_free',2); DoIfExists('.btn-download',2); });
  BP(/easyupload\.io/,()=>{ if(elementExists('#download-box')) DoIfExists('.start-download.div',2); });
  BP(/rapidgator\.net/,()=>DoIfExists('.btn-free.act-link.link',2));
  BP(/coinsrev\.com/,()=>{ CaptchaDone(()=>DoIfExists('#wpsafelinkhuman > input')); DoIfExists('#wpsafe-generate > a > img',3); DoIfExists('input#image3',13); });
  BP(/dropgalaxy\.com/,()=>DoIfExists("button[id^='method_fre']",2)); BP(/dayuploads\.com/,()=>DoIfExists('#ad-link2',2));
  BP(/workupload\.com/,()=>{ if(elementExists('#download')) DoIfExists('.btn-prio.btn',2); });
  BP(/freepreset\.net/,()=>{ if(elementExists('#button_download')) waitForElm('a#button_download',a=>redirect(a.href)); });
  BP(/krakenfiles\.com/,()=>DoIfExists('.download-now-text',2)); BP(/file-upload\.net/,()=>DoIfExists('#downbild.g-recaptcha',2));
  BP(/docs\.google\.com/,()=>{ if(elementExists('#uc-dl-icon')) DoIfExists('#downloadForm','submit',1); });
  BP(/uploadhaven\.com/,()=>{ DoIfExists('.alert > a:nth-child(1)',2); DoIfExists('#form-download','submit',1); });
  BP(/fileresources\.net/,()=>{ if(elementExists('.download-timer')) waitForElm('a.btn.btn-default',a=>redirect(a.href)); });
  BP(/indobo\.com/,()=>{ const s=bp('#wpsafegenerate > script:nth-child(4)'); if(s){ const u=strBetween(s.textContent,'window.location.href = "','";',true); if(u?.startsWith('https://indobo.com?safelink_redirect=')) setTimeout(()=>redirect(u),2000); } });
  BP(/techxploitz\.eu\.org/,()=>{ CheckVisibility('#hmVrfy',()=>DoIfExists('.pstL.button',2)); CheckVisibility('#aSlCnt',()=>{ DoIfExists('.pstL.button',2); ReadytoClick('.safeGoL.button',3); }); });
  BP(/jobinmeghalaya\.in/,()=>{ DoIfExists('#bottomButton',2); DoIfExists('a#btn7',3); DoIfExists('#wpsafelink-landing','submit',2); ReadytoClick('#open-link > .pro_btn',3); DoIfExists('#wpsafe-link > .bt-success',3); });
  BP(/playnano\.online/,()=>{ DoIfExists('#watch-link',2); DoIfExists('.watch-next-btn.btn-primary.button',2); DoIfExists('button.button.btn-primary.watch-next-btn',5,'setInterval'); });
  BP(/2linkes\.com/,()=>{ if(elementExists('#link-view')) CaptchaDone(()=>DoIfExists('#link-view','submit')); else if(elementExists('button.btn.btn-primary')) DoIfExists('.box-body > form:nth-child(2)','submit',2); });
  BP(/ify\.ac|go\.linkify\.ru/,()=>{ W.offerClicked=true; if(typeof W.countdown!=='undefined') W.countdown=0; const u=document.body.innerHTML.match(/https:\/\/go\.linkify\.ru\/get\/[^"]+/)?.[0]; if(u) redirect(u); });
  BP(/(financedoze|topjanakri|stockbhoomi)\.com|techhype\.in|getpdf\.net|cryptly\.site/,()=>CheckVisibility('p:contains("Step")',()=>{ DoIfExists('#rtg','submit',3); DoIfExists('button:innerText("Open-Continue")',4); }));
  BP(/(importantclass|hamroguide)\.com/,()=>{ DoIfExists('#pro-continue',4); CheckVisibility('#pro-btn',()=>DoIfExists('#pro-link a',2)); waitForElm('#my-btn.pro_btn',a=>redirect(a.href)); });
  BP(/mazen-ve3\.com/,()=>{ EnableRCF(); const id=setInterval(()=>{ if(bp('.filler')?.innerText==='Wait 0 s'){ clearInterval(id); ReadytoClick('#btn6'); ReadytoClick('.btn-success.btn',1); } },2000); });
  BP(/apkadmin\.com/,()=>waitForElm('div.text.text-center a',a=>redirect(a.href)));
  BP(/filemoon\.sx/,()=>waitForElm('div.download2 a.button',a=>redirect(a.href)));
  BP(/files\.fm/,()=>waitForElm('#head_download__all-files > div > div > a:nth-child(1)',b=>b.click()));
  BP(/k2s\.cc/,()=>{ DoIfExists('.button-download-slow',2); waitForElm('a.link-to-file',a=>redirect(a.href)); });
  BP(/katfile\.com/,()=>{ CaptchaDone(()=>DoIfExists('#downloadbtn')); DoIfExists('#fbtn1',2); waitForElm('#dlink',a=>redirect(a.href)); });
  BP(/udrop\.com/,()=>waitForElm('.responsiveMobileMargin > button:nth-child(1)',b=>redirect(strBetween(b.onclick.toString(),"openUrl('","')"))));
  BP(/megaupto\.com/,()=>DoIfExists('#direct_link > a:nth-child(1)',2)); BP(/karanpc\.com/,()=>DoIfExists('#downloadButton > form','submit',2));
  BP(/douploads\.net/,()=>DoIfExists('.btn-primary.btn-lg.btn-block.btn',2)); BP(/send\.now/,()=>DoIfExists('#downloadbtn',2));
  BP(/dataupload\.net/,async()=>{ await sleep(5000); ReadytoClick('.downloadbtn'); });
  BP(/buzzheavier\.com/,()=>waitForElm('#download-link',b=>b.click()));
  BP(/bowfile\.com/,()=>ReadytoClick('.download-timer > .btn--primary.btn > .btn__text',2));
  BP(/dailyuploads\.net/,()=>{ CaptchaDone(()=>DoIfExists('#downloadbtn')); DoIfExists('#fbtn1',2); });
  BP(/uploadev\.org/,()=>{ CaptchaDone(()=>DoIfExists('#downloadbtn')); DoIfExists('#direct_link > a',2); });
  BP(/megaup\.net/,()=>{ waitForElm('a.btn.btn-default',b=>b.click()); DoIfExists('#btndownload',7); });
  BP(/gdflix\.dad/,()=>elementReady('#cf_captcha.card').then(()=>ReadytoClick('a.btn.btn-outline-success',2)));
  BP(/mega4upload\.net/,()=>{ DoIfExists('input[name=mega_free]',2); CaptchaDone(()=>DoIfExists('#downloadbtn')); });
  BP(/filespayouts\.com/,()=>{ DoIfExists("input[name='method_free']",2); CaptchaDone(()=>ReadytoClick('#downloadbtn')); });
  BP(/uploady\.io/,()=>{ CaptchaDone(()=>DoIfExists('#downloadbtn')); DoIfExists('#free_dwn',2); DoIfExists('.rounded.btn-primary.btn',2); });
  BP(/file-upload\.org/,()=>{ DoIfExists("button[name='method_free']",2); DoIfExists('.download-btn',2); CaptchaDone(()=>DoIfExists('#downloadbtn')); });
  BP(/mexa\.sh/,()=>{ DoIfExists('#Downloadfre',2); DoIfExists('#direct_link',2); CaptchaDone(()=>DoIfExists('#downloadbtn')); });
  BP(/up-4ever\.net/,()=>{ DoIfExists("input[name='method_free']",2); DoIfExists('#downLoadLinkButton',5); CaptchaDone(()=>DoIfExists('#downloadbtn')); });
  BP(/up-load\.io|downloadani\.me/,()=>{ DoIfExists("input[name='method_free']",2); DoIfExists('.btn-dow.btn',1); CaptchaDone(()=>DoIfExists('#downloadbtn')); });
  BP(/hitfile\.net/,()=>{ CaptchaDone(()=>DoIfExists('#submit')); DoIfExists('.nopay-btn.btn-grey',2); waitForElm('#popunder2',a=>redirect(a.href),37); });
  BP(/servicemassar\.ma/,()=>{ CaptchaDone(()=>W.linromatic?.()); CheckVisibility('button:contains("Click here")',()=>{ DoIfExists('button:innerText("Next")',2); DoIfExists('button:innerText("Redirect")',2); }); });
  BP(/upfion\.com/,()=>{ if(elementExists('.file-main.form-main')){ DoIfExists('.my-2.text-center > .btn-primary.btn',2); CaptchaDone(()=>DoIfExists('#link-button')); } });
  BP(/(forexrw7|forex-articles|3rabsports|fx-22|watchtheeye)\.com|(offeergames|todogame)\.online|whatgame\.xyz|gold-24\.net/,()=>{ DoIfExists('.oto > a:nth-child(1)',1); waitForElm('.oto > a',a=>redirect(a.href)); });
  BP(/m\.flyad\.vip/,()=>waitForElm('#captchaDisplay',d=>{ const n=d.textContent.trim(); waitForElm('#captchaInput',i=>{ i.value=n; waitForElm('button[onclick="validateCaptcha()"]',b=>sleep(1000).then(()=>b.click())); }); }));
  BP(/easylink\.gamingwithtr\.com/,()=>{ DoIfExists('#countdown',2); waitForElm('a#pagelinkhref.btn.btn-lg.btn-success.my-4.px-3.text-center',a=>redirect(a.href)); });
  BP(/mediafire\.com/,()=>{ if(HREF.includes('file/')) redirect(bp('.download_link .input').getAttribute('href')); });
  BP(/(tejtime24|drinkspartner|sportswordz|newspute)\.com|(raftarsamachar|gadialert|jobinmeghalaya|raftarwords|sharclub)\.in/,()=>{ W.scrollTo(0,9999); DoIfExists('#topButton.pro_btn',2); DoIfExists('#bottomButton',3); ReadytoClick('#open-link > .pro_btn',4); });
  BP(/downloader\.tips/,()=>{ CaptchaDone(()=>DoIfExists('button.btn.btn-primary')); const id=setInterval(()=>{ if(bp('#count')?.innerText==='0'){ clearInterval(id); DoIfExists('.btn-primary.btn'); } },1000); });
  BP(/modsbase\.com/,()=>{ if(elementExists('.file-panel')){ DoIfExists('.download-file-btn',2); waitForElm('#downloadbtn > a',a=>redirect(a.href)); } });
  BP(/trangchu\.news|downfile\.site|(techacode|expertvn|ziggame|gamezigg)\.com|azmath\.info|aztravels\.net|handydecor\.com\.vn/,()=>{ AIORemover('removeAttr','#monetiza','onclick'); CheckVisibility('#monetiza',()=>ReadytoClick('#monetiza.btn-primary.btn')); elementReady('#monetiza-generate').then(()=>setTimeout(()=>W.monetizago?.(),3000)); });
  BP(/filedm\.com/,()=>{ if(elementExists('#dlbutton')) waitForElm('#dlbutton',b=>redirect('http://cdn.directfiledl.com/getfile?id='+b.href.split('_')[1])); });
  BP(/anonymfile\.com|sharefile\.co|gofile\.to/,()=>{ if(elementExists('#download')) waitForElm('a.btn-info',a=>redirect(a.href),8,3); });
  BP(/anonym\.ninja/,()=>{ if(HREF.includes('download/')) redirect('https://anonym.ninja/download/file/request/'+HREF.split('/').slice(-1)[0]); });
  BP(/(carbikesupdate|carbikenation)\.com/,()=>{ CheckVisibility('#verifyBtn',()=>DoIfExists('#getLinkBtn',2)); CheckVisibility('.top.step',()=>DoIfExists('#getlinks.btn',2)); });
  BP(/oydir\.com/,()=>{ if(elementExists('.download-now')){ W.triggerFreeDownload?.(); waitForElm('.text-center.download-now > .w-100.btn-blue.btn',a=>redirect(a.href)); } });
  BP(/doodrive\.com/,()=>{ DoIfExists('.tm-button-download.uk-button-primary.uk-button',3); waitForElm('.uk-container > div > .uk-button-primary.uk-button',a=>redirect(a.href)); });
  BP(/(uploadrar|fingau|getpczone|wokaz)\.com|uptomega\.me/,()=>{ DoIfExists('.mngez-free-download',2); DoIfExists('#direct_link > a:nth-child(1)',2); W.jQuery?.('#downloadbtn').click(); });
  BP(/(ez4mods|game5s|sharedp|fastcars1|carbikenation)\.com|tech5s\.co|a4a\.site|rcccn\.in/,()=>{ DoIfExists('div.text-center form','submit',2); ReadytoClick('#go_d',1); waitForElm('a#go_d.submitBtn.btn.btn-primary',a=>redirect(a.href)); waitForElm('a#go_d2.submitBtn.btn.btn-primary',a=>redirect(a.href)); });
  BP(/drive\.google\.com/,()=>{ const id=HREF.split('/').slice(-2)[0]; if(HREF.includes('drive.google.com/file/d/')) redirect(`https://drive.usercontent.google.com/download?id=${id}&export=download`); else if(HREF.includes('drive.google.com/u/0/uc?id')) DoIfExists('#download-form','submit',1); });
  BP(/4hi\.in|(10short|animerigel|encurt4|encurtacash)\.com|finish\.wlink\.us|passivecryptos\.xyz|fbol\.top|kut\.li|shortie\.sbs|zippynest\.online|faucetsatoshi\.site|tfly\.link|oii\.si/,()=>{ DoIfExists('#form-continue','submit',2); CaptchaDone(()=>DoIfExists('#link-view','submit')); });
  BP(/cryptorotator\.website/,()=>{ DoIfExists('div.btn:contains("Click here to unlock")',2); CheckVisibility('#alf_continue',()=>ReadytoClick('#alf_continue:not([disabled])')); CaptchaDone(()=>DoIfExists('#invisibleCaptchaShortlink')); });
  BP(/qiwi\.gg/,()=>{ if(elementExists("div [class^='page_DownloadPage']")){ DoIfExists("button[class^='DownloadButton_ButtonSoScraperCanTakeThisName']",2); const a=bp("a[class^='DownloadButton_DownloadButton']"); setTimeout(()=>redirect(a?.href),3000); } });
  BP(/turbobit\.net/,()=>{ if(elementExists('#turbo-table')) redirect(bp('#nopay-btn').href); CaptchaDone(()=>DoIfExists('#submit')); waitForElm('#free-download-file-link',a=>redirect(a.href)); });
  BP(/sharemods\.com/,()=>{ DoIfExists('#dForm','submit',2); if(elementExists('.download-file-holder')) waitForElm('a#downloadbtn.btn.btn-primary',a=>redirect(a.href)); });
  BP('(on-scroll|diudemy|maqal360).com',()=>{ if(elementExists('.alertAd')) notify('Try viewing another tab if the countdown does not work'); ReadytoClick('#append a',2); ReadytoClick('#_append a',3); elementReady('.alertAd').then(()=>{ setActiveElement('[data-placement-id="revbid-leaderboard"]'); fakeHidden(); }); });
  BP(/onlinetechsolution\.link/,()=>{ const i=bp('input[name=newwpsafelink]'); if(i) setTimeout(()=>redirect(JSON.parse(atob(i.value)).linkr),5000); });
  BP(/(ecryptly|equickle)\.com/,()=>{ if(BpParams.has('id')) meta(atob(BpParams.get('id'))); waitForElm('#open-continue-form > input:nth-child(3)',i=>redirect(atob(i.value))); elementReady('#open-continue-btn').then(b=>sleep(3000).then(()=>redirect(strBetween(b.getAttribute('onclick'),"window.location.href='","';")))); DoIfExists('#rtg-snp2',2); });
  BP(/(down\.fast-down|down\.mdiaload)\.com/,()=>{ elementReady('input.btn-info.btn').then(()=>DoIfExists("input[name='method_free']",2)); elementReady('.lft.filepanel').then(()=>ReadytoClick('a:innerText("Download")',2)); const c=BpAnswer(null,'captcha'); if(c){ const i=bp('input.captcha_code'); if(i){ i.value=c; ReadytoClick('button:innerText("Create Download")',30); } } });
  BP(/(horoscop|videoclip|newscrypto)\.info|article24\.online|writeprofit\.org|docadvice\.eu|trendzilla\.club|worldwallpaper\.top/,()=>{ CaptchaDone(()=>W.wpsafehuman?.()); CheckVisibility('center > .wpsafelink-button',()=>DoIfExists('center > .wpsafelink-button',1)); CheckVisibility('#wpsafe-generate > a','||',"bp('.base-timer').innerText == '0:00'",()=>{ W.wpsafegenerate?.(); DoIfExists(HREF.includes('article24.online')?'#wpsafelink-landing > .wpsafelink-button':'#wpsafelink-landing2 > .wpsafelink-button',1); }); });
  BP(/revly\.click|(clikern|kiddyshort|adsssy)\.com|mitly\.us|link\.whf\.bz|shortex\.in|(easyshort|shorturlearn)\.xyz/,()=>{ if(elementExists('#link-view')) CaptchaDone(()=>DoIfExists('#link-view','submit')); else if(elementExists('button.btn.btn-primary')) DoIfExists('div.col-md-12 form','submit',2); });
  BP(/(wellness4live|akash\.classicoder)\.com|2the\.space|inicerita\.online/,()=>{ const f=bp('#landing'); if(f) redirect(JSON.parse(atob(f.newwpsafelink.value)).linkr); });
  BP(/(hosttbuzz|policiesreview|blogmystt|wp2hostt|advertisingcamps|healthylifez|insurancemyst)\.com|clk\.kim|dekhe\.click/,()=>{ DoIfExists('button.btn.btn-primary',2); AIORemover('removeAttr','.btn-captcha.btn-primary.btn','onclick'); DoIfExists('#nextpage','submit',2); DoIfExists('#getmylink','submit',3); CaptchaDone(()=>DoIfExists('.btn-captcha.btn-primary.btn')); });
  BP(/desiupload\.co/,()=>{ DoIfExists('.downloadbtn.btn-block.btn-primary.btn',2); waitForElm('a.btn.btn-primary.btn-block.mb-4',a=>redirect(a.href)); });
  BP(/exactpay\.online|neverdims\.com|sproutworkers\.co/,()=>{ const $=W.jQuery; W.onscroll=BpBlock(); W.check2?.(); if(elementExists('#verify')&&$){ $('.blog-details').text('Answer the maths question, wait for the progress bar, then click the red X'); elementReady('[name="answer"]').then(el=>el.addEventListener('change',W.check3)); } });
  BP(/(fitnesswifi|earnmoneyyt|thardekho|dinoogaming|pokoarcade|hnablog|orbitlo|finquizy|indids|redfea|financenuz|pagalworldsong)\.com|(ddieta|lmktec)\.net|(bankshiksha|odiadjremix)\.in|vbnmx\.online/,()=>{ waitForElm("div[id^='rtg-'] > a:nth-child(1)",a=>redirect(a.href)); DoIfExists('#rtg','submit',2); DoIfExists('#rtg-snp21 .rtg_btn',3); DoIfExists('#rtg-snp2',3); DoIfExists('#rtg-snp21 > button',4); });
  BP(/tempatwisata\.pro/,async()=>{ for(const s of ['button:innerText("Generate Link")','button:innerText("Continue")','button span:innerText("Continue")','button:innerText("Get Link")','button span:innerText("Get Link")','button:innerText("Next")']){ await sleep(2000); ReadytoClick(s); } });
  BP(/(tinybc|phimne)\.com|(mgame|sportweb|bitcrypto)\.info/,()=>elementReady('#wpsafe-link a[onclick*="handleClick"]').then(a=>{ const m=a.getAttribute('onclick').match(/handleClick\('([^']+)'\)/); if(m) sleep(5000).then(()=>redirect(m[1])); }));
  BP(/bewbin\.com/,()=>elementReady('.wpsafe-top > script:nth-child(4)').then(s=>sleep(3000).then(()=>redirect('https://bewbin.com?safelink_redirect='+s.textContent.match(/window\.open\("https:\/\/bewbin\.com\?safelink_redirect=([^"]+)"/)[1]))));
  BP(/lajangspot\.web\.id/,()=>elementReady('#wpsafe-link > script:nth-child(2)').then(s=>sleep(3000).then(()=>redirect('https://lajangspot.web.id?safelink_redirect='+s.textContent.match(/window\.open\("https:\/\/lajangspot\.web\.id\?safelink_redirect=([^"]+)"/)[1]))));
  BP(/(marketrook|governmentjobvacancies|swachataparnibandh|goodmorningimg|odiadance|newkhabar24|aiperceiver|kaomojihub|arkarinaukrinetwork|topgeninsurance)\.com|(winezones|kabilnews|myscheme\.org|mpsarkarihelp|dvjobs|techawaaz)\.in|(biharhelp|biharkhabar)\.co|wastenews\.xyz|biharkhabar\.net/,()=>{ elementReady('a#btn7').then(()=>DoIfExists('a#btn7',3)); ReadytoClick('#open-link > .pro_btn',3); DoIfExists("form[name='dsb']",'submit',3); DoIfExists('button:innerText("Continue")',4); });
  BP(/inshortnote\.com/,()=>{ let n=0; const id=setInterval(()=>{ if(n>=7){ clearInterval(id); return; } const el=bp('#htag > [style="left: 0px;"]')||bp('#ftag > [style="left: 0px;"]'); if(el){ el.click(); n++; return; } for(const e of bp('.gaama [style*="left:"]',true)){ if(/^[a-zA-Z0-9]{5,6}$/.test(e.textContent.trim())){ e.click(); n++; return; } } },3000); });
  BP(/(admediaflex|cdrab|financekita|jobydt|foodxor|mealcold|newsobjective|gkvstudy|mukhyamantriyojanadoot|thepragatishilclasses|indobo|pdfvale|templeshelp)\.com|(ecq|cooklike)\.info|(wpcheap|bitwidgets|newsamp|coinilium)\.net|atomicatlas\.xyz|gadifeed\.in|thecryptoworld\.site|skyfreecoins\.top|petly\.lat|techreviewhub\.store|mbantul\.my\.id/,()=>elementReady('#wpsafe-link a[onclick*="window.open"]').then(a=>{ const m=a.getAttribute('onclick').match(/window\.open\('([^']+)'/); if(m) sleep(5000).then(()=>redirect(m[1])); }));
  BP(/jioupload\.com/,()=>{ const calc=t=>{ const p=t.replace('Solve:','').replace(/[=?]/g,'').trim().split(/\s+/); return p[1]==='+'?parseInt(p[0])+parseInt(p[2]):parseInt(p[0])-parseInt(p[2]); }; elementReady('.file-details').then(()=>{ DoIfExists('form button.btn-secondary','click',2); waitForElm('a.btn.btn-secondary[href*="/file/"]',a=>redirect(a.href)); }); elementReady('#challenge').then(ch=>{ const ans=calc(ch.textContent); elementReady('#captcha').then(i=>{ i.value=ans; elementReady("button[type='submit']").then(b=>sleep(3000).then(()=>b.click())); }); }); });
  BP(/teknoasian\.com/,()=>{ CheckVisibility('h4 > b',()=>DoIfExists('button:innerText("Continue")',1)); CheckVisibility('.Skipper > h4 > b',()=>DoIfExists('button:innerText("Get Link")',1)); CheckVisibility('.humanVerify button','||',"bp('.humanVerify button').innerText == 'Click To'",()=>{ DoIfExists('button:innerText("Click To Verify")',1); DoIfExists('button:innerText("Generate Link")',2); }); });
  BP(/tutwuri\.id|(besargaji|link2unlock)\.com|app\.khaddavi\.net/,()=>{ ReadytoClick('#submit-button',2); ReadytoClick('#btn-2',3); ReadytoClick('#verify > a',2); ReadytoClick('#second_open_placeholder > a',2); ReadytoClick('a:innerText("Go to Link")',2); });
  BP(/(lyricsbaazaar|ezeviral)\.com/,()=>{ CaptchaDone(()=>DoIfExists('#btn6')); waitForElm('div.modal-content a',a=>redirect(a.href)); });
  BP(/(mangareleasedate|sabkiyojana|teqwit|bulkpit|odiafm|qrixpe)\.com|(loopmyhub|thepopxp)\.shop|(cryptoblast|powergam)\.online/,()=>{ RSCookie('set','adexp','1',2/1440); CheckVisibility('.VerifyBtn',()=>{ DoIfExists('#VerifyBtn',2); ReadytoClick('#NextBtn',3); }); if(elementExists('#SmileyBanner')){ setActiveElement('[id="div-gpt-ad"]'); fakeHidden(); } });
  BP(/socialwolvez\.com/,()=>{ const x=new XMLHttpRequest(); x.onload=()=>redirect(JSON.parse(x.responseText).link.url); x.open('GET','https://us-central1-social-infra-prod.cloudfunctions.net/linksService/link/guid/'+location.pathname.substr(7),true); x.send(); });
  BP(/bitcotasks\.com/,()=>{ if(HREF.includes('/firewall')) CheckVisibility('#captcha-container','&&',"bp('.mb-2').innerText == 'Verified'",()=>DoIfExists('button:contains("Validate")')); if(HREF.includes('/lead')) CheckVisibility('#status .btn',()=>DoIfExists('button:contains("Start View")')); CheckVisibility('#captcha-container','&&',"bp('.mb-2').innerText == 'Verified'",()=>W.continueClicked?.()); CheckVisibility('.alert-success.alert','||',"bp('.alert-success').innerText == 'This offer was successfully'",()=>W.close?.()); });
  BP(/shortit\.pw/,()=>{ DoIfExists('.pulse.btn-primary.btn',3); CaptchaDone(()=>DoIfExists('#btn2')); });
  BP(/short\.croclix\.me|adz7short\.space/,()=>{ const $=W.jQuery; if(!$) return; setInterval(()=>{ if($('#link').length) ReadytoClick('#link'); },500); setInterval(()=>{ if($('input#continue').length) ReadytoClick('input#continue'); if($('a#continue.button').length) ReadytoClick('a#continue.button'); },9000); setTimeout(()=>{ if($('#btn-main').length) ReadytoClick('#btn-main'); },5000); });
  BP(/crypto-fi\.net|claimcrypto\.cc|xtrabits\.click|(web9academy|bioinflu|bico8)\.com|(ourcoincash|studyis)\.xyz/,()=>{ const v=bp("#landing [name='go']")?.value; if(v) redirect(atob('aH'+v.split('aH').slice(1).join('aH'))); });
  BP(/dutchycorp\.ovh|(encurt4|10short)\.com|seulink\.digital|oii\.io|hamody\.pro|metasafelink\.site|wordcounter\.icu|pwrpa\.cc|flyad\.vip|seulink\.online|pahe\.plus|beinglink\.in/,()=>{ if(cfg.get('Audio')&&!/dutchycorp\.ovh|encurt4\.com/.test(location.host)) return; if(elementExists('.grecaptcha-badge')||elementExists('#captchaShortlink')){ const id=setInterval(()=>{ try{ clearInterval(id); W.grecaptcha.execute(); }catch{} },3000); } });
  BP(/(remixsounds|helpdeep|thinksrace)\.com|(techforu|studywithsanjeet)\.in|uprwssp\.org|gkfun\.xyz/,()=>{ DoIfExists('.m-2.btn-captcha.btn-outline-primary.btn',2); DoIfExists('.tpdev-btn',3); DoIfExists("#tp98 button[class^='bt']",3); DoIfExists("form[name='tp']",'submit',3); DoIfExists('#btn6',4); for(const s of bp('script',true)){ const m=s.textContent.match(/var\s+currentLink\s*=\s*["'](.*?)["']/); if(m) redirect(m[1]); } });
  BP(/adshnk\.com|adshrink\.it/,()=>{ const id=setInterval(()=>{ try{ if(typeof W._sharedData==='object'&&W._sharedData[0]?.destination){ clearInterval(id); redirect(W._sharedData[0].destination); } else if(W.___reactjsD&&typeof W[W.___reactjsD.o]?.dest==='string'){ clearInterval(id); redirect(W[W.___reactjsD.o].dest); } }catch{} },500); });
  BP(/newsminer\.uno/,()=>{ CheckVisibility('#clickMessage','&&',"bp('#clickMessage').innerText == 'Click any ad'",()=>{ setActiveElement('[data-placement-id="revbid-leaderboard"]'); fakeHidden(); }); if(elementExists('input.form-control')){ W.onscroll=BpBlock(); W.check2?.(); elementReady('[name="answer"]').then(el=>el.addEventListener('change',W.check3)); } });
  BP(/(suaurl|lixapk|reidoplacar|lapviral|minhamoto)\.com/,()=>{ SameTab(); waitForElm('button[type="submit"]:contains("FETCH LINK")',b=>b.click(),10,2); waitForElm('button:contains("START")',b=>b.click(),10,2); waitForElm('button:contains("PULAR CAPTCHA")',b=>b.click(),10,3); waitForElm('button:contains("FINAL LINK")',b=>b.click(),10,2); CheckVisibility('button:contains("CONTINUAR")',()=>ReadytoClick('button:contains("CONTINUAR")')); CheckVisibility('button:contains("DESBLOQUEAR")',()=>ReadytoClick('button:contains("DESBLOQUEAR")')); });
  BP(/stly\.link|(snaplessons|atravan|airevue|carribo|amalot|techetta|biovetro)\.net|(stfly|shrtlk|srtslug)\.biz|(veroan|technons|tournguide|yrtourguide)\.com/,()=>{ W.abwn=()=>{}; W.s026c20f179593697e6f1a533e1e9f50b_10e94202bec82e9eee6fb30f38b53efb=(e,n)=>{ try{ if(typeof n==='function') n(); }catch{} }; W.justDetectAdblock={detectAnyAdblocker:()=>Promise.resolve(false)}; W.start_true=true; CaptchaDone(()=>{ ReadytoClick('button[class^=mt-4]'); DoIfExists('button.mt-4:nth-child(2)',3); }); CheckVisibility('button[class^=rounded]',()=>{ if(!bp('.g-recaptcha')||!bp('.cf-turnstile')) DoIfExists('button[class^=rounded]',2); }); CheckVisibility('button[class^=mt-4]','&&',"bp('.progress-done').innerText == '100'",()=>{ ReadytoClick('button[class^=mt-4]',2); ReadytoClick('button.mt-4:nth-child(2)',4); }); CheckVisibility('button[class^=mt-4]','&&',"bp('#countdown-number').innerText == '✓'",()=>{ DoIfExists('button[class^=mt-4]',2); ReadytoClick('button.mt-4:nth-child(2)',3); }); });
  BP(/(playonpc|yolasblog|playarcade)\.online|(quins|megahosting)\.us|(retrotechreborn|insurelean|ecosolardigest|finance240|2wheelslife|historyofyesterday|tradeshowrating)\.com|gally\.shop|evegor\.net|freeat30\.org|(qanin|ivnlnews|jobvox|gfcg)\.xyz/,()=>{ CaptchaDone(()=>{ DoIfExists('button#cbt.pfbutton-primary',1); ReadytoClick('button#cbt.pfbutton-primary',2); }); const id=setInterval(()=>{ if(!elementExists('.h-captcha')&&!elementExists('.core-msg.spacer.spacer-top')&&bp('#formButtomMessage')?.textContent==="Well done! You're ready to continue!"&&!bp('#cbt')?.hasAttribute('disabled')){ clearInterval(id); DoIfExists('button#cbt.pfbutton-primary',1); ReadytoClick('button#cbt.pfbutton-primary',2); } },3000); });
  BP(/(sekilastekno|miuiku|vebma|majalahhewan)\.com|crm\.cekresi\.me|(ai|go)\.tempatwisata\.pro/,async()=>{ const exec=async()=>{ let El=W.livewire?.components?.components()[0]; while(!El){ await sleep(100); El=W.livewire?.components?.components()[0]; } const payload={fingerprint:El.fingerprint,serverMemo:El.serverMemo,updates:[{payload:{event:'getData',id:'whathappen',params:[]},type:'fireEvent'}]}; const r=await fetch(location.origin+'/livewire/message/pages.show',{headers:{'Content-Type':'application/json','X-Livewire':'true','X-CSRF-TOKEN':W.livewire_token},method:'POST',body:JSON.stringify(payload)}); const j=await r.json(); redirect(new URL(j.effects.emits[0].params[0]).href); }; if(location.host==='wp.sekilastekno.com'){ if(elementExists("form[method='post']")){ const f=bp("form[method='post']"); const i=document.createElement('input'); i.value=W.livewire_token; i.name='_token'; i.hidden=true; f.appendChild(i); f.submit(); } if(elementExists('button[x-text]')) exec(); return; } if(elementExists("div[class='max-w-5xl mx-auto']")) exec(); });
  BP(/coinclix\.co|coinhub\.wiki|(vitalityvista|geekgrove)\.net/,()=>{ if(HREF.includes('go/')){ sleep(1000).then(()=>{ const link=bp('.mb-2:nth-child(2) > strong > a'); const key=bp('p.mb-2:nth-child(3) > kbd > code')||bp('p.mb-2:nth-child(4) > kbd > code'); if(link&&key){ const k=key.textContent.trim(); GM_setClipboard(k); GM_setValue('mlb_lastKey',k); GM_openInTab(link.href,false); } }); } if(['geekgrove.net','vitalityvista.net','coinhub.wiki'].some(s=>HREF.includes(s))){ ReadytoClick('a.btn:has(.mdi-check)',2); DoIfExists('#btnLinkStart',2); CaptchaDone(()=>DoIfExists('#btnLinkContinue')); CheckVisibility('.alert-success.alert-inline.alert',()=>DoIfExists('#btnLpcont')); sleep(1000).then(()=>{ const i=bp('#linkInput'); if(i){ i.value=GM_getValue('mlb_lastKey',''); sleep(1000).then(()=>bp('.btn-primary.btn-ripple')?.click()); } }); } });
  BP(/(lopteapi|3link|web1s|vuotlinkvip)\.com/,()=>{ const $=W.jQuery; if(elementExists('form[id=go-link]')){ ReadytoClick('a.btn.btn-success.btn-lg.get-link:not([disabled])',3); if($) $('form[id=go-link]').off('submit').on('submit',function(e){ e.preventDefault(); const f=$(this); $.ajax({type:'POST',url:f.attr('action'),data:f.serialize(),dataType:'json',success:r=>{ let u=r.url; if(u.includes('swiftcut.xyz')) u=u.replace(/[?&]i=[^&]*/g,'').replace(/[?]&/,'?').replace(/&&/,'&').replace(/[?&]$/,''); redirect(u); }}); }); } });
  BP('headlinerpost.com|posterify.net',()=>{ let dataValue=''; for(const s of bp('script',true)){ if(s.textContent.includes('data:')){ dataValue=strBetween(s.textContent,"data: '","'",true); break; } } let stepValue='',planValue=''; try{ const plan=JSON.parse(RSCookie('read','plan')||'{}'); stepValue=plan.lid||''; planValue=plan.page||''; }catch{} if(!dataValue||!stepValue) return; const postData={data:dataValue}; const sid=RSCookie('read','sid'); postData[sid?'step_2':'step_1']=stepValue; if(sid) postData.id=sid; const isH=location.host==='headlinerpost.com'; const headers={'Content-Type':'application/x-www-form-urlencoded','Referer':isH?'https://headlinerpost.com/':'https://posterify.net/','Origin':isH?'https://headlinerpost.com':'https://posterify.net'}; GM_xmlhttpRequest({method:'POST',url:'https://shrinkforearn.in/link/new.php',headers,data:Object.keys(postData).map(k=>`${encodeURIComponent(k)}=${encodeURIComponent(postData[k])}`).join('&'),withCredentials:true,onload:({responseText})=>{ try{ const r=JSON.parse(responseText); if(r.inserted_data?.id) RSCookie('set','sid',r.inserted_data.id,10/1440); if((r.inserted_data?.id||r.updated_data)&&(sid||r.inserted_data?.id)){ const u=isH?`https://posterify.net/?id=${encodeURIComponent(stepValue)}&sid=${encodeURIComponent(r.inserted_data?.id||sid)}&plan=${encodeURIComponent(planValue)}`:`https://shrinkforearn.in/${encodeURIComponent(stepValue)}?sid=${encodeURIComponent(r.inserted_data?.id||sid)}`; setTimeout(()=>redirect(u),3000); } }catch{} }}); });
  BP(/(mdseotools|sealanebio|bihartown|tessofficial|latestjobupdate|hypicc|niveshskill|carbikeswale|eduprothink|glimmerbyte|technofreez|pagalworldlyrics|poorhindi|paisasutra|dhanyogi|thedeorianews|bgmiobb)\.com|(allnotes|sewdamp3\.com|motahone|mukhyasamachar|techrain)\.in|(pisple|cirdro|panscu)\.xyz|taiyxd\.net/,async()=>{ ReadytoClick('#age.progress-button',2); ReadytoClick('#get-link',3); ReadytoClick('#confirmYes',4); const q=bp('#question'); if(!q) return; const {result:ans,op,a,b}=BpAnswer(q.textContent.trim()); if(ans===null) return; let sel=`input[type="radio"][name="option"][value="${ans}"]`; let radio=bp(sel); if(!radio&&op==='/'){ sel=`input[type="radio"][name="option"][value="${Math.round(a/b)}"]`; radio=bp(sel); } if(!radio){ const opts=[...bp('input[type="radio"][name="option"]',true)].map(r=>parseInt(r.value)); const closest=opts.reduce((p,c)=>Math.abs(c-ans)<Math.abs(p-ans)?c:p); sel=`input[type="radio"][name="option"][value="${closest}"]`; radio=bp(sel); } if(!radio) return; ReadytoClick(sel); await sleep(3000); ReadytoClick('#next-page-btn.progress-button'); });
  BP(/(cryptosparatodos|placementsmela|howtoconcepts|tuasy|skyrimer|yodharealty|mobcupring|aiimsopd|advupdates|camdigest|heygirlish|blog4nx|todayheadliners|jobqwe|cryptonews\.faucetbin|mobileflashtools)\.com|(paidinsurance|djstar|sevayojana|bjp\.org)\.in|(sastainsurance|nashib)\.xyz|(cialisstrong|loanforuniversity)\.online|(cegen|thunder-appz\.eu)\.org|zaku\.pro|veganab\.co|skyfreecoins\.top|manga4nx\.site/,()=>waitForElm('#wpsafe-link a',a=>redirect(strBetween(a.onclick.toString(),"window.open('","', '_self')"))));
  BP('(cryptowidgets|melodyspot|carsmania|cookinguide|tvseriescentral|cinemascene|hobbymania|plantsguide|furtnitureplanet|petsguide|gputrends|gamestopia|ountriesguide|carstopia|makeupguide|gadgetbuzz|coinsvalue|coinstrend|coinsrise|webfreetools|wanderjourney|languagefluency|giftmagic|bitwidgets|virtuous-tech).net|(freeoseocheck|insurancexguide|funplayarcade|origamiarthub|fitbodygenius|illustrationmaster|selfcareinsights|constructorspro|ecofriendlyz|virtualrealitieshub|wiki-topia|techiephone|brewmasterly).com|(bubblix|dailytech-news).eu|(biit|carfocus|blogfly).site|coinscap.info|insurancegold.in|wii.si',()=>{ CheckVisibility('#captcha-container','&&',"bp('.mb-2').innerText == 'Verified'",()=>ReadytoClick('button:contains("Verify")',2)); if(['dailytech-news.eu','wii.si','bubblix.eu','bitwidgets.net','virtuous-tech.net','carfocus.site','biit.site'].some(s=>HREF.includes(s))){ elementReady('#loadingDiv[style*="display:block"] button, #loadingDiv[style*="display: block"] button').then(()=>ReadytoClick('button',2)); } else { CheckVisibility('#loadingDiv[style^="display"] > span',()=>{ const txt=strBetween(bp('#loadingDiv[style^="display"] > span').textContent,'Click','To Start'); elementReady(`#loadingDiv[style^="display"] .btn.btn-primary:contains("${txt}")`).then(el=>{ const btns=[...bp('#loadingDiv[style^="display"] .btn.btn-primary',true)]; const idx=btns.indexOf(el); const opts=['button.btn:nth-child(2)','button.btn:nth-child(3)','button.btn:nth-child(4)','button.btn:nth-child(5)','button.btn:nth-child(6)']; if(opts[idx]) sleep(2000).then(()=>ReadytoClick(`#loadingDiv[style^="display"] ${opts[idx]}`)); }); }); } elementReady('#clickMessage[style*="display: block"], #clickMessage[style*="display:block"]').then(()=>{ setActiveElement('[data-placement-id="revbid-leaderboard"]'); fakeHidden(); }); });
  BP(/modsfire\.com/,()=>{ const dl=()=>{ DoIfExists('a.download-button',3); waitForElm('a.download-button[href]',a=>redirect(a.href)); }; if(!location.pathname.startsWith('/download')) CaptchaDone(dl); else dl(); });
}

/* ============================ BASS ENGINE 2: Extra bypasses ============================ */
function bassExtra(){
  const url=HREF;
  const isValidUrl=u=>/^(?:https?|ftp):\/\/(?:\w+\.){1,3}\w+(?:\/\S*)?$/.test(u);
  const fastRedirect=u=>{ state.finished=true; location.assign(u); };
  const clickEl=el=>{ if(el) el.click(); };
  const getParam=(u,p)=>new URLSearchParams(u).get(p);
  const popupsToRedirects=()=>{ W.open=(u)=>{ if(u) location.href=u; return W; }; };
  const afterDOMLoaded=cb=>ready().then(cb);
  const afterWindowLoaded=cb=>{ if(document.readyState==='complete') cb(); else window.addEventListener('load',cb,{once:true}); };
  const clickIfExists=sel=>{ const id=setInterval(()=>{ const b=document.querySelector(sel); if(b){ clearInterval(id); clickEl(b); } },1000); };
  const redirectIfExists=sel=>{ const id=setInterval(()=>{ const b=document.querySelector(sel); if(b&&b.href&&isValidUrl(b.href)){ clearInterval(id); redirect(b.href); } },500); };
  const clickIfExistsNonStop=sel=>{ setInterval(()=>{ const b=document.querySelector(sel+':not(.disabled)'); if(b) clickEl(b); },500); };
  const redirectIfNotDisabled=sel=>{ const id=setInterval(()=>{ const b=document.querySelector(sel+':not(.disabled)'); if(b&&b.href&&!b.href.includes('/undefined')&&!b.href.includes('javascript:')){ clearInterval(id); setTimeout(()=>redirect(b.href),500); } },500); };
  const clickIfNotDisabled=sel=>{ const id=setInterval(()=>{ const b=document.querySelector(sel); if(b&&!b.hasAttribute('disabled')&&!b.classList.contains('disabled')){ clearInterval(id); setTimeout(()=>clickEl(b),500); } },500); };
  const checkVisible=el=>el!==null&&!!(el.offsetWidth||el.offsetHeight||el.getClientRects().length)&&(!el.getAttribute('style')||!el.getAttribute('style').includes('display:none'));
  const clickIfVisible=sel=>afterDOMLoaded(()=>{ const id=setInterval(()=>{ const el=document.querySelector(sel); if(checkVisible(el)){ clearInterval(id); el.click(); } },1000); });
  const preventFocus=()=>{ try{ W.mouseleave=true; W.onmouseover=true; document.hasFocus=()=>true; Object.defineProperty(document,'webkitVisibilityState',{get:()=>'visible',configurable:true}); Object.defineProperty(document,'visibilityState',{get:()=>'visible',configurable:true}); Object.defineProperty(document,'hidden',{get:()=>false,configurable:true}); W.addEventListener('visibilitychange',e=>e.stopImmediatePropagation(),true,true); document.addEventListener('visibilitychange',e=>e.stopImmediatePropagation(),true,true); }catch{} };
  const boostTimers=()=>{ const oi=W.setInterval, ot=W.setTimeout; W.setInterval=(f,d,...a)=>oi(f,d*0.02,...a); W.setTimeout=(f,d,...a)=>ot(f,d*0.02,...a); };
  const checkRecaptcha=()=>W.grecaptcha&&W.grecaptcha.getResponse().length!==0;
  const clickIfRecaptchaSolved=sel=>{ const id=setInterval(()=>{ const b=document.querySelector(sel); if(b&&W.grecaptcha&&W.grecaptcha.getResponse().length!==0){ clearInterval(id); b.click(); } },1000); };
  const checkHCaptcha=()=>document.querySelector('.h-captcha')?(W.hcaptcha&&W.hcaptcha.getResponse().length!==0):true;
  const clickIfHCaptchaSolved=sel=>{ const id=setInterval(()=>{ if(checkHCaptcha()){ const b=document.querySelector(sel); if(b){ clearInterval(id); b.click(); } } },1000); };
  const openHCaptchaWhenVisible=()=>{ const id=setInterval(()=>{ const w=document.querySelector('iframe[src*="hcaptcha.com"]'); if(w&&w.offsetParent!==null){ clearInterval(id); W.hcaptcha?.execute?.(); } },500); };
  const checkCloudflare=()=>(document.querySelector('.cf-turnstile')||document.querySelector('#captcha-turnstile'))?(W.turnstile&&W.turnstile.getResponse().length!==0):true;
  const clickIfCloudflareSolved=sel=>{ const id=setInterval(()=>{ const b=document.querySelector(sel); if(b&&checkCloudflare()){ clearInterval(id); b.click(); } },1000); };
  const clickWithDelay=(sel,d)=>setTimeout(()=>clickEl(document.querySelector(sel)),d);
  const clickIfCorrectText=(sel,txt)=>{ const id=setInterval(()=>{ const b=document.querySelector(sel); if(b&&b.innerText.includes(txt)){ clearInterval(id); setTimeout(()=>b.click(),500); } },500); };
  const afterElementVisible=(sel,cb)=>{ const id=setInterval(()=>{ const el=document.querySelector(sel); if(el&&(el.style.display.includes('block')||!el.style.display.includes('none'))){ clearInterval(id); cb(); } },500); };
  const modifyScript=(search,repl)=>{ const isRe=search instanceof RegExp; document.querySelectorAll('script').forEach(s=>{ if(isRe?search.test(s.innerText):s.innerText.includes(search)){ const txt=s.innerText; s.remove(); document.body.appendChild(Object.assign(document.createElement('script'),{text:txt.replace(isRe?search:new RegExp(search,'g'),repl)})); } }); };
  const handleShamikcard=(sel,txt)=>afterDOMLoaded(()=>setInterval(()=>{ const b=document.querySelector(sel); if(b&&b.textContent.includes(txt)&&txt!=='Get Link') setTimeout(()=>b.click(),500); },2000));
  const redirectOrClickEnabledDelay=sel=>afterDOMLoaded(()=>{ setInterval(()=>{ const b=document.querySelector(sel+':not(.disabled)'); if(b) setTimeout(()=>{ isValidUrl(b.href)?redirect(b.href):clickEl(b); },100); },500); });
  const redirectToAnyLinkText=txt=>{ const id=setInterval(()=>{ document.querySelectorAll('a').forEach(a=>{ if(a.textContent.includes(txt)&&a.href){ clearInterval(id); redirect(a.href); } }); },500); };
  const extractOnclick=el=>el.getAttribute('onclick').match(/window\.open\('([^']+)'/)[1];
  const redirectToOnclickIfExists=sel=>{ const id=setInterval(()=>{ const b=document.querySelector(sel); if(b){ clearInterval(id); redirect(extractOnclick(b)); } },500); };
  const redirectIfOnclickHasLink=sel=>{ const id=setInterval(()=>{ const b=document.querySelector(sel); if(b){ const oc=b.getAttribute('onclick'); if(oc){ clearInterval(id); const m=oc.match(/window\.open\("([^"]+)",/); if(m) redirect(m[1]); } } },1000); };
  const getSafelinkFromScripts=()=>{ for(const s of document.getElementsByTagName('script')){ const m=s.innerHTML.match(/(https?:\/\/[^'"]+safelink[^'"]+)/g); if(m) for(const x of m) if(x.includes(location.hostname)) return x; } };
  const caesar=s=>s.replace(/[a-zA-Z]/g,c=>{ const b=c<='Z'?65:97; return String.fromCharCode((c.charCodeAt(0)-b-13+26)%26+b); });
  const clickIfVisible3=sel=>{ const id=setInterval(()=>{ const b=document.querySelector(sel); if(b&&b.offsetParent!==null){ clearInterval(id); clickEl(b); } },1000); };
  const clickIfVisible4=(sel,txt)=>{ const id=setInterval(()=>{ const b=document.querySelector(sel); if(b&&b.style.display.includes('block')&&b.innerText.includes(txt)&&!b.hasAttribute('disabled')){ clearInterval(id); setTimeout(()=>b.click(),500); } },500); };
  const clickIfVisible5=sel=>{ const id=setInterval(()=>{ const el=document.querySelector(sel); if(el&&el.style.display==='block'){ clearInterval(id); clickEl(el); } },500); };
  const popupsForText=txt=>{ W.open=(u)=>{ if(u&&u.includes(txt)) location.assign(u); }; };
  const clickAnyVisibleButtonNonStop=iv=>setInterval(()=>{ document.querySelectorAll('button').forEach(b=>{ if(b.offsetParent!==null) clickEl(b); }); },iv);

  /* --- URL-decode rules --- */
  if(/(mundopolo\.net|myfirstdollar\.net|adsense\.tupaste\.top|acorta2\.com|web\.admoneyclick\.net|acortaphd\.live|onlypc\.net|link\.manudatos\.com)/.test(url)&&url.includes('#!')) redirect(decodeURIComponent(atob(atob(atob(url.split('#!')[1])))));
  if(/(mayas\.travel|eldiario24hrs\.com|comomedir\.com|aplicacionpara\.org|constanteonline\.com)\/api/.test(url)) redirect(decodeURIComponent(url.split('&url=')[1].split('&')[0]));
  if(/(mayas\.travel|eldiario24hrs\.com|comomedir\.com|aplicacionpara\.org|constanteonline\.com)\/#/.test(url)) redirect(atob(atob(atob(url.split('/#')[1]))).split('&url=')[1].split('&')[0]);
  if(/safez\.es/.test(url)&&url.includes('o.php?l=')) redirect(decodeURIComponent(atob(atob(atob(url.split('o.php?l=')[1].split('|')[0])))));
  if(/acorte\.xyz/.test(url)&&url.includes('&target=')) redirect(atob(url.split('&target=')[1]));
  if(/(desbloquea|drivelinks)\.me|(acortame-esto|recorta-enlace|enlace-protegido|super-enlace)\.com|short-info\.link/.test(url)&&url.includes('/s.php?i=')) redirect(caesar(atob(atob(atob(atob(atob(url.split('/s.php?i=')[1])))))));
  if(/(adclicker\.(io|info)|(discoveryultrasecure|yourihollier)\.com)\/url/.test(url)&&url.includes('/url/#')){ let d=decodeURIComponent(atob(atob(atob(url.split('/url/#')[1])))); if(d.includes('&amp;url=')) d=d.split('&amp;')[1]; const p=new URLSearchParams(d).get('url'); if(p) redirect(p); }
  if(/altearnativasa\.com\/#/.test(url)) redirect(decodeURIComponent(atob(atob(atob(url.split('/#')[1]))).split('&url=')[1].split('&')[0]));
  if(/mh\.gourlpro\.com/.test(url)&&url.includes('#')) redirect(atob(atob(atob(url.split('#')[1]))));
  if(/tumangasdd\.com/.test(url)&&url.includes('#')) redirect(decodeURIComponent(atob(atob(atob(url.split('#')[1]))).split('url=')[1]));
  if(/dw-anime\.net\/short\/\?anonym=/.test(url)) redirect(atob(url.split('?anonym=')[1]));
  if(/comohoy\.com/.test(url)&&url.includes('?url1=')) redirect(atob(url.split('?url1=')[1]));
  if(/sexyforums\.com\/redirect/.test(url)&&url.includes('?to=')) redirect(atob(url.split('?to=')[1]).replace('amp;',''));
  if(/forum\.(sexyegirls|sorrymother)\.to\/redirect\?to=/.test(url)) redirect(atob(url.split('?to=')[1]));
  if(/sphinxanime\.com\/short/.test(url)&&url.includes('?anonym=')) redirect(atob(url.split('?anonym=')[1]));
  if(/japanpaw\.com\/out/.test(url)) redirect(atob(url.split('out/?')[1]));
  if(/1v\.to\/t/.test(url)) redirect(atob(atob(atob(atob(atob(url.split('/t/')[1]).replace('+P',''))))));
  if(/(pelistop\.xyz|tuconstanteonline\.com|librolandia\.cc|posicionamientoweb\.click|dietadisociada\.info)\/#/.test(url)) redirect(decodeURIComponent(atob(atob(atob(url.split('/#')[1]))).split('&url=')[1].split('&')[0]));
  if(/ouo\.io/.test(url)&&url.includes('?s=')) redirect(decodeURIComponent(url.split('?s=')[1]));
  if(/moneyblink\.com\/ready\/go\?u=/.test(url)) redirect(atob(url.split('?u=')[1]));
  if(/seriezloaded\.com\.ng\/sl-download\/\?link=/.test(url)) afterDOMLoaded(()=>redirect(document.querySelector('.sl-button').getAttribute('onclick').match(/'(https:\/\/[^']+)'/)[1]));
  if(/ipamod\.com\/redirect-to/.test(url)&&url.includes('?s=')) redirect(decodeURIComponent(url.split('?s=')[1]));
  if(/9xflix\.(\w+)\/m\/goto/.test(url)) redirect(url.split('/goto/')[1]);
  if(/starsddl\.me\/short\/\?anonym=/.test(url)) redirect(atob(url.split('?anonym=')[1]));
  if(/minimilionario\.com\/noticia\.php\?token=/.test(url)) redirect(atob(url.split('?token=')[1]));
  if(/mastramstories\.com\/api\.php\?api/.test(url)) redirect(atob(url.split('?api=')[1]));
  if(/linkspy\.cc/.test(url)&&url.includes('aHR0')){ const d=atob('aHR0'+url.split('aHR0')[1]); const p=getParam(d,'url'); if(!p) fastRedirect(d); else if(isValidUrl(p)) fastRedirect(p); else if(isValidUrl(atob(p))) fastRedirect(atob(p)); }
  if(/anchoreth\.com\/r-adsh\?t=i&v=/.test(url)) redirect(atob(url.split('&v=')[1].split('&')[0]));
  if(/mendationforc\.info/.test(url)&&url.includes('&cc=')) redirect(decodeURIComponent(atob(url.split('&cc=')[1]).match(/"link":"(.*?)"/)[1]));
  if(/paster\.gg/.test(url)&&url.includes('&link=')) redirect(decodeURIComponent(url.split('&link=')[1].split('&')[0]));
  if(/click\.convertkit-mail\.com/.test(url)){ const m=url.match(/.*(aHR0.*)/); if(m) redirect(atob(m[1])); }
  if(/dow-dow-dow-dow-dow\.xyz\/download\/\?id=/.test(url)) redirect(atob(url.split('?id=')[1].split('&')[0]));
  if(/toonhub4u\.net\/redirect\/main\.php\?url=/.test(url)) redirect(atob(url.split('url=')[1]));
  if(/www\.(sinsitio\.site|dixva\.com)\/code\/\?go=/.test(url)){ const dict={'0':'z','1':'y','2':'x','3':'w','4':'v','5':'u','6':'t','7':'s','8':'r','9':'q','A':'p','a':'P','B':'o','b':'O','C':'n','c':'N','D':'m','d':'M','E':'l','e':'L','F':'k','f':'K','G':'j','g':'J','H':'i','h':'I','I':'h','i':'H','J':'g','j':'G','K':'f','k':'F','L':'e','l':'E','M':'d','m':'D','N':'c','n':'C','O':'b','o':'B','P':'a','p':'A','q':'9','Q':'Z','r':'8','R':'Y','s':'7','S':'X','t':'6','T':'W','u':'5','U':'V','v':'4','V':'U','w':'3','W':'T','x':'2','X':'S','y':'1','Y':'R','z':'0','Z':'Q'}; redirect(atob(url.split('?go=')[1]).split('').map(c=>dict[c]||c).join('')); }
  if(/(linkvip|blitly)\.io/.test(url)&&url.includes('url=')) redirect(new URL(url).searchParams.get('url'));
  if(/techarmor\.xyz/.test(url)&&!url.includes('safe2.php')) redirect('https://'+new URL(url).hostname+'/safe2.php');
  if(/tech\.itijobalert\.in\/\?token=/.test(url)) redirect('https://golink.bloggerishyt.in/'+url.split('?token=')[1]);

  /* --- DOM rules --- */
  if(/playpastelinks\.com/.test(url)) afterDOMLoaded(()=>setTimeout(()=>document.querySelector('#btn-redirect')?.click(),8000));
  if(/paste\.japan-paw\.net\/\?v=/.test(url)) afterDOMLoaded(()=>document.querySelectorAll('a[href*="https://shrinkme.io/st?api="]').forEach(l=>{ l.href=decodeURIComponent('https://'+l.href.split('?s=')[1]); }));
  if(/pastesmkv\.xyz\/\?v=/.test(url)) afterWindowLoaded(()=>document.querySelectorAll('a[href*="https://shrinkearn.com/full?api="]').forEach(l=>{ l.href=atob(l.href.split('&url=')[1].split('&')[0]); }));
  if(/tucinehd\.com\/links/.test(url)) afterDOMLoaded(()=>redirectIfExists('#link'));
  if(/link\.unlockner\.com/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('.btn.get-link'));
  if(/(cybercityhelp|akcartoons)\.in/.test(url)) afterDOMLoaded(()=>{ const f=document.querySelector('#tp982'); if(f){ document.querySelector('#username').value='https://www.thomann.de/'+Math.random().toString(36).substring(2,12); f.click(); } else { const a=document.querySelector('a[href*="go.moonlinks.in"]'); if(a) redirect(a.href); } });
  if(/go\.moonlinks\.in/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.btn'));
  if(/secure\.moderngyan\.com/.test(url)) afterDOMLoaded(()=>{ clickWithDelay('a.button',1000); clickWithDelay('#notarobot',2000); redirectIfExists('#btn7'); });
  if(/earnbox\.sattakingcharts\.in/.test(url)) afterDOMLoaded(()=>clickIfExists('#tp-snp2'));
  if(/set\.seturl\.in/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/psccapk\.in|secure\.bgmiupdate\.com\.in|money\.hustlershub\.in|rg\.sattakingcharts\.in|payalgaming\.co\.in/.test(url)) afterDOMLoaded(()=>{ W.count=0; clickIfExists('#tp-snp2'); clickIfExists('#cross-snp2'); });
  if(/techtnet\.com/.test(url)) afterDOMLoaded(()=>{ clickIfNotDisabled('#invisibleCaptchaShortlink'); redirectIfExists('#originalLink'); });
  if(/shrinkme\.(us|site|cc|vip|dev|ink|click|io)/.test(url)) afterDOMLoaded(()=>clickIfNotDisabled('#invisibleCaptchaShortlink'));
  if(/myshrinker\.com/.test(url)) afterDOMLoaded(()=>{ clickIfNotDisabled('#invisibleCaptchaShortlink'); redirectIfNotDisabled('a.get-link'); });
  if(/test\.shrinkurl\.org/.test(url)) afterDOMLoaded(()=>{ clickIfNotDisabled('#invisibleCaptchaShortlink'); redirectIfNotDisabled('a.get-link'); });
  if(/^https:\/\/fc-lc\.xyz\//.test(url)) afterWindowLoaded(()=>clickIfExists('#invisibleCaptchaShortlink'));
  if(/^https:\/\/(fitdynamos\.com|labgame\.io)\//.test(url)) afterWindowLoaded(()=>{ clickIfExists('#next'); clickIfExists('#scroll:not(.hidden)'); clickIfExists('#glink:not(.hidden)'); clickIfExists('#surl'); });
  if(/cpmlink\.net\/go/.test(url)) afterDOMLoaded(()=>redirectIfExists('#btn-main'));
  if(/kingshortener\.com/.test(url)) afterDOMLoaded(()=>{ clickIfNotDisabled('#invisibleCaptchaShortlink'); redirectIfNotDisabled('.btn'); });
  if(/shareus\.io/.test(url)) afterDOMLoaded(()=>clickIfExistsNonStop('#root > div > main > div.main-container-1 > div.main-container-2 > div:nth-child(1) > div.adunit-container > button'));
  if(/shareus\.io\/go\?sid=/.test(url)){ popupsToRedirects(); afterDOMLoaded(()=>setTimeout(()=>clickIfExists('#custom-root button.MuiButtonBase-root'),1000)); }
  if(/(verpeliculasonline\.org|subtituladas\.com)\/enlace/.test(url)) afterDOMLoaded(()=>redirect(document.getElementById('link').href.split('?s=')[1]));
  if(/links\.cuevana\.ac\/short/.test(url)) afterDOMLoaded(()=>{ const line=document.documentElement.innerHTML.split('\n').find(l=>l.includes("document.getElementById('contador').href = 'htt")); if(line){ const u=line.split('href')[1].match(/'([^']+)'/)[1]; redirect(u.includes('?s=')?u.split('?s=')[1]:u); } });
  if(/subtituladas\.org\/enlace/.test(url)){ boostTimers(); afterDOMLoaded(()=>redirectIfExists('#link')); }
  if(/ouo\.io/.test(url)) afterDOMLoaded(()=>clickIfNotDisabled('#btn-main'));
  if(/lnbz\.la/.test(url)) afterDOMLoaded(()=>{ W.timeSec=0; afterElementVisible('form',()=>clickIfExists('button#getlink.btn-success')); });
  if(/dekhe\.click|indianshortner\.com|lnbz\.la|oii\.la|falpus\.com|exnion\.com|4ace\.online|tii\.la|oko\.sh|tpi\.li|shrinke\.me|clk\.(wiki|kim)|techy\.veganab\.co|atglinks\.com|linx\.cc|get\.megaurl\.in|wordcounter\.icu|wordcount\.im|exeo\.app|pwrpa\.cc|(go|get)\.megafly\.in|birdurls\.com|blog\.graphicuv\.com|try2link\.com|owllink\.net|oei\.la|iir\.la|tvi\.la|exego\.app|link\.theflash\.eu\.org|get\.instantearn\.in|mrproblogger\.com|exe-urls\.com|linkjust\.com/.test(url)) afterDOMLoaded(()=>{ preventFocus(); redirectIfNotDisabled('a.get-link'); });
  if(/shon\.xyz/.test(url)) afterDOMLoaded(()=>clickIfExists('#btn-main'));
  if(/((infytips|remixodiadj|bgmiaimassist)\.in|(cybertyrant|profitshort|technorozen|bestadvise4u|newztalkies|aiotechnical|cryptonewzhub|techvybes|wizitales|101desires|gdspike|caronwhaley|maxxfour|thewizitale|inventoryidea|gamerxyt|betsatta|stockwallah|gtxhosty|anyrojgar)\.com|mphealth\.online|hubdrive\.me|advisecreate\.fun|courselinkfree\.us|10desires\.(org|net)|theapknews\.shop|trendzguruji\.me|speedynews\.xyz|nzarticles\.pro|offerboom\.top|kvkparbhani\.org)/.test(url)){ if(url.includes('?r=')) redirect(atob(url.split('?r=')[1])); else redirectOrClickEnabledDelay('.rd_btn'); }
  if(/bgmiaimassist\.in|(stockwallah|inventoryidea)\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExists('a#verify_btn'); redirectIfExists('a#verify_btn'); });
  if(/hubcloud\.(club|dad)\/tg\/go\.php\?re=/.test(url)) afterDOMLoaded(()=>{ if(document.body.innerHTML.trim().includes('Invalid Request - Please Come through Links again')) setTimeout(()=>location.reload(),1500); });
  if(/gyanigurus\.net\/view/.test(url)) afterDOMLoaded(()=>clickIfExists('#show_button'));
  if(/besargaji\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#btn-1'); clickIfExists('#btn-2'); });
  if(/www\.ovagames\.com\/.*\.html$/.test(url)) afterWindowLoaded(()=>document.querySelectorAll('a[href*="https://l4s.cc/q/e/1f/aHR0"]').forEach(l=>{ const d=atob(l.getAttribute('href').split('/1f/')[1]); const p=getParam(d,'url'); l.href=p?atob(p):d; }));
  if(/dramaday\.me\/[^/]+\/$/.test(url)) afterWindowLoaded(()=>document.querySelectorAll('a[href*="https://l4s.cc/q/e/482/"]').forEach(l=>{ l.href=atob(l.getAttribute('href').split('/482/')[1]); }));
  if(/short-ly\.co/.test(url)) afterDOMLoaded(()=>redirectIfExists('.btn-secondary'));
  if(/(shramikcard|pmkisanlists|techishant|cinedesi|thevouz|sharclub)\.in|cookad\.net|(tejtime24|cyberlynews|quizrent|24jobalert)\.com/.test(url)){ preventFocus(); afterWindowLoaded(()=>modifyScript('timeLeft = duration','timeLeft = 0')); ['#topButton','#bottomButton'].forEach(s=>{ handleShamikcard(s,'Click to Continue'); handleShamikcard(s,'Continue'); }); handleShamikcard('#bottomButton','Next'); afterDOMLoaded(()=>setInterval(()=>{ const b=document.querySelector('#bottomButton'); if(b&&b.textContent.includes('Get Link')&&b.style.display==='block') setTimeout(()=>b.click(),2000); },1000)); }
  if(/linkshortify\.in|lksfy\.com/.test(url)) afterDOMLoaded(()=>{ const id=setInterval(()=>{ const b=document.querySelector('a.get-link'); if(b&&checkCloudflare()&&!b.classList.contains('disabled')){ clearInterval(id); b.click(); } },1000); });
  if(/uqozy\.com|posterify\.net|drinkspartner\.com|manishclasses\.in|boiscd\.com/.test(url)) afterDOMLoaded(()=>{ modifyScript('timeLeft = duration','timeLeft = 0'); clickWithDelay('#bottomButton',0); clickWithDelay('#open-link',3000); });
  if(/shrinkforearn\.in/.test(url)) afterDOMLoaded(()=>clickIfNotDisabled('a.get-link'));
  if(/(ez4short\.com|zshort\.io)\/[^/]+\/\?token=[^/]+$/.test(url)) afterDOMLoaded(()=>clickIfNotDisabled('#aaoii2o'));
  if(/onlinetntextbooks\.com/.test(url)) afterDOMLoaded(()=>clickIfExists('#go_d2'));
  if(/(tech|technews|cloud)\.unblockedgames\.world/.test(url)) afterDOMLoaded(()=>{ clickIfExists('span.block > a:nth-child(1)'); clickIfExists('#verify_button'); clickIfExists('#verify_button2'); redirectIfExists('#two_steps_btn'); const l=document.querySelector('#landing'); if(l) l.submit(); else { const m=[...document.getElementsByTagName('script')].map(s=>s.textContent.match(/https:\/\/technews\.unblockedgames\.world\/\?go=pepe-[\w-]+/)).filter(Boolean).map(x=>x[0])[0]; if(m) location.href=m; } });
  if(/www\.itscybertech\.com/.test(url)){ popupsToRedirects(); afterDOMLoaded(()=>clickIfNotDisabled('a.button')); clickIfVisible('#gtbtn2'); clickIfVisible('.download'); }
  if(/thegadgetking\.in/.test(url)){ popupsToRedirects(); afterDOMLoaded(()=>clickIfExists('#openbtn')); }
  if(/empebau\.eu\/s/.test(url)) afterDOMLoaded(()=>{ const m=document.documentElement.innerHTML.match(/let url = "(https?:\/\/[^"]+)";/); if(m) redirect(m[1]); });
  if(/epicload\.com\/files/.test(url)) afterDOMLoaded(()=>{ modifyScript('var timer = 15','var timer = 0'); redirectIfExists('.btn-primary'); clickIfNotDisabled('.btn-getlink'); });
  if(/woowebtools\.com|pallabmobile\.in/.test(url)) afterDOMLoaded(()=>{ clickIfExistsNonStop('.hv-grid > div:nth-child(2) > div:nth-child(1) > form:nth-child(2) > button:nth-child(2)'); clickIfExistsNonStop('body > div:nth-child(5) > div:nth-child(1) > div:nth-child(1) > p:nth-child(4) > button:nth-child(1)'); });
  if(/doodrive\.com\/f/.test(url)) afterWindowLoaded(()=>setTimeout(()=>clickIfExists('button.uk-button-primary:nth-child(1)'),1000));
  if(/earnmoneyyt\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#tp98'); clickIfExists('#btn6'); clickIfExists('.tp-blue'); });
  if(/sheralinks\.com/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/go\.bloggingaro\.com/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/land\.povathemes\.com/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/(bgmiupdatehub|novelquote|superheromaniac|jkssbalerts|taazaloans|spatsify|sikhehindime|careersides)\.com|(sabarpratham|pubprofit|sarkariyojnaa|reliablesp)\.in|dear-lottery\.org/.test(url)) afterDOMLoaded(()=>{ W.count=0; clickWithDelay('#tp98',2000); clickWithDelay('#btn6',2000); });
  if(/www\.udlinks\.com/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/thelatintwistcafe\.com/.test(url)) afterDOMLoaded(()=>{ W.count=0; setTimeout(()=>document.querySelector('#tp98')?.click(),3000); setTimeout(()=>document.querySelector('#btn6')?.click(),3000); setTimeout(()=>document.querySelector('.tp-blue')?.click(),3000); });
  if(/techkhulasha\.com|blog\.bloggerishyt\.in/.test(url)) afterDOMLoaded(()=>{ modifyScript(/9000|30000|1000/gm,'100'); clickIfExists('#popup-button'); clickIfExists('#gotolink'); clickIfExists('a.bt-success'); if(document.querySelector('#ad-top > h4:nth-child(2)')?.innerHTML.includes('step 2')) clickIfExists('#gotolink'); });
  if(/golink\.(gyanitheme\.com|bloggerishyt\.in)/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/veganab\.co/.test(url)){ popupsToRedirects(); afterDOMLoaded(()=>clickIfExists('button.btn-hover:nth-child(2)')); }
  if(/camdigest\.com/.test(url)) afterDOMLoaded(()=>redirectToOnclickIfExists('#wpsafe-link > a'));
  if(/pastebin\.com\/raw/.test(url)) afterDOMLoaded(()=>{ const t=document.body.textContent.trim(); if(isValidUrl(t)) setTimeout(()=>redirect(t),1500); });
  if(/tawda\.xyz\/tag/.test(url)){ preventFocus(); popupsToRedirects(); afterDOMLoaded(()=>clickIfCorrectText('#continueButton','Click to continue')); }
  const wpsafeJSON=(sel,decode)=>afterDOMLoaded(()=>{ try{ const a=document.querySelector(sel); const raw=a.getAttribute('onclick')?.match(/'(https:\/\/[^']+)'/)?.[1]||a.href; const b=atob(raw.split('safelink_redirect=')[1]); const m=b.match(/"safelink":"(.*?)"/)[1]; redirect(decode?decodeURIComponent(m.replace(/\\/g,'')):m); }catch{} });
  if(/ikramlar\.online|segurosdevida\.site/.test(url)) wpsafeJSON('#wpsafe-link > a:nth-child(1)',false);
  if(/monoschinos\.club/.test(url)) wpsafeJSON('#wpsafe-link > a',true);
  if(/skillheadlines\.in/.test(url)) wpsafeJSON('#wpsafe-link > a:nth-child(1)',false);
  if(/delpez\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExists('.btn-primary'); wpsafeJSON('#wpsafe-link > a:nth-child(1)',true); });
  if(/www\.ryuugames\.com\/\?eroge=/.test(url)) afterDOMLoaded(()=>{ try{ redirect(atob(document.querySelector('#wpsafe-link > a:nth-child(1)').href.split('?safelink_redirect=')[1]).match(/"safelink":"(.*?)"/)[1]); }catch{} });
  if(/mixrootmod\.com/.test(url)) wpsafeJSON('#wpsafe-link > a',true);
  if(/www\.saferoms\.com\/\?go=/.test(url)) afterDOMLoaded(()=>{ try{ let d=document.querySelector('#wpsafe-link > a:nth-child(1)').href; d=decodeURIComponent(atob(d.split('safelink_redirect=')[1])).match(/"safelink":"(.*?)"/)[1]; redirect(d); }catch{} });
  if(/encurtads\.net|financacerta\.com/.test(url)) afterDOMLoaded(()=>clickIfExists('#wpsafe-link > a:nth-child(1) > button:nth-child(1)'));
  if(/shrtbr\.com/.test(url)) afterDOMLoaded(()=>redirectIfExists('a.get-link.btn.btn-lg.btn-success:not(.disabled)'));
  if(/sastainsurance\.xyz/.test(url)) afterDOMLoaded(()=>clickIfExists('#wpsafe-link > a'));
  if(/link4earn\.com/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/mobilenagari\.com|defencewallah\.in/.test(url)) afterDOMLoaded(()=>{ clickIfExistsNonStop('a.bt-success'); clickIfExists('#wpsafe-link > a:nth-child(1)'); clickIfExists('#wpsafelinkhuman'); });
  if(/rocklinks\.in/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/zaku\.pro/.test(url)) afterDOMLoaded(()=>{ if(url.includes('go.zaku.pro')){ clickIfExists('button.btn-primary'); redirectIfNotDisabled('a.get-link'); } else clickIfExists('#wpsafe-link > a:nth-child(1)'); });
  if(/trimorspacks\.com|pastescript\.com|updrop\.link/.test(url)) afterDOMLoaded(()=>redirectIfExists('#wpsafe-link > a:nth-child(1)'));
  if(/highkeyfinance\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#wpsafelinkhuman'); clickIfExists('#wpsafe-link > a:nth-child(1)'); });
  if(/tech5s\.co/.test(url)) afterDOMLoaded(()=>clickIfExists('#go_d2'));
  if(/ez4mods\.com/.test(url)) afterDOMLoaded(()=>clickIfExists('#go_d'));
  if(/ez4short\.com/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.btn'));
  if(/bookszone\.in/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#tp98'); redirectIfExists('#btn6'); });
  if(/learnmany\.in/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#tp98'); redirectIfExists('#btn6'); });
  if(/yoshare\.net/.test(url)) afterDOMLoaded(()=>{ clickIfExists('input.btn'); clickIfExists('#btn6'); });
  if(/reminimod\.co/.test(url)) afterDOMLoaded(()=>clickIfExists('#wpsafe-link > a:nth-child(1)'));
  if(/blog\.disheye\.com/.test(url)) afterDOMLoaded(()=>clickIfExists('#gourl'));
  if(/techrayzer\.com\/insurance/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('.btn--bg-primary'));
  else if(/techrayzer\.com/.test(url)) afterDOMLoaded(()=>{ clickIfNotDisabled('#link'); clickIfExists('#btn6'); });
  if(/techfizia\.com/.test(url)) afterDOMLoaded(()=>clickIfExists('#fizia-btn-after > center:nth-child(1) > a:nth-child(1) > button:nth-child(1)'));
  if(/lksfy\.in/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.btn'));
  if(/droplink\.co/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.btn'));
  if(/lnks\.primarchweb\.in/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('.btn--bg-primary'));
  if(/aipebel\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#wpsafelinkhuman'); clickIfExists('#wpsafe-generate > a > img'); clickIfExists('#image3'); });
  if(/raretoonsindia\.rtilinks\.com/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('.btn'));
  if(/www\.mirrored\.to\/files\/(?!.*\?hash=)/.test(url)) afterDOMLoaded(()=>redirectIfExists('body > div.container.dl-width > div:nth-child(4) > div > a'));
  if(/skyve\.io/.test(url)) afterDOMLoaded(()=>clickIfExists('#method_free'));
  if(/(itradercoin|nichapk|easyworldbusiness|riveh)\.com/.test(url)) afterDOMLoaded(()=>{ const rv=sel=>{ const id=setInterval(()=>{ const b=document.querySelector(sel); if(b&&!(b.getAttribute('style')||'').includes('display:none')){ clearInterval(id); redirect(b.href); } },500); }; const rv2=sel=>{ const id=setInterval(()=>{ const b=document.querySelector(sel); if(b&&(b.getAttribute('style')||'').includes('block')){ clearInterval(id); redirect(b.querySelector('a').href); } },500); }; rv('#yuidea-btn-after'); W.count=0; rv2('#yuidea-snp'); });
  if(/blog\.filepresident\.com/.test(url)) afterDOMLoaded(()=>clickIfNotDisabled('a.btn'));
  if(/mkvmoviespoint\.casa\/goto/.test(url)) afterDOMLoaded(()=>redirectIfExists('body > div:nth-child(7) > a:nth-child(1)'));
  if(/w\.linkspoint\.net/.test(url)) afterDOMLoaded(()=>clickIfExists('.btnx'));
  if(/gdslink\.xyz/.test(url)) afterDOMLoaded(()=>redirect(document.querySelector('.main-wrap > form:nth-child(2) > input:nth-child(1)').value));
  if(/financeyogi\.net/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#btn5'); clickIfExists('#btn2'); });
  if(/jrlinks\.in/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#btn1'); clickIfExists('#btn2'); });
  if(/go\.tnshort\.net/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('.btn'));
  if(/www\.4fnet\.org\/goto/.test(url)) redirect(atob(url.split('/goto/')[1]));
  if(/(linkmo\.net|adpayl\.ink)\/[^?]+\?data=.+$/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('.btn'));
  if(/musicc\.xyz/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('.btn'));
  if(/(cravesandflames|codesnse|cloutgist|kecapku)\.com/.test(url)) afterDOMLoaded(()=>{ if(!url.includes('go.')) clickIfExists('button.btn:nth-child(1)'); else redirectIfNotDisabled('a.get-link'); });
  if(/v2links\.(com|me)/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/(newsbawa|utkarshonlinetest|techbezzie|financewada)\.com/.test(url)) afterDOMLoaded(()=>{ W.time=0; clickIfExists('.start_btn'); setTimeout(()=>clickIfExists('div.step_box.get_btn div.btn'),2000); clickIfExists('a.btn'); });
  if(/wp2host\.com/.test(url)) afterDOMLoaded(()=>clickIfExists('button.btn'));
  if(/ielts-isa\.edu\.vn/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#monetiza'); clickIfExists('button.yu-btn:nth-child(1)'); clickIfExists('#btn6'); });
  if(/10short\.com/.test(url)) afterDOMLoaded(()=>clickIfExists('.btn'));
  if(/zegtrends\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExists('.bsub'); clickIfExists('#go1'); });
  if(/icutlink\.com/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('.btn'));
  if(/motakhokhara\.blogspot\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExistsNonStop('a.safeb'); clickIfNotDisabled('#safesub'); });
  if(/xpshort\.com/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('.btn'));
  if(/jobzspk\.xyz/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#btn1'); clickIfExists('#btn2'); clickIfExists('#btn4'); clickIfExists('#btn5'); });
  if(/urls\.cx/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('.video-button'));
  if(/usandoapp\.com/.test(url)) afterDOMLoaded(()=>redirectIfExists('.DownloadButOn'));
  if(/web1s\.asia\/api-mode/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#submit'); clickIfExists('#submit-button'); });
  if(/asideway\.com/.test(url)) afterWindowLoaded(()=>{ W.count=0; clickIfVisible4('#link1s','1/2'); clickIfVisible4('#link1s','2/2'); });
  if(/megalink\.pro\/[a-zA-Z0-9]+$/.test(url)) afterWindowLoaded(()=>setTimeout(()=>clickIfNotDisabled('a.btn:nth-child(1)'),3000));
  if(/linegee\.net|intercelestial\.com|teknoasian\.com/.test(url)) preventFocus();
  if(/linegee\.net/.test(url)) afterDOMLoaded(()=>{ for(const s of document.getElementsByTagName('script')){ const m=s.innerHTML.match(/location\.href\s*=\s*atob\('([^']+)'\);/); if(m){ setTimeout(()=>redirect(location.href+atob(m[1])),3000); break; } } });
  if(/pahe\.plus/.test(url)) afterDOMLoaded(()=>{ clickIfNotDisabled('#invisibleCaptchaShortlink'); redirectIfNotDisabled('a.get-link'); });
  if(/old\.pahe\.plus/.test(url)) afterDOMLoaded(()=>clickIfExists('a.btn:nth-child(1)'));
  if(/pahe\.win/.test(url)) afterWindowLoaded(()=>setTimeout(()=>redirectIfExists('.redirect'),6000));
  if(/www\.spaste\.com\/site\/checkPasteUrl\?c=/.test(url)) afterDOMLoaded(()=>clickIfHCaptchaSolved('#template-contactform-submit'));
  if(/www\.spaste\.com\/p\?c=/.test(url)) afterDOMLoaded(()=>redirectIfExists('#template-contactform-message > a:nth-child(3)'));
  if(/4hi\.in/.test(url)) afterDOMLoaded(()=>{ clickIfExists('.btn-warning:not(.btn-captcha)'); clickIfNotDisabled('#invisibleCaptchaShortlink'); redirectIfNotDisabled('a.get-link'); });
  if(/lnk\.news/.test(url)) afterDOMLoaded(()=>clickIfExists('#csubmit'));
  if(/imagereviser\.com/.test(url)){ preventFocus(); afterDOMLoaded(()=>afterElementVisible('#second_btn_div',()=>document.querySelector('#bottom_btn').click())); }
  if(/upshrink\.com/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/bangclinic\.life/.test(url)) afterDOMLoaded(()=>redirectIfExists('a.DownloadButOn'));
  if(/ofilmetorrent\.com\/download\/\?id=/.test(url)) afterDOMLoaded(()=>document.querySelectorAll('a[href*="https://dow-dow-dow-dow-dow.xyz/download?id="]').forEach(l=>{ l.href=atob(l.getAttribute('href').split('?id=')[1].split('&')[0]); }));
  if(/librospdfgratismundo\.net/.test(url)) afterDOMLoaded(()=>document.querySelectorAll('a[href*="https://librospdfgratismundo.net/rt?url="]').forEach(l=>{ l.href=atob(l.getAttribute('href').split('?url=')[1]); }));
  if(/animesgd\.net\/out\/\?/.test(url)){ const d=atob(url.split('/out/?')[1]); if(d.includes('url=')) redirect(d.split('url=')[1]); else if(d.includes('redir3/?')) redirect(d.split('/redir3/?')[1]); }
  else if(/animesgd\.net/.test(url)) afterWindowLoaded(()=>document.querySelectorAll('a[href*="https://domk5.net/redir3/?"]').forEach(l=>{ l.href=l.getAttribute('href').split('/redir3/?')[1]; }));
  if(/platinsport\.com/.test(url)) afterDOMLoaded(()=>document.querySelectorAll('a[href*="http://bc.vc/"]').forEach(l=>{ l.href='https://'+l.getAttribute('href').split('/https://')[1]; }));
  if(/fiuxy2\.co\/threads/.test(url)) afterWindowLoaded(()=>document.querySelectorAll('a[href*="mega-enlace.com/ext.php?o="]').forEach(el=>{ if(isValidUrl(el.innerText)) el.href=el.innerText; }));
  if(/ocultandoo\.blogspot\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExistsNonStop('#getlink'); clickIfExistsNonStop('#gotolink'); });
  if(/toonhub4u\.net\/([^/]+)\/$/.test(url)) afterWindowLoaded(()=>document.querySelectorAll('a[href*="https://toonhub4u.net/redirect/main.php?url="]').forEach(l=>{ l.href=atob(l.getAttribute('href').split('?url=')[1]); }));
  if(/megalinks\.info\/index\.php\?v=/.test(url)) clickIfExists('#continue');
  if(/rodimalam\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExistsNonStop('#SafelinkChecker'); const id=setInterval(()=>{ const t=document.querySelector('a[href*="https://semawur.com/st/?api="]'); if(t){ clearInterval(id); redirect(decodeURIComponent(t.href.split('url=')[1])); } },1000); });
  if(/short-url\.link\/[^/]+$/.test(url)) afterDOMLoaded(()=>redirectIfExists('a.go-to-button'));
  if(/urlx\.one\/[^/]+$/.test(url)) afterDOMLoaded(()=>{ const id=setInterval(()=>{ const b=document.querySelector('a.get-link:not(.disabled)'); if(b&&b.href&&!b.href.includes('/undefined')&&isValidUrl(b.href)){ clearInterval(id); setTimeout(()=>redirect(b.href),500); } },500); });
  if(/www\.yitarx\.com/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/thotpacks\.xyz/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#invisibleCaptchaShortlink'); redirectIfNotDisabled('a.get-link'); });
  if(/((surfsees|travelagancy|venzoars|webbooki|pokoarcade|edigitalizes|finquizy)\.com|(fitnessholic|myindigocard)\.net|stockinsights\.in|pandagamepad\.co|techsl\.online)(?!.*(safe\.php\?link=|&__cf_chl_tk=))/.test(url)&&!url.includes('token.php')) afterWindowLoaded(()=>clickAnyVisibleButtonNonStop(2000));
  if(/ontechhindi\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#rtg > center:nth-child(2) > button:nth-child(1)'); clickIfExists('div.code-block:nth-child(4) > center:nth-child(1) > div:nth-child(2) > a:nth-child(1) > button:nth-child(1)'); });
  if(/kbconlinegame\.com/.test(url)) afterDOMLoaded(()=>{ clickIfVisible3('#pro-continue'); setTimeout(()=>clickIfVisible3('#pro-btn'),2000); });
  if(/owoanime\.com/.test(url)) afterWindowLoaded(()=>{ W.countdown=0; W.showPopup?.(); clickIfVisible3('#pro-continue'); clickIfVisible3('#pro-btn'); });
  if(/importantclass\.com/.test(url)) afterDOMLoaded(()=>{ W.countdown=0; W.showPopup?.(); clickIfVisible3('#my-btn'); clickIfVisible3('#my-btn2'); });
  if(/keedabankingnews\.com/.test(url)) afterWindowLoaded(()=>{ W.count=0; clickIfExists('#tp-snp2'); });
  if(/pxanimeurdu\.com/.test(url)){ if(!RSCookie('read','pxcheck')) RSCookie('set','pxcheck','aTBvaGg4a1dFMzNwcUM1aWtTaVprUT09'); }
  if(/pxanimeurdu\.com\/redirect\/main\.php\?url=/.test(url)) afterDOMLoaded(()=>redirectIfExists('.px-effect-btn'));
  if(/(newshuta|5ghindi|gujaratalert|mahitimanch|gujmitra)\.in|(indiamaja|thespotifypremium)\.com|mtmanagers\.pro/.test(url)) afterDOMLoaded(()=>{ W.count=0; clickIfExists('#tp98'); clickIfExists('#btn6'); clickIfNotDisabled('#gtelinkbtn'); });
  if(/hypershort\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#generatelink'); redirectIfExists('#gettinglink'); });
  if(/render-state\.to\/download\/\?link=/.test(url)) afterDOMLoaded(()=>{ if(!document.querySelector('#megkey')){ popupsToRedirects(); W.goToLink?.(); } });
  if(/www\.lanoticia\.cc/.test(url)) afterDOMLoaded(()=>{ clickIfNotDisabled('#invisibleCaptchaShortlink'); redirectIfNotDisabled('a.get-link'); });
  if(/links\.kmhd\.net\/file/.test(url)) afterDOMLoaded(()=>clickIfExists('button.inline-flex'));
  if(/links\.kmhd\.net\/locked\?redirect=/.test(url)) afterDOMLoaded(()=>clickIfExists('button.inline-flex'));
  if(/app2\.olamovies\.download\/generate\/\?id=/.test(url)) afterDOMLoaded(()=>clickIfExists('button.inline-flex'));
  if(/hdpastes\.com\/\?v=/.test(url)) afterDOMLoaded(()=>clickIfCloudflareSolved('.btn-success'));
  if(/^https:\/\/relampagomovies\.com\/.+/.test(url)) afterWindowLoaded(()=>{ clickIfExists('#countdown > a:nth-child(1)'); clickIfExists('#dllink'); redirectIfExists('div.content2 a'); redirectIfExists('a[href*="filemoon.sx"]'); });
  if(/tii\.la|oei\.la|iir\.la|tvi\.la|oii\.la|tpi\.li|lnbz\.la/.test(url)) afterDOMLoaded(()=>{ const m=document.documentElement.innerHTML.match(/aHR0c[^"]+/g); if(m&&m.length){ const d=atob(m[0]); if(d.startsWith('http')) redirect(d); } });
  if(/tii\.la|oei\.la|iir\.la|tvi\.la|oii\.la|tpi\.li|lnbz\.la/.test(url)) afterWindowLoaded(()=>{ const f=document.querySelector('#link-view > form'); if(f) f.action=document.querySelector('#link-view > form > input[name=url]').value; });
  if(/go\.zovo\.ink/.test(url)) afterDOMLoaded(()=>{ clickIfExists('button.btn:nth-child(4)'); redirectIfNotDisabled('a.get-link'); });
  if(/kisalt\.com\//.test(url)) afterDOMLoaded(()=>clickIfExists('.btn.btn-primary'));
  if(/((ukrupdate|mastkhabre)\.com|aryx\.xyz)/.test(url)){ const delay=/aryx\.xyz/.test(url)?1000:12000; afterWindowLoaded(()=>setTimeout(()=>document.getElementById('btn6')?.click(),delay)); }
  if(/(aduzz|tutorialsaya|indobo|baristakesehatan|merekrut)\.com|deltabtc\.xyz|bit4me\.info/.test(url)) afterDOMLoaded(()=>{ const u=getSafelinkFromScripts(); if(u) redirect(u); });
  if(/link\.paid4link\.com/.test(url)) afterDOMLoaded(()=>clickIfRecaptchaSolved('#invisibleCaptchaShortlink'));
  if(/app\.link2unlock\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#btn-1'); clickIfExists('#btn-2'); clickIfCloudflareSolved('#btn-3'); clickIfExists('#submit-button'); });
  if(/freemodsapp\.in/.test(url)){ popupsToRedirects(); afterDOMLoaded(()=>clickIfExists('#btn6')); }
  if(/pandaznetwork\.com/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/sunci\.net/.test(url)) afterDOMLoaded(()=>clickIfNotDisabled('button#link-button.btn-primary:not(.btn-download)'));
  if(/((btcut|linkslice|zshort)\.io|easy4skip\.com|lkfms\.pro|droplink\.co)\/.*\?token=.*/.test(url)) afterDOMLoaded(()=>redirectToAnyLinkText('Get Link'));
  if(/aylink\.co|cpmlink\.pro/.test(url)) afterWindowLoaded(()=>{ clickIfExistsNonStop('a.btn-go'); redirectIfOnclickHasLink('#main'); });
  if(/instaserve\.net|gomob\.xyz|gamechilly\.online|instanders\.app/.test(url)) afterDOMLoaded(()=>clickIfExists('#tp-snp2'));
  if(/wordcounter\.icu|wordcount\.im/.test(url)) afterDOMLoaded(()=>clickIfExists('#invisibleCaptchaShortlink'));
  if(/get\.cloudfam\.io/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/flycutlink\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExists('button.btn-primary.btn:nth-child(4)'); openHCaptchaWhenVisible(); clickIfNotDisabled('#invisibleCaptchaShortlink'); redirectIfNotDisabled('a.get-link'); });
  if(/loanoffer\.cc/.test(url)) afterDOMLoaded(()=>{ clickIfExists('a.bt-success'); clickIfExists('a.bt-success:nth-child(2)'); clickIfExists('a.bt-success:nth-child(3)'); });
  if(/count\.vipurl\.in/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/foodtechnos\.in/.test(url)) afterDOMLoaded(()=>{ setTimeout(()=>{ clickIfExists('a.btn:nth-child(1)'); clickIfExists('a#hss:nth-child(1)'); redirectIfExists('a#lsdwnbtn'); },6000); });
  if(/(upfiles\.app|haxi\.online|upfion\.com)\/[^/]+/.test(url)) afterDOMLoaded(()=>{ clickIfCorrectText('#link-button','Continue'); clickIfRecaptchaSolved('#link-button'); redirectIfNotDisabled('a#link-button'); });
  if(/datanodes\.to\/download/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#method_free'); clickIfCorrectText('button.py-3','Download'); });
  if(/dailyuploads\.net\/[^/]+/.test(url)) afterDOMLoaded(()=>{ clickIfRecaptchaSolved('#downloadbtn'); redirectIfExists('a#fbtn1'); });
  if(/flash\.getpczone\.com|get\.rahim-soft\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExists('.mngez-free-download[name="method_free"]'); clickIfNotDisabled('#downloadbtn'); redirectIfNotDisabled('a#netTab'); });
  if(/drop\.download/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#method_free'); redirectIfNotDisabled('a.btn-download'); });
  if(/frdl\.is/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#downloadbtnfree'); redirectIfNotDisabled('a.btn-primary.btn-block.mb-4'); });
  if(/mega4upload\.net/.test(url)) afterDOMLoaded(()=>{ clickIfExists('input[value="Free Download"]'); clickIfRecaptchaSolved('button#downloadbtn'); });
  if(/filespayouts\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExists('input#method_free'); clickIfCloudflareSolved('#downloadbtn'); });
  if(/file-upload\.org/.test(url)) afterDOMLoaded(()=>{ clickIfExists('.btn.btn-outline-primary.submit-btn.m-2[name="method_free"]'); clickIfHCaptchaSolved('#downloadbtn:not([disabled="disabled"])'); redirectIfNotDisabled('a#downloadButton'); });
  if(/up-4ever\.net/.test(url)) afterDOMLoaded(()=>{ clickIfExists('input.btn-dark[name="method_free"]'); clickIfRecaptchaSolved('#downloadbtn:not(.disabled)'); redirectIfNotDisabled('a#downLoadLinkButton'); });
  if(/(smartfeecalculator|thecubexguide)\.com|(djxmaza|jytechs|gujjukhabar)\.in/.test(url)){ boostTimers(); afterWindowLoaded(()=>{ if(document.body.textContent.includes('Well Done! DL link generated.')){ popupsForText('.devuploads'); setTimeout(()=>document.querySelector('#dln')?.click(),1000); } else { clickIfVisible5('#gdl'); clickIfVisible5('#gdlf'); } }); }
  if(/(kingshort|jobsvb|ffindia|joblicense)\.in|(oreoauto|theglobaldiary\.com)|shopizo\.fun|(mtc1|mtc2|mtc3|mtc4|mtc5)/.test(url)) afterWindowLoaded(()=>{ W.adb=0; W.adBlockEnabled=0; W.wpsafelinkCount=0; modifyScript('10000','0'); modifyScript('2000','0'); modifyScript('adBlockEnabled=true','adBlockEnabled=false'); modifyScript('let adBlockEnabled','adBlockEnabled'); modifyScript('let wpsafelinkCount','wpsafelinkCount'); let done=false; const id=setInterval(async()=>{ if(done) return; W.adb=0; W.adBlockEnabled=0; W.wpsafelinkCount=0; const w=document.getElementById('wpsafe-wait2'); if(w) w.style.display='block'; await sleep(3000); try{ if(typeof W.wpsafehuman==='function') await W.wpsafehuman(); }catch{} await sleep(3000); if(typeof W.wpsafegenerate==='function') await W.wpsafegenerate(); document.getElementById('wpsafelinkhuman')?.click(); const wl=document.getElementById('wpsafe-link'); if(wl){ const a=wl.querySelector('a[onclick*="safelink_redirect"]'); if(a){ a.click(); done=true; clearInterval(id); } } },2000); });
  if(/smallshorts\.com/.test(url)) afterDOMLoaded(()=>redirectToAnyLinkText('Get Link'));
  if(/apkadmin\.com/.test(url)) afterDOMLoaded(()=>clickIfNotDisabled('#downloadbtn'));
  if(/goo\.st/.test(url)) afterWindowLoaded(()=>clickIfExists('button.btn.btn-primary'));
  if(/(travelironguide|businesssoftwarehere|softwaresolutionshere|freevpshere)\.com/.test(url)) boostTimers();
  if(/kaomojihub\.com/.test(url)) afterDOMLoaded(()=>{ clickIfExists('#notarobot'); clickIfExists('#btn7'); });
  if(/vplink\.in/.test(url)) afterDOMLoaded(()=>redirectIfNotDisabled('a.get-link'));
  if(/cryptoinsights\.site|gadgetsweb\.xyz|greenmountmotors\.com/.test(url)) afterDOMLoaded(()=>{ const r13=s=>s.replace(/[a-zA-Z]/g,c=>{ let code=c.charCodeAt(0); const base=c<='Z'?90:122; code+=13; if(code>base) code-=26; return String.fromCharCode(code); }); try{ let o=localStorage.getItem('o'); if(o){ o=JSON.parse(o).value; o=atob(r13(atob(atob(atob(o))))); o=atob(JSON.parse(o).o); location.assign(o); } }catch{} });
  if(/whatsagrouplink\.online/.test(url)) afterDOMLoaded(()=>{ boostTimers(); W.count=0; try{ W.counter=setInterval(W.timer,0); }catch{} const a=document.getElementById('tp-wait1'),b=document.getElementById('tp-generate'),c=document.getElementById('tp-snp2'); if(a) a.style.display='none'; if(b) b.style.display='block'; if(c) c.style.display='block'; clickIfExists('#tp-snp2'); });
  if(/earnbox\.in/.test(url)) afterDOMLoaded(()=>{ boostTimers(); W.n=0; try{ [W.imgGi,W.imgPi,W.imgCi].forEach(i=>i.style.display='block'); }catch{} clickIfExists('#g'); });
  if(/tech4auto\.in/.test(url)) afterDOMLoaded(()=>{ try{ document.getElementById('link').style.display='block'; document.getElementById('tp-timex-btn').style.display='none'; W.count2=0; W.clearInterval(W.count2er); document.getElementById('tp98').style.display='block'; }catch{} clickIfExists('#tp98'); });
  for(const p of [/www\.gtaall\.com\/get-manual/,/motakhokhara\.blogspot\.com/,/besargaji\.com/,/^https:\/\/relampagomovies\.com\/.+/,/((surfsees|travelagancy|venzoars|webbooki|pokoarcade|edigitalizes|finquizy)\.com|(fitnessholic|myindigocard)\.net|stockinsights\.in|pandagamepad\.co|techsl\.online)(?!.*(safe\.php\?link=|&__cf_chl_tk=))/,/hypershort\.com/,/bgmiaimassist\.in|(stockwallah|inventoryidea)\.com/,/owoanime\.com|importantclass\.com/]){ if(p.test(url)){ boostTimers(); break; } }
}

/* ============================ Konf block ============================ */
function konfBlock(){
  const b64=v=>{ try{ return atob(v.replace(/-/g,'+').replace(/_/g,'/')); }catch{ return null; } };
  const isGo2=u=>{ try{ const x=new URL(u); return x.hostname==='go2.pics'&&x.pathname==='/go2'; }catch{ return false; } };
  const unGo2=u=>{ try{ return b64(new URL(u).searchParams.get('id')); }catch{ return null; } };
  const go2Chain=start=>{ let cur=start; for(let i=0;i<8;i++){ const d=unGo2(cur); if(!d) break; if(isGo2(d)){ cur=d; continue; } redirect(d); return; } };
  if(HOST==='psa.wf'&&location.pathname.startsWith('/goto/')){ const real=W.setTimeout; W.setTimeout=(fn,_d,...a)=>real(fn,0,...a); const jump=()=>{ const f=document.forms?.redirect; if(f){ try{ f.submit(); }catch{} return true; } return false; }; if(!jump()){ document.addEventListener('DOMContentLoaded',jump,{once:true}); window.addEventListener('load',jump,{once:true}); } return; }
  if(HOST==='go2.pics'&&location.pathname==='/go2'){ const d=unGo2(HREF); if(d) isGo2(d)?go2Chain(d):redirect(d); return; }
  if(/cashgrowth\.online|starkroboticsfrc\.com/.test(HOST)){ hookFetch('/api/session/',d=>{ if(d.redirect) redirect(d.redirect); else if(d.data?.finalRedirect) redirect(d.data.finalRedirect); }); setInterval(()=>bp('#delete-session-btn')?.click(),500); return; }
  if(/ravellawfirm\.com/.test(HOST)){ ready().then(()=>{ let n=0; const id=setInterval(()=>{ n++; let dest=null; for(const i of bp('astro-island',true)){ const m=(i.getAttribute('props')||'').match(/"finalDestination":\[\d+,"([^"]+)"\]/); if(m){ dest=m[1]; break; } } if(!dest&&n<50) return; clearInterval(id); if(dest) isGo2(dest)?go2Chain(dest):redirect(dest); },100); }); return; }
  if(/themezon\.net/.test(HOST)){ ready().then(()=>{ const id=setInterval(()=>{ const v=bp('input[name="newwpsafelink"]'), n=bp('#nextPage a'); if(v){ clearInterval(id); const f=document.createElement('form'); f.method='POST'; f.action='/?redirect_to=random'; const h=document.createElement('input'); h.type='hidden'; h.name='newwpsafelink'; h.value=v.value; f.appendChild(h); document.body.appendChild(f); f.submit(); } else if(n){ clearInterval(id); redirect(n.href); } },500); }); return; }
  if(/mrproblogger\.com/.test(HOST)){ Listener(o=>{ if(o.url.includes('/links/go')){ try{ const r=JSON.parse(o.responseText); if(r.url) redirect(r.url); }catch{} } }); ready().then(()=>{ const id=setInterval(()=>{ const b=bp('a.get-link, #btn-get-link, #get-link-btn, button#go-submit'); if(b&&b.offsetParent&&!b.disabled){ b.click(); clearInterval(id); } },1000); }); return; }
  if(/fc-lc|fc\.lc|jobzhub/.test(HOST)){ ready().then(()=>{ const id=setInterval(()=>{ const b=bp('#invisibleCaptchaShortlink'), c=bp('textarea[name$="captcha-response"]'); if(b&&c){ if(c.value.length>10){ clearInterval(id); b.disabled=false; b.click(); } return; } const m=document.documentElement.innerHTML.match(/REDIRECT_URL\s*=\s*"([^"]+)"/); if(m){ clearInterval(id); redirect(m[1]); return; } const f=bp('input[name="fdata"]'); if(f){ clearInterval(id); fetch('?start_countdown=1').then(r=>r.json()).then(d=>{ f.value=d.rand; f.closest('form').submit(); }); return; } const f12=bp('#form12'); if(f12){ clearInterval(id); fetch('https://fc.lc/links/go',{method:'POST',body:new FormData(f12)}).then(r=>r.json()).then(d=>d.url&&redirect(d.url)); } },500); }); return; }
  if(/tpi\.li|oii\.la/.test(HOST)){ ready().then(()=>{ const id=setInterval(()=>{ const m=document.documentElement.innerHTML.match(/aHR0c[a-zA-Z0-9+/=]+/); if(m){ const d=atob(m[0]); if(d.includes('http')&&!d.includes(HOST)){ clearInterval(id); redirect(d); return; } } const c=bp('input[name="cf-turnstile-response"]'), b=bp('#continue, button[type="submit"]'); if(c?.value&&b){ clearInterval(id); b.click(); } },500); }); return; }
  if(/bitcotrade\.net|mobiend\.com|adurl\.io/.test(HOST)){ Listener(o=>{ if(o.url.includes('/links/go')){ try{ const r=JSON.parse(o.responseText); if(r.url) redirect(r.url); }catch{} } }); ready().then(()=>{ const id=setInterval(()=>{ const b=bp('#go_d'); if(b?.href?.startsWith('http')){ clearInterval(id); redirect(b.href); } },500); }); return; }
  if(/uiil\.ink/.test(HOST)){ W.open=()=>{}; ready().then(()=>{ const id=setInterval(()=>{ const c=bp('input[name="cf-turnstile-response"]'), b=bp('#invisibleCaptchaShortlink'); if(c?.value&&b&&!b.disabled) b.click(); const f=bp('#go-link'), s=bp('#go-submit'); if(f&&s&&s.offsetParent&&!s.disabled){ clearInterval(id); f.submit(); } const l=bp('a.get-link, #get-link'); if(l?.href?.startsWith('http')){ clearInterval(id); redirect(l.href); } },1000); }); return; }
  if(HOST==='get-to.link'){ ready().then(()=>{ const id=setInterval(()=>{ const b=bp('a.btn.btn-primary, a.btn.btn-secondary, a.get-link'); if(b?.href?.startsWith('http')){ clearInterval(id); redirect(b.href); } },500); }); return; }
}

/* ============================ standalone BASS modules ============================ */
function acortalink(){
  if(!/acortalink\.(me|net)/.test(HREF)) return;
  window.addEventListener('load',()=>{ W.open=(u)=>{ if(u) location.href=u; return W; }; bp('#contador')?.click(); });
  window.addEventListener('message',e=>{ if(e?.data?.includes?.('__done__')&&e.data.length<9) Object.defineProperty(e,'source',{value:''}); },true);
  const o=new MutationObserver(()=>{ if(bp('a.button#contador')){ o.disconnect(); setTimeout(()=>postMessage('__done__'),100); } });
  o.observe(document,{childList:true,subtree:true});
}
function bstlar(){
  if(!/bstlar\.com/.test(HREF)) return;
  const getCookie=n=>{ const v='; '+document.cookie; const p=v.split('; '+n+'='); if(p.length===2) return p.pop().split(';').shift(); };
  Listener(o=>{ try{ if(!o.responseText?.includes('tasks')) return; const r=JSON.parse(o.responseText); const xsrf=getCookie('XSRF-TOKEN'); fetch('https://bstlar.com/api/link-completed',{method:'POST',headers:{'Content-Type':'application/json','x-xsrf-token':xsrf},body:JSON.stringify({link_id:r.link.id})}).then(r=>r.status===200?r.text():null).then(u=>{ if(u) redirect(u); }); }catch{} });
}
function megaEnlace(){
  if(!/(mega-enlace|acortados)\.com|tulink\.org/.test(HREF)) return;
  const e=c=>{
    const o=new XMLHttpRequest(); o.open('POST','/check.php',true); o.setRequestHeader('Content-type','application/x-www-form-urlencoded'); o.send('a');
    const t=atob(W.ext_site).replace(/[a-z]/gi,x=>String.fromCharCode(x.charCodeAt(0)+(x.toLowerCase()<='m'?13:-13)));
    let n=c.replaceAll('\\"','"');
    n=n.replace("'+ api_key+ '",W.api_key).replace("'+ link_out+ \"",W.link_out).replace(/action="'\+ .*?\+ '"/,`action="${t}"`);
    const form=new DOMParser().parseFromString(n,'text/html').querySelector('form');
    const r=new XMLHttpRequest(); r.open('POST',t,true); r.send(new FormData(form));
    W.tab2=W; postMessage('_clicked_b',location.origin);
  };
  W.Function.prototype.constructor=new Proxy(W.Function.prototype.constructor,{apply:(o,t,n)=>{
    if(n[1]&&n[1].includes('api_key')){
      try{
        const a=n[1].match(/window\.open\(.*?\(atob\(main_site\)\).*?("\/.*\.php\?.*=").*?("&.*?=").*?(api_key),"view"/);
        const c=n[1].match(/<form target=[\s\S]*?<\/form>/)[0];
        n[1]=n[1].replace('window.location.href','var nulled').replace('window.open(f','location.assign(f');
        if(W.link_out&&W.api_key&&a&&c){
          const go=()=>{ const btn=document.querySelector('input[type="button"][id="contador"][value="IR AL ENLACE"]'); if(!btn){ e(c); const id=setInterval(()=>{ const b=document.querySelector('input[type="button"][id="contador"][value="Ir al enlace"]'); if(b){ b.click(); clearInterval(id); } },1000); } else btn.click(); };
          document.readyState==='loading'?window.addEventListener('load',go,{once:true}):go();
        }
      }catch{}
    }
    return Reflect.apply(o,t,n);
  }});
}
function rinku(){
  const re=/(actualpost|americanstylo|beautifulfashionnailart|dadinthemaking|glowandglamcorner|listofthis|lobirtech|travelperi|vepiv|seydisehirmansethaber|turkiyertg|tophotelsukraine|balatroltd|tenorminiuk|icryptowin|chronoat|ecoinfotec|bcsclass|mainitbd|newselab|dizok|uzaay|tophistoryview|9sblog|ubnem|techavash|6harfli|professionaley|playghub|apkvmod|apkallworld|techoflix|toplistee|games2mobile|nivtu|bflig|jplna|bilgilendirici|zoninews|smoplay|m-womenstyle|bnirfinance|fuyde|infoguidebd|worthtester|4kphotoediting|befinja|djbassking|telefonzilsesi|csyildizi|verli|thejessiek|fabriksite|mealold|nameortho|ebanglapro|gyoblog|zulgame|arabe-tech|mclox|anlikgb|yogatrick|barlianta|desimonthdate|jobpagol|cararabic|esladvice)\.com|(makego|sakazi|momge|englishgrammarpro|arab-plus)\.net|askerlikforum\.com\.tr|misterio\.ro|(forp|bevery|fanuze|twogamehup|muskokay|zingif)\.xyz|gamcabd\.org|gamerking\.shop|nidbd\.me|postalcode\.com\.pk|teknoventure|stellar\.|echo\.|halo\./;
  if(!re.test(HREF)) return;
  ready().then(()=>{
    if(!HREF.includes('/posts/')) return;
    if(![...document.querySelectorAll('style')].some(s=>s.textContent.includes('card-container'))) return;
    if(![...document.scripts].some(s=>s.src.startsWith('https://static.cloudflareinsights.com/beacon.min.js'))) return;
    W.dispatchEvent(new Event('scroll'));
    for(let i=0;i<3;i++){ const k='mustClickAd'+i; if(sessionStorage.getItem(k)==='1'){ sessionStorage.setItem(k,'0'); location.replace(HREF); } sessionStorage.setItem(k,'0'); }
    const btn=document.querySelector('button[class*="btn-"]');
    if(btn){ const o=new MutationObserver(()=>{ const disp=getComputedStyle(btn.parentElement.parentElement).display; if(!btn.disabled&&disp!=='none'){ btn.click(); o.disconnect(); } }); o.observe(document.body,{childList:true,subtree:true}); o.observe(btn,{attributes:true,attributeFilter:['disabled']}); setTimeout(()=>{ btn.parentElement.parentElement.style.display='block'; },10000); }
  });
}
function pasterSo(){
  if(!/^https:\/\/paster\.so\/\w+/.test(HREF)) return;
  const excluded=['paster.so','google.com','cloudflareinsights.com','wikipedia.com','w3.org','hcaptcha.com','gstatic.com'];
  window.addEventListener('load',()=>{
    const urls=[...new Set((document.documentElement.outerHTML.match(/(?:https?|ftp):\/\/[^\s/$.?#].[^\s"]+/g)||[]).map(u=>u.split('\\')[0]))].filter(u=>!excluded.some(d=>u.includes(d)));
    if(urls.length===1) redirect(urls[0]);
    else if(urls.length>1){ const o=document.createElement('div'); o.style.cssText='position:fixed;top:50%;right:20px;transform:translateY(-50%);padding:10px;border-radius:5px;z-index:2147483647;background:rgba(0,0,0,.9);color:#fff;'; o.innerHTML='<h3>URLs found:</h3>'+urls.map(u=>`<div><a href="${u}" target="_blank" style="color:#9fe8d8">${u}</a></div>`).join(''); document.body.appendChild(o); }
    else if(REMOTE()) adbypass();
  });
}
function profitsfly(){
  const re=/^https:\/\/(.*\.|)(playonpc\.online|(quins|megahosting)\.us|(tradeshowrating|historyofyesterday|retrotechreborn|insurelean|ecosolardigest|finance240|2wheelslife|ngebike)\.com|gally\.shop|(qanin|ivnlnews|jobvox|gfcg)\.xyz|evegor\.net|freeat30\.org|droplink\.co)\//;
  if(!re.test(HREF)) return;
  const onLoad=()=>{ if(document.title==='Shortened link (Waiting)'&&!HREF.includes('continue=true')) location.href=HREF+'&continue=true'; let reloading=false; setInterval(()=>{ if(/Less than.+passed between actions.+try again/.test(document.body.textContent)&&!reloading){ reloading=true; location.reload(); } },1000); };
  if(document.readyState==='complete') onLoad(); else window.addEventListener('load',onLoad);
  const openHC=()=>{ const id=setInterval(()=>{ const w=document.querySelector('iframe[src*="hcaptcha.com"]'); if(w&&w.offsetParent!==null){ clearInterval(id); W.hcaptcha?.execute?.(); } },500); };
  openHC();
  ready().then(()=>{
    W.assDidCkeDone=true;
    setInterval(()=>{ const u=bp('.unblocker-container'); if(u) u.style.display='none'; },1000);
    W.youtubeVideoStepProceed?.();
    bp('.mg-sticky-banner')?.style.setProperty('display','none');
    W.wT9882=7;
    setInterval(()=>{ if(W.wT9882>7) W.wT9882=1; },1000);
    const protect=el=>{ if(!el.__p){ el.remove=()=>{}; el.__p=true; } };
    bp('button',true).forEach(protect);
    new MutationObserver(ms=>ms.forEach(m=>{ m.addedNodes.forEach(n=>n.tagName==='BUTTON'&&protect(n)); m.removedNodes.forEach(n=>{ if(n.tagName==='BUTTON'){ m.target.appendChild(n); protect(n); } }); })).observe(document.body,{childList:true,subtree:true});
  });
}
function soractrl(){
  if(!/quickeemail\.com/.test(HREF)) return;
  const fake={isTrusted:true,originalEvent:{isTrusted:true}};
  const id=setInterval(()=>{
    if(typeof W.jQuery!=='undefined'){
      clearInterval(id);
      const orig=W.jQuery.fn.on;
      W.jQuery.fn.on=function(ev,sel,h,...rest){
        if(ev==='click'&&(this.is('#soralink-human-verif-main')||sel==='#generater'||this.is('#showlink'))){ if(typeof sel==='function') sel(fake); else if(typeof h==='function') h(fake); }
        return orig.call(this,ev,sel,h,...rest);
      };
      if(!document.getElementById('soralink-human-verif-main')) setInterval(()=>{ try{ W.jQuery('#pleasewaits').hide(); W.jQuery('#showlink').show(); }catch{} },1000);
    }
  },100);
}
function adbResult(){
  if(!/^(bypass\.city|adbypass\.org)$/.test(HOST)||!location.pathname.startsWith('/bypass')) return;
  ready().then(()=>{ const id=setInterval(()=>{ const p=document.evaluate('/html/body/div[1]/main/div/main/div[1]/div/div[2]/div/p',document,null,XPathResult.FIRST_ORDERED_NODE_TYPE,null).singleNodeValue; if(p?.innerText.includes('The resolved url is: ')){ const u=p.innerText.split('The resolved url is: ')[1].trim(); if(u&&!u.endsWith('...')){ const a=document.createElement('a'); a.href=/^https?:/.test(u)?u:'https://'+u; a.textContent='The resolved url is: '+u; a.style.cssText='color:#3366CC;display:block'; p.innerHTML=''; p.appendChild(a); } clearInterval(id); } },2000); });
}

/* ============================ EVADE engines ============================ */
const EV_BASE='https://skipped.lol/';
const EV_NEG=EV_BASE+'api/evade/negotiate', EV_INIT=EV_BASE+'api/evade/init', EV_LV=EV_BASE+'api/evade/lv';
const evSession=Math.random().toString(36).substring(2,15);
const evHeaders=()=>{ const k=cfg.get('premiumKey'); return k?{'X-Evade-Premium-Key':k}:{}; };
function evPost(url,data,headers={},timeout=30000){ return new Promise((res,rej)=>GM_xmlhttpRequest({method:'POST',url,headers:{'Content-Type':'application/json',...headers},data:JSON.stringify(data),timeout,onload:r=>{ try{ res(JSON.parse(r.responseText)); }catch(e){ rej(e); } },onerror:rej,ontimeout:()=>rej(new Error('timeout'))})); }
function evGet(url,timeout=30000){ return new Promise((res,rej)=>GM_xmlhttpRequest({method:'GET',url,timeout,onload:r=>{ try{ res(JSON.parse(r.responseText)); }catch{ res(r.responseText); } },onerror:rej,ontimeout:()=>rej(new Error('timeout'))})); }
function inject(code){ const s=document.createElement('script'); s.textContent=code; document.documentElement.appendChild(s); s.remove(); }
function evBox(id){ let d=document.getElementById(id); if(!d){ d=document.createElement('div'); d.id=id; d.style.cssText='position:fixed;top:50%;left:50%;transform:translate(-50%,-50%);z-index:2147483646;background:#15171b;padding:14px;border-radius:10px;border:1px solid #2a2d34;box-shadow:0 20px 60px rgba(0,0,0,.55);'; (document.body||document.documentElement).appendChild(d); } return d; }
function solveTurnstile(action){ return new Promise(res=>{ if(!document.getElementById('mlb-ts')){ const s=document.createElement('script'); s.id='mlb-ts'; s.src='https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit'; s.async=true; document.head.appendChild(s); } const box=evBox('mlb-ts-box'); const id=setInterval(()=>{ if(typeof W.turnstile==='undefined') return; clearInterval(id); const o={sitekey:'0x4AAAAAAAJoXhmMXwq7jgK9',theme:'dark',callback:t=>{ box.remove(); res(t); }}; if(action) o.action=action; W.turnstile.render(box,o); },100); }); }
function solveHCaptcha(){ return new Promise((res,rej)=>{ if(!document.getElementById('mlb-hc')){ const s=document.createElement('script'); s.id='mlb-hc'; s.src='https://js.hcaptcha.com/1/api.js?render=explicit&recaptchacompat=on'; s.async=true; s.onerror=()=>rej(new Error('hcaptcha load failed')); document.head.appendChild(s); } const box=evBox('mlb-hc-box'); const id=setInterval(()=>{ if(typeof W.hcaptcha==='undefined'||typeof W.hcaptcha.render!=='function') return; clearInterval(id); try{ W.hcaptcha.render(box,{sitekey:'74184788-498a-4910-ba14-be9c2acc3f98',theme:'dark',callback:t=>{ box.remove(); res(t); },'error-callback':e=>{ box.remove(); rej(new Error(String(e))); }}); }catch(e){ box.remove(); rej(e); } },100); }); }

/* --- own-account work.ink login (manual 2FA branch; no temp-email provisioning) --- */
function evPrompt({label, notice, placeholder, buttonLabel, type}){
  return new Promise(resolve => {
    const box = evBox('mlb-login-box');
    box.style.minWidth = '320px';
    box.style.maxWidth = 'calc(100vw - 32px)';
    box.innerHTML = `<p style="color:#9fe8d8;font:13px monospace;margin:0 0 10px">${label}</p>
      ${notice ? `<p style="color:#ff9800;font:11px monospace;margin:0 0 10px;line-height:1.5">${notice}</p>` : ''}
      <input id="mlb-in" type="${type||'text'}" placeholder="${placeholder||''}" autocomplete="off"
        style="width:100%;padding:10px;background:#0d0f13;color:#fff;border:1px solid #2a2d34;border-radius:8px;font:13px monospace;box-sizing:border-box;margin-bottom:10px">
      <button id="mlb-go" style="width:100%;padding:10px;background:#5ac8b4;color:#061210;border:0;border-radius:8px;font:700 13px monospace;cursor:pointer">${buttonLabel||'Continue'}</button>
      <p id="mlb-err" style="color:#ff8a80;font:11px monospace;margin:8px 0 0;min-height:14px"></p>`;
    const inp = box.querySelector('#mlb-in'), btn = box.querySelector('#mlb-go'), err = box.querySelector('#mlb-err');
    const done = () => { const v = (inp.value||'').trim(); if(!v){ err.textContent='Required.'; return; } box.remove(); resolve(v); };
    btn.onclick = done;
    inp.onkeydown = e => { if(e.key === 'Enter'){ e.preventDefault(); done(); } };
    try{ inp.focus(); }catch{}
  });
}
async function workinkOwnLogin(){
  await ready();
  if(HOST !== 'work.ink'){
    cfg.set('pendingWorkinkLogin', true);
    GM_openInTab('https://work.ink/', {active:true});
    return false;
  }
  const email = await evPrompt({
    label: 'Log into your own work.ink account',
    notice: 'You must be able to read this inbox. work.ink will send a 2FA code.',
    placeholder: 'you@example.com', buttonLabel: 'Send code', type: 'email'
  });
  if(!email) return false;
  uiStatus('work.ink: solving security check…');
  const ts = await solveTurnstile('premium_login');
  const post = (path, body) => fetch(location.origin + '/_api/v2/premium/' + path, {
    method:'POST', credentials:'include',
    headers:{'Content-Type':'application/json', Accept:'application/json'},
    body: JSON.stringify(body)
  });
  uiStatus('work.ink: requesting login code…');
  let r;
  try{ r = await post('sendLoginCode', {email, turnstileToken: ts}); }
  catch{ uiStatus('work.ink: network error requesting code'); return false; }
  const j = await r.json().catch(()=>null);
  if(!r.ok || j?.mailSent !== true){ uiStatus('work.ink: could not send code ('+r.status+')'); return false; }
  const code = await evPrompt({ label:'Enter the code sent to ' + email, placeholder:'123456', buttonLabel:'Verify' });
  if(!code) return false;
  uiStatus('work.ink: verifying code…');
  let r2;
  try{ r2 = await post('login', {email, code}); }
  catch{ uiStatus('work.ink: network error during login'); return false; }
  const j2 = await r2.json().catch(()=>null);
  const token = j2?.token;
  if(!r2.ok || !token){ uiStatus('work.ink: login failed ('+r2.status+')'); return false; }
  try{ localStorage.setItem('customerToken', token); }catch{}
  try{ const d = new Date(); d.setHours(d.getHours()+47);
    document.cookie = 'wpsession=' + encodeURIComponent(token) + '; expires=' + d.toUTCString() + '; path=/'; }catch{}
  try{ await fetch(location.origin + '/_api/v2/premium/paymentProvider?token=' + encodeURIComponent(token), {credentials:'include'}); }catch{}
  uiStatus('work.ink: session ready, reloading…');
  await sleep(600);
  location.reload();
  return true;
}
function evReveal(dest){
  state.finished=true;
  ready().then(()=>{
    const c=document.createElement('div');
    c.style.cssText='position:fixed;inset:0;background:#0a0a12;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:2147483647;font-family:Arial';
    c.innerHTML=`<h2>Bypass complete</h2><a id="mlb-open" href="${dest}" rel="noopener" referrerpolicy="origin" style="margin-top:20px;padding:14px 28px;background:#5ac8b4;color:#061210;border-radius:12px;font-weight:700;text-decoration:none">Open Destination</a>`;
    document.body.appendChild(c);
    c.querySelector('#mlb-open').addEventListener('click',e=>{ e.preventDefault(); if(window.top!==window.self){ try{ window.top.postMessage({z54536d9ead:true,url:dest},'*'); }catch{} } if(cfg.get('openNewTab')) window.open(dest,'_blank','noopener'); else location.href=dest; },true);
  });
}
function workinkIsLinkPage(){
  const p=location.pathname;
  if(HOST==='outgoing.work.ink'||HOST==='paste.work.ink') return false;
  if(p.startsWith('/token/')||p.startsWith('/api/v2/destination')) return false;
  if(HOST==='work.ink'&&(p==='/'||p==='')) return false;
  return true;
}
async function evadeWorkink(){
  if(!workinkIsLinkPage()) return;
  uiStatus('work.ink: Evade relay starting…');
  const RealWS=W.WebSocket; let wsURL=null;
  W.WebSocket=function(url,proto){
    let u; try{ u=new URL(String(url),location.href); }catch{ return new RealWS(url,proto); }
    if(u.hostname==='work.ink'||u.hostname.endsWith('.work.ink')){
      if(u.pathname==='/api/v2/wsReconnectable') wsURL=String(url);
      return {readyState:3,send(){},close(){},addEventListener(){},removeEventListener(){},onopen:null,onclose:null,onmessage:null,onerror:null};
    }
    return new RealWS(url,proto);
  };
  W.WebSocket.prototype=RealWS.prototype;
  W.WebSocket.CONNECTING=0; W.WebSocket.OPEN=1; W.WebSocket.CLOSING=2; W.WebSocket.CLOSED=3;
  let token=null; try{ token=localStorage.getItem('customerToken'); }catch{}
  if(token){ try{ const d=new Date(); d.setHours(d.getHours()+47); document.cookie='wpsession='+encodeURIComponent(token)+'; expires='+d.toUTCString()+'; path=/'; }catch{} }
  const mcl=await new Promise(res=>{ const id=setInterval(()=>{ const i=document.querySelector('form.monocle-enriched input[name="monocle"]'); if(i&&i.value&&i.value.length){ clearInterval(id); res(i.value); } },200); setTimeout(()=>{ clearInterval(id); res(null); },60000); });
  if(!mcl){ uiStatus('work.ink: monocle token not found — use "MLB: Log into work.ink" if this link needs an account'); return; }
  let init=null; try{ init=await evPost(EV_INIT,{mcl,session_id:evSession},evHeaders(),15000); }catch{}
  if(!wsURL) await new Promise(res=>{ const id=setInterval(()=>{ if(wsURL){ clearInterval(id); res(); } },100); setTimeout(()=>{ clearInterval(id); res(); },20000); });
  if(!wsURL){ uiStatus('work.ink: WS URL not captured'); return; }
  const ws=new RealWS(wsURL);
  const send=m=>{ try{ if(ws.readyState===1) ws.send(m); }catch{} };
  let lastOfferData=null; const pending=new Set();
  ws.onopen=()=>{ uiStatus('work.ink: connected, evading…'); if(init){ init.mcl&&send(init.mcl); init.pinger&&send(init.pinger); } };
  ws.onmessage=e=>{ if(typeof e.data==='string') negotiate(e.data).catch(err=>log('negotiate',err.message)); };
  ws.onclose=e=>{
    if(e.code===1005 && !state.finished){
      try{ localStorage.removeItem('customerToken'); }catch{}
      try{ document.cookie='wpsession=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'; }catch{}
      uiStatus('work.ink: session expired, reloading…');
      setTimeout(()=>location.reload(),800);
      return;
    }
    if(!state.finished) uiStatus('work.ink socket closed ('+e.code+')');
  };
  async function negotiate(demands,mtList){
    const body={demands,direction:'incoming',session_id:evSession,client_timestamp:Date.now(),r:false};
    if(mtList) body.mtList=mtList;
    const r=await evPost(EV_NEG,body,evHeaders(),30000);
    if(!r||typeof r!=='object') return;
    if(r.success===false&&r.error) throw new Error(r.error);
    if(r.conditions==='destination'&&r.destinationURL){ evReveal(r.destinationURL); return; }
    if(r.conditions==='prxd'){ uiStatus('work.ink detected VPN/proxy — disable it and retry'); return; }
    if(r.tst) send(r.tst);
    if(r.tsI) send(r.tsI);
    if(r.envC) send(r.envC);
    if(r.pingMsg) setTimeout(()=>send(r.pingMsg),2000);
    if(r.t==='hcap'&&r.mId!=null){ uiStatus('work.ink: solve the hCaptcha…'); try{ const tok=await solveHCaptcha(); const resp=await evPost(EV_NEG,{hCapToken:tok,hCapID:r.mId},evHeaders(),15000); if(resp?.hcresp) send(resp.hcresp); }catch{} }
    if(r.hcr){ const n=Math.max(1,parseInt(r.hcsn,10)||1); for(let i=0;i<n;i++){ uiStatus(`work.ink: hCaptcha ${i+1}/${n}…`); try{ const tok=await solveHCaptcha(); const resp=await evPost(EV_NEG,{hCapToken:tok},evHeaders(),15000); const m=resp?.hcresp||resp?.tst; if(m) send(m); }catch{} } }
    if(r.tat||(r.sM&&r.sM.length)){ uiStatus('work.ink: solve the security check…'); try{ const tok=await solveTurnstile(r.tat); const resp=await evPost(EV_NEG,{turnstile:tok},evHeaders(),15000); if(resp?.tst) send(resp.tst); }catch{} }
    if(r.sM&&r.sM.length){ for(let i=0;i<r.sM.length;i++){ uiStatus(`work.ink: social ${i+1}/${r.sM.length}…`); send(r.sM[i].encrypted||r.sM[i]); if(r.flM) send(r.flM); await sleep(1200); if(r.fM) send(r.fM); } }
    const offers=[...(r.mM||[]),...(r.coM||[])];
    if(offers.length){
      offers.sort((a,b)=>a.id-b.id);
      for(const o of offers){
        if(state.finished) return;
        if(pending.has(Number(o.id))) continue;
        pending.add(Number(o.id));
        uiStatus('work.ink: offer '+o.id+'…');
        const u=(r.mUrl||[]).find(x=>String(x.ID??x.id)===String(o.id));
        const offerUrl=u&&(u.OfferUrl||u.offerUrl);
        if(offerUrl){ try{ const w=window.open(offerUrl,'_blank','popup=yes,width=1000,height=760'); setTimeout(()=>{ try{ w.close(); }catch{} },4000); }catch{} }
        send(o.encrypted||JSON.stringify(o));
        await sleep(1000+Math.floor(Math.random()*2500));
        if(r.flM) send(r.flM);
        if(o.e) send(o.e);
      }
      if(r.fM) send(r.fM);
    }
    if(['mntd','s_mntd','mnad','s_mnad'].includes(r.conditions)){ lastOfferData=r; const ids=[...(r.mM||[]),...(r.coM||[])].map(o=>Number(o.id)).filter(id=>!pending.has(id)).sort((a,b)=>a-b); if(ids.length) await negotiate(lastOfferData,ids); }
    if(r.conditions==='monetization_done') uiStatus('work.ink: offer accepted, waiting for destination…');
  }
  await new Promise(res=>{ const id=setInterval(()=>{ if(state.finished){ clearInterval(id); res(); } },1000); setTimeout(()=>{ clearInterval(id); res(); },180000); });
}
async function evadeLinkvertise(){
  const p=location.pathname;
  if(p==='/'||p==='') return;
  const r=BpParams.get('r');
  if(r){ try{ const d=atob(r); if(/^https?:/.test(d)){ redirect(d); return; } }catch{} }
  let url=HREF, userAndHash='';
  if(url.includes('/dynamic')){ const rp=BpParams.get('r'); if(rp){ try{ userAndHash=decodeURIComponent(rp); }catch{ userAndHash=rp; } } url=url.replace(/[?&]o=sharing/g,''); }
  const delay=cfg.get('lvDelay');
  for(let i=delay;i>0&&!state.finished;i--){ uiStatus(`Linkvertise safety wait ${i}s…`); await sleep(1000); }
  uiStatus('Linkvertise: querying Evade backend…');
  let resp=null;
  for(let attempt=1;attempt<=2;attempt++){ try{ resp=await evPost(EV_LV,{URL:url,userAndHash},{},60000); break; }catch(e){ if(attempt===2){ uiStatus('Linkvertise backend failed'); return; } await sleep(2000); } }
  if(!resp||resp.error){ uiStatus('Linkvertise: '+(resp?.error||'empty response')); return; }
  if(resp.type==='url'&&typeof resp.resp==='string'&&/^https?:/.test(resp.resp)){
    state.finished=true;
    ready().then(()=>{
      const c=document.createElement('div');
      c.style.cssText='position:fixed;inset:0;background:#0a0a12;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;z-index:2147483647;font-family:Arial';
      c.innerHTML=`<h2>Linkvertise bypassed</h2><div id="mlb-exp" style="color:#ff8a80;margin:12px">Link expires in 9s</div><a id="mlb-open" href="${resp.resp}" rel="noopener" referrerpolicy="origin" style="padding:14px 28px;background:#5ac8b4;color:#061210;border-radius:12px;font-weight:700;text-decoration:none">Open Destination</a>`;
      document.body.appendChild(c);
      let used=false, t=9;
      const exp=c.querySelector('#mlb-exp');
      const iv=setInterval(()=>{ t--; exp.textContent=`Link expires in ${t}s`; if(t<=0){ clearInterval(iv); exp.textContent='Hash expired — refresh to retry'; used=true; } },1000);
      c.querySelector('#mlb-open').addEventListener('click',e=>{ e.preventDefault(); if(used) return; used=true; clearInterval(iv); if(cfg.get('openNewTab')) window.open(resp.resp,'_blank','noopener'); else location.href=resp.resp; },true);
    });
  } else if(resp.type==='paste'&&typeof resp.resp==='string'){ state.finished=true; try{ GM_setClipboard(resp.resp); }catch{} uiStatus('Paste content copied to clipboard ('+resp.resp.length+' chars)'); log('paste',resp.resp); }
  else uiStatus('Linkvertise: unrecognized response');
}
async function evadeRekonise(){
  await ready();
  const ng=document.getElementById('ng-state');
  if(!ng){ try{ const r=await evGet('https://api.rekonise.com/social-unlocks'+location.pathname); if(r?.url) redirect(r.url); }catch{} return; }
  try{
    const n=JSON.parse(ng.textContent); let slug='', token='';
    for(const k in n) for(const t in n[k]) if(t==='b') for(const l in n[k][t]){
      if(l==='actions'){ const acts=n[k][t][l]; for(const a in acts){ let val,type; for(const p in acts[a]){ if(p==='value') val=acts[a][p]; if(p==='type') type=acts[a][p]; } await evPost('https://api.rekonise.com/traffic/action-completed',{actionType:type,actionValue:val,slug},{},15000); } }
      if(l==='slug') slug=n[k][t][l];
      if(l==='unlock_token') token=n[k][t][l];
    }
    await sleep(5000);
    for(let i=0;i<10;i++){ const r=await evGet(`https://api.rekonise.com/social-unlocks/${slug}/unlock?token=${token}`); if(r?.url) return redirect(r.url); if(r?.snippet?.content){ GM_setClipboard(r.snippet.content); return uiStatus('Rekonise snippet copied'); } if(r?.file) return redirect(r.file); await sleep(1000); }
  }catch(e){ log('rekonise',e.message); }
}
async function evadeLockr(){
  await ready();
  const slug=location.pathname.split('/').filter(Boolean)[0]; if(!slug) return;
  const dom=HOST.endsWith('lockr.net')?'lockr.net':'lockr.so';
  const cap=localStorage.getItem('lockr:capClientId'), sess=sessionStorage.getItem('lockr:lockerSession:'+slug);
  uiStatus('lockr: fetching locker…');
  let view; try{ view=await evGet(`https://${dom}/api/v1/lockers/${slug}/view?lang=en-GB&cap_client_id=${cap}&session_id=${sess}`); }catch{ return; }
  const d=view?.data; if(!d) return;
  const {token,tasks,user_id,session_id,setup}=d;
  for(let i=0;i<tasks.length;i++){
    const t=tasks[i]; uiStatus(`lockr: task ${i+1}/${tasks.length}…`);
    await evPost(`https://${dom}/${slug}`,[{taskId:t.id,device:'DESKTOP',country:'GB',position:i+1,network:t.network,setup,session_id,cap_client_id:cap,pageId:slug,publisherId:user_id}],{},30000);
    const t0=Date.now(); let done=false;
    while(!done&&Date.now()-t0<90000&&!state.finished){ try{ const r=await evGet(`https://${dom}/api/v1/lockers/${slug}/task?token=${token}`); if(r?.data?.success===true) done=true; }catch{} if(!done) await sleep(5000); }
  }
  uiStatus('lockr: waiting for destination…');
  const t0=Date.now();
  while(Date.now()-t0<90000&&!state.finished){ try{ const r=await evGet(`https://${dom}/api/v1/lockers/${slug}/unlock?token=${token}`); if(r?.data?.target) return redirect(r.data.target); }catch{} await sleep(5000); }
}
async function evadeLootlabs(){
  if(location.pathname==='/'||location.pathname==='') return;
  const attr=k=>document.documentElement.getAttribute(k);
  inject("window.fetch=(function(o){return function(){var u=typeof arguments[0]==='string'?arguments[0]:(arguments[0]&&arguments[0].url);if(u&&u.indexOf('/tc')!==-1&&arguments[1]&&arguments[1].method==='POST'&&!window.__mlbTc){return new Promise(function(){});}return o.apply(this,arguments);};})(window.fetch);");
  await ready();
  const p=await new Promise(res=>{ let n=0; const id=setInterval(()=>{ inject("document.documentElement.setAttribute('data-ll-p',(typeof p!=='undefined'&&p&&p.TID)?JSON.stringify(p):'null');"); const v=attr('data-ll-p'); if((v&&v!=='null')||n++>100){ clearInterval(id); try{ res(JSON.parse(v)); }catch{ res(null); } } },100); });
  if(!p){ log('lootlabs: p never available'); return; }
  inject("document.documentElement.setAttribute('data-ll-botd',JSON.stringify(document.botd||null));document.documentElement.setAttribute('data-ll-botds',document.session||'');");
  await sleep(300);
  if(attr('data-ll-botds')) inject("navigator.sendBeacon('/verify',JSON.stringify({session:document.session}));");
  const minTime=(window.top!==window.self)?30:10;
  for(let i=minTime;i>0&&!state.finished;i--){ uiStatus(`LootLabs wait ${i}s…`); await sleep(1000); }
  let s; try{ const txt=await (await fetch('//'+p.CDN_DOMAIN+'/?tid='+p.TID+'&params_only=1')).text(); s=JSON.parse('['+txt.slice(1,-2)+']'); }catch{ return; }
  const tcUrl='https://'+s[29]+'/tc';
  const session=String(Math.floor(9*Math.random()+1)+Array(16).fill().map(()=>Math.floor(10*Math.random())).join('')+Math.floor(10*Math.random()));
  let cookieId=localStorage.getItem('ll_cookie_id'); if(!cookieId){ cookieId=String(Math.floor(9e8*Math.random())+1e8); localStorage.setItem('ll_cookie_id',cookieId); }
  let taboola=''; try{ const t=JSON.parse(localStorage.getItem('taboola_user_sync')); if(t?.expiry&&Date.now()<=t.expiry) taboola=t.value; }catch{}
  const payload={tid:p.TID,bl:[1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,42,43,44,45,46,47,48,49,50,51,52,53],session,max_tasks:1,design_id:135,cur_url:HREF,doc_ref:document.referrer,tier_id:p.TIER_ID,num_of_tasks:'1',is_loot:true,rkey:p.KEY,cookie_id:cookieId,offer:p.OFFER||'0',ver:'v1',test_unlocker_app:-1,allow_unlocker:true,show_unlocker:p.SHOW_UNLOCKER!==false,desktop_design:0,unlocker_only:0,additional_info:{},taboola_user_sync:taboola};
  const botd=attr('data-ll-botd'); if(botd&&botd!=='null') payload.botd=botd;
  const botds=attr('data-ll-botds'); if(botds) payload.botds=botds;
  const puid=BpParams.get('puid'); if(puid) payload.puid=puid;
  inject(`(async()=>{try{window.__mlbTc=true;const r=await fetch(${JSON.stringify(tcUrl)},{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',mode:'cors',redirect:'follow',body:${JSON.stringify(JSON.stringify(payload))}});document.documentElement.setAttribute('data-ll-tc-status',String(r.status));document.documentElement.setAttribute('data-ll-tc-response',await r.text());}catch(e){document.documentElement.setAttribute('data-ll-tc-status','error');}})();`);
  const tc=await new Promise(res=>{ const id=setInterval(()=>{ const st=attr('data-ll-tc-status'); if(st){ clearInterval(id); res({status:st,response:attr('data-ll-tc-response')}); } },100); setTimeout(()=>{ clearInterval(id); res(null); },30000); });
  const wipeReload=async msg=>{ try{ localStorage.clear(); }catch{} try{ sessionStorage.clear(); }catch{} document.cookie.split('; ').forEach(c=>{ const t=c.split('=')[0].trim(); document.cookie=t+'=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;'; document.cookie=t+'=;expires=Thu, 01 Jan 1970 00:00:00 UTC;path=/;domain=.'+location.hostname+';'; }); uiStatus(msg+', refreshing…'); await sleep(1500); location.reload(); };
  if(!tc||tc.status!=='200') return wipeReload('LootLabs request failed');
  let cats; try{ cats=JSON.parse(tc.response); }catch{ return wipeReload('LootLabs invalid response'); }
  if(!cats?.length) return wipeReload('LootLabs no tasks');
  cats.filter(c=>c.task_id!==41&&c.postback_url).forEach(c=>GM_xmlhttpRequest({method:'GET',url:c.postback_url,headers:{Referer:location.origin+'/',Origin:location.origin}}));
  cats=cats.filter(c=>c.task_id===41);
  if(!cats.length) return wipeReload('LootLabs required task unavailable');
  const urids=cats.map(c=>c.urid), taskIds=cats.map(c=>c.task_id);
  const C=Number(String(urids[0]).substr(-5))%3, E=s[9], tdHost=s[29];
  const M='https://'+C+'.'+E, P=cats[0].session_id||session;
  for(let i=0;i<cats.length;i++){
    const t=cats[i];
    inject(`navigator.sendBeacon(${JSON.stringify('https://enaightdecipie.com?event=task_clicked&session_id='+P+'&info='+(i+1))});`);
    inject(`navigator.sendBeacon(${JSON.stringify(M+'/st?uid='+t.urid+'&cat='+t.task_id)});`);
    if(t.task_id===41&&t.ad_url){ const box=document.createElement('div'); box.id='mlb-ll-ad'; box.style.cssText='position:fixed;top:20%;left:50%;transform:translateX(-50%);z-index:2147483646;width:500px;height:500px;max-width:90vw;max-height:70vh;background:#fff;border-radius:10px;overflow:hidden;'; const f=document.createElement('iframe'); f.src=t.ad_url; f.style.cssText='width:100%;height:100%;border:0;'; box.appendChild(f); document.body.appendChild(box); }
    if(t.auto_complete_seconds!==undefined) setTimeout(()=>inject(`navigator.sendBeacon(${JSON.stringify(M+'/p?uid='+t.urid)});`),t.auto_complete_seconds*1000);
  }
  const wsUrl='wss://'+C+'.'+E+'/c?uid='+urids.join(',')+'&cat='+taskIds.join(',')+'&key='+p.KEY+'&session_id='+P+'&is_loot=1&tid='+p.TID;
  inject(`(function(){var ws=new WebSocket(${JSON.stringify(wsUrl)});ws.onopen=function(){setTimeout(function(){ws.send('0');setInterval(function(){ws.send('0');},10000);},10000);};ws.onmessage=function(e){document.documentElement.setAttribute('data-ll-ws-msg',e.data);document.documentElement.dispatchEvent(new CustomEvent('ll-ws-msg'));};})();`);
  const xor=e=>{ const n=atob(e), key=n.substring(0,5), rest=n.substring(5); let out=''; for(let i=0;i<rest.length;i++) out+=String.fromCharCode(rest.charCodeAt(i)^key.charCodeAt(i%key.length)); return out; };
  const done=new Set(); let rMsg=null;
  document.documentElement.addEventListener('ll-ws-msg',()=>{
    const msg=attr('data-ll-ws-msg'); if(!msg) return;
    if(msg.includes('r:')){ rMsg=msg.replace('r:',''); if(done.size>=cats.length||(cats[0].test_choose===1&&done.size>=2)){ const u=xor(rMsg); if(/^https?:/.test(u)){ document.getElementById('mlb-ll-ad')?.remove(); evReveal(u); } } return; }
    if(msg==='Refresh Page') return location.reload();
    const parts=msg.split(',');
    if(parts.length>=2){
      const [urid,cat,ac]=parts; done.add(urid);
      document.getElementById('mlb-ll-ad')?.remove();
      try{ localStorage.setItem('t'+cat,JSON.stringify({value:1,expiry:null})); }catch{}
      inject(`fetch(${JSON.stringify('https://'+tdHost+'/td?ac='+(ac||'auto_complete')+'&urid='+urid+'&cat='+cat+'&tid='+p.TID)},{method:'GET',redirect:'follow',credentials:'include',mode:'cors'}).then(r=>r.text());`);
      if((done.size>=cats.length||(cats[0].test_choose===1&&done.size>=2))&&rMsg){ const u=xor(rMsg); if(/^https?:/.test(u)) evReveal(u); }
    }
  });
  await new Promise(res=>{ const id=setInterval(()=>{ if(state.finished){ clearInterval(id); res(); } },1000); setTimeout(()=>{ clearInterval(id); res(); },180000); });
}
function evadeSnipe(){
  if(!/red-square\.space|kys\.linkvertise\.lol|red-square-fallback\.luarmor\.lol/.test(HOST)) return;
  if(location.pathname==='/taskCompleted') return;
  const isTarget=t=>t&&t.tagName==='IFRAME'&&/z-index\s*:\s*2\s*;/i.test(t.getAttribute('style')||'');
  let target=null;
  const find=()=>{ for(const f of document.getElementsByTagName('iframe')) if(isTarget(f)){ target=f; return; } };
  ready().then(()=>setTimeout(find,5000));
  window.addEventListener('message',e=>{ const d=e?.data; if(!d||typeof d!=='object'||d.z54536d9ead!==true) return; if(!target||e.source!==target.contentWindow) return; const u=typeof d.url==='string'?d.url.trim():''; if(/^https?:\/\//.test(u)){ try{ window.top.location.href=u; }catch{ location.href=u; } } });
}

/* ============================ optional remote fallback ============================ */
function adbypass(){ state.finished=true; location.assign('https://adbypass.org/bypass?bypass='+encodeURIComponent(HREF)); }
function vipBypass(){ state.finished=true; location.assign('https://bypass.vip/userscript.html?url='+encodeURIComponent(HREF)+'&time=10&key='+cfg.get('vipKey')); }
function vipReturn(){
  const raw=BpParams.get('redirect');
  let target=/^https?:/.test(raw)?raw:null;
  if(!target){ try{ const d=decodeURIComponent(raw); if(/^https?:/.test(d)) target=d; }catch{} }
  ready().then(()=>{
    const c=document.createElement('div');
    c.style.cssText='position:fixed;inset:0;background:#121212;color:#e0e0e0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;z-index:2147483647;font-family:Arial;padding:40px;';
    const hash=target&&target.includes('hash=');
    c.innerHTML=`<h2 style="color:#fff">MEGA-LINK-BYPASSER · bypass.vip</h2><div id="cd" style="margin:16px;font-size:1.2em;${hash?'color:#ff4d4d;font-weight:bold':'display:none'}"></div><button id="go" style="padding:12px 24px;background:#1E88E5;color:#fff;border:0;border-radius:8px;font-size:1.1em;cursor:pointer">Next</button><p style="color:#888;margin-top:20px;word-break:break-all">${target?target.slice(0,120):'Invalid redirect URL.'}</p>`;
    document.body.appendChild(c);
    const btn=c.querySelector('#go'), cd=c.querySelector('#cd');
    if(!target){ btn.disabled=true; return; }
    if(hash){ let t=8; const id=setInterval(()=>{ cd.textContent=`CLICK WITHIN ${t}s BEFORE THE HASH EXPIRES`; t--; if(t<0){ clearInterval(id); cd.textContent='HASH EXPIRED. RETRYING…'; btn.disabled=true; setTimeout(()=>location.replace(HREF.split('?')[0]),3000); } },1000); }
    btn.onclick=()=>{ btn.disabled=true; location.assign(target); };
  });
}

/* ============================ heuristic tier ============================ */
function b64d(s){ if(!s) return null; s=String(s).replace(/-/g,'+').replace(/_/g,'/').replace(/\s/g,''); for(let p=0;p<4;p++){ try{ return atob(s+'='.repeat(p)); }catch{} } return null; }
function isExt(u){ try{ const x=new URL(u); return (x.protocol==='http:'||x.protocol==='https:')&&x.hostname!==HOST&&!x.hostname.endsWith('.'+HOST); }catch{ return false; } }
function decodeChain(v,depth=5){
  if(!v) return null;
  let cur=String(v); const seen=new Set();
  for(let i=0;i<=depth;i++){
    if(isExt(cur)) return cur;
    if(seen.has(cur)) break;
    seen.add(cur);
    let next=null;
    try{ const d=decodeURIComponent(cur); if(d!==cur){ if(isExt(d)) return d; next=d; } }catch{}
    const b=b64d(cur); if(b){ if(isExt(b)) return b; next=b; }
    if(!next) break;
    cur=next;
  }
  const r=Decrypter(cur); if(isExt(r)) return r;
  const rb=b64d(Decrypter(cur)); if(rb&&isExt(rb)) return rb;
  return null;
}
const PARAM_KEYS=['url','u','s','id','safe','code','r','go','link','redirect','anonym','target','data','q','urls','linkAlias','web','adlinkfly','safelink_redirect','cc','dest','destination','out','to','v','api','token'];
function tryParams(){
  for(const k of PARAM_KEYS){
    if(!BpParams.has(k)) continue;
    const v=BpParams.get(k);
    const d=decodeChain(v); if(d) return d;
    const j=(b64d(v)||v).match(/"(?:safelink|link|url)"\s*:\s*"(https?:[^"]+)"/);
    if(j){ const dj=decodeChain(j[1].replace(/\\\//g,'/')); if(dj) return dj; }
  }
  const h=location.hash;
  if(h&&h.length>8){ const d=decodeChain(h.replace(/^#!?/,'')); if(d) return d; }
  for(const [re,fn] of [[/\/goto\/([^/?#]+)/,m=>decodeChain(m[1])],[/\/out\/?\?([^#]+)/,m=>decodeChain(m[1])],[/\/t\/([^/?#]+)/,m=>decodeChain(m[1].replace(/\+P/g,''))],[/\/away\/([^/?#]+)/,m=>decodeChain(m[1])],[/\/s\.php\?i=([^&]+)/,m=>decodeChain(m[1])]]){
    const m=HREF.match(re); if(m){ const d=fn(m); if(d) return d; }
  }
  return null;
}
function scanB64(){
  try{
    const m=document.documentElement.innerHTML.match(/aHR0c[A-Za-z0-9+\/=_-]{10,}/);
    if(!m) return null;
    const d=b64d(m[0]);
    if(d&&isExt(d)) return d;
    if(d?.includes('url=')){ const p=decodeChain(d.split('url=')[1].split('&')[0]); if(p) return p; }
  }catch{}
  return null;
}
function heuristic(){
  const html=document.documentElement.innerHTML, text=(document.body?.innerText||'').toLowerCase();
  const checks=[
    ['encoded destination in URL/hash',20,!!tryParams()],
    ['known ad-gate DOM kit',15,!!bp('#link-view,a.get-link,#tp98,#wpsafe-link,#invisibleCaptchaShortlink,form#go-link,#monetiza,.skipButton,#yuidea,#pro-continue,button#cbt')],
    ['base64 destination blob',15,!!scanB64()||/safelink_redirect=|window\.open\(['"]https?:/.test(html)],
    ['countdown / skip wording',10,/(please wait|wait \d+|seconds?|skip (ad|link)|get link|continue to|your link is ready|generate link)/.test(text)],
    ['captcha gate',10,captchaPresent()&&/(verify|human|robot|captcha)/.test(text)],
    ['ad / anti-adblock markers',10,/adsbygoogle|popunder|adblock|anti[- ]?ad|disable[- ]?devtool/.test(html.toLowerCase())],
    ['short random slug',5,/^\/[A-Za-z0-9]{5,12}\/?$/.test(location.pathname)],
    ['meta refresh / timed redirect',10,!!bp('meta[http-equiv="refresh" i]')||/setTimeout\([^)]*location\.(href|replace|assign)/.test(html)],
    ['multiple redirect params',5,(HREF.match(/[?&](url|u|s|go|redirect|link)=/g)||[]).length>=2]
  ];
  const score=checks.reduce((s,c)=>s+(c[2]?c[1]:0),0);
  state.report={host:HOST,score,checks};
  return score;
}
async function genericEngine(){
  await ready();
  const p=tryParams(); if(p) return redirect(p);
  const b=scanB64(); if(b) return redirect(b);
  const mr=bp('meta[http-equiv="refresh" i]');
  if(mr){ const m=(mr.content||'').match(/url=(.+)/i); if(m&&isExt(m[1].replace(/['"]/g,''))) return redirect(m[1].replace(/['"]/g,'')); }
  let clicks=0; const deadline=Date.now()+25000;
  while(Date.now()<deadline&&!state.finished&&clicks<6){
    if(captchaPresent()&&!captchaSolved()){ uiStatus('waiting for captcha…'); await sleep(1500); continue; }
    const btn=[...document.querySelectorAll('button,a.btn,input[type="submit"]')].find(e=>e.offsetParent&&!e.disabled&&/get link|continue|skip|next|proceed/i.test(e.innerText||e.value||'')&&!/ad|sponsor|download now/i.test(e.innerText||''));
    if(btn){ clicks++; try{ btn.click(); }catch{} }
    const a=[...document.querySelectorAll('a[href]')].find(e=>e.offsetParent&&isExt(e.href)&&/get.?link|destination|continue/i.test((e.innerText||'')+(e.className||'')));
    if(a) return redirect(a.href);
    await sleep(1500);
  }
}

/* ============================ orchestrator ============================ */
const EVADE_MAP=[
  {re:/(^|\.)work\.ink$/i,name:'work.ink (Evade relay)',run:evadeWorkink,primary:true,applicable:workinkIsLinkPage},
  {re:/linkvertise\.com|link-center\.net|link-to\.net|linkvertise\.net|link-target\.net|link-hub\.net|direct-link\.net/i,name:'Linkvertise (Evade)',run:evadeLinkvertise,primary:true,applicable:()=>location.pathname!=='/'&&location.pathname!==''},
  {re:/loot-?link|lootlinks|lootdest|links\.lootlabs\.gg|lootlabs\.com|links-loot|linksloot|ultra-links\.net|lootboost\.net|fast-links\.org|loot-reward\.com|loot-labs\.com/i,name:'LootLabs (local)',run:evadeLootlabs},
  {re:/lockr\.(so|net)$/i,name:'lockr (local)',run:evadeLockr},
  {re:/rekonise\.com$/i,name:'Rekonise (local)',run:evadeRekonise},
];
const VIP_RE=/mega-guy\.com|loot-?link|lootlinks|lootdest|lootlabs|links-loot|linksloot|best-links\.org|direct-links?\.(net|org)|link-target\.(net|org)|link-hub\.net|drlinker\.com|megalnk\.com|linkvertise\.com|link-center\.net|adfoc\.us|boost\.ink|cuty\.io|cety\.app|mboost\.me|bst\.gg|booo\.st|mendationforc\.info|paster\.(so|gg)|rekonise\.com|social-unlock\.com|socialwolvez\.com|sub2get\.com|sub2unlock|sub4unlock|subfinal\.com|unlocknow\.net|v\.gd|ytsubme\.com|esohasl\.net|rbscripts\.net|megavip\.store|vip-linknetwork\.com|loot-labs\.com/i;
const ADB_RE=/^(bit\.ly|tinyurl\.com|is\.gd|v\.gd|rebrand\.ly|shorte\.st|sub1s\.com|tinylink\.onl|link2unlock\.com|app\.link2unlock\.com|linkunlocker\.com|lockr\.to|bstlar\.com|empebau\.eu|pastelink\.net|rentry\.(co|xyz)|justpaste\.it|controlc\.com|privatebin\.[a-z.]+|pastebin\.com|gist\.github\.com|telegra\.ph|anotepad\.com)$/i;
async function boot(){
  if(BpParams.has('redirect')&&(document.referrer.includes('bypass.vip')||/userscript\.html/.test(HREF))){ vipReturn(); return; }
  adbResult();
  evadeSnipe();

  // pending own-account login carried over from another tab
  if(HOST==='work.ink' && cfg.get('pendingWorkinkLogin')){
    cfg.set('pendingWorkinkLogin', false);
    state.tier=2; state.engine='work.ink (own account login)';
    await workinkOwnLogin();
    return;
  }

  if(TOP){ megaEnlace(); rinku(); pasterSo(); profitsfly(); soractrl(); acortalink(); bstlar(); konfBlock(); bassExtra(); }

  const ev=EVADE_MAP.find(e=>e.re.test(HOST));
  if(ev&&ev.primary){
    if(ev.applicable && !ev.applicable()) return;   // homepage / token / destination pages: do nothing
    state.tier=2; state.engine=ev.name; uiStatus(ev.name+'…');
    await ev.run();
    if(!state.finished&&REMOTE()) adbypass();
    else if(!state.finished) uiStatus('Evade exhausted. Click "remote" for a resolver.');
    return;
  }

  if(TOP){ bassEarly(); ready().then(()=>bassDom()); }

  if(ev){
    await sleep(6000);
    if(!state.finished){ state.tier=2; state.engine=ev.name; uiStatus(ev.name+'…'); await ev.run(); }
    if(!state.finished&&REMOTE()) adbypass();
    else if(!state.finished) uiStatus('Local engines exhausted. Click "remote" for a resolver.');
    return;
  }
  if(state.tier===1){
    await sleep(45000);
    if(!state.finished&&REMOTE()){ VIP_RE.test(HOST)?vipBypass():adbypass(); }
    else if(!state.finished) uiStatus('BASS exhausted. Click "remote" for a resolver.');
    return;
  }
  if(REMOTE()&&(VIP_RE.test(HOST)||ADB_RE.test(HOST))){ state.tier=3; VIP_RE.test(HOST)?vipBypass():adbypass(); return; }

  if(!cfg.get('heuristics')) return;
  if(/\/(login|signin|signup|account|checkout|cart|password)/i.test(location.pathname)) return;
  await ready(); await sleep(1500);
  if(state.finished) return;
  const score=heuristic();
  if(score>75){ state.tier=4; uiStatus(`Unlisted ad-link detected (score ${score}/100). Bypassing locally…`); await genericEngine(); if(!state.finished) uiStatus('Local bypass failed. Click "remote" to try a resolver.'); }
  else uiRoot?.remove();
}

/* ============================ menu ============================ */
GM_registerMenuCommand('MLB: Detection report',()=>{ console.table(state.report?state.report.checks.map(c=>({check:c[0],weight:c[1],passed:c[2]})):[{note:'listed site or heuristics off'}]); alert(`mega-link-bypasser v${VERSION}\nHost: ${HOST}\nTier: ${state.tier||'n/a'}\nEngine: ${state.engine||'n/a'}\nHeuristic: ${state.report?state.report.score+'/100':'n/a'}\nRemote fallback: ${REMOTE()?'ON':'OFF'}\nwork.ink session: ${(()=>{try{return localStorage.getItem('customerToken')?'present':'none';}catch{return 'n/a';}})()}`); });
GM_registerMenuCommand('MLB: Log into work.ink (own account)',()=>{ workinkOwnLogin(); });
GM_registerMenuCommand('MLB: Clear work.ink session',()=>{ try{ localStorage.removeItem('customerToken'); }catch{} try{ document.cookie='wpsession=; expires=Thu, 01 Jan 1970 00:00:00 UTC; path=/;'; }catch{} alert('work.ink session cleared.'); });
GM_registerMenuCommand('MLB: Toggle remote fallback (default OFF)',()=>{ const v=!REMOTE(); cfg.set('remoteFallback',v); alert('Remote fallback: '+(v?'ON':'OFF')); });
GM_registerMenuCommand('MLB: Toggle heuristic engine',()=>{ const v=!cfg.get('heuristics'); cfg.set('heuristics',v); alert('Heuristics: '+(v?'ON':'OFF')); });
GM_registerMenuCommand('MLB: Toggle AutoDL (file hosts)',()=>{ const v=!cfg.get('AutoDL'); cfg.set('AutoDL',v); alert('AutoDL: '+(v?'ON':'OFF')); });
GM_registerMenuCommand('MLB: Force remote (adbypass) now',()=>{ state.finished=false; adbypass(); });
GM_registerMenuCommand('MLB: Force remote (bypass.vip) now',()=>{ state.finished=false; vipBypass(); });
GM_registerMenuCommand('MLB: Set bypass.vip key',()=>{ const k=prompt('bypass.vip key:',cfg.get('vipKey')); if(k!==null) cfg.set('vipKey',k.trim()); });
GM_registerMenuCommand('MLB: Set Evade premium key (optional)',()=>{ const k=prompt('skipped.lol premium key (optional):',cfg.get('premiumKey')); if(k!==null) cfg.set('premiumKey',k.trim()); });
GM_registerMenuCommand('MLB: Linkvertise safety delay (s)',()=>{ const s=prompt('Seconds before Linkvertise bypass (key systems need ~30):',String(cfg.get('lvDelay'))); if(s!==null&&!isNaN(+s)) cfg.set('lvDelay',Math.max(0,Math.min(90,+s))); });
GM_registerMenuCommand('MLB: Check for updates',()=>GM_openInTab('https://raw.githubusercontent.com/ffdsafaaidkasdas-star/mega-link-bypasser/main/mega-link-bypasser.js',{active:true}));

boot();
})();
