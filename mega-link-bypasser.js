// ==UserScript==
// @name         mega-link-bypasser
// @namespace    https://github.com/ffdsafaaidkasdas-star/mega-link-bypasser
// @version      0.2
// @description  Local-first ad-link bypasser. BASS engine primary; local work.ink/Linkvertise/LootLabs/lockr/rekonise engines; optional remote fallback.
// @author       ffdsafaaidkasdas-star
// @license      Unlicense
// @homepageURL  https://github.com/ffdsafaaidkasdas-star/mega-link-bypasser
// @match        *://*/*
// @exclude      /^(https?:\/\/)([^/]+\.)?(cloudflare|github|gitlab|aliyun|reddit|bing|yahoo|microsoft|apple|whatsapp|amazon|ebay|paypal|stripe|wise|discord|spotify|netflix|chatgpt|openai|deepseek|grok|linkedin|twitter|x|pinterest|facebook|instagram|tiktok|youtube|twitch|wikipedia|greasyfork|openuserjs|codeberg|stackoverflow|bankofamerica|hsbc|citigroup|binance|proton)\.(com|org|net|me|ai|co|tv)\//
// @exclude      /^https?:\/\/([^/]+\.)?(edu|gov)(\.[a-z]{2})?\//
// @exclude      /^https?:\/\/(accounts|studio|mail|drive|docs)\.google\.com\//
// @run-at       document-start
// @noframes
// @grant        GM_xmlhttpRequest
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_registerMenuCommand
// @grant        GM_openInTab
// @grant        GM_setClipboard
// @grant        unsafeWindow
// @connect      publisher.linkvertise.com
// @connect      api.rekonise.com
// @connect      lockr.so
// @connect      lockr.net
// @connect      bstlar.com
// @connect      self
// @connect      *
// @downloadURL  https://raw.githubusercontent.com/ffdsafaaidkasdas-star/mega-link-bypasser/main/mega-link-bypasser.js
// @updateURL    https://raw.githubusercontent.com/ffdsafaaidkasdas-star/mega-link-bypasser/main/mega-link-bypasser.js
// ==/UserScript==

(() => {
'use strict';
const VERSION = '0.2';
const W = (typeof unsafeWindow !== 'undefined') ? unsafeWindow : window;
const HOST = location.hostname.toLowerCase().replace(/^www\./, '');
const HREF = location.href;
const BpParams = new URLSearchParams(location.search);
const state = { finished: false, tier: 0, engine: '', report: null };
const cfgGet = (k, d) => { try { return GM_getValue(k, d); } catch { return d; } };
const cfgSet = (k, v) => { try { GM_setValue(k, v); } catch {} };
const log = (...m) => console.log('[MLB]', ...m);
const sleep = ms => new Promise(r => setTimeout(r, ms));
const REMOTE = () => cfgGet('remoteFallback', false);

/* ===================== BASS helper layer (ported) ===================== */
function CloudPS(checkFrames = false, captchaSite = false, checkFlare = true) {
  if (checkFrames && window.self !== window.top) return true;
  if (checkFlare && document.title === 'Just a moment...') return true;
  if (captchaSite && /\.(google|recaptcha\.net|hcaptcha|cloudflare)\./.test(location.host)) return true;
  return false;
}
function bp(query, all = false) {
  let base = query, text = null, child = null, useInner = false;
  const c = query.match(/:contains\("([^"]+)"\)$/), i = query.match(/:innerText\("([^"]+)"\)$/), h = query.match(/:has\(([^)]+)\)$/);
  if (c) { base = query.replace(/:contains\("[^"]+"\)$/, ''); text = c[1]; }
  else if (i) { base = query.replace(/:innerText\("[^"]+"\)$/, ''); text = i[1]; useInner = true; }
  else if (h) { base = query.replace(/:has\([^)]+\)$/, ''); child = h[1]; }
  let els; try { els = document.querySelectorAll(base); } catch { return all ? [] : null; }
  if (!text && !child) return all ? els : document.querySelector(base);
  let f = [...els];
  if (child) f = f.filter(el => el.querySelector(child));
  if (text) f = f.filter(el => ((useInner ? el.innerText : el.textContent) || '').trim().toLowerCase().includes(text.toLowerCase()));
  return all ? f : (f[0] || null);
}
const elementExists = q => bp(q) !== null;
const visible = el => !!el && !!(el.offsetWidth || el.offsetHeight || el.getClientRects().length) && getComputedStyle(el).visibility !== 'hidden';
const ready = () => new Promise(res => { if (document.readyState !== 'loading') res(); else document.addEventListener('DOMContentLoaded', () => res(), { once: true }); });
function isExt(u) { try { const x = new URL(u); return (x.protocol === 'http:' || x.protocol === 'https:') && x.hostname !== HOST && !x.hostname.endsWith('.' + HOST); } catch { return false; } }
function redirect(url) { if (!url || state.finished) return; if (!/^https?:\/\//i.test(url)) return; state.finished = true; uiStatus('Redirecting: ' + url.slice(0, 90)); setTimeout(() => location.assign(url), 120); }
function DecodeBase64(s, times = 1) { let d = s; for (let i = 0; i < times; i++) d = atob(d); return d; }
function b64d(s) { if (!s) return null; s = String(s).replace(/-/g, '+').replace(/_/g, '/').replace(/\s/g, ''); for (let p = 0; p < 4; p++) { try { return atob(s + '='.repeat(p)); } catch {} } return null; }
const Decrypter = (s, shift = 13) => s.replace(/[a-z]/gi, c => { const b = c <= 'Z' ? 90 : 122; const n = c.charCodeAt(0) + shift; return String.fromCharCode(n <= b ? n : n - 26); });
function strBetween(s, front, back, trim = false) {
  if (typeof s !== 'string' || !s.includes(front) || !s.includes(back)) return '';
  const start = s.indexOf(front) + front.length, end = s.indexOf(back, start);
  if (start >= end) return '';
  let r = s.slice(start, end); r = trim ? r.replace(/\s/g, '') : r.trim();
  return r.replace(/['"]/g, '');
}
function elementReady(selector) {
  return new Promise(resolve => {
    const el = bp(selector); if (el) return resolve(el);
    const obs = new MutationObserver(() => { const e = bp(selector); if (e) { obs.disconnect(); resolve(e); } });
    obs.observe(document.documentElement, { childList: true, subtree: true });
  });
}
function waitForElm(query, callback, maxWait = 15, initialDelay = 0) {
  ready().then(() => {
    const start = Date.now(), maxMs = maxWait * 1000 + initialDelay * 1000;
    const check = () => { if (elementExists(query)) { callback(bp(query)); return true; } return false; };
    if (check()) return;
    const obs = new MutationObserver(() => { if (check() || Date.now() - start >= maxMs) obs.disconnect(); });
    obs.observe(document.body, { childList: true, subtree: true });
    setTimeout(() => obs.disconnect(), maxMs);
  });
}
function ReadytoClick(selector, sleepTime = 0) {
  const sels = selector.split(', ');
  if (sels.length > 1) return sels.forEach(s => ReadytoClick(s, sleepTime));
  const fire = () => {
    ['mousemove', 'touchstart'].forEach(ev => document.dispatchEvent(new Event(ev, { bubbles: true })));
    elementReady(selector).then(el => {
      el.removeAttribute('disabled'); el.removeAttribute('target');
      ['mouseover', 'mousedown', 'mouseup', 'click'].forEach(ev => el.dispatchEvent(new MouseEvent(ev, { bubbles: true, cancelable: true })));
    });
  };
  sleepTime > 0 ? sleep(sleepTime * 1000).then(fire) : fire();
}
function DoIfExists(query, actionOrTime = 'click', timeInSec = 1, funcName = 'setTimeout') {
  let action = 'click', time = 1, tf = 'setTimeout';
  if (typeof actionOrTime === 'number') { time = actionOrTime; tf = typeof timeInSec === 'string' ? timeInSec : 'setTimeout'; }
  else if (typeof actionOrTime === 'string') { action = actionOrTime; time = typeof timeInSec === 'number' ? timeInSec : 1; tf = typeof funcName === 'string' ? funcName : 'setTimeout'; }
  let el;
  if (query === 'mdn' || query === 'Allin1') {
    el = [...document.forms].find(f => query === 'mdn' ? f.innerHTML.includes('Step') : !/bypass\.html|adblock\.html/.test(f.action));
  } else el = bp(query);
  if (!el || typeof el[action] !== 'function') return;
  const run = () => { try { el[action](); } catch (e) { log('DoIfExists', e.message); } };
  if (tf === 'setInterval') { const id = setInterval(() => { if (elementExists(query)) run(); else clearInterval(id); }, time * 1000); }
  else setTimeout(run, time * 1000);
}
function CaptchaDone(callback, gap = 1000) {
  const id = setInterval(() => {
    try {
      if (elementExists('.iconcaptcha-modal__body-checkmark')) { clearInterval(id); callback(); return; }
      if (elementExists("iframe[src^='https://newassets.hcaptcha.com']") && W.hcaptcha?.getResponse?.().length) { clearInterval(id); callback(); return; }
      if (elementExists("input[name='cf-turnstile-response']") && W.turnstile?.getResponse?.().length) { clearInterval(id); callback(); return; }
      if (elementExists("iframe[title='reCAPTCHA']") && W.grecaptcha?.getResponse?.().length) { clearInterval(id); callback(); return; }
    } catch {}
  }, gap);
}
function captchaPresent() { return !!bp('.g-recaptcha, .h-captcha, .cf-turnstile, #captchaShortlink, #invisibleCaptchaShortlink, .iconcaptcha-modal'); }
function captchaSolved() {
  try {
    if (bp('.iconcaptcha-modal__body-checkmark')) return true;
    let need = false, ok = true;
    if (bp('.g-recaptcha, iframe[title="reCAPTCHA"]')) { need = true; ok = ok && !!W.grecaptcha?.getResponse?.().length; }
    if (bp('.h-captcha, iframe[src*="hcaptcha.com"]')) { need = true; ok = ok && !!W.hcaptcha?.getResponse?.().length; }
    if (bp('.cf-turnstile, input[name="cf-turnstile-response"]')) { need = true; ok = ok && !!W.turnstile?.getResponse?.().length; }
    return need ? ok : true;
  } catch { return false; }
}
function CheckVisibility(selector, op, textCond, callback, onVisible = true) {
  const id = setInterval(() => {
    const el = bp(selector), vis = visible(el);
    if (typeof op === 'function') { if ((onVisible && vis) || (!onVisible && !vis)) { clearInterval(id); op(); } return; }
    if (op === '&&' || op === '||') {
      let txt = true;
      if (textCond) { const m = textCond.match(/bp\('([^']+)'\)\.innerText\s*(==|!=)\s*'([^']*)'/); if (m) { const t = (bp(m[1])?.innerText || '').trim(); txt = m[2] === '==' ? t.includes(m[3]) : !t.includes(m[3]); } }
      if ((op === '&&' && vis && txt) || (op === '||' && (vis || txt))) { clearInterval(id); callback(); }
    }
  }, 1000);
}
function Listener(cb) {
  const open = XMLHttpRequest.prototype.open;
  XMLHttpRequest.prototype.open = function (m, u) { this.addEventListener('load', () => { this.method = m; this.url = u; try { cb(this); } catch {} }); return open.apply(this, arguments); };
}
function hookFetch(path, cb) {
  const orig = W.fetch;
  W.fetch = async function (...a) { const r = await orig.apply(this, a); try { const u = a[0] instanceof Request ? a[0].url : String(a[0]); if (u.includes(path)) r.clone().json().then(cb).catch(() => {}); } catch {} return r; };
}
function gmReq(method, url, data, headers = {}, timeout = 30000) {
  return new Promise((res, rej) => GM_xmlhttpRequest({
    method, url, timeout, headers: { 'Content-Type': 'application/json', ...headers },
    data: data ? (typeof data === 'string' ? data : JSON.stringify(data)) : undefined,
    onload: r => { try { res(JSON.parse(r.responseText)); } catch { res(r.responseText); } },
    onerror: rej, ontimeout: () => rej(new Error('timeout'))
  }));
}
function RSCookie(action, name, value = null, days = null) {
  if (action === 'set') { const d = new Date(); d.setTime(d.getTime() + days * 864e5); document.cookie = `${name}=${value}${days ? '; expires=' + d.toUTCString() : ''}; path=/`; }
  else { const m = document.cookie.match(new RegExp('(^| )' + name + '=([^;]+)')); return m ? m[2] : ''; }
}
function NoFocus() {
  try {
    W.mouseleave = true; W.onmouseover = true; W.document.hasFocus = () => true;
    ['webkitVisibilityState', 'visibilityState'].forEach(p => { if (!Object.getOwnPropertyDescriptor(document, p)?.get) Object.defineProperty(document, p, { get: () => 'visible', configurable: true }); });
    if (!Object.getOwnPropertyDescriptor(document, 'hidden')?.get) Object.defineProperty(document, 'hidden', { get: () => false, configurable: true });
    const o = { capture: true, passive: true };
    W.addEventListener('focus', e => e.stopImmediatePropagation(), o);
    W.addEventListener('blur', e => e.stopImmediatePropagation(), o);
  } catch {}
}
function BoostTimers(target = 50) {
  try {
    const wrap = orig => (fn, delay, ...a) => orig(fn, (typeof delay === 'number' && delay >= target) ? 50 : delay, ...a);
    W.setTimeout = wrap(W.setTimeout); W.setInterval = wrap(W.setInterval);
  } catch {}
}
function TrustMe() {
  const orig = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (type, listener, options) {
    if (type === 'message' || typeof listener !== 'function') return orig.call(this, type, listener, options);
    const wrapped = function (event) {
      try { const clone = new Proxy(event, { get: (t, p) => p === 'isTrusted' ? true : Reflect.get(t, p) }); return listener.call(this, clone); }
      catch { return listener.call(this, event); }
    };
    return orig.call(this, type, wrapped, options);
  };
}
function SameTab() {
  try { Object.defineProperty(W, 'open', { value: u => { if (u) location.href = u; return null; }, writable: false, configurable: false }); } catch {}
  document.addEventListener('click', e => { const a = e.target.closest('a[target="_blank"]'); if (a?.href) { e.preventDefault(); location.href = a.href; } }, true);
}
function noAdb(pattern) {
  const re = new RegExp(pattern);
  const strip = root => root.querySelectorAll('script, iframe').forEach(el => { if (re.test(el.src || el.textContent || '')) el.remove(); });
  new MutationObserver(ms => ms.forEach(m => m.addedNodes.forEach(n => { if (n.tagName === 'SCRIPT' || n.tagName === 'IFRAME') { if (re.test(n.src || n.textContent || '')) n.remove(); } }))).observe(document, { childList: true, subtree: true });
  ready().then(() => strip(document));
}
function removeAttr(sel, attrs) { ready().then(() => bp(sel, true).forEach(el => [].concat(attrs).forEach(a => el.removeAttribute(a)))); }
function popupsToRedirects() { W.open = u => { if (u) location.href = u; return W; }; }

/* ===================== BASS router (ported) ===================== */
function extractFlexibleUrl(dataString) {
  const parts = HREF.split('&url=');
  if (parts.length < 2) return null;
  let take = 1; const m = dataString.match(/url\+(\d+)/); if (m) take = parseInt(m[1]);
  if (take > parts.length - 1) take = parts.length - 1;
  let out = take === 1 ? parts[parts.length - 1] : parts.slice(parts.length - take).join('&url=');
  try { out = decodeURIComponent(out); } catch {}
  return out;
}
function BP(match, exclude, data, url = '', blog = false, all = false) {
  if (CloudPS()) return;
  if (typeof exclude === 'function') { data = exclude; exclude = null; url = ''; all = false; }
  if (!new RegExp(match).test(location.host)) return;
  if (exclude && new RegExp(exclude).test(location.host)) return;
  state.tier = 1;
  if (typeof data === 'function') { try { data(); } catch (e) { log('BP fn', e.message); } return; }
  if (typeof data === 'string') {
    const params = data.split(',');
    if (params.every(p => BpParams.has(p.replace(/\+[0-9]+/, '')))) {
      const use = params[0].replace(/\+[0-9]+/, '');
      let value = all ? BpParams.getAll(use).find(u => new RegExp(match).test(u)) : BpParams.get(use);
      if (!value || value.includes('st?')) value = extractFlexibleUrl(params[0]);
      if (value) redirect(url + value);
    } else { const v = extractFlexibleUrl(data); if (v) redirect(url + v); }
    return;
  }
  let obj = Array.isArray(data) ? { '/': data } : data;
  if (!obj || !(location.pathname in obj)) return;
  const [key, value] = obj[location.pathname];
  let final = '';
  if (typeof key === 'object' && key.test(location.search)) final = value + RegExp.$1;
  else if (BpParams.has(key)) final = value + BpParams.get(key);
  else final = extractFlexibleUrl('url');
  if (final) redirect(url + final);
}

/* ===================== status UI ===================== */
let uiRoot = null, uiText = null;
function ui() {
  if (uiRoot?.isConnected) return uiRoot;
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;bottom:14px;right:14px;z-index:2147483647;';
  const sh = host.attachShadow({ mode: 'open' });
  sh.innerHTML = `<style>.pill{font:12px/1.5 monospace;background:#101418;color:#9fe8d8;border:1px solid #2a343c;border-radius:10px;padding:8px 12px;max-width:360px;box-shadow:0 6px 24px rgba(0,0,0,.5)}.row{display:flex;gap:8px;align-items:center;justify-content:space-between}b{color:#fff}button{background:#22303a;color:#cfe;border:0;border-radius:6px;padding:2px 8px;cursor:pointer;font:11px monospace;margin-left:4px}#t{word-break:break-all;margin-top:4px;display:block;color:#8aa}</style><div class="pill"><div class="row"><b>mega-link-bypasser v${VERSION}</b><span><button id="r">remote</button><button id="x">stop</button></span></div><span id="t"></span></div>`;
  (document.body || document.documentElement).appendChild(host);
  sh.getElementById('x').onclick = () => { state.finished = true; host.remove(); };
  sh.getElementById('r').onclick = () => { state.finished = false; adbypass(); };
  uiText = sh.getElementById('t'); uiRoot = host; return host;
}
function uiStatus(t) { try { ui(); uiText.textContent = t; } catch {} }

/* ===================== TIER 1: BASS site registrations ===================== */
function registerBass() {
  // --- param / simple redirects ---
  BP('gocmod.com', null, 'urls'); BP('api.gplinks.com', null, 'url'); BP('rfaucet.com', null, 'linkAlias');
  BP('maloma3arbi.blogspot.com', null, 'link'); BP('financenuz.com', null, 'url', 'https://financenuz.com/?web=');
  BP(/coinilium.net/, () => { if (BpParams.has('id')) redirect(atob(BpParams.get('id'))); });
  BP('(inshort|youlinks|adrinolinks).in|(linkcents|nitro-link).com|clk.sh', null, 'url+2');
  BP('thepragatishilclasses.com', null, 'url', 'https://thepragatishilclasses.com/?adlinkfly=');
  BP(/blog.klublog.com/, () => { if (BpParams.has('safe')) redirect(atob(BpParams.get('safe'))); });
  BP(/t.me/, () => { if (BpParams.has('url')) redirect(decodeURIComponent(BpParams.get('url'))); });
  BP(/dutchycorp.space/, () => { if (BpParams.has('code')) redirect(BpParams.getAll('code') + '?verif=0'); });
  BP(/vk.com/, () => { if (BpParams.has('to') && HREF.includes('/away.php')) redirect(decodeURIComponent(BpParams.get('to'))); });
  BP(/shortfaster.net/, () => localStorage.setItem('lastRedirectTime_site1', String(Date.now() - 12e4)));
  BP(/(g34new|dlgamingvn|v34down|phimsubmoi|almontsf).com|(nashib|timbertales).xyz/, () => waitForElm('#wpsafegenerate > #wpsafe-link > a[href]', a => redirect(a.href)));
  BP(/earnbee.xyz|zippynest.online|getunic.info/, () => localStorage.setItem('earnbee_visit_data', JSON.stringify({ firstUrl: HREF, timestamp: Date.now() - 18e4 })));
  BP(/triggeredplay.com/, () => { if (HREF.includes('#')) { const u = new URLSearchParams(location.hash.slice(1)).get('url'); if (u) redirect(DecodeBase64(u)); } });
  BP(/ouo.io/, () => { if (BpParams.has('s')) redirect(HREF.includes('link.nevcoins.club') ? 'https://' + BpParams.getAll('s') : BpParams.getAll('s')); });
  BP(/linkbox.to/, () => Listener(o => { if (o.url.includes('api/file/detail?itemId')) { try { redirect(JSON.parse(o.responseText).data.itemInfo.url); } catch {} } }));
  BP(/the2.link/, () => DoIfExists('#get-link-btn', 3)); BP(/keeplinks.org/, () => DoIfExists('#btnchange', 2));
  BP(/forex-22.com/, () => DoIfExists('#continuebutton', 3)); BP(/1shortlink.com/, () => DoIfExists('#redirect-link', 3));
  BP(/1ink.cc|cuturl.cc/, () => DoIfExists('#countingbtn', 1)); BP(/1short.io/, () => DoIfExists('#countDownForm', 'submit', 7));
  BP(/disheye.com/, () => DoIfExists('#redirectForm', 'submit', 3)); BP(/aysodamag.com/, () => DoIfExists('#link1s-form', 'submit', 3));
  BP(/cryptonewssite.rf.gd/, () => DoIfExists('#dynamic-button a', 2)); BP(/1bitspace.com/, () => DoIfExists('.button-element-verification', 3));
  BP(/cshort.org/, () => DoIfExists('.timer.redirect', 3, 'setInterval')); BP(/revlink.pro/, () => DoIfExists('#main-content-wrapper > button', 2));
  BP(/panyhealth.com/, () => DoIfExists("form[method='get']", 'submit', 3)); BP(/minhapostagem.top/, () => ReadytoClick('#alf_continue.alf_button', 3));
  BP(/playpaste.com/, () => CaptchaDone(() => DoIfExists('button.btn')));
  BP(/sfl.gl/, () => { if (BpParams.has('u')) redirect(atob(BpParams.get('u'))); DoIfExists('button:innerText("OPEN LINK")', 2); });
  BP(/lanza.me/, () => waitForElm('a#botonGo', a => redirect(a.href)));
  BP(/jioupload.icu/, () => CaptchaDone(() => DoIfExists('#continueBtn')));
  BP(/lolinez.com/, () => waitForElm('p#url a', a => redirect(a.href)));
  BP(/(fc-lc|thotpacks).xyz/, () => DoIfExists('#invisibleCaptchaShortlink', 3));
  BP(/offerwall.me|ewall.biz/, () => CaptchaDone(() => DoIfExists('#submitBtn')));
  BP(/shortlinks2btc.somee.com/, () => CaptchaDone(() => DoIfExists('#btLogin')));
  BP(/kisalt.digital/, () => { if (BpParams.has('u')) redirect(atob(BpParams.get('u'))); });
  BP(/linksly.co/, () => waitForElm('div.col-md-12 a', a => redirect(a.href)));
  BP(/surl.li|surl.gd/, () => waitForElm('#redirect-button', a => redirect(a.href)));
  BP(/dogefury.com|thanks.tinygo.co/, () => DoIfExists('#form-continue', 'submit', 2));
  BP(/lksfy.com/, () => CaptchaDone(() => DoIfExists('.get-link.btn-primary.btn', 1)));
  BP(/almontsf.com/, () => { ReadytoClick('#nextBtn', 2); ReadytoClick('a.btn-moobiedat', 3); });
  BP(/rotizer.net/, () => CaptchaDone(() => DoIfExists('button:innerText("Confirm")')));
  BP(/(blogsward|coinjest).com|coinsimulator.(io|online)/, () => waitForElm('#continueBtn', b => b.click()));
  BP(/render-state.to/, () => { SameTab(); if (BpParams.has('link')) W.goToLink?.(); });
  BP(/linkforearn.com/, () => waitForElm('#shortLinkSection a', a => redirect(a.href)));
  BP(/downfile.site/, () => { DoIfExists('button.h-captcha', 2); DoIfExists('#megaurl-submit', 3); });
  BP(/enlacito.com/, () => setTimeout(() => redirect(W.DYykkzwP), 2000));
  BP(/adtival.network/, () => { if (BpParams.has('shortid')) redirect(atob(BpParams.get('shortid'))); });
  BP(/imagereviser.com/, () => CheckVisibility('.tick.wgicon', () => DoIfExists('.bottom_btn')));
  BP(/amanguides.com/, () => waitForElm('#wpsafe-link > .bt-success', a => redirect(a.href)));
  BP(/stockmarg.com/, () => { DoIfExists('#codexa', 'submit', 3); DoIfExists('#open-continue-btn', 4); });
  BP(/michaelemad.com|7misr4day.com/, () => waitForElm('a.s-btn-f', a => redirect(a.href)));
  BP(/(dramaticqueen|emubliss).com/, () => { DoIfExists('#notarobot.button', 3); DoIfExists('#btn7', 4); });
  BP(/(grtjobs|jksb).in/, () => CheckVisibility('.step', () => W.handleContinueClick?.()));
  BP(/tii.la|oei.la|iir.la|tvi.la|oii.la|tpi.li|lnbz.la/, () => CaptchaDone(() => DoIfExists('#continue')));
  BP(/8tm.net/, () => waitForElm('a.btn.btn-secondary.btn-block.redirect', a => redirect(a.href)));
  BP(/bestfonts.pro/, () => waitForElm('.download-font-button > a:nth-child(1)', a => redirect(a.href)));
  BP(/ouo.io|ouo.press/, async () => { await sleep(4000); ReadytoClick('button#btn-main.btn.btn-main'); });
  BP(/cpmlink.net/, () => waitForElm('a#btn-main.btn.btn-warning.btn-lg', a => redirect(a.href)));
  BP(/paycut.pro/, () => { if (HREF.includes('/ad/')) redirect(HREF.replace('ad/', '')); });
  BP(/askpaccosi.com|cryptomonitor.in/, () => CaptchaDone(() => DoIfExists('form[name="dsb"]', 'submit')));
  BP(/forex-trnd.com/, () => elementReady('#exfoary-snp').then(() => DoIfExists('#exfoary-form', 'submit', 3)));
  BP(/(kongutoday|proappapk|hipsonyc).com/, () => { if (BpParams.has('safe')) redirect(atob(BpParams.get('safe'))); });
  BP(/mohtawaa.com/, () => waitForElm('a.btn.btn-success.btn-lg.get-link.enabled', a => redirect(a.href)));
  BP(/knowiz0.blogspot.com/, () => CheckVisibility('.postBody.post-body.pS', () => DoIfExists('button#nextBtn', 2)));
  BP(/(viralxns|uploadsoon).com/, () => { DoIfExists('#tp-snp2.tp-blue.tp-btn', 2); DoIfExists('.tp-white.tp-btn', 3); });
  BP(/(techleets|bonloan).xyz|sharphindi.in|nyushuemu.com/, () => waitForElm('a#tp-snp2', a => redirect(a.href)));
  BP(/(jobmatric|carjankaari).com|techsl.online/, () => { DoIfExists("form[name='rtg']", 'submit', 3); DoIfExists('#btn6', 4); });
  BP(/sharetext.me/, () => { if (HREF.includes('/redirect') && BpParams.has('url')) redirect(atob(BpParams.get('url'))); });
  BP(/usersdrive.com|ddownload.com/, () => { CaptchaDone(() => DoIfExists('#downloadbtn')); DoIfExists('.btn-download.btn', 1); });
  BP(/apkw.ru/, () => { if (HREF.includes('/away')) redirect(atob(HREF.split('/').slice(-1))); });
  BP(/(devnote|formshelp|rcccn).in|djbassking.live/, () => CheckVisibility('.top.step', () => DoIfExists('#getlinks.btn', 2)));
  BP(/comohoy.com/, () => { if (HREF.includes('/view/out.html') && BpParams.has('url')) redirect(atob(BpParams.get('url'))); });
  BP(/cutnet.net|(cutyion|cutynow|cuttlinks|cuttty).com|(exego|cety).app|(jixo|jizo|gamco).online/, () => { ReadytoClick('#submit-button:not([disabled])', 0); CaptchaDone(() => DoIfExists('#submit-button:not([disabled])')); });
  BP(/xonnews.net|toilaquantri.com|share4u.men|camnangvay.com/, () => waitForElm('div#traffic_result a', a => redirect(a.href)));
  BP(/4fnet.org/, () => { if (HREF.includes('/goto')) redirect(atob(HREF.split('/').slice(-1))); });
  BP(/oxy\./, () => { if (elementExists('#divdownload')) redirect(bp('.ocdsf233').getAttribute('data-source_url')); });
  BP(/alorra.com/, () => CheckVisibility('.ast-post-format- > button', () => DoIfExists('.single-layout-1.ast-post-format- > button')));
  BP(/largestpanel.in|(djremixganna|financebolo|emubliss).com|(earnme|usanewstoday).club|earningtime.in/, () => DoIfExists('#tp-snp2', 1));
  BP(/adoc.pub/, () => { DoIfExists('.btn-block.btn-success.btn', 2); CaptchaDone(() => DoIfExists('.mt-15.btn-block.btn-success.btn-lg.btn')); });
  BP(/programasvirtualespc.net/, () => { if (HREF.includes('out/')) redirect(atob(HREF.split('?')[1])); });
  BP(/pdfcoffee.com/, () => { DoIfExists('.btn-block.btn-success.btn', 2); CaptchaDone(() => DoIfExists('.my-2.btn-block.btn-primary.btn-lg.btn')); });
  BP(/(zygina|jansamparks).com|(loanifyt|getknldgg).site|topshare.in|btcon.online/, () => { DoIfExists("form[name='tp']", 'submit', 3); DoIfExists('#btn6', 4); });
  BP(/(financewada|utkarshonlinetest).com|financenova.online/, () => { DoIfExists('.get_btn.step_box > .btn', 2); ReadytoClick('.get_btn a[href]', 3); });
  BP(/boost.ink/, () => fetch(HREF).then(r => r.text()).then(h => redirect(atob(h.split('bufpsvdhmjybvgfncqfa="')[1].split('"')[0]))));
  BP(/setroom.biz.id|travelinian.com/, () => { DoIfExists("form[name='dsb']", 'submit', 3); waitForElm('a:nth-child(1) > button', b => b.click()); });
  BP(/wp.thunder-appz.eu.org|blog.adscryp.com/, () => { DoIfExists("form[name='dsb']", 'submit', 3); waitForElm('#button3 > a', a => redirect(a.href)); });
  BP(/(howifx|vocalley|financerites|yogablogfit|healthfirstweb|junkyponk|mythvista|blog-myst|webhostsec).com|ss7.info|sololevelingmanga.pics/, () => DoIfExists('#getlink', 3));
  BP(/mirrored.to/, () => { waitForElm('div.col-sm.centered.extra-top a', a => redirect(a.href)); waitForElm('div.centerd > a', a => redirect(a.href)); });
  BP(/(fourlinez|newsonnline|phonesparrow|creditcarred|stockmarg).com|(alljntuworld|updatewallah|vyaapaarguru|viralmp3.com|sarkarins).in/, () => ReadytoClick('#continue-show', 3));
  BP(/(financenube|mixrootmods|pastescript|trimorspacks).com/, () => waitForElm('#wpsafe-link a', a => redirect(strBetween(a.onclick.toString(), "window.open('", "', '_self')"))));
  BP(/(keedabankingnews|aceforce2apk).com|themezon.net|healthvainsure.site|rokni.xyz|bloggingwow.store|dsmusic.in|vi-music.app/, () => { DoIfExists("form[name='tp']", 'submit', 3); DoIfExists('#tp-snp2', 4); });
  BP(/mboost.me/, () => { if (elementExists('#firstsection')) { const d = JSON.parse(bp('#__NEXT_DATA__').textContent).props.pageProps.data.targeturl; setTimeout(() => redirect(d), 2000); } });
  BP(/(aduzz|tutorialsaya|baristakesehatan|merekrut|indobo).com|deltabtc.xyz|bit4me.info/, () => waitForElm("div[id^=wpsafe] > a[rel=nofollow]", a => redirect(strBetween(a.onclick.toString(), "window.open('", "', '_self')"))));
  BP(/karyawan.co.id/, () => DoIfExists('button#btn.bg-blue-100.text-blue-600', 3));
  BP(/yoshare.net|olhonagrana.com/, () => { DoIfExists('#yuidea', 'submit', 2); DoIfExists('#btn6', 2); });
  BP(/slink.bid/, () => { DoIfExists('#btn-generate', 1); DoIfExists('.btn-success.btn', 5); });
  BP(/blog.yurasu.xyz/, () => { DoIfExists('#wcGetLink', 2); DoIfExists('#gotolink', 3); });
  BP(/coincroco.com|surflink.tech|cointox.net/, () => waitForElm('.mb-sm-0.mt-3.btnBgRed', b => b.click()));
  BP(/solidcoins.net|fishingbreeze.com/, () => { CaptchaDone(() => DoIfExists('form[action]', 'submit')); if (!elementExists('.g-recaptcha')) DoIfExists('mdn', 'submit', 17); });
  BP(/creditsgoal.com/, () => { DoIfExists('#tp-snp2', 3); DoIfExists('button:innerText("Continue")', 4); });
  BP(/adfoc.us/, () => { if (elementExists('#skip')) redirect(bp('.skip').href); });
  BP(/zegtrends.com/, () => { DoIfExists('#cln', 'submit', 5); DoIfExists('#bt1', 5); DoIfExists('#go', 5); });
  BP(/bigbtc.win/, () => { CaptchaDone(() => DoIfExists('#claimbutn')); if (HREF.includes('/bonus')) DoIfExists('#clickhere', 2); });
  BP(/linkspy.cc/, () => { if (elementExists('.skipButton')) redirect(bp('.skipButton').href); });
  BP(/(superheromaniac|spatsify|mastkhabre|ukrupdate).com/, () => { DoIfExists('#tp98', 10); DoIfExists('#btn6', 12); DoIfExists("form[name='tp']", 'submit', 11); });
  BP(/(bestloansoffers|worldzc).com|earningtime.in/, () => { DoIfExists('#rtg', 'submit', 2); DoIfExists('#rtg-form', 'submit', 3); DoIfExists('.rtg-blue.rtg-btn', 4); DoIfExists('#rtg-snp21 > button', 5); });
  BP(/(exeo|exego).app|(falpus|exe-urls|exnion|exe-links|exeygo).com|4ace.online/, () => { DoIfExists('#invisibleCaptchaShortlink', 1); DoIfExists('#before-captcha', 'submit', 1); CaptchaDone(() => { DoIfExists('#submit-button:not([disabled])'); DoIfExists('#invisibleCaptchaShortlink', 0); }); ReadytoClick('#go-submit:not([disabled])', 6); });
  BP(/dinheiromoney.com/, () => { DoIfExists("div[id^='button'] form", 'submit', 3); waitForElm("div[id^='button'] center a", a => redirect(a.href)); });
  BP(/writedroid.eu.org|modmania.eu.org|writedroid.in/, () => { DoIfExists('#shortPostLink', 3); waitForElm('#shortGoToLink', a => redirect(a.href)); });
  BP(/flamebook.eu.org/, async () => { for (const s of ['#button1', '#button2', '#button3']) { await sleep(3000); ReadytoClick(s); } });
  BP(/techkhulasha.com|itijobalert.in/, () => { ReadytoClick('#waiting > div > .bt-success', 2); DoIfExists('button:innerText("Open-Continue")', 3); });
  BP(/(lakhisarainews|vahanmitra24).in/, () => { DoIfExists("form[name='dsb']", 'submit', 3); waitForElm('a#btn7', a => redirect(a.href)); });
  BP(/rekonise.com/, () => localRekonise());
  BP(/vosan.co/, () => { bp('.elementor-size-lg')?.removeAttribute('target'); DoIfExists('.elementor-size-lg', 2); DoIfExists('.wpdm-download-link', 2); });
  BP(/exblog.jp/, () => { removeAttr('div.post-main div a', 'target'); DoIfExists('a:innerText("NEST ARTICLE")', 3); DoIfExists('a:innerText("Continue To")', 4); });
  BP(/modcombo.com/, () => { if (HREF.includes('download/')) { waitForElm('div.item.item-apk a', a => redirect(a.href)); DoIfExists('a.btn.btn-submit', 6); } else DoIfExists('a.btn.btn-red.btn-icon.btn-download.br-50', 2); });
  BP(/autodime.com|cryptorex.net/, () => { CaptchaDone(() => DoIfExists('#button1')); elementReady('#fexkominhidden2').then(() => ReadytoClick('.mb-sm-0.mt-3.btnBgRed', 2)); });
  BP(/(bchlink|usdlink).xyz/, () => { removeAttr('#antiBotBtnBeta', 'onclick'); DoIfExists('#antiBotBtnBeta > strong', 2); CaptchaDone(() => DoIfExists('#invisibleCaptchaShortlink')); });
  BP(/pubghighdamage.com|anmolbetiyojana.in/, () => { SameTab(); DoIfExists('#robot', 2); DoIfExists('#notarobot.button', 2); ReadytoClick('#gotolink.bt-success.btn', 3); });
  BP(/aylink.co|cpmlink.pro/, () => { DoIfExists('.btn.btn-go', 2); ReadytoClick('.btn-go', 3); waitForElm('#main', a => redirect(strBetween(a.onclick.toString(), 'window.open("', '"'))); });
  BP(/sub2get.com/, () => { if (elementExists('#butunlock')) redirect(bp('#butunlock > a:nth-child(1)').href); });
  BP(/o-pro.online/, () => { waitForElm('#newbutton > a', a => redirect(a.href)); waitForElm('a.btn.btn-default.btn-sm', a => redirect(a.href)); });
  BP(/jobzhub.store/, () => { DoIfExists('#surl', 5); if (elementExists('#next')) { W.startCountdown?.(); DoIfExists('form.text-center', 'submit', 15); } });
  BP(/curto.win/, () => { DoIfExists('#get-link', 2); CheckVisibility('span:contains("Your link is ready")', () => redirect(bp('#get-link').href)); });
  BP(/nishankhatri.xyz|(bebkub|owoanime|hyperkhabar).com/, () => { DoIfExists('#pro-continue', 3); waitForElm('a#pro-btn', a => redirect(a.href)); DoIfExists('#my-btn', 5); });
  BP(/infonerd.org/, () => CheckVisibility('#redirectButton', '||', "bp('#countdown').innerText == '0'", () => W.redirectToUrl?.()));
  BP(/(blogmado|kredilerim|insuranceleadsinfo).com/, () => { CaptchaDone(() => DoIfExists('button.btn')); waitForElm('a.get-link.disabled a', a => redirect(a.href)); });
  BP(/litecoin.host|cekip.site/, () => { CaptchaDone(() => DoIfExists('#ibtn')); if (elementExists('.pt-5.card-header')) CheckVisibility('.btn-primary.btn', () => DoIfExists('.btn-primary.btn')); });
  BP(/yitarx.com/, () => { if (HREF.includes('enlace/')) redirect(DecodeBase64(HREF.split('#!')[1], 3)); });
  BP(/(travelironguide|businesssoftwarehere|softwaresolutionshere|freevpshere|masrawytrend).com/, () => { CaptchaDone(() => DoIfExists('#lview > form', 'submit')); waitForElm('.get-link > a', a => redirect(a.href)); });
  BP(/videolyrics.in/, () => { ReadytoClick('a:contains("Continue")', 3); CheckVisibility("button[class^='py-2 px-4 font-semibold']", () => DoIfExists('div[x-html="isTCompleted"] button')); });
  BP(/(tmail|labgame).io|(gamezizo|fitdynamos).com/, () => { DoIfExists('#surl', 5); if (elementExists('#next')) { DoIfExists('form.text-center', 'submit', 3); DoIfExists('#next', 2); DoIfExists('#glink', 15); } });
  BP(/dbree.me/, () => DoIfExists('.center-block.btn-default.btn', 2)); BP(/upload.ee/, () => DoIfExists('#d_l', 2));
  BP(/gofile.io/, () => elementReady('#filemanager').then(() => ReadytoClick('button.item_download', 2)));
  BP(/ddrive.me/, () => DoIfExists('.btn-outline-primary', 2));
  BP(/1fichier.com/, () => { if (!elementExists('#pass')) { DoIfExists('.btn-orange.btn-general.ok', 1); DoIfExists('.alc', 'submit', 1); } });
  BP(/mp4upload.com/, () => { DoIfExists('#todl', 2); DoIfExists("form[name='F1']", 'submit', 1); });
  BP(/takefile.link/, () => { if (elementExists('#F1')) DoIfExists('div.no-gutter:nth-child(2) > form:nth-child(1)', 'submit', 1); });
  BP(/drop.download/, () => { DoIfExists('#method_free', 2); DoIfExists('.btn-download', 2); });
  BP(/easyupload.io/, () => { if (elementExists('#download-box')) DoIfExists('.start-download.div', 2); });
  BP(/rapidgator.net/, () => DoIfExists('.btn-free.act-link.link', 2));
  BP(/coinsrev.com/, () => { CaptchaDone(() => DoIfExists('#wpsafelinkhuman > input')); DoIfExists('#wpsafe-generate > a > img', 3); DoIfExists('input#image3', 13); });
  BP(/dropgalaxy.com/, () => DoIfExists("button[id^='method_fre']", 2)); BP(/dayuploads.com/, () => DoIfExists('#ad-link2', 2));
  BP(/workupload.com/, () => { if (elementExists('#download')) DoIfExists('.btn-prio.btn', 2); });
  BP(/freepreset.net/, () => { if (elementExists('#button_download')) waitForElm('a#button_download', a => redirect(a.href)); });
  BP(/krakenfiles.com/, () => DoIfExists('.download-now-text', 2)); BP(/file-upload.net/, () => DoIfExists('#downbild.g-recaptcha', 2));
  BP(/uploadhaven.com/, () => { DoIfExists('.alert > a:nth-child(1)', 2); DoIfExists('#form-download', 'submit', 1); });
  BP(/fileresources.net/, () => { if (elementExists('.download-timer')) waitForElm('a.btn.btn-default', a => redirect(a.href)); });
  BP(/indobo.com/, () => { const s = bp('#wpsafegenerate > script:nth-child(4)'); if (s) { const u = strBetween(s.textContent, 'window.location.href = "', '";', true); if (u?.startsWith('https://indobo.com?safelink_redirect=')) setTimeout(() => redirect(u), 2000); } });
  BP(/techxploitz.eu.org/, () => { CheckVisibility('#hmVrfy', () => DoIfExists('.pstL.button', 2)); CheckVisibility('#aSlCnt', () => { DoIfExists('.pstL.button', 2); ReadytoClick('.safeGoL.button', 3); }); });
  BP(/jobinmeghalaya.in/, () => { DoIfExists('#bottomButton', 2); DoIfExists('a#btn7', 3); DoIfExists('#wpsafelink-landing', 'submit', 2); ReadytoClick('#open-link > .pro_btn', 3); DoIfExists('#wpsafe-link > .bt-success', 3); });
  BP(/playnano.online/, () => { DoIfExists('#watch-link', 2); DoIfExists('.watch-next-btn.btn-primary.button', 2); DoIfExists('button.button.btn-primary.watch-next-btn', 5, 'setInterval'); });
  BP(/2linkes.com/, () => { if (elementExists('#link-view')) CaptchaDone(() => DoIfExists('#link-view', 'submit')); else if (elementExists('button.btn.btn-primary')) DoIfExists('.box-body > form:nth-child(2)', 'submit', 2); });
  BP(/ify.ac|go.linkify.ru/, () => { W.offerClicked = true; if (typeof W.countdown !== 'undefined') W.countdown = 0; const u = document.body.innerHTML.match(/https:\/\/go\.linkify\.ru\/get\/[^"]+/)?.[0]; if (u) redirect(u); });
  BP(/(financedoze|topjanakri|stockbhoomi).com|techhype.in|getpdf.net|cryptly.site/, () => CheckVisibility('p:contains("Step")', () => { DoIfExists('#rtg', 'submit', 3); DoIfExists('button:innerText("Open-Continue")', 4); }));
  BP(/(importantclass|hamroguide).com/, () => { DoIfExists('#pro-continue', 4); CheckVisibility('#pro-btn', () => DoIfExists('#pro-link a', 2)); waitForElm('#my-btn.pro_btn', a => redirect(a.href)); });
  BP(/mazen-ve3.com/, () => { const id = setInterval(() => { if (bp('.filler')?.innerText === 'Wait 0 s') { clearInterval(id); ReadytoClick('#btn6'); ReadytoClick('.btn-success.btn', 1); } }, 2000); });
  BP(/apkadmin.com/, () => waitForElm('div.text.text-center a', a => redirect(a.href)));
  BP(/filemoon.sx/, () => waitForElm('div.download2 a.button', a => redirect(a.href)));
  BP(/files.fm/, () => waitForElm('#head_download__all-files > div > div > a:nth-child(1)', b => b.click()));
  BP(/k2s.cc/, () => { DoIfExists('.button-download-slow', 2); waitForElm('a.link-to-file', a => redirect(a.href)); });
  BP(/katfile.com/, () => { CaptchaDone(() => DoIfExists('#downloadbtn')); DoIfExists('#fbtn1', 2); waitForElm('#dlink', a => redirect(a.href)); });
  BP(/udrop.com/, () => waitForElm('.responsiveMobileMargin > button:nth-child(1)', b => redirect(strBetween(b.onclick.toString(), "openUrl('", "')"))));
  BP(/megaupto.com/, () => DoIfExists('#direct_link > a:nth-child(1)', 2)); BP(/karanpc.com/, () => DoIfExists('#downloadButton > form', 'submit', 2));
  BP(/douploads.net/, () => DoIfExists('.btn-primary.btn-lg.btn-block.btn', 2)); BP(/send.now/, () => DoIfExists('#downloadbtn', 2));
  BP(/dataupload.net/, async () => { await sleep(5000); ReadytoClick('.downloadbtn'); });
  BP(/buzzheavier.com/, () => waitForElm('#download-link', b => b.click()));
  BP(/bowfile.com/, () => ReadytoClick('.download-timer > .btn--primary.btn > .btn__text', 2));
  BP(/dailyuploads.net/, () => { CaptchaDone(() => DoIfExists('#downloadbtn')); DoIfExists('#fbtn1', 2); });
  BP(/uploadev.org/, () => { CaptchaDone(() => DoIfExists('#downloadbtn')); DoIfExists('#direct_link > a', 2); });
  BP(/megaup.net/, () => { waitForElm('a.btn.btn-default', b => b.click()); DoIfExists('#btndownload', 7); });
  BP(/gdflix.dad/, () => elementReady('#cf_captcha.card').then(() => ReadytoClick('a.btn.btn-outline-success', 2)));
  BP(/mega4upload.net/, () => { DoIfExists('input[name=mega_free]', 2); CaptchaDone(() => DoIfExists('#downloadbtn')); });
  BP(/filespayouts.com/, () => { DoIfExists("input[name='method_free']", 2); CaptchaDone(() => ReadytoClick('#downloadbtn')); });
  BP(/uploady.io/, () => { CaptchaDone(() => DoIfExists('#downloadbtn')); DoIfExists('#free_dwn', 2); DoIfExists('.rounded.btn-primary.btn', 2); });
  BP(/file-upload.org/, () => { DoIfExists("button[name='method_free']", 2); DoIfExists('.download-btn', 2); CaptchaDone(() => DoIfExists('#downloadbtn')); });
  BP(/mexa.sh/, () => { DoIfExists('#Downloadfre', 2); DoIfExists('#direct_link', 2); CaptchaDone(() => DoIfExists('#downloadbtn')); });
  BP(/up-4ever.net/, () => { DoIfExists("input[name='method_free']", 2); DoIfExists('#downLoadLinkButton', 5); CaptchaDone(() => DoIfExists('#downloadbtn')); });
  BP(/up-load.io|downloadani.me/, () => { DoIfExists("input[name='method_free']", 2); DoIfExists('.btn-dow.btn', 1); CaptchaDone(() => DoIfExists('#downloadbtn')); });
  BP(/hitfile.net/, () => { CaptchaDone(() => DoIfExists('#submit')); DoIfExists('.nopay-btn.btn-grey', 2); waitForElm('#popunder2', a => redirect(a.href), 37); });
  BP(/servicemassar.ma/, () => { CaptchaDone(() => W.linromatic?.()); CheckVisibility('button:contains("Click here")', () => { DoIfExists('button:innerText("Next")', 2); DoIfExists('button:innerText("Redirect")', 2); }); });
  BP(/upfion.com/, () => { if (elementExists('.file-main.form-main')) { DoIfExists('.my-2.text-center > .btn-primary.btn', 2); CaptchaDone(() => DoIfExists('#link-button')); } });
  BP(/(forexrw7|forex-articles|3rabsports|fx-22|watchtheeye).com|(offeergames|todogame).online|whatgame.xyz|gold-24.net/, () => { DoIfExists('.oto > a:nth-child(1)', 1); waitForElm('.oto > a', a => redirect(a.href)); });
  BP(/m.flyad.vip/, () => waitForElm('#captchaDisplay', d => { const n = d.textContent.trim(); waitForElm('#captchaInput', i => { i.value = n; waitForElm('button[onclick="validateCaptcha()"]', b => sleep(1000).then(() => b.click())); }); }));
  BP(/easylink.gamingwithtr.com/, () => { DoIfExists('#countdown', 2); waitForElm('a#pagelinkhref.btn.btn-lg.btn-success.my-4.px-3.text-center', a => redirect(a.href)); });
  BP(/mediafire.com/, () => { if (HREF.includes('file/')) redirect(bp('.download_link .input').getAttribute('href')); });
  BP(/(tejtime24|drinkspartner|sportswordz|newspute).com|(raftarsamachar|gadialert|jobinmeghalaya|raftarwords|sharclub).in/, () => { W.scrollTo(0, 9999); DoIfExists('#topButton.pro_btn', 2); DoIfExists('#bottomButton', 3); ReadytoClick('#open-link > .pro_btn', 4); });
  BP(/downloader.tips/, () => { CaptchaDone(() => DoIfExists('button.btn.btn-primary')); const id = setInterval(() => { if (bp('#count')?.innerText === '0') { clearInterval(id); DoIfExists('.btn-primary.btn'); } }, 1000); });
  BP(/modsbase.com/, () => { if (elementExists('.file-panel')) { DoIfExists('.download-file-btn', 2); waitForElm('#downloadbtn > a', a => redirect(a.href)); } });
  BP(/trangchu.news|downfile.site|(techacode|expertvn|ziggame|gamezigg).com|azmath.info|aztravels.net|handydecor.com.vn/, () => { removeAttr('#monetiza', 'onclick'); CheckVisibility('#monetiza', () => ReadytoClick('#monetiza.btn-primary.btn')); elementReady('#monetiza-generate').then(() => setTimeout(() => W.monetizago?.(), 3000)); });
  BP(/filedm.com/, () => { if (elementExists('#dlbutton')) waitForElm('#dlbutton', b => redirect('http://cdn.directfiledl.com/getfile?id=' + b.href.split('_')[1])); });
  BP(/anonymfile.com|sharefile.co|gofile.to/, () => { if (elementExists('#download')) waitForElm('a.btn-info', a => redirect(a.href), 8, 3); });
  BP(/anonym.ninja/, () => { if (HREF.includes('download/')) redirect('https://anonym.ninja/download/file/request/' + HREF.split('/').slice(-1)[0]); });
  BP(/(carbikesupdate|carbikenation).com/, () => { CheckVisibility('#verifyBtn', () => DoIfExists('#getLinkBtn', 2)); CheckVisibility('.top.step', () => DoIfExists('#getlinks.btn', 2)); });
  BP(/oydir.com/, () => { if (elementExists('.download-now')) { W.triggerFreeDownload?.(); waitForElm('.text-center.download-now > .w-100.btn-blue.btn', a => redirect(a.href)); } });
  BP(/doodrive.com/, () => { DoIfExists('.tm-button-download.uk-button-primary.uk-button', 3); waitForElm('.uk-container > div > .uk-button-primary.uk-button', a => redirect(a.href)); });
  BP(/(uploadrar|fingau|getpczone|wokaz).com|uptomega.me/, () => { DoIfExists('.mngez-free-download', 2); DoIfExists('#direct_link > a:nth-child(1)', 2); W.jQuery?.('#downloadbtn').click(); });
  BP(/(ez4mods|game5s|sharedp|fastcars1|carbikenation).com|tech5s.co|a4a.site|rcccn.in/, () => { DoIfExists('div.text-center form', 'submit', 2); ReadytoClick('#go_d', 1); waitForElm('a#go_d.submitBtn.btn.btn-primary', a => redirect(a.href)); waitForElm('a#go_d2.submitBtn.btn.btn-primary', a => redirect(a.href)); });
  BP(/4hi.in|(10short|animerigel|encurt4|encurtacash).com|finish.wlink.us|passivecryptos.xyz|fbol.top|kut.li|shortie.sbs|zippynest.online|faucetsatoshi.site|tfly.link|oii.si/, () => { DoIfExists('#form-continue', 'submit', 2); CaptchaDone(() => DoIfExists('#link-view', 'submit')); });
  BP(/cryptorotator.website/, () => { DoIfExists('div.btn:contains("Click here to unlock")', 2); CheckVisibility('#alf_continue', () => ReadytoClick('#alf_continue:not([disabled])')); CaptchaDone(() => DoIfExists('#invisibleCaptchaShortlink')); });
  BP(/qiwi.gg/, () => { if (elementExists("div [class^='page_DownloadPage']")) { DoIfExists("button[class^='DownloadButton_ButtonSoScraperCanTakeThisName']", 2); const a = bp("a[class^='DownloadButton_DownloadButton']"); setTimeout(() => redirect(a?.href), 3000); } });
  BP(/turbobit.net/, () => { if (elementExists('#turbo-table')) redirect(bp('#nopay-btn').href); CaptchaDone(() => DoIfExists('#submit')); waitForElm('#free-download-file-link', a => redirect(a.href)); });
  BP(/sharemods.com/, () => { DoIfExists('#dForm', 'submit', 2); if (elementExists('.download-file-holder')) waitForElm('a#downloadbtn.btn.btn-primary', a => redirect(a.href)); });
  BP(/(on-scroll|diudemy|maqal360).com/, () => { ReadytoClick('#append a', 2); ReadytoClick('#_append a', 3); });
  BP(/onlinetechsolution.link/, () => { const i = bp('input[name=newwpsafelink]'); if (i) setTimeout(() => redirect(JSON.parse(atob(i.value)).linkr), 5000); });
  BP(/(ecryptly|equickle).com/, () => { if (BpParams.has('id')) redirect(atob(BpParams.get('id'))); waitForElm('#open-continue-form > input:nth-child(3)', i => redirect(atob(i.value))); elementReady('#open-continue-btn').then(b => sleep(3000).then(() => redirect(strBetween(b.getAttribute('onclick'), "window.location.href='", "';")))); DoIfExists('#rtg-snp2', 2); });
  BP(/(down.fast-down|down.mdiaload).com/, () => { elementReady('input.btn-info.btn').then(() => DoIfExists("input[name='method_free']", 2)); elementReady('.lft.filepanel').then(() => ReadytoClick('a:innerText("Download")', 2)); });
  BP(/(horoscop|videoclip|newscrypto).info|article24.online|writeprofit.org|docadvice.eu|trendzilla.club|worldwallpaper.top/, () => { CaptchaDone(() => W.wpsafehuman?.()); CheckVisibility('center > .wpsafelink-button', () => DoIfExists('center > .wpsafelink-button', 1)); CheckVisibility('#wpsafe-generate > a', '||', "bp('.base-timer').innerText == '0:00'", () => { W.wpsafegenerate?.(); DoIfExists(HREF.includes('article24.online') ? '#wpsafelink-landing > .wpsafelink-button' : '#wpsafelink-landing2 > .wpsafelink-button', 1); }); });
  BP(/revly.click|(clikern|kiddyshort|adsssy).com|mitly.us|link.whf.bz|shortex.in|(easyshort|shorturlearn).xyz/, () => { if (elementExists('#link-view')) CaptchaDone(() => DoIfExists('#link-view', 'submit')); else if (elementExists('button.btn.btn-primary')) DoIfExists('div.col-md-12 form', 'submit', 2); });
  BP(/(wellness4live|akash.classicoder).com|2the.space|inicerita.online/, () => { const f = bp('#landing'); if (f) redirect(JSON.parse(atob(f.newwpsafelink.value)).linkr); });
  BP(/(hosttbuzz|policiesreview|blogmystt|wp2hostt|advertisingcamps|healthylifez|insurancemyst).com|clk.kim|dekhe.click/, () => { DoIfExists('button.btn.btn-primary', 2); removeAttr('.btn-captcha.btn-primary.btn', 'onclick'); DoIfExists('#nextpage', 'submit', 2); DoIfExists('#getmylink', 'submit', 3); CaptchaDone(() => DoIfExists('.btn-captcha.btn-primary.btn')); });
  BP(/desiupload.co/, () => { DoIfExists('.downloadbtn.btn-block.btn-primary.btn', 2); waitForElm('a.btn.btn-primary.btn-block.mb-4', a => redirect(a.href)); });
  BP(/(fitnesswifi|earnmoneyyt|thardekho|dinoogaming|pokoarcade|hnablog|orbitlo|finquizy|indids|redfea|financenuz|pagalworldsong).com|(ddieta|lmktec).net|(bankshiksha|odiadjremix).in|vbnmx.online/, () => { waitForElm("div[id^='rtg-'] > a:nth-child(1)", a => redirect(a.href)); DoIfExists('#rtg', 'submit', 2); DoIfExists('#rtg-snp21 .rtg_btn', 3); DoIfExists('#rtg-snp2', 3); DoIfExists('#rtg-snp21 > button', 4); });
  BP(/tempatwisata.pro/, async () => { for (const s of ['button:innerText("Generate Link")', 'button:innerText("Continue")', 'button:innerText("Get Link")', 'button:innerText("Next")']) { await sleep(2000); ReadytoClick(s); } });
  BP(/(tinybc|phimne).com|(mgame|sportweb|bitcrypto).info/, () => elementReady('#wpsafe-link a[onclick*="handleClick"]').then(a => { const m = a.getAttribute('onclick').match(/handleClick\('([^']+)'\)/); if (m) sleep(5000).then(() => redirect(m[1])); }));
  BP(/bewbin.com/, () => elementReady('.wpsafe-top > script:nth-child(4)').then(s => sleep(3000).then(() => redirect('https://bewbin.com?safelink_redirect=' + s.textContent.match(/window\.open\("https:\/\/bewbin\.com\?safelink_redirect=([^"]+)"/)[1]))));
  BP(/lajangspot.web.id/, () => elementReady('#wpsafe-link > script:nth-child(2)').then(s => sleep(3000).then(() => redirect('https://lajangspot.web.id?safelink_redirect=' + s.textContent.match(/window\.open\("https:\/\/lajangspot\.web\.id\?safelink_redirect=([^"]+)"/)[1]))));
  BP(/(marketrook|governmentjobvacancies|swachataparnibandh|goodmorningimg|odiadance|newkhabar24|aiperceiver|kaomojihub|arkarinaukrinetwork|topgeninsurance).com|(winezones|kabilnews|myscheme.org|mpsarkarihelp|dvjobs|techawaaz).in|(biharhelp|biharkhabar).co|wastenews.xyz|biharkhabar.net/, () => { elementReady('a#btn7').then(() => DoIfExists('a#btn7', 3)); ReadytoClick('#open-link > .pro_btn', 3); DoIfExists("form[name='dsb']", 'submit', 3); DoIfExists('button:innerText("Continue")', 4); });
  BP(/(admediaflex|cdrab|financekita|jobydt|foodxor|mealcold|newsobjective|gkvstudy|mukhyamantriyojanadoot|thepragatishilclasses|indobo|pdfvale|templeshelp).com|(ecq|cooklike).info|(wpcheap|bitwidgets|newsamp|coinilium).net|atomicatlas.xyz|gadifeed.in|thecryptoworld.site|skyfreecoins.top|petly.lat|techreviewhub.store|mbantul.my.id/, () => elementReady('#wpsafe-link a[onclick*="window.open"]').then(a => { const m = a.getAttribute('onclick').match(/window\.open\('([^']+)'/); if (m) sleep(5000).then(() => redirect(m[1])); }));
  BP(/teknoasian.com/, () => { CheckVisibility('h4 > b', () => DoIfExists('button:innerText("Continue")', 1)); CheckVisibility('.Skipper > h4 > b', () => DoIfExists('button:innerText("Get Link")', 1)); CheckVisibility('.humanVerify button', '||', "bp('.humanVerify button').innerText == 'Click To'", () => { DoIfExists('button:innerText("Click To Verify")', 1); DoIfExists('button:innerText("Generate Link")', 2); }); });
  BP(/tutwuri.id|(besargaji|link2unlock).com|app.khaddavi.net/, () => { ReadytoClick('#submit-button', 2); ReadytoClick('#btn-2', 3); ReadytoClick('#verify > a', 2); ReadytoClick('#second_open_placeholder > a', 2); ReadytoClick('a:innerText("Go to Link")', 2); });
  BP(/(lyricsbaazaar|ezeviral).com/, () => { CaptchaDone(() => DoIfExists('#btn6')); waitForElm('div.modal-content a', a => redirect(a.href)); });
  BP(/(mangareleasedate|sabkiyojana|teqwit|bulkpit|odiafm|qrixpe).com|(loopmyhub|thepopxp).shop|(cryptoblast|powergam).online/, () => { RSCookie('set', 'adexp', '1', 2 / 1440); CheckVisibility('.VerifyBtn', () => { DoIfExists('#VerifyBtn', 2); ReadytoClick('#NextBtn', 3); }); });
  BP(/socialwolvez.com/, () => gmReq('GET', 'https://us-central1-social-infra-prod.cloudfunctions.net/linksService/link/guid/' + location.pathname.substr(7)).then(r => r?.link?.url && redirect(r.link.url)));
  BP(/shortit.pw/, () => { DoIfExists('.pulse.btn-primary.btn', 3); CaptchaDone(() => DoIfExists('#btn2')); });
  BP(/short.croclix.me|adz7short.space/, () => { const $ = W.jQuery; if (!$) return; setInterval(() => { if ($('#link').length) ReadytoClick('#link'); }, 500); setInterval(() => { if ($('input#continue').length) ReadytoClick('input#continue'); if ($('a#continue.button').length) ReadytoClick('a#continue.button'); }, 9000); setTimeout(() => { if ($('#btn-main').length) ReadytoClick('#btn-main'); }, 5000); });
  BP(/crypto-fi.net|claimcrypto.cc|xtrabits.click|(web9academy|bioinflu|bico8).com|(ourcoincash|studyis).xyz/, () => { const v = bp("#landing [name='go']")?.value; if (v) redirect(atob('aH' + v.split('aH').slice(1).join('aH'))); });
  BP(/(remixsounds|helpdeep|thinksrace).com|(techforu|studywithsanjeet).in|uprwssp.org|gkfun.xyz/, () => { DoIfExists('.m-2.btn-captcha.btn-outline-primary.btn', 2); DoIfExists('.tpdev-btn', 3); DoIfExists("#tp98 button[class^='bt']", 3); DoIfExists("form[name='tp']", 'submit', 3); DoIfExists('#btn6', 4); for (const s of bp('script', true)) { const m = s.textContent.match(/var\s+currentLink\s*=\s*["'](.*?)["']/); if (m) redirect(m[1]); } });
  BP(/adshnk.com|adshrink.it/, () => { const id = setInterval(() => { try { if (typeof W._sharedData === 'object' && W._sharedData[0]?.destination) { clearInterval(id); redirect(W._sharedData[0].destination); } else if (W.___reactjsD && typeof W[W.___reactjsD.o]?.dest === 'string') { clearInterval(id); redirect(W[W.___reactjsD.o].dest); } } catch {} }, 500); });
  BP(/(suaurl|lixapk|reidoplacar|lapviral|minhamoto).com/, () => { SameTab(); waitForElm('button[type="submit"]:contains("FETCH LINK")', b => b.click(), 10, 2); waitForElm('button:contains("START")', b => b.click(), 10, 2); waitForElm('button:contains("FINAL LINK")', b => b.click(), 10, 2); CheckVisibility('button:contains("CONTINUAR")', () => ReadytoClick('button:contains("CONTINUAR")')); CheckVisibility('button:contains("DESBLOQUEAR")', () => ReadytoClick('button:contains("DESBLOQUEAR")')); });
  BP(/stly.link|(snaplessons|atravan|airevue|carribo|amalot|techetta|biovetro).net|(stfly|shrtlk|srtslug).biz|(veroan|technons|tournguide|yrtourguide).com/, () => { W.abwn = () => {}; W.start_true = true; W.justDetectAdblock = { detectAnyAdblocker: () => Promise.resolve(false) }; CaptchaDone(() => { ReadytoClick('button[class^=mt-4]'); DoIfExists('button.mt-4:nth-child(2)', 3); }); CheckVisibility('button[class^=rounded]', () => { if (!bp('.g-recaptcha') || !bp('.cf-turnstile')) DoIfExists('button[class^=rounded]', 2); }); CheckVisibility('button[class^=mt-4]', '&&', "bp('.progress-done').innerText == '100'", () => { ReadytoClick('button[class^=mt-4]', 2); ReadytoClick('button.mt-4:nth-child(2)', 4); }); });
  BP(/(playonpc|yolasblog|playarcade).online|(quins|megahosting).us|(retrotechreborn|insurelean|ecosolardigest|finance240|2wheelslife|historyofyesterday|tradeshowrating).com|gally.shop|evegor.net|freeat30.org|(qanin|ivnlnews|jobvox|gfcg).xyz/, () => { CaptchaDone(() => { DoIfExists('button#cbt.pfbutton-primary', 1); ReadytoClick('button#cbt.pfbutton-primary', 2); }); const id = setInterval(() => { if (!elementExists('.h-captcha') && bp('#formButtomMessage')?.textContent === "Well done! You're ready to continue!" && !bp('#cbt')?.hasAttribute('disabled')) { clearInterval(id); DoIfExists('button#cbt.pfbutton-primary', 1); ReadytoClick('button#cbt.pfbutton-primary', 2); } }, 3000); });
  BP(/(sekilastekno|miuiku|vebma|majalahhewan).com|crm.cekresi.me|(ai|go).tempatwisata.pro/, async () => { const exec = async () => { let El = W.livewire?.components?.components()[0]; while (!El) { await sleep(100); El = W.livewire?.components?.components()[0]; } const payload = { fingerprint: El.fingerprint, serverMemo: El.serverMemo, updates: [{ payload: { event: 'getData', id: 'whathappen', params: [] }, type: 'fireEvent' }] }; const r = await fetch(location.origin + '/livewire/message/pages.show', { headers: { 'Content-Type': 'application/json', 'X-Livewire': 'true', 'X-CSRF-TOKEN': W.livewire_token }, method: 'POST', body: JSON.stringify(payload) }); const j = await r.json(); redirect(new URL(j.effects.emits[0].params[0]).href); }; if (location.host === 'wp.sekilastekno.com') { if (elementExists("form[method='post']")) { const f = bp("form[method='post']"); const i = document.createElement('input'); i.value = W.livewire_token; i.name = '_token'; i.hidden = true; f.appendChild(i); f.submit(); } if (elementExists('button[x-text]')) exec(); return; } if (elementExists("div[class='max-w-5xl mx-auto']")) exec(); });
  BP(/coinclix.co|coinhub.wiki|(vitalityvista|geekgrove).net/, () => { if (HREF.includes('go/')) { sleep(1000).then(() => { const link = bp('.mb-2:nth-child(2) > strong > a'); const key = bp('p.mb-2:nth-child(3) > kbd > code') || bp('p.mb-2:nth-child(4) > kbd > code'); if (link && key) { GM_setClipboard(key.textContent.trim()); GM_setValue('lastKey', key.textContent.trim()); GM_openInTab(link.href, false); } }); } if (['geekgrove.net', 'vitalityvista.net', 'coinhub.wiki'].some(s => HREF.includes(s))) { ReadytoClick('a.btn:has(.mdi-check)', 2); DoIfExists('#btnLinkStart', 2); CaptchaDone(() => DoIfExists('#btnLinkContinue')); CheckVisibility('.alert-success.alert-inline.alert', () => DoIfExists('#btnLpcont')); sleep(1000).then(() => { const i = bp('#linkInput'); if (i) { i.value = GM_getValue('lastKey', ''); sleep(1000).then(() => bp('.btn-primary.btn-ripple')?.click()); } }); } });
  BP(/(lopteapi|3link|web1s|vuotlinkvip).com/, () => { const $ = W.jQuery; if (elementExists('form[id=go-link]')) { ReadytoClick('a.btn.btn-success.btn-lg.get-link:not([disabled])', 3); if ($) $('form[id=go-link]').off('submit').on('submit', function (e) { e.preventDefault(); const f = $(this); $.ajax({ type: 'POST', url: f.attr('action'), data: f.serialize(), dataType: 'json', success: r => { let u = r.url; if (u.includes('swiftcut.xyz')) u = u.replace(/[?&]i=[^&]*/g, '').replace(/[?]&/, '?').replace(/&&/, '&').replace(/[?&]$/, ''); redirect(u); } }); }); } });
  BP(/(mdseotools|sealanebio|bihartown|tessofficial|latestjobupdate|hypicc|niveshskill|carbikeswale|eduprothink|glimmerbyte|technofreez|pagalworldlyrics|poorhindi|paisasutra|dhanyogi|thedeorianews|bgmiobb).com|(allnotes|sewdamp3.com|motahone|mukhyasamachar|techrain).in|(pisple|cirdro|panscu).xyz|taiyxd.net/, async () => { ReadytoClick('#age.progress-button', 2); ReadytoClick('#get-link', 3); ReadytoClick('#confirmYes', 4); const q = bp('#question'); if (q) { const m = q.textContent.replace(/^(Solve:|What is)\s*/i, '').replace(/[=?]/g, '').trim().match(/(\d+\.?\d*)\s*([+\-*/%^])\s*(\d+\.?\d*)/); if (m) { const a = parseFloat(m[1]), b = parseFloat(m[3]); let r = { '+': a + b, '-': a - b, '*': a * b, '/': a / b, '%': a % b }[m[2]]; let radio = bp(`input[type="radio"][name="option"][value="${r}"]`); if (radio) { ReadytoClick(`input[type="radio"][name="option"][value="${r}"]`); await sleep(3000); ReadytoClick('#next-page-btn.progress-button'); } } } });
  BP(/(cryptosparatodos|placementsmela|howtoconcepts|tuasy|skyrimer|yodharealty|mobcupring|aiimsopd|advupdates|camdigest|heygirlish|blog4nx|todayheadliners|jobqwe|cryptonews.faucetbin|mobileflashtools).com|(paidinsurance|djstar|sevayojana|bjp.org).in|(sastainsurance|nashib).xyz|(cialisstrong|loanforuniversity).online|(cegen|thunder-appz.eu).org|zaku.pro|veganab.co|skyfreecoins.top|manga4nx.site/, () => waitForElm('#wpsafe-link a', a => redirect(strBetween(a.onclick.toString(), "window.open('", "', '_self')"))));
  BP(/(cryptowidgets|melodyspot|carsmania|cookinguide|tvseriescentral|cinemascene|hobbymania|plantsguide|furtnitureplanet|petsguide|gputrends|gamestopia|ountriesguide|carstopia|makeupguide|gadgetbuzz|coinsvalue|coinstrend|coinsrise|webfreetools|wanderjourney|languagefluency|giftmagic|bitwidgets|virtuous-tech|retrocove|vaultfind|geotides|renovatehub|playallgames|countriesguide).net|(freeoseocheck|insurancexguide|funplayarcade|origamiarthub|fitbodygenius|illustrationmaster|selfcareinsights|constructorspro|ecofriendlyz|virtualrealitieshub|wiki-topia|techiephone|brewmasterly|teknoasian|lifeprovy|chownest|mythnest|homesteadfeast|gizmoera|tastywhiz|speakzyo).com|(bubblix|dailytech-news).eu|(biit|carfocus).site|coinscap.info|insurancegold.in|wii.si/, () => { TrustMe(); CheckVisibility('#captcha-container', '&&', "bp('.mb-2').innerText == 'Verified'", () => ReadytoClick('button:contains("Verify")', 2)); CheckVisibility('#loadingDiv[style^="display"] > span', () => { const txt = strBetween(bp('#loadingDiv[style^="display"] > span').textContent, 'Click', 'To Start'); elementReady(`#loadingDiv[style^="display"] .btn.btn-primary:contains("${txt}")`).then(el => { const btns = [...bp('#loadingDiv[style^="display"] .btn.btn-primary', true)]; const idx = btns.indexOf(el); const opts = ['button.btn:nth-child(2)', 'button.btn:nth-child(3)', 'button.btn:nth-child(4)', 'button.btn:nth-child(5)', 'button.btn:nth-child(6)']; if (opts[idx]) sleep(2000).then(() => ReadytoClick(`#loadingDiv[style^="display"] ${opts[idx]}`)); }); }); });
  BP(/modsf ire.com|modsfire.com/, () => { const dl = () => { DoIfExists('a.download-button', 3); waitForElm('a.download-button[href]', a => redirect(a.href)); }; if (!location.pathname.startsWith('/download')) CaptchaDone(dl); else dl(); });

  // --- sl / bas quick cases ---
  const h = new URL(HREF);
  if (h.host === 'go.paylinks.cloud' && /^\/([a-zA-Z0-9]{10,12})$/.test(h.pathname)) redirect('https://paylinks.cloud/' + RegExp.$1);
  if (h.host === 'multiup.io' && HREF.includes('/download/')) redirect(HREF.replace('download/', 'en/mirror/'));
  if (h.host === 'social-unlock.com' && /^\/([^/]+)/.test(h.pathname)) redirect('https://social-unlock.com/redirect/' + RegExp.$1);
  if (h.host === 'pixeldrain.com' && HREF.includes('/u/')) redirect(HREF.replace('/u/', '/api/file/') + '?download');
  if ((h.host === 'www.google.com' || h.host === 'google.com') && h.pathname === '/url') redirect(h.searchParams.get('q') || h.searchParams.get('url'));
  if ((h.host === 'shrs.link' || h.host === 'shareus.io') && /^\/old\/([^/]+)/.test(h.pathname)) redirect('https://jobform.in/?link=' + RegExp.$1);
  if (h.host === 'gamezigg.com' && h.pathname === '/verify/' && /^\?([^&]+)/.test(h.search)) redirect('https://get.megafly.in/' + RegExp.$1);

  // --- per-site overrides (user-defined) ---
  try { const ov = JSON.parse(cfgGet('overrides', '{}')); if (ov[HOST]) { const o = ov[HOST]; if (o.selector) waitForElm(o.selector, a => redirect(a.href || a.textContent)); if (o.click) DoIfExists(o.click, o.delay || 2); } } catch {}
}

/* ===================== TIER 2: local engines (no third-party backend) ===================== */
async function localWorkink(ctx) {
  const p = location.pathname;
  if (p === '/' || p.startsWith('/token/') || p.startsWith('/api/v2/destination') || HOST === 'outgoing.work.ink' || HOST === 'paste.work.ink') return;
  NoFocus(); BoostTimers(50);
  const realOpen = W.open.bind(W);
  W.open = (u, n, f) => { const w = realOpen(u, n, f); if (w) setTimeout(() => { try { w.close(); } catch {} }, 8000); return w; };
  await ready();
  const clicked = new WeakSet(); const deadline = Date.now() + ctx.budget;
  while (Date.now() < deadline && !state.finished) {
    const dest = [...document.querySelectorAll('a[href]')].find(a => visible(a) && isExt(a.href) && /destination|get link|open link|continue to/i.test(a.textContent));
    if (dest) return ctx.finish(dest.href);
    if (captchaPresent() && !captchaSolved()) { uiStatus('work.ink: solve the captcha to continue…'); await sleep(1500); continue; }
    for (const b of document.querySelectorAll('button, a[role="button"], [class*="btn"]')) {
      if (!visible(b) || b.disabled || clicked.has(b)) continue;
      const t = (b.textContent || '').trim().toLowerCase();
      if (/^(continue|next|i'?ve completed|completed|verify|claim|get link|destination|open link|proceed|start|unlock)/.test(t) && t.length < 60) { clicked.add(b); try { b.click(); } catch {} }
    }
    for (const s of document.querySelectorAll('[class*="social"] button, [class*="task"] button, [class*="offer"]')) { if (visible(s) && !clicked.has(s)) { clicked.add(s); try { s.click(); } catch {} } }
    await sleep(1500);
  }
}
async function localLinkvertise(ctx) {
  const r = BpParams.get('r');
  if (r) { const d = b64d(r); if (d && isExt(d)) return ctx.finish(d); }
  const m = location.pathname.match(/^\/(\d+)\/([^/?#]+)/);
  if (m) {
    try {
      const base = 'https://publisher.linkvertise.com/api/v1/redirect/link';
      const stat = await gmReq('GET', `${base}/static/${m[1]}/${m[2]}`);
      const id = stat?.data?.link?.id;
      if (id) {
        const serial = btoa(JSON.stringify({ timestamp: Date.now(), random: '6548307', link_id: id }));
        const tgt = await gmReq('POST', `${base}/${m[1]}/${m[2]}/target?serial=${encodeURIComponent(serial)}`, { serial });
        const u = tgt?.data?.target; if (u && isExt(u)) return ctx.finish(u);
      }
    } catch (e) { log('lv api failed -> DOM', e.message); }
  }
  await ready();
  const clicked = new WeakSet(); const deadline = Date.now() + ctx.budget;
  while (Date.now() < deadline && !state.finished) {
    const final = [...document.querySelectorAll('a[href]')].find(a => visible(a) && isExt(a.href) && /get link|download|continue|destination/i.test(a.textContent));
    if (final) return ctx.finish(final.href);
    for (const b of document.querySelectorAll('button, a')) {
      if (!visible(b) || clicked.has(b)) continue;
      const t = (b.textContent || '').trim().toLowerCase();
      if (/free access|continue|get link|next|proceed|skip/i.test(t) && t.length < 50 && !/premium|subscribe|login/i.test(t)) { clicked.add(b); try { b.click(); } catch {} }
    }
    await sleep(2000);
  }
}
async function localRekonise() {
  await ready();
  const ng = document.getElementById('ng-state');
  if (!ng) { const r = await gmReq('GET', 'https://api.rekonise.com/social-unlocks' + location.pathname); if (r?.url) redirect(r.url); return; }
  try {
    const n = JSON.parse(ng.textContent); let slug = '', token = '';
    for (const k in n) for (const t in n[k]) if (t === 'b') for (const l in n[k][t]) {
      if (l === 'actions') { const acts = n[k][t][l]; for (const a in acts) { let val, type; for (const p in acts[a]) { if (p === 'value') val = acts[a][p]; if (p === 'type') type = acts[a][p]; } await gmReq('POST', 'https://api.rekonise.com/traffic/action-completed', { actionType: type, actionValue: val, slug }); } }
      if (l === 'slug') slug = n[k][t][l];
      if (l === 'unlock_token') token = n[k][t][l];
    }
    await sleep(5000);
    for (let i = 0; i < 10; i++) { const r = await gmReq('GET', `https://api.rekonise.com/social-unlocks/${slug}/unlock?token=${token}`); if (r?.url) return redirect(r.url); if (r?.snippet?.content) { GM_setClipboard(r.snippet.content); return uiStatus('Rekonise snippet copied to clipboard'); } await sleep(1000); }
  } catch (e) { log('rekonise', e.message); }
}
async function localLockr(ctx) {
  await ready();
  const slug = location.pathname.split('/').filter(Boolean)[0]; if (!slug) return;
  const dom = HOST.endsWith('lockr.net') ? 'lockr.net' : 'lockr.so';
  const cap = localStorage.getItem('lockr:capClientId'), sess = sessionStorage.getItem('lockr:lockerSession:' + slug);
  const view = await gmReq('GET', `https://${dom}/api/v1/lockers/${slug}/view?lang=en-GB&cap_client_id=${cap}&session_id=${sess}`);
  const d = view?.data; if (!d) return;
  const { token, tasks, user_id, session_id, setup } = d;
  for (let i = 0; i < tasks.length; i++) {
    const t = tasks[i]; uiStatus(`lockr: task ${i + 1}/${tasks.length}…`);
    await gmReq('POST', `https://${dom}/${slug}`, [{ taskId: t.id, device: 'DESKTOP', country: 'GB', position: i + 1, network: t.network, setup, session_id, cap_client_id: cap, pageId: slug, publisherId: user_id }]);
    const t0 = Date.now(); let done = false;
    while (!done && Date.now() - t0 < 90000 && !state.finished) { try { const r = await gmReq('GET', `https://${dom}/api/v1/lockers/${slug}/task?token=${token}`); if (r?.data?.success === true) done = true; } catch {} if (!done) await sleep(5000); }
  }
  const t0 = Date.now();
  while (Date.now() - t0 < 90000 && !state.finished) { try { const r = await gmReq('GET', `https://${dom}/api/v1/lockers/${slug}/unlock?token=${token}`); if (r?.data?.target) return ctx.finish(r.data.target); } catch {} await sleep(5000); }
}
/* LootLabs: full local protocol (ported from Evade at(), no backend) */
async function localLootlabs(ctx) {
  if (location.pathname === '/' || location.pathname === '') return;
  const inject = code => { const s = document.createElement('script'); s.textContent = code; document.documentElement.appendChild(s); s.remove(); };
  const attr = k => document.documentElement.getAttribute(k);
  inject("window.fetch=(function(o){return function(){var u=typeof arguments[0]==='string'?arguments[0]:(arguments[0]&&arguments[0].url);if(u&&u.indexOf('/tc')!==-1&&arguments[1]&&arguments[1].method==='POST'&&!window.__mlbTc){return new Promise(function(){});}return o.apply(this,arguments);};})(window.fetch);");
  await ready();
  const p = await waitFor(() => { inject("document.documentElement.setAttribute('data-ll-p',(typeof p!=='undefined'&&p)?JSON.stringify(p):'null');"); const v = attr('data-ll-p'); return v && v !== 'null' ? JSON.parse(v) : null; }, 15000);
  if (!p) return log('lootlabs: p never available');
  inject("document.documentElement.setAttribute('data-ll-botd',JSON.stringify(document.botd||null));document.documentElement.setAttribute('data-ll-botds',document.session||'');");
  await sleep(300);
  let s; try { const txt = await (await fetch('//' + p.CDN_DOMAIN + '/?tid=' + p.TID + '&params_only=1')).text(); s = JSON.parse('[' + txt.slice(1, -2) + ']'); } catch { return; }
  const tcUrl = 'https://' + s[29] + '/tc';
  const session = String(Math.floor(9 * Math.random() + 1) + Array(16).fill().map(() => Math.floor(10 * Math.random())).join('') + Math.floor(10 * Math.random()));
  let cookieId = localStorage.getItem('ll_cookie_id'); if (!cookieId) { cookieId = String(Math.floor(9e8 * Math.random()) + 1e8); localStorage.setItem('ll_cookie_id', cookieId); }
  let taboola = ''; try { const t = JSON.parse(localStorage.getItem('taboola_user_sync')); if (t?.expiry && Date.now() <= t.expiry) taboola = t.value; } catch {}
  const payload = { tid: p.TID, bl: [1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,42,43,44,45,46,47,48,49,50,51,52,53], session, max_tasks: 1, design_id: 135, cur_url: HREF, doc_ref: document.referrer, tier_id: p.TIER_ID, num_of_tasks: '1', is_loot: true, rkey: p.KEY, cookie_id: cookieId, offer: p.OFFER || '0', ver: 'v1', test_unlocker_app: -1, allow_unlocker: true, show_unlocker: p.SHOW_UNLOCKER !== false, desktop_design: 0, unlocker_only: 0, additional_info: {}, taboola_user_sync: taboola };
  const botd = attr('data-ll-botd'); if (botd && botd !== 'null') payload.botd = botd;
  const botds = attr('data-ll-botds'); if (botds) payload.botds = botds;
  const puid = BpParams.get('puid'); if (puid) payload.puid = puid;
  inject(`(async()=>{try{window.__mlbTc=true;const r=await fetch(${JSON.stringify(tcUrl)},{method:'POST',headers:{'Content-Type':'application/json'},credentials:'include',mode:'cors',redirect:'follow',body:${JSON.stringify(JSON.stringify(payload))}});document.documentElement.setAttribute('data-ll-tc-status',String(r.status));document.documentElement.setAttribute('data-ll-tc-response',await r.text());}catch(e){document.documentElement.setAttribute('data-ll-tc-status','error');}})();`);
  const tc = await waitFor(() => attr('data-ll-tc-status') ? { status: attr('data-ll-tc-status'), response: attr('data-ll-tc-response') } : null, 30000);
  if (!tc || tc.status !== '200') return;
  let cats; try { cats = JSON.parse(tc.response); } catch { return; }
  if (!cats?.length) return;
  cats.filter(c => c.task_id !== 41 && c.postback_url).forEach(c => GM_xmlhttpRequest({ method: 'GET', url: c.postback_url, headers: { Referer: location.origin + '/', Origin: location.origin } }));
  cats = cats.filter(c => c.task_id === 41); if (!cats.length) return;
  const urids = cats.map(c => c.urid), taskIds = cats.map(c => c.task_id);
  const C = Number(String(urids[0]).substr(-5)) % 3, E = s[9], tdHost = s[29];
  const M = 'https://' + C + '.' + E, P = cats[0].session_id || session;
  for (let i = 0; i < cats.length; i++) {
    const t = cats[i];
    inject(`navigator.sendBeacon(${JSON.stringify('https://enaightdecipie.com?event=task_clicked&session_id=' + P + '&info=' + (i + 1))});`);
    inject(`navigator.sendBeacon(${JSON.stringify(M + '/st?uid=' + t.urid + '&cat=' + t.task_id)});`);
    if (t.task_id === 41 && t.ad_url) { const box = document.createElement('div'); box.style.cssText = 'position:fixed;top:20%;left:50%;transform:translateX(-50%);z-index:2147483646;width:500px;height:500px;max-width:90vw;max-height:70vh;background:#fff;border-radius:10px;overflow:hidden;'; const f = document.createElement('iframe'); f.src = t.ad_url; f.style.cssText = 'width:100%;height:100%;border:0;'; box.appendChild(f); document.body.appendChild(box); }
    if (t.auto_complete_seconds !== undefined) setTimeout(() => inject(`navigator.sendBeacon(${JSON.stringify(M + '/p?uid=' + t.urid)});`), t.auto_complete_seconds * 1000);
  }
  const wsUrl = 'wss://' + C + '.' + E + '/c?uid=' + urids.join(',') + '&cat=' + taskIds.join(',') + '&key=' + p.KEY + '&session_id=' + P + '&is_loot=1&tid=' + p.TID;
  inject(`(function(){var ws=new WebSocket(${JSON.stringify(wsUrl)});ws.onopen=function(){setTimeout(function(){ws.send('0');setInterval(function(){ws.send('0');},10000);},10000);};ws.onmessage=function(e){document.documentElement.setAttribute('data-ll-ws-msg',e.data);document.documentElement.dispatchEvent(new CustomEvent('ll-ws-msg'));};})();`);
  const xorDecode = e => { const n = atob(e), key = n.substring(0, 5), rest = n.substring(5); let out = ''; for (let i = 0; i < rest.length; i++) out += String.fromCharCode(rest.charCodeAt(i) ^ key.charCodeAt(i % key.length)); return out; };
  const done = new Set(); let rMsg = null;
  document.documentElement.addEventListener('ll-ws-msg', () => {
    const msg = attr('data-ll-ws-msg'); if (!msg) return;
    if (msg.includes('r:')) { rMsg = msg.replace('r:', ''); if (done.size >= cats.length || (cats[0].test_choose === 1 && done.size >= 2)) { const u = xorDecode(rMsg); if (isExt(u)) ctx.finish(u); } return; }
    if (msg === 'Refresh Page') return location.reload();
    const parts = msg.split(','); if (parts.length >= 2) {
      const [urid, cat, ac] = parts; done.add(urid);
      try { localStorage.setItem('t' + cat, JSON.stringify({ value: 1, expiry: null })); } catch {}
      inject(`fetch(${JSON.stringify('https://' + tdHost + '/td?ac=' + (ac || 'auto_complete') + '&urid=' + urid + '&cat=' + cat + '&tid=' + p.TID)},{method:'GET',redirect:'follow',credentials:'include',mode:'cors'}).then(r=>r.text());`);
      if ((done.size >= cats.length || (cats[0].test_choose === 1 && done.size >= 2)) && rMsg) { const u = xorDecode(rMsg); if (isExt(u)) ctx.finish(u); }
    }
  });
  await waitFor(() => state.finished || null, ctx.budget, 1000);
}
async function localBstlar() {
  Listener(o => {
    try {
      if (!o.responseText?.includes('tasks')) return;
      const resp = JSON.parse(o.responseText);
      const xsrf = (document.cookie.match(/XSRF-TOKEN=([^;]+)/) || [])[1];
      fetch('https://bstlar.com/api/link-completed', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-xsrf-token': decodeURIComponent(xsrf || '') }, body: JSON.stringify({ link_id: resp.link.id }) })
        .then(r => r.text()).then(u => { if (/^https?:/.test(u)) redirect(u); });
    } catch {}
  });
}
function localSnipe() {
  window.addEventListener('message', e => { const d = e?.data; if (d && typeof d === 'object' && d.__mlbDest && typeof d.url === 'string' && /^https?:/.test(d.url)) redirect(d.url); });
}

/* ===================== deferred tricks (ported) ===================== */
function megaEnlace() {
  if (!/(mega-enlace|acortados).com|tulink.org/.test(HREF)) return;
  const e = c => {
    const o = new XMLHttpRequest(); o.open('POST', '/check.php', true); o.setRequestHeader('Content-type', 'application/x-www-form-urlencoded'); o.send('a');
    const t = atob(W.ext_site).replace(/[a-z]/gi, x => String.fromCharCode(x.charCodeAt(0) + (x.toLowerCase() <= 'm' ? 13 : -13)));
    let n = c.replaceAll('\\"', '"'); n = n.replace("'+ api_key+ '", W.api_key).replace("'+ link_out+ \"", W.link_out).replace(/action="'\+ .*?\+ '"/, `action="${t}"`);
    const form = new DOMParser().parseFromString(n, 'text/html').querySelector('form');
    const r = new XMLHttpRequest(); r.open('POST', t, true); r.send(new FormData(form)); W.tab2 = W; postMessage('_clicked_b', location.origin);
  };
  W.Function.prototype.constructor = new Proxy(W.Function.prototype.constructor, {
    apply: (o, t, n) => {
      if (n[1] && n[1].includes('api_key')) {
        try {
          const a = n[1].match(/window\.open\(.*?\(atob\(main_site\)\).*?("\/.*\.php\?.*=").*?("&.*?=").*?(api_key),"view"/);
          const c = n[1].match(/<form target=[\s\S]*?<\/form>/)[0];
          n[1] = n[1].replace('window.location.href', 'var nulled').replace('window.open(f', 'location.assign(f');
          if (W.link_out && W.api_key && a && c) {
            const go = () => { const btn = document.querySelector('input[type="button"][id="contador"][value="IR AL ENLACE"]'); if (!btn) { e(c); const id = setInterval(() => { const b = document.querySelector('input[type="button"][id="contador"][value="Ir al enlace"]'); if (b) { b.click(); clearInterval(id); } }, 1000); } else btn.click(); };
            document.readyState === 'loading' ? window.addEventListener('load', go, { once: true }) : go();
          }
        } catch {}
      }
      return Reflect.apply(o, t, n);
    }
  });
}
function rinku() {
  const re = /(actualpost|americanstylo|beautifulfashionnailart|dadinthemaking|glowandglamcorner|listofthis|lobirtech|travelperi|vepiv|seydisehirmansethaber|turkiyertg|tophotelsukraine|balatroltd|tenorminiuk|icryptowin|chronoat|ecoinfotec|bcsclass|mainitbd|newselab|dizok|uzaay|tophistoryview|9sblog|ubnem|techavash|6harfli|professionaley|playghub|apkvmod|apkallworld|techoflix|toplistee|games2mobile|nivtu|bflig|jplna|bilgilendirici|zoninews|smoplay|m-womenstyle|bnirfinance|fuyde|infoguidebd|worthtester|4kphotoediting|befinja|djbassking|telefonzilsesi|csyildizi|verli|thejessiek|fabriksite|mealold|nameortho|ebanglapro|gyoblog|zulgame|arabe-tech|mclox|anlikgb|yogatrick|barlianta|desimonthdate|jobpagol|cararabic|esladvice).com|(makego|sakazi|momge|englishgrammarpro|arab-plus).net|askerlikforum.com.tr|misterio.ro|(forp|bevery|fanuze|twogamehup|muskokay|zingif).xyz|gamcabd.org|gamerking.shop|nidbd.me|postalcode.com.pk/;
  if (!re.test(HREF)) return;
  ready().then(() => {
    if (!HREF.includes('/posts/')) return;
    if (![...document.querySelectorAll('style')].some(s => s.textContent.includes('card-container'))) return;
    W.dispatchEvent(new Event('scroll'));
    for (let i = 0; i < 3; i++) { const k = 'mustClickAd' + i; if (sessionStorage.getItem(k) === '1') { sessionStorage.setItem(k, '0'); location.replace(HREF); } sessionStorage.setItem(k, '0'); }
    const btn = document.querySelector('button[class*="btn-"]');
    if (btn) { const obs = new MutationObserver(() => { const disp = getComputedStyle(btn.parentElement.parentElement).display; if (!btn.disabled && disp !== 'none') { btn.click(); obs.disconnect(); } }); obs.observe(document.body, { childList: true, subtree: true }); obs.observe(btn, { attributes: true, attributeFilter: ['disabled'] }); setTimeout(() => { btn.parentElement.parentElement.style.display = 'block'; }, 10000); }
  });
}
function pasterSo() {
  if (!/^https:\/\/paster\.so\/\w+/.test(HREF)) return;
  const excluded = ['paster.so', 'google.com', 'cloudflareinsights.com', 'wikipedia.com', 'w3.org', 'hcaptcha.com', 'gstatic.com'];
  window.addEventListener('load', () => {
    const urls = [...new Set((document.documentElement.outerHTML.match(/(?:https?|ftp):\/\/[^\s/$.?#].[^\s"]+/g) || []).map(u => u.split('\\')[0]))].filter(u => !excluded.some(d => u.includes(d)));
    if (urls.length === 1) redirect(urls[0]);
    else if (urls.length > 1) { const o = document.createElement('div'); o.style.cssText = 'position:fixed;top:50%;right:20px;transform:translateY(-50%);padding:10px;border-radius:5px;z-index:2147483647;background:rgba(0,0,0,.9);color:#fff;'; o.innerHTML = '<h3>URLs found:</h3>' + urls.map(u => `<div><a href="${u}" target="_blank" style="color:#9fe8d8">${u}</a></div>`).join(''); document.body.appendChild(o); }
    else if (REMOTE()) adbypass();
  });
}
function profitsfly() {
  const re = /^https:\/\/(.*\.|)(playonpc.online|(quins|megahosting).us|(tradeshowrating|historyofyesterday|retrotechreborn|insurelean|ecosolardigest|finance240|2wheelslife|ngebike).com|gally.shop|(qanin|ivnlnews|jobvox|gfcg).xyz|evegor.net|freeat30.org|droplink.co)\/.*/;
  if (!re.test(HREF)) return;
  ready().then(() => {
    W.assDidCkeDone = true; W.youtubeVideoStepProceed?.();
    if (document.title === 'Shortened link (Waiting)' && !HREF.includes('continue=true')) location.href = HREF + '&continue=true';
    W.wT9882 = 7;
    setInterval(() => { if (W.wT9882 > 7) W.wT9882 = 1; const u = bp('.unblocker-container'); if (u) u.style.display = 'none'; if (/Less than.+passed between actions.+try again/.test(document.body.textContent)) location.reload(); }, 1000);
    const protect = el => { if (!el.__p) { el.remove = () => {}; el.__p = true; } };
    bp('button', true).forEach(protect);
    new MutationObserver(ms => ms.forEach(m => { m.addedNodes.forEach(n => n.tagName === 'BUTTON' && protect(n)); m.removedNodes.forEach(n => { if (n.tagName === 'BUTTON') { m.target.appendChild(n); protect(n); } }); })).observe(document.body, { childList: true, subtree: true });
  });
}
function soractrl() {
  if (!/quickeemail.com/.test(HREF)) return;
  const fake = { isTrusted: true, originalEvent: { isTrusted: true } };
  const id = setInterval(() => {
    if (typeof W.jQuery !== 'undefined') {
      clearInterval(id);
      const orig = W.jQuery.fn.on;
      W.jQuery.fn.on = function (ev, sel, h, ...rest) {
        if (ev === 'click' && (this.is('#soralink-human-verif-main') || sel === '#generater' || this.is('#showlink'))) { if (typeof sel === 'function') sel(fake); else if (typeof h === 'function') h(fake); }
        return orig.call(this, ev, sel, h, ...rest);
      };
      if (!document.getElementById('soralink-human-verif-main')) setInterval(() => { try { W.jQuery('#pleasewaits').hide(); W.jQuery('#showlink').show(); } catch {} }, 1000);
    }
  }, 100);
}
function acortalink() {
  if (!/acortalink.(me|net)/.test(HREF)) return;
  window.addEventListener('load', () => { popupsToRedirects(); bp('#contador')?.click(); });
  window.addEventListener('message', e => { if (e?.data?.includes?.('__done__') && e.data.length < 9) Object.defineProperty(e, 'source', { value: '' }); }, true);
  const obs = new MutationObserver(() => { if (bp('a.button#contador')) { obs.disconnect(); setTimeout(() => postMessage('__done__'), 100); } });
  obs.observe(document, { childList: true, subtree: true });
}
/* Konf-style block: psa.wf / go2 / cashgrowth / ravellawfirm / themezon / mrproblogger / fc.lc / tpi / uiil / get-to */
function konfBlock() {
  const b64 = v => { try { return atob(v.replace(/-/g, '+').replace(/_/g, '/')); } catch { return null; } };
  const isGo2 = u => { try { const x = new URL(u); return x.hostname === 'go2.pics' && x.pathname === '/go2'; } catch { return false; } };
  const unGo2 = u => { try { return b64(new URL(u).searchParams.get('id')); } catch { return null; } };
  const go2Chain = start => { let cur = start; for (let i = 0; i < 8; i++) { const d = unGo2(cur); if (!d) break; if (isGo2(d)) { cur = d; continue; } return redirect(d); } };
  if (HOST === 'psa.wf' && location.pathname.startsWith('/goto/')) { const real = W.setTimeout; W.setTimeout = (fn, _d, ...a) => real(fn, 0, ...a); const jump = () => { const f = document.forms?.redirect; if (f) { try { f.submit(); } catch {} return true; } return false; }; if (!jump()) { document.addEventListener('DOMContentLoaded', jump, { once: true }); window.addEventListener('load', jump, { once: true }); } return; }
  if (HOST === 'go2.pics' && location.pathname === '/go2') { const d = unGo2(HREF); if (d) isGo2(d) ? go2Chain(d) : redirect(d); return; }
  if (/cashgrowth.online|starkroboticsfrc.com/.test(HOST)) { hookFetch('/api/session/', d => { if (d.redirect) redirect(d.redirect); else if (d.data?.finalRedirect) redirect(d.data.finalRedirect); }); setInterval(() => bp('#delete-session-btn')?.click(), 500); return; }
  if (/ravellawfirm.com/.test(HOST)) { ready().then(() => { let n = 0; const id = setInterval(() => { n++; let dest = null; for (const i of bp('astro-island', true)) { const m = (i.getAttribute('props') || '').match(/"finalDestination":\[\d+,"([^"]+)"\]/); if (m) { dest = m[1]; break; } } if (!dest && n < 50) return; clearInterval(id); if (dest) isGo2(dest) ? go2Chain(dest) : redirect(dest); }, 100); }); return; }
  if (/themezon.net/.test(HOST)) { ready().then(() => { const id = setInterval(() => { const v = bp('input[name="newwpsafelink"]'), n = bp('#nextPage a'); if (v) { clearInterval(id); const f = document.createElement('form'); f.method = 'POST'; f.action = '/?redirect_to=random'; const h = document.createElement('input'); h.type = 'hidden'; h.name = 'newwpsafelink'; h.value = v.value; f.appendChild(h); document.body.appendChild(f); f.submit(); } else if (n) { clearInterval(id); redirect(n.href); } }, 500); }); return; }
  if (/mrproblogger.com/.test(HOST)) { Listener(o => { if (o.url.includes('/links/go')) { try { const r = JSON.parse(o.responseText); if (r.url) redirect(r.url); } catch {} } }); ready().then(() => { const id = setInterval(() => { const b = bp('a.get-link, #btn-get-link, #get-link-btn, button#go-submit'); if (b && visible(b) && !b.disabled) { b.click(); clearInterval(id); } }, 1000); }); return; }
  if (/fc-lc|fc.lc|jobzhub/.test(HOST)) { ready().then(() => { const id = setInterval(() => { const b = bp('#invisibleCaptchaShortlink'), c = bp('textarea[name$="captcha-response"]'); if (b && c) { if (c.value.length > 10) { clearInterval(id); b.disabled = false; b.click(); } return; } const m = document.documentElement.innerHTML.match(/REDIRECT_URL\s*=\s*"([^"]+)"/); if (m) { clearInterval(id); redirect(m[1]); return; } const f = bp('input[name="fdata"]'); if (f) { clearInterval(id); fetch('?start_countdown=1').then(r => r.json()).then(d => { f.value = d.rand; f.closest('form').submit(); }); return; } const f12 = bp('#form12'); if (f12) { clearInterval(id); fetch('https://fc.lc/links/go', { method: 'POST', body: new FormData(f12) }).then(r => r.json()).then(d => d.url && redirect(d.url)); } }, 500); }); return; }
  if (/tpi.li|oii.la/.test(HOST)) { ready().then(() => { const id = setInterval(() => { const m = document.documentElement.innerHTML.match(/aHR0c[a-zA-Z0-9+/=]+/); if (m) { const d = atob(m[0]); if (d.includes('http') && !d.includes(HOST)) { clearInterval(id); redirect(d); return; } } const c = bp('input[name="cf-turnstile-response"]'), b = bp('#continue, button[type="submit"]'); if (c?.value && b) { clearInterval(id); b.click(); } }, 500); }); return; }
  if (/bitcotrade.net|mobiend.com|adurl.io/.test(HOST)) { Listener(o => { if (o.url.includes('/links/go')) { try { const r = JSON.parse(o.responseText); if (r.url) redirect(r.url); } catch {} } }); ready().then(() => { const id = setInterval(() => { const b = bp('#go_d'); if (b?.href?.startsWith('http')) { clearInterval(id); redirect(b.href); } }, 500); }); return; }
  if (/uiil.ink/.test(HOST)) { W.open = () => {}; ready().then(() => { const id = setInterval(() => { const c = bp('input[name="cf-turnstile-response"]'), b = bp('#invisibleCaptchaShortlink'); if (c?.value && b && !b.disabled) b.click(); const f = bp('#go-link'), s = bp('#go-submit'); if (f && s && visible(s) && !s.disabled) { clearInterval(id); f.submit(); } const l = bp('a.get-link, #get-link'); if (l?.href?.startsWith('http')) { clearInterval(id); redirect(l.href); } }, 1000); }); return; }
  if (HOST === 'get-to.link') { ready().then(() => { const id = setInterval(() => { const b = bp('a.btn.btn-primary, a.btn.btn-secondary, a.get-link'); if (b?.href?.startsWith('http')) { clearInterval(id); redirect(b.href); } }, 500); }); return; }
}
/* Latin/Spanish + misc decoders (ported from BASS "Extra bypasses") */
function extraDecoders() {
  const u = HREF;
  const rot13 = s => s.replace(/[a-zA-Z]/g, c => String.fromCharCode((c.charCodeAt(0) % 32 + 13) % 26 + (c < 'a' ? 65 : 97)));
  if (/(mundopolo.net|myfirstdollar.net|adsense.tupaste.top|acorta2.com|web.admoneyclick.net|acortaphd.live|onlypc.net|link.manudatos.com)/.test(u) && u.includes('#!')) redirect(decodeURIComponent(atob(atob(atob(u.split('#!')[1])))));
  if (/(mayas.travel|eldiario24hrs.com|comomedir.com|aplicacionpara.org|constanteonline.com)\/api/.test(u)) redirect(decodeURIComponent(u.split('&url=')[1].split('&')[0]));
  if (/safez.es/.test(u) && u.includes('o.php?l=')) redirect(decodeURIComponent(atob(atob(atob(u.split('o.php?l=')[1].split('|')[0])))));
  if (/acorte.xyz/.test(u) && u.includes('&target=')) redirect(atob(u.split('&target=')[1]));
  if (/(desbloquea|drivelinks).me|(acortame-esto|recorta-enlace|enlace-protegido|super-enlace).com|short-info.link/.test(u) && u.includes('/s.php?i=')) redirect(rot13(atob(atob(atob(atob(atob(u.split('/s.php?i=')[1])))))));
  if (/(adclicker.(io|info)|(discoveryultrasecure|yourihollier).com)\/url/.test(u) && u.includes('/url/#')) { let d = decodeURIComponent(atob(atob(atob(u.split('/url/#')[1])))); if (d.includes('&amp;url=')) d = d.split('&amp;')[1]; const p = new URLSearchParams(d).get('url'); if (p) redirect(p); }
  if (/mh.gourlpro.com/.test(u) && u.includes('#')) redirect(atob(atob(atob(u.split('#')[1]))));
  if (/tumangasdd.com/.test(u) && u.includes('#')) redirect(decodeURIComponent(atob(atob(atob(u.split('#')[1]))).split('url=')[1]));
  if (/dw-anime.net\/short\/\?anonym=/.test(u)) redirect(atob(u.split('?anonym=')[1]));
  if (/sexyforums.com\/redirect/.test(u) && u.includes('?to=')) redirect(atob(u.split('?to=')[1]).replace('amp;', ''));
  if (/forum.(sexyegirls|sorrymother).to\/redirect\?to=/.test(u)) redirect(atob(u.split('?to=')[1]));
  if (/sphinxanime.com\/short/.test(u) && u.includes('?anonym=')) redirect(atob(u.split('?anonym=')[1]));
  if (/japanpaw.com\/out/.test(u)) redirect(atob(u.split('out/?')[1]));
  if (/1v.to\/t/.test(u)) redirect(atob(atob(atob(atob(atob(u.split('/t/')[1]).replace('+P', ''))))));
  if (/linkspy.cc/.test(u) && u.includes('aHR0')) { const d = atob('aHR0' + u.split('aHR0')[1]); const p = new URLSearchParams(d.includes('?') ? d.split('?')[1] : '').get('url'); if (!p) redirect(d); else if (/^https?:/.test(p)) redirect(p); else { const dp = b64d(p); if (dp) redirect(dp); } }
  if (/www.ovagames.com\/.*\.html$/.test(u)) window.addEventListener('load', () => bp('a[href*="https://l4s.cc/q/e/1f/aHR0"]', true).forEach(a => { const d = atob(a.getAttribute('href').split('/1f/')[1]); const p = new URLSearchParams(d.includes('?') ? d.split('?')[1] : '').get('url'); a.href = p ? atob(p) : d; }));
  if (/dramaday.me\/[^/]+\/$/.test(u)) window.addEventListener('load', () => bp('a[href*="https://l4s.cc/q/e/482/"]', true).forEach(a => { a.href = atob(a.getAttribute('href').split('/482/')[1]); }));
  if (/ipamod.com\/redirect-to/.test(u) && u.includes('?s=')) redirect(decodeURIComponent(u.split('?s=')[1]));
  if (/9xflix\.(\w+)\/m\/goto/.test(u)) redirect(u.split('/goto/')[1]);
  if (/moneyblink.com\/ready\/go\?u=/.test(u)) redirect(atob(u.split('?u=')[1]));
  if (/minimilionario.com\/noticia.php\?token=/.test(u)) redirect(atob(u.split('?token=')[1]));
  if (/mastramstories.com\/api.php\?api/.test(u)) redirect(atob(u.split('?api=')[1]));
  if (/click.convertkit-mail.com/.test(u)) { const m = u.match(/.*(aHR0.*)/); if (m) redirect(atob(m[1])); }
  if (/mendationforc.info/.test(u) && u.includes('&cc=')) { const m = decodeURIComponent(atob(u.split('&cc=')[1])).match(/"link":"(.*?)"/); if (m) redirect(m[1]); }
  if (/paster.gg/.test(u) && u.includes('&link=')) redirect(decodeURIComponent(u.split('&link=')[1].split('&')[0]));
  if (/anchoreth.com\/r-adsh\?t=i&v=/.test(u)) redirect(atob(u.split('&v=')[1].split('&')[0]));
  if (/toonhub4u.net\/redirect\/main.php\?url=/.test(u)) redirect(atob(u.split('url=')[1]));
  if (/empebau.eu\/s/.test(u)) ready().then(() => { const m = document.documentElement.innerHTML.match(/let url = "(https?:\/\/[^"]+)";/); if (m) redirect(m[1]); });
  if (/tii.la|oei.la|iir.la|tvi.la|oii.la|tpi.li|lnbz.la/.test(u)) ready().then(() => { const m = document.documentElement.innerHTML.match(/aHR0c[^"]+/g); if (m) { const d = b64d(m[0]); if (d && isExt(d)) redirect(d); } const f = bp('#link-view > form'); if (f) { const i = bp('#link-view > form > input[name=url]'); if (i) f.action = i.value; } });
  if (/pastebin.com\/raw/.test(u)) ready().then(() => { const t = document.body.textContent.trim(); if (/^(?:https?|ftp):\/\//.test(t)) setTimeout(() => redirect(t), 1500); });
  if (/www.(sinsitio.site|dixva.com)\/code\/\?go=/.test(u)) { const dict = { '0': 'z', '1': 'y', '2': 'x', '3': 'w', '4': 'v', '5': 'u', '6': 't', '7': 's', '8': 'r', '9': 'q', 'A': 'p', 'a': 'P', 'B': 'o', 'b': 'O', 'C': 'n', 'c': 'N', 'D': 'm', 'd': 'M', 'E': 'l', 'e': 'L', 'F': 'k', 'f': 'K', 'G': 'j', 'g': 'J', 'H': 'i', 'h': 'I', 'I': 'h', 'i': 'H', 'J': 'g', 'j': 'G', 'K': 'f', 'k': 'F', 'L': 'e', 'l': 'E', 'M': 'd', 'm': 'D', 'N': 'c', 'n': 'C', 'O': 'b', 'o': 'B', 'P': 'a', 'p': 'A', 'q': '9', 'Q': 'Z', 'r': '8', 'R': 'Y', 's': '7', 'S': 'X', 't': '6', 'T': 'W', 'u': '5', 'U': 'V', 'v': '4', 'V': 'U', 'w': '3', 'W': 'T', 'x': '2', 'X': 'S', 'y': '1', 'Y': 'R', 'z': '0', 'Z': 'Q' }; const dec = s => s.split('').map(c => dict[c] || c).join(''); redirect(dec(atob(u.split('?go=')[1]))); }
}

/* ===================== optional remote (opt-in only) ===================== */
function adbypass() { state.finished = true; location.assign('https://adbypass.org/bypass?bypass=' + encodeURIComponent(HREF)); }
function vipBypass() { state.finished = true; location.assign('https://bypass.vip/userscript.html?url=' + encodeURIComponent(HREF) + '&time=10&key=' + cfgGet('vipKey', '')); }
function vipReturn() {
  const raw = BpParams.get('redirect'); let target = /^https?:/.test(raw) ? raw : null;
  if (!target) { try { const d = decodeURIComponent(raw); if (/^https?:/.test(d)) target = d; } catch {} }
  ready().then(() => {
    const c = document.createElement('div'); c.style.cssText = 'position:fixed;inset:0;background:#121212;color:#e0e0e0;display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;z-index:2147483647;font-family:Arial;padding:40px;';
    const hash = target && target.includes('hash=');
    c.innerHTML = `<h2 style="color:#fff">MEGA-LINK-BYPASSER · bypass.vip</h2><div id="cd" style="margin:16px;font-size:1.2em;${hash ? 'color:#ff4d4d;font-weight:bold' : 'display:none'}"></div><button id="go" style="padding:12px 24px;background:#1E88E5;color:#fff;border:0;border-radius:8px;font-size:1.1em;cursor:pointer">Next</button><p style="color:#888;margin-top:20px;word-break:break-all">${target ? target.slice(0, 120) : 'Invalid redirect URL.'}</p>`;
    document.body.appendChild(c);
    const btn = c.querySelector('#go'), cd = c.querySelector('#cd');
    if (!target) { btn.disabled = true; return; }
    if (hash) { let t = 8; const id = setInterval(() => { cd.textContent = `CLICK WITHIN ${t}s BEFORE THE HASH EXPIRES`; t--; if (t < 0) { clearInterval(id); cd.textContent = 'HASH EXPIRED. RETRYING…'; btn.disabled = true; setTimeout(() => location.replace(HREF.split('?')[0]), 3000); } }, 1000); }
    btn.onclick = () => { btn.disabled = true; location.assign(target); };
  });
}
function adbResult() {
  ready().then(() => { const id = setInterval(() => { const p = document.evaluate('/html/body/div[1]/main/div/main/div[1]/div/div[2]/div/p', document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null).singleNodeValue; if (p?.innerText.includes('The resolved url is: ')) { const u = p.innerText.split('The resolved url is: ')[1].trim(); if (u && !u.endsWith('...')) { const a = document.createElement('a'); a.href = /^https?:/.test(u) ? u : 'https://' + u; a.textContent = 'The resolved url is: ' + u; a.style.cssText = 'color:#3366CC;display:block'; p.innerHTML = ''; p.appendChild(a); } clearInterval(id); } }, 2000); });
}

/* ===================== heuristic tier (>75%) ===================== */
function scanB64() { try { const m = document.documentElement.innerHTML.match(/aHR0c[A-Za-z0-9+/=_-]{10,}/); if (!m) return null; const d = b64d(m[0]); if (d && isExt(d)) return d; if (d?.includes('url=')) { const p = decodeChain(d.split('url=')[1].split('&')[0]); if (p) return p; } } catch {} return null; }
function decodeChain(v, depth = 5) {
  if (!v) return null; let cur = String(v); const seen = new Set();
  for (let i = 0; i <= depth; i++) { if (isExt(cur)) return cur; if (seen.has(cur)) break; seen.add(cur); let next = null; try { const d = decodeURIComponent(cur); if (d !== cur) { if (isExt(d)) return d; next = d; } } catch {} const b = b64d(cur); if (b) { if (isExt(b)) return b; next = b; } if (!next) break; cur = next; }
  const r = Decrypter(cur); if (isExt(r)) return r; const rb = b64d(Decrypter(cur)); if (rb && isExt(rb)) return rb; return null;
}
const PARAM_KEYS = ['url', 'u', 's', 'id', 'safe', 'code', 'r', 'go', 'link', 'redirect', 'anonym', 'target', 'data', 'q', 'urls', 'linkAlias', 'web', 'adlinkfly', 'safelink_redirect', 'cc', 'dest', 'destination', 'out', 'to', 'v', 'api', 'token'];
function tryParams() {
  for (const k of PARAM_KEYS) { if (!BpParams.has(k)) continue; const v = BpParams.get(k); const d = decodeChain(v); if (d) return d; const j = (b64d(v) || v).match(/"(?:safelink|link|url)"\s*:\s*"(https?:[^"]+)"/); if (j) { const dj = decodeChain(j[1].replace(/\\\//g, '/')); if (dj) return dj; } }
  const h = location.hash; if (h && h.length > 8) { const d = decodeChain(h.replace(/^#!?/, '')); if (d) return d; }
  for (const [re, fn] of [[/\/goto\/([^/?#]+)/, m => decodeChain(m[1])], [/\/out\/?\?([^#]+)/, m => decodeChain(m[1])], [/\/t\/([^/?#]+)/, m => decodeChain(m[1].replace(/\+P/g, ''))], [/\/away\/([^/?#]+)/, m => decodeChain(m[1])], [/\/s\.php\?i=([^&]+)/, m => decodeChain(m[1])]]) { const m = HREF.match(re); if (m) { const d = fn(m); if (d) return d; } }
  return null;
}
function heuristic() {
  const html = document.documentElement.innerHTML, text = (document.body?.innerText || '').toLowerCase();
  const checks = [
    ['encoded destination in URL/hash', 20, !!tryParams()],
    ['known ad-gate DOM kit', 15, !!bp('#link-view, a.get-link, #tp98, #wpsafe-link, #invisibleCaptchaShortlink, form#go-link, #monetiza, .skipButton, #yuidea, #pro-continue, button#cbt')],
    ['base64 destination blob', 15, !!scanB64() || /safelink_redirect=|window\.open\(['"]https?:/.test(html)],
    ['countdown / skip wording', 10, /(please wait|wait \d+|seconds?|skip (ad|link)|get link|continue to|your link is ready|generate link)/.test(text)],
    ['captcha gate', 10, captchaPresent() && /(verify|human|robot|captcha)/.test(text)],
    ['ad / anti-adblock markers', 10, /adsbygoogle|popunder|adblock|anti[- ]?ad|disable[- ]?devtool/.test(html.toLowerCase())],
    ['short random slug', 5, /^\/[A-Za-z0-9]{5,12}\/?$/.test(location.pathname)],
    ['meta refresh / timed redirect', 10, !!bp('meta[http-equiv="refresh" i]') || /setTimeout\([^)]*location\.(href|replace|assign)/.test(html)],
    ['multiple redirect params', 5, (HREF.match(/[?&](url|u|s|go|redirect|link)=/g) || []).length >= 2],
  ];
  const score = checks.reduce((s, c) => s + (c[2] ? c[1] : 0), 0);
  state.report = { host: HOST, score, checks };
  return score;
}
async function genericEngine(ctx) {
  await ready();
  const p = tryParams(); if (p) return ctx.finish(p);
  const b = scanB64(); if (b) return ctx.finish(b);
  const mr = bp('meta[http-equiv="refresh" i]'); if (mr) { const m = (mr.content || '').match(/url=(.+)/i); if (m && isExt(m[1].replace(/['"]/g, ''))) return ctx.finish(m[1].replace(/['"]/g, '')); }
  let clicks = 0; const deadline = Date.now() + Math.min(ctx.budget, 25000);
  while (Date.now() < deadline && !state.finished && clicks < 6) {
    if (captchaPresent() && !captchaSolved()) { uiStatus('waiting for captcha…'); await sleep(1500); continue; }
    const btn = [...document.querySelectorAll('button, a.btn, input[type="submit"]')].find(e => visible(e) && !e.disabled && /get link|continue|skip|next|proceed/i.test(e.innerText || e.value || '') && !/ad|sponsor|download now/i.test(e.innerText || ''));
    if (btn) { clicks++; try { btn.click(); } catch {} }
    const a = [...document.querySelectorAll('a[href]')].find(e => visible(e) && isExt(e.href) && /get.?link|destination|continue/i.test((e.innerText || '') + (e.className || '')));
    if (a) return ctx.finish(a.href);
    await sleep(1500);
  }
}

/* ===================== orchestrator ===================== */
const mkCtx = (budget) => ({ finish: redirect, budget: budget || 40000 });
async function runEngine(name, fn, budget) {
  if (state.finished) return;
  state.engine = name; uiStatus(name + '…'); log('engine:', name);
  const ctx = mkCtx(budget);
  let timer = null;
  const watchdog = new Promise(res => { let left = budget || 40000; timer = setInterval(() => { if (state.finished) { clearInterval(timer); res(); return; } if (captchaPresent() && !captchaSolved()) return; left -= 1000; if (left <= 0) { clearInterval(timer); res(); } }, 1000); });
  try { await Promise.race([Promise.resolve(fn(ctx)).catch(e => log(name, e.message)), watchdog]); } finally { clearInterval(timer); }
}
async function boot() {
  if (BpParams.has('redirect') && (document.referrer.includes('bypass.vip') || /userscript\.html/.test(HREF))) { vipReturn(); return; }
  if (/^(bypass.city|adbypass.org)$/.test(HOST) && location.pathname.startsWith('/bypass')) { adbResult(); return; }

  // always-on local tricks
  megaEnlace(); rinku(); pasterSo(); profitsfly(); soractrl(); acortalink(); konfBlock(); extraDecoders();
  if (/bstlar.com/.test(HOST)) localBstlar();
  if (/red-square.space|kys.linkvertise.lol|red-square-fallback.luarmor.lol/.test(HOST)) localSnipe();

  // TIER 1: BASS primary
  registerBass();
  if (state.tier === 1) {
    // give BASS handlers time; escalate to local engine 2 if host maps to one
    const ev = EVADE_MAP.find(e => e.re.test(HOST));
    if (ev) { await sleep(6000); if (!state.finished) await runEngine(ev.name, ev.run, ev.budget); }
    else { await sleep(45000); }
    if (!state.finished && REMOTE()) { if (VIP_RE.test(HOST)) vipBypass(); else adbypass(); }
    else if (!state.finished) uiStatus('Local engines exhausted. Click "remote" to try a resolver, or solve manually.');
    return;
  }
  // TIER 2: local engines for mapped hosts not caught by BASS
  const ev = EVADE_MAP.find(e => e.re.test(HOST));
  if (ev) { state.tier = 2; await runEngine(ev.name, ev.run, ev.budget); if (!state.finished && REMOTE()) adbypass(); else if (!state.finished) uiStatus('Local engine exhausted. Click "remote" for a resolver.'); return; }
  // TIER 3: remote-only hosts (only if enabled)
  if (REMOTE() && (VIP_RE.test(HOST) || ADB_RE.test(HOST))) { state.tier = 3; VIP_RE.test(HOST) ? vipBypass() : adbypass(); return; }
  // TIER 4: heuristics on unlisted sites
  if (!cfgGet('heuristics', true)) return;
  if (/\/(login|signin|signup|account|checkout|cart|password)/i.test(location.pathname)) return;
  await ready(); await sleep(1500);
  if (state.finished) return;
  const score = heuristic();
  if (score > 75) { state.tier = 4; uiStatus(`Unlisted ad-link detected (score ${score}/100). Bypassing locally…`); await runEngine('Generic engine', genericEngine, 30000); if (!state.finished) uiStatus('Local bypass failed. Click "remote" to try a resolver.'); }
  else { uiRoot?.remove(); }
}
const EVADE_MAP = [
  { re: /(^|\.)work\.ink$/i, name: 'work.ink (local)', run: localWorkink, budget: 180000 },
  { re: /linkvertise\.com|link-center\.net|link-to\.net|linkvertise\.net|link-target\.net|link-hub\.net|direct-link\.net/i, name: 'Linkvertise (local)', run: localLinkvertise, budget: 120000 },
  { re: /loot-?link|lootlinks|lootdest|links\.lootlabs\.gg|lootlabs\.com|links-loot|linksloot|ultra-links\.net|lootboost\.net|fast-links\.org|loot-reward\.com/i, name: 'LootLabs (local)', run: localLootlabs, budget: 180000 },
  { re: /lockr\.(so|net)$/i, name: 'lockr (local)', run: localLockr, budget: 150000 },
  { re: /rekonise\.com$/i, name: 'Rekonise (local)', run: localRekonise, budget: 60000 },
];
const VIP_RE = /mega-guy\.com|loot-?link|lootlinks|lootdest|lootlabs|links-loot|linksloot|best-links\.org|direct-links?\.(net|org)|link-target\.(net|org)|link-hub\.net|drlinker\.com|megalnk\.com|linkvertise\.com|link-center\.net|adfoc\.us|boost\.ink|cuty\.io|cety\.app|mboost\.me|bst\.gg|booo\.st|mendationforc\.info|paster\.(so|gg)|rekonise\.com|social-unlock\.com|socialwolvez\.com|sub2get\.com|sub2unlock|sub4unlock|subfinal\.com|unlocknow\.net|v\.gd|ytsubme\.com|esohasl\.net|rbscripts\.net|megavip\.store|vip-linknetwork\.com|loot-labs\.com/i;
const ADB_RE = /^(bit\.ly|tinyurl\.com|is\.gd|v\.gd|rebrand\.ly|shorte\.st|sub1s\.com|tinylink\.onl|link2unlock\.com|app\.link2unlock\.com|linkunlocker\.com|lockr\.to|bstlar\.com|empebau\.eu|pastelink\.net|rentry\.(co|xyz)|justpaste\.it|controlc\.com|privatebin\.[a-z.]+|pastebin\.com|gist\.github\.com|telegra\.ph|anotepad\.com)$/i;

/* ===================== menu ===================== */
GM_registerMenuCommand('MLB: Detection report', () => { console.table(state.report ? state.report.checks.map(c => ({ check: c[0], weight: c[1], passed: c[2] })) : [{ note: 'listed site or heuristics off' }]); alert(`mega-link-bypasser v${VERSION}\nHost: ${HOST}\nTier: ${state.tier || 'n/a'}\nEngine: ${state.engine || 'n/a'}\nHeuristic: ${state.report ? state.report.score + '/100' : 'n/a'}\nRemote fallback: ${REMOTE() ? 'ON' : 'OFF'}`); });
GM_registerMenuCommand('MLB: Toggle remote fallback (default OFF)', () => { const v = !REMOTE(); cfgSet('remoteFallback', v); alert('Remote fallback (bypass.vip / adbypass): ' + (v ? 'ON' : 'OFF')); });
GM_registerMenuCommand('MLB: Toggle heuristic engine', () => { const v = !cfgGet('heuristics', true); cfgSet('heuristics', v); alert('Heuristics: ' + (v ? 'ON' : 'OFF')); });
GM_registerMenuCommand('MLB: Force remote (adbypass) now', () => { state.finished = false; adbypass(); });
GM_registerMenuCommand('MLB: Force remote (bypass.vip) now', () => { state.finished = false; vipBypass(); });
GM_registerMenuCommand('MLB: Set bypass.vip key', () => { const k = prompt('bypass.vip key:', cfgGet('vipKey', '')); if (k !== null) cfgSet('vipKey', k.trim()); });
GM_registerMenuCommand('MLB: Add per-site override', () => { const sel = prompt(`CSS selector for ${HOST} whose href/text is the destination (blank to cancel):`, ''); if (!sel) return; const ov = JSON.parse(cfgGet('overrides', '{}')); ov[HOST] = { selector: sel.trim() }; cfgSet('overrides', JSON.stringify(ov)); alert('Override saved for ' + HOST); });
GM_registerMenuCommand('MLB: Check for updates', () => GM_openInTab('https://raw.githubusercontent.com/ffdsafaaidkasdas-star/mega-link-bypasser/main/mega-link-bypasser.js', { active: true }));

boot();
})();
