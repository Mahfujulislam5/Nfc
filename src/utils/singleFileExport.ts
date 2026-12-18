import { ProfileConfig } from '../config/profileConfig';

/**
 * Exports a standalone, zero-dependency single-file HTML/CSS/vanilla-JS digital NFC
 * business card containing encrypted PIN hashing (salted SHA-256 / PBKDF2), multiple
 * phone numbers & emails, dynamic pure-JS SVG QR code generator, vCard 3.0 generator,
 * Web Share API, and full-screen live technology background animation.
 */
export function buildStandaloneHtml(config: ProfileConfig): string {
  const safeJson = JSON.stringify(config).replace(/</g, '\\u003c');
  const titleEscaped = config.name.replace(/[&<>"']/g, (ch) => {
    const map: Record<string, string> = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return map[ch] || ch;
  });

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8" />
<meta name="viewport" content="width=device-width, initial-scale=1.0, viewport-fit=cover" />
<meta name="theme-color" content="#050b12" />
<title>${titleEscaped} — Digital NFC Card</title>
<style>
  :root {
    --bg-deep: #050b12;
    --bg-mid: #0c1b29;
    --cyan: #00e5ff;
    --cyan-soft: #67f0ff;
    --text: #e8f4f8;
    --muted: #93aebc;
    --line: rgba(0, 229, 255, 0.16);
  }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body {
    min-height: 100vh;
    background:
      radial-gradient(ellipse 80% 55% at 50% -10%, rgba(0,229,255,0.14), transparent 65%),
      linear-gradient(165deg, #050b12 0%, #07111c 50%, #0c1b29 100%);
    color: var(--text);
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif;
    line-height: 1.5;
    overflow-x: hidden;
  }
  #techCanvas { position: fixed; inset: 0; width: 100%; height: 100%; pointer-events: none; z-index: 0; }
  .shell {
    position: relative; z-index: 1;
    max-width: 960px; margin: 0 auto; padding: 28px 16px 40px;
    min-height: 100vh; display: flex; flex-direction: column; justify-content: center;
  }
  .grid-layout { display: grid; gap: 20px; grid-template-columns: 1fr; }
  @media (min-width: 820px) { .grid-layout { grid-template-columns: 1.05fr 0.95fr; align-items: stretch; } }
  .panel {
    background: linear-gradient(155deg, rgba(12,27,41,0.74), rgba(6,14,22,0.82));
    backdrop-filter: blur(18px); -webkit-backdrop-filter: blur(18px);
    border: 1px solid var(--line); border-radius: 24px; padding: 28px;
    box-shadow: 0 24px 56px -24px rgba(0,0,0,0.78), inset 0 1px 0 rgba(255,255,255,0.06);
  }
  .identity { text-align: center; display: flex; flex-direction: column; align-items: center; }
  @keyframes orbitSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
  .avatar-stage { position: relative; width: 148px; height: 148px; display: flex; align-items: center; justify-content: center; }
  .avatar-stage svg.orbit { position: absolute; inset: 0; width: 100%; height: 100%; animation: orbitSpin 18s linear infinite; pointer-events: none; }
  .avatar-wrap {
    width: 124px; height: 124px; border-radius: 50%; overflow: hidden;
    border: 1px solid rgba(0,229,255,0.5);
    box-shadow: 0 0 36px -8px rgba(0,229,255,0.45), 0 16px 32px -12px rgba(0,0,0,0.8);
    background: #0c1b29; display: flex; align-items: center; justify-content: center;
    font-size: 36px; font-weight: 700; color: var(--cyan-soft);
  }
  .avatar-wrap img { width: 100%; height: 100%; object-fit: cover; object-position: top; }
  h1 { margin-top: 16px; font-size: 28px; letter-spacing: -0.02em; font-weight: 800; }
  .title { margin-top: 4px; font-size: 15px; font-weight: 600; color: var(--cyan-soft); }
  .motto { margin-top: 10px; font-size: 13px; color: #cde2ec; font-weight: 500; }
  .pillars {
    margin-top: 18px; padding-top: 16px; width: 100%;
    border-top: 1px solid rgba(255,255,255,0.08);
    font-size: 13px; color: var(--muted); display: flex; flex-wrap: wrap;
    justify-content: center; gap: 6px 10px;
  }
  .pillars span.sep { color: rgba(0,229,255,0.45); }
  .quote { margin-top: 16px; font-size: 13px; font-style: italic; color: #a7c0cc; max-width: 360px; }
  .contacts { width: 100%; margin-top: 18px; padding-top: 14px; border-top: 1px solid rgba(255,255,255,0.08); display: flex; flex-direction: column; gap: 8px; text-align: left; }
  .contact-row {
    display: flex; align-items: center; justify-content: space-between; gap: 10px;
    padding: 9px 12px; border-radius: 12px; text-decoration: none; color: var(--text);
    background: rgba(6,15,24,0.58); border: 1px solid rgba(148,197,222,0.12); font-size: 12px;
  }
  .contact-row small { display: block; color: var(--muted); font-size: 10px; }
  .btn-primary {
    width: 100%; min-height: 48px; border: 0; border-radius: 14px; cursor: pointer;
    background: linear-gradient(135deg, #00e5ff, #00b8d4); color: #041017;
    font-size: 14px; font-weight: 700; box-shadow: 0 12px 28px -10px rgba(0,229,255,0.55);
  }
  .action-grid { display: grid; grid-template-columns: repeat(2, 1fr); gap: 10px; margin-top: 12px; }
  .btn-ghost {
    display: flex; align-items: center; justify-content: center; gap: 6px;
    min-height: 46px; border-radius: 13px; text-decoration: none; cursor: pointer;
    background: rgba(12,27,41,0.72); border: 1px solid rgba(148,197,222,0.16);
    color: var(--text); font-size: 13px; font-weight: 600;
  }
  .socials { margin-top: 16px; display: flex; flex-direction: column; gap: 8px; }
  .soc-row {
    display: flex; align-items: center; justify-content: space-between;
    padding: 12px 14px; border-radius: 13px; text-decoration: none; color: var(--text);
    background: rgba(6,15,24,0.55); border: 1px solid rgba(148,197,222,0.11);
  }
  .soc-row small { display: block; font-size: 11px; color: var(--muted); }
  .qr-preview {
    margin-top: 14px; display: flex; align-items: center; gap: 14px;
    padding: 12px; border-radius: 16px; border: 1px solid var(--line); background: rgba(6,15,24,0.55);
    cursor: pointer; width: 100%; color: var(--text); text-align: left;
  }
  .qr-mini { width: 64px; height: 64px; background: #fff; border-radius: 10px; padding: 5px; flex-shrink: 0; }
  .qr-mini svg { width: 100%; height: 100%; display: block; }
  footer { margin-top: 22px; text-align: center; font-size: 12px; color: var(--muted); display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .edit-trigger { background: transparent; border: 1px solid transparent; color: rgba(147,174,188,0.5); font-size: 11px; padding: 6px 12px; border-radius: 999px; cursor: pointer; }
  .edit-trigger:hover { color: var(--cyan-soft); border-color: var(--line); }
  .backdrop { position: fixed; inset: 0; z-index: 40; background: rgba(0,0,0,0.78); backdrop-filter: blur(8px); display: none; align-items: center; justify-content: center; padding: 16px; }
  .backdrop.open { display: flex; }
  .backdrop.drawer { justify-content: flex-end; padding: 0; align-items: stretch; }
  .modal-card { background: #08131f; border: 1px solid var(--line); border-radius: 22px; padding: 24px; width: 100%; max-width: 360px; text-align: center; position: relative; }
  .drawer-card { background: #07111b; border-left: 1px solid var(--line); width: 100%; max-width: 440px; height: 100vh; overflow-y: auto; padding: 24px; display: flex; flex-direction: column; gap: 12px; }
  .field label { display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px; text-align: left; }
  .field input, .field textarea { width: 100%; padding: 10px 12px; border-radius: 10px; font-size: 13px; color: var(--text); background: #0d1d2d; border: 1px solid rgba(148,197,222,0.18); font-family: inherit; }
  .row-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
  .close-btn { position: absolute; top: 14px; right: 14px; background: rgba(255,255,255,0.06); border: 0; color: var(--text); width: 34px; height: 34px; border-radius: 10px; cursor: pointer; }
  .danger-btn { background: rgba(239,68,68,0.12); border: 1px solid rgba(239,68,68,0.35); color: #fca5a5; padding: 10px; border-radius: 10px; cursor: pointer; font-size: 12px; font-weight: 600; }
  .toast { position: fixed; bottom: 20px; left: 50%; transform: translateX(-50%); background: #0c1f30; border: 1px solid rgba(0,229,255,0.4); color: var(--text); padding: 10px 18px; border-radius: 999px; font-size: 13px; z-index: 60; display: none; }
  .toast.show { display: block; }
  @media(prefers-reduced-motion:reduce){ .avatar-stage svg.orbit{animation:none;} #techCanvas{display:none;} }
</style>
</head>
<body>
<canvas id="techCanvas" aria-hidden="true"></canvas>

<div class="shell">
  <main class="grid-layout">
    <section class="panel identity">
      <div class="avatar-stage">
        <svg class="orbit" viewBox="0 0 160 160" fill="none" aria-hidden="true">
          <circle cx="80" cy="80" r="76" stroke="rgba(0,229,255,0.32)" stroke-width="1" stroke-dasharray="22 14 6 14 40 14"/>
          <circle cx="80" cy="4" r="2.2" fill="#67f0ff"/>
        </svg>
        <div class="avatar-wrap" id="avatarWrap"></div>
      </div>
      <h1 id="dispName"></h1>
      <p class="title" id="dispTitle"></p>
      <p class="motto" id="dispMotto"></p>
      <div class="pillars" id="dispPillars"></div>
      <p class="quote" id="dispQuote"></p>
      <div class="contacts" id="dispContacts"></div>
    </section>

    <section class="panel">
      <button class="btn-primary" id="saveVcfBtn">Save Contact (.vcf)</button>
      <div class="action-grid">
        <a class="btn-ghost" id="callBtn">Call Now</a>
        <a class="btn-ghost" id="emailBtn">Email</a>
        <a class="btn-ghost" id="visitBtn" target="_blank" rel="noopener noreferrer">Visit Profile</a>
        <button class="btn-ghost" id="shareBtn">Share Link</button>
      </div>
      <button class="qr-preview" id="openQrBtn">
        <div class="qr-mini" id="miniQr"></div>
        <div>
          <strong style="font-size:13px;display:block;">Dynamic QR Code</strong>
          <small style="color:var(--muted);font-size:12px;" id="qrHost"></small>
        </div>
      </button>
      <div class="socials" id="dispSocials"></div>
    </section>
  </main>

  <footer>
    <div id="dispFooter"></div>
    <button class="edit-trigger" id="editTriggerBtn">Edit Profile</button>
  </footer>
</div>

<div class="backdrop" id="qrModal">
  <div class="modal-card">
    <button class="close-btn" id="closeQrBtn" aria-label="Close">×</button>
    <h2 style="font-size:18px;margin-bottom:4px;">Scan to Connect</h2>
    <p style="font-size:12px;color:var(--muted);margin-bottom:16px;" id="qrUrlLabel"></p>
    <div style="background:#fff;padding:14px;border-radius:16px;display:inline-block;" id="fullQr"></div>
    <div style="margin-top:16px;"><button class="btn-primary" id="copyQrBtn">Copy Link</button></div>
  </div>
</div>

<div class="backdrop" id="pinModal">
  <div class="modal-card">
    <button class="close-btn" id="closePinBtn" aria-label="Close">×</button>
    <h2 style="font-size:18px;margin-bottom:6px;">Admin Access</h2>
    <p style="font-size:12px;color:var(--muted);margin-bottom:14px;">Encrypted PIN verification</p>
    <div class="field">
      <input type="password" inputmode="numeric" id="pinInput" placeholder="Enter PIN" style="text-align:center;font-size:18px;letter-spacing:0.3em;" />
    </div>
    <p id="pinError" style="color:#fca5a5;font-size:12px;margin-top:8px;min-height:18px;"></p>
    <button class="btn-primary" style="margin-top:10px;" id="unlockBtn">Unlock Editor</button>
  </div>
</div>

<div class="backdrop drawer" id="adminModal">
  <div class="drawer-card">
    <div style="display:flex;justify-content:space-between;align-items:center;">
      <h2 style="font-size:18px;">Edit NFC Profile</h2>
      <button class="close-btn" style="position:static;" id="closeAdminBtn" aria-label="Close">×</button>
    </div>
    <div class="field"><label>Name</label><input id="edName" /></div>
    <div class="field"><label>Title</label><input id="edTitle" /></div>
    <div class="field"><label>Motto</label><input id="edMotto" /></div>
    <div class="field"><label>Quote</label><textarea id="edQuote" rows="2"></textarea></div>
    <div class="field"><label>Phone Numbers (one per line: Label | Number)</label><textarea id="edPhones" rows="3"></textarea></div>
    <div class="field"><label>Email Addresses (one per line: Label | Email)</label><textarea id="edEmails" rows="3"></textarea></div>
    <div class="field"><label>Primary URL (QR &amp; vCard)</label><input id="edUrl" /></div>
    <div class="field"><label>Portrait URL</label><input id="edPhoto" /></div>
    <div class="field"><label>Upload Portrait Photo</label><input type="file" id="edPhotoFile" accept="image/*" /></div>
    <div class="field"><label>Core Pillars (comma separated)</label><input id="edPillars" /></div>
    <div class="field"><label>Social Links (one per line: Label | URL)</label><textarea id="edSocials" rows="3"></textarea></div>
    <div class="row-2">
      <div class="field"><label>Footer Tagline</label><input id="edFooterTag" /></div>
      <div class="field"><label>Footer Credit</label><input id="edFooterCred" /></div>
    </div>
    <div style="border-top:1px solid rgba(255,255,255,0.1);padding-top:10px;display:flex;flex-direction:column;gap:8px;">
      <strong style="font-size:12px;color:var(--cyan-soft);">Change PIN (Encrypted SHA-256)</strong>
      <div class="row-2">
        <div class="field"><label>Current PIN</label><input type="password" inputmode="numeric" id="edCurPin" /></div>
        <div class="field"><label>New PIN (4–8 digits)</label><input type="password" inputmode="numeric" id="edNewPin" /></div>
      </div>
      <button class="btn-ghost" id="updatePinBtn">Update Encrypted PIN</button>
    </div>
    <button class="btn-primary" id="saveAdminBtn">Save Changes</button>
    <div class="row-2">
      <button class="btn-ghost" id="exportJsonBtn">Export JSON</button>
      <label class="btn-ghost" style="cursor:pointer;">Import JSON<input type="file" id="importJsonInput" accept="application/json" style="display:none;" /></label>
    </div>
    <button class="danger-btn" id="resetDefaultBtn">Reset to Default</button>
  </div>
</div>

<div class="toast" id="toast"></div>

<script>
(function(){
  const STORAGE_KEY = 'nfc_card_profile_config_v1';
  const DEFAULT_CONFIG = ${safeJson};

  // Pure-JS SHA-256 + Web Crypto PBKDF2-SHA-256 PIN verification
  function toHex(u){return Array.from(u).map(b=>b.toString(16).padStart(2,'0')).join('');}
  function fromHex(h){const o=new Uint8Array(Math.floor(h.length/2));for(let i=0;i<o.length;i++)o[i]=parseInt(h.slice(i*2,i*2+2),16);return o;}
  function genSalt(){const b=new Uint8Array(16);if(crypto&&crypto.getRandomValues)crypto.getRandomValues(b);else for(let i=0;i<16;i++)b[i]=Math.random()*256|0;return toHex(b);}
  function sha256Sync(str){
    const bytes=new TextEncoder().encode(str);
    const K=new Uint32Array([0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2]);
    const rr=(n,x)=>(x>>>n)|(x<<(32-n));
    const bl=bytes.length*8,pl=Math.ceil((bytes.length+9)/64)*64,p=new Uint8Array(pl);p.set(bytes);p[bytes.length]=0x80;
    const v=new DataView(p.buffer);v.setUint32(pl-8,Math.floor(bl/4294967296),false);v.setUint32(pl-4,bl>>>0,false);
    let h0=0x6a09e667,h1=0xbb67ae85,h2=0x3c6ef372,h3=0xa54ff53a,h4=0x510e527f,h5=0x9b05688c,h6=0x1f83d9ab,h7=0x5be0cd19;
    const w=new Uint32Array(64);
    for(let i=0;i<pl;i+=64){
      for(let j=0;j<16;j++)w[j]=v.getUint32(i+j*4,false);
      for(let j=16;j<64;j++){const s0=rr(7,w[j-15])^rr(18,w[j-15])^(w[j-15]>>>3),s1=rr(17,w[j-2])^rr(19,w[j-2])^(w[j-2]>>>10);w[j]=(w[j-16]+s0+w[j-7]+s1)>>>0;}
      let a=h0,b=h1,c=h2,d=h3,e=h4,f=h5,g=h6,h=h7;
      for(let j=0;j<64;j++){const S1=rr(6,e)^rr(11,e)^rr(25,e),ch=(e&f)^(~e&g),t1=(h+S1+ch+K[j]+w[j])>>>0,S0=rr(2,a)^rr(13,a)^rr(22,a),mj=(a&b)^(a&c)^(b&c),t2=(S0+mj)>>>0;h=g;g=f;f=e;e=(d+t1)>>>0;d=c;c=b;b=a;a=(t1+t2)>>>0;}
      h0=(h0+a)>>>0;h1=(h1+b)>>>0;h2=(h2+c)>>>0;h3=(h3+d)>>>0;h4=(h4+e)>>>0;h5=(h5+f)>>>0;h6=(h6+g)>>>0;h7=(h7+h)>>>0;
    }
    return [h0,h1,h2,h3,h4,h5,h6,h7].map(n=>n.toString(16).padStart(8,'0')).join('');
  }
  function stretchSync(pin,salt){let a=salt+':'+pin;for(let i=0;i<64;i++)a=sha256Sync(a+':'+salt+':'+i);return a;}
  async function hashPin(pin){
    const salt=genSalt();
    if(crypto&&crypto.subtle){
      try{
        const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),{name:'PBKDF2'},false,['deriveBits']);
        const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:fromHex(salt),iterations:100000,hash:'SHA-256'},km,256);
        return {pinSalt:salt,pinHash:toHex(new Uint8Array(bits)),pinAlgo:'pbkdf2-sha256'};
      }catch(e){}
    }
    return {pinSalt:salt,pinHash:stretchSync(pin,salt),pinAlgo:'sha256-salted'};
  }
  async function checkPin(pin,sec){
    if(!sec||!sec.pinHash||!sec.pinSalt)return false;
    if(sec.pinAlgo==='pbkdf2-sha256'&&crypto&&crypto.subtle){
      try{
        const km=await crypto.subtle.importKey('raw',new TextEncoder().encode(pin),{name:'PBKDF2'},false,['deriveBits']);
        const bits=await crypto.subtle.deriveBits({name:'PBKDF2',salt:fromHex(sec.pinSalt),iterations:100000,hash:'SHA-256'},km,256);
        return toHex(new Uint8Array(bits))===sec.pinHash;
      }catch(e){return false;}
    }
    return stretchSync(pin,sec.pinSalt)===sec.pinHash;
  }

  // Compact ISO 18004 QR SVG encoder
  const VER=[{v:1,dc:16,ec:10,b:[16],a:[]},{v:2,dc:28,ec:16,b:[28],a:[6,18]},{v:3,dc:44,ec:26,b:[44],a:[6,22]},{v:4,dc:64,ec:18,b:[32,32],a:[6,26]},{v:5,dc:86,ec:24,b:[43,43],a:[6,30]},{v:6,dc:108,ec:16,b:[27,27,27,27],a:[6,34]},{v:7,dc:124,ec:18,b:[31,31,31,31],a:[6,22,38]},{v:8,dc:154,ec:22,b:[38,38,39,39],a:[6,24,42]},{v:9,dc:182,ec:22,b:[36,36,36,37,37],a:[6,26,46]},{v:10,dc:216,ec:26,b:[43,43,43,43,44],a:[6,28,50]}];
  const EXP=new Uint8Array(512),LOG=new Uint8Array(256);
  for(let i=0,x=1;i<255;i++){EXP[i]=x;LOG[x]=i;x<<=1;if(x&256)x^=0x11d;}
  for(let i=255;i<512;i++)EXP[i]=EXP[i-255];
  const mul=(a,b)=>(a&&b)?EXP[LOG[a]+LOG[b]]:0;
  function rsEc(d,len){let g=[1];for(let i=0;i<len;i++){const n=new Array(g.length+1).fill(0);for(let j=0;j<g.length;j++){n[j]^=g[j];n[j+1]^=mul(g[j],EXP[i]);}g=n;}const m=d.concat(new Array(len).fill(0));for(let i=0;i<d.length;i++){const c=m[i];if(c)for(let j=0;j<g.length;j++)m[i+j]^=mul(g[j],c);}return m.slice(d.length);}
  function fmtBits(mask){let r=mask<<10;for(let i=14;i>=10;i--)if((r>>>i)&1)r^=0b10100110111<<(i-10);return ((mask<<10)|r)^0b101010000010010;}
  function verBits(v){let r=v<<12;for(let i=17;i>=12;i--)if((r>>>i)&1)r^=0b1111100100101<<(i-12);return (v<<12)|r;}
  function qrSvg(text,qz){
    const bytes=Array.from(new TextEncoder().encode(text||'https://raju.bro.bd/'));
    const sp=VER.find(s=>4+(s.v<=9?8:16)+bytes.length*8<=s.dc*8)||VER[VER.length-1];
    const bits=[];const push=(v,l)=>{for(let i=l-1;i>=0;i--)bits.push((v>>>i)&1);};
    push(4,4);push(bytes.length,sp.v<=9?8:16);bytes.forEach(b=>push(b,8));
    const maxB=sp.dc*8;for(let i=0;i<4&&bits.length<maxB;i++)bits.push(0);while(bits.length%8)bits.push(0);
    const dcw=[];for(let i=0;i<bits.length;i+=8){let b=0;for(let j=0;j<8;j++)b=(b<<1)|bits[i+j];dcw.push(b);}
    for(let t=true;dcw.length<sp.dc;t=!t)dcw.push(t?0xec:0x11);
    const dB=[],eB=[];let off=0;for(const l of sp.b){const bl=dcw.slice(off,off+l);off+=l;dB.push(bl);eB.push(rsEc(bl,sp.ec));}
    const inter=[];const mx=Math.max(...sp.b);
    for(let i=0;i<mx;i++)dB.forEach(b=>{if(i<b.length)inter.push(b[i]);});
    for(let i=0;i<sp.ec;i++)eB.forEach(b=>inter.push(b[i]));
    const sz=17+sp.v*4,base=Array.from({length:sz},()=>new Array(sz).fill(false)),res=Array.from({length:sz},()=>new Array(sz).fill(false));
    const set=(r,c,v)=>{if(r>=0&&r<sz&&c>=0&&c<sz){base[r][c]=v;res[r][c]=true;}};
    const finder=(t,l)=>{for(let dr=-1;dr<=7;dr++)for(let dc=-1;dc<=7;dc++)set(t+dr,l+dc,(dr>=0&&dr<=6&&dc>=0&&dc<=6&&(dr===0||dr===6||dc===0||dc===6))||(dr>=2&&dr<=4&&dc>=2&&dc<=4));};
    finder(0,0);finder(0,sz-7);finder(sz-7,0);
    sp.a.forEach((cy,i)=>sp.a.forEach((cx,j)=>{if((i===0&&j===0)||(i===0&&j===sp.a.length-1)||(i===sp.a.length-1&&j===0))return;for(let dr=-2;dr<=2;dr++)for(let dc=-2;dc<=2;dc++)set(cy+dr,cx+dc,Math.max(Math.abs(dr),Math.abs(dc))!==1);}));
    for(let i=8;i<sz-8;i++){if(!res[6][i])set(6,i,i%2===0);if(!res[i][6])set(i,6,i%2===0);}
    set(sz-8,8,true);
    for(let i=0;i<=8;i++)if(i!==6){res[8][i]=true;res[i][8]=true;}
    for(let i=0;i<8;i++){res[8][sz-1-i]=true;if(i<7)res[sz-1-i][8]=true;}
    if(sp.v>=7){const vb=verBits(sp.v);for(let i=0;i<18;i++){const b=((vb>>>i)&1)===1,a=Math.floor(i/3),c=i%3;set(a,sz-11+c,b);set(sz-11+c,a,b);}}
    const tb=[];inter.forEach(w=>{for(let i=7;i>=0;i--)tb.push((w>>>i)&1);});
    let bi=0,up=true;for(let col=sz-1;col>=1;col-=2){if(col===6)col--;for(let st=0;st<sz;st++){const r=up?sz-1-st:st;for(let dx=0;dx<2;dx++){const c=col-dx;if(!res[r][c]){base[r][c]=bi<tb.length?tb[bi]===1:false;bi++;}}}up=!up;}
    const fb=fmtBits(0),cs=[[8,0],[8,1],[8,2],[8,3],[8,4],[8,5],[8,7],[8,8],[7,8],[5,8],[4,8],[3,8],[2,8],[1,8],[0,8]];
    const g=base.map(r=>r.slice());
    for(let r=0;r<sz;r++)for(let c=0;c<sz;c++)if(!res[r][c]&&((r+c)%2===0))g[r][c]=!g[r][c];
    for(let i=0;i<15;i++)g[cs[i][0]][cs[i][1]]=((fb>>>(14-i))&1)===1;
    for(let i=0;i<7;i++)g[sz-1-i][8]=((fb>>>(14-i))&1)===1;
    for(let i=7;i<15;i++)g[8][sz-15+i]=((fb>>>(14-i))&1)===1;
    const vb=sz+qz*2;let p='';
    for(let r=0;r<sz;r++){let c=0;while(c<sz){if(g[r][c]){const s=c;while(c<sz&&g[r][c])c++;p+='M'+(s+qz)+' '+(r+qz)+'h'+(c-s)+'v1h-'+(c-s)+'z';}else c++;}}
    return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+vb+' '+vb+'" shape-rendering="crispEdges"><rect width="'+vb+'" height="'+vb+'" fill="#fff"/><path d="'+p+'" fill="#050b12"/></svg>';
  }

  let cfg = JSON.parse(JSON.stringify(DEFAULT_CONFIG));
  try { const raw = localStorage.getItem(STORAGE_KEY); if (raw) cfg = Object.assign({}, cfg, JSON.parse(raw)); } catch(e){}
  if (!Array.isArray(cfg.phones)) cfg.phones = [{id:'ph1',label:'Primary',value:cfg.phone||'01302737838'}];
  if (!Array.isArray(cfg.emails)) cfg.emails = [{id:'em1',label:'Primary',value:cfg.email||'mahfujul818@gmail.com'}];

  const el = (id) => document.getElementById(id);
  const toastEl = el('toast');
  let toastTimer;
  function notify(msg){ toastEl.textContent=msg; toastEl.classList.add('show'); clearTimeout(toastTimer); toastTimer=setTimeout(()=>toastEl.classList.remove('show'),2200); }
  const normUrl = (u) => /^https?:\\/\\//i.test(u||'') ? u : 'https://' + (u||'raju.bro.bd/');

  function render(){
    document.title = cfg.name + ' — Digital NFC Card';
    const av = el('avatarWrap'); av.innerHTML='';
    if (cfg.photoUrl && (cfg.photoUrl.startsWith('data:') || cfg.photoUrl.startsWith('http'))) {
      const img = document.createElement('img'); img.src = cfg.photoUrl; img.alt = cfg.name;
      img.onerror = () => { av.textContent = (cfg.name||'MI').split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase(); };
      av.appendChild(img);
    } else {
      av.textContent = (cfg.name||'MI').split(' ').map(w=>w[0]).join('').slice(0,2).toUpperCase();
    }
    el('dispName').textContent = cfg.name;
    el('dispTitle').textContent = cfg.title;
    el('dispMotto').textContent = cfg.motto;
    el('dispQuote').textContent = cfg.quote ? '“' + cfg.quote + '”' : '';
    const pil = el('dispPillars'); pil.innerHTML='';
    (cfg.pillars||[]).forEach((p,i)=>{ if(i>0){const s=document.createElement('span');s.className='sep';s.textContent='·';pil.appendChild(s);} const t=document.createElement('span');t.textContent=p;pil.appendChild(t); });

    const cWrap = el('dispContacts'); cWrap.innerHTML='';
    (cfg.phones||[]).forEach(ph=>{
      const a=document.createElement('a'); a.className='contact-row'; a.href='tel:'+ph.value.replace(/[^\\d+]/g,'');
      const d=document.createElement('div'); const sm=document.createElement('small'); sm.textContent=ph.label||'Phone';
      const st=document.createElement('strong'); st.textContent=ph.value; d.appendChild(sm); d.appendChild(st);
      a.appendChild(d); const ic=document.createElement('span'); ic.style.color='var(--cyan-soft)'; ic.textContent='Tel'; a.appendChild(ic);
      cWrap.appendChild(a);
    });
    (cfg.emails||[]).forEach(em=>{
      const a=document.createElement('a'); a.className='contact-row'; a.href='mailto:'+em.value;
      const d=document.createElement('div'); const sm=document.createElement('small'); sm.textContent=em.label||'Email';
      const st=document.createElement('strong'); st.textContent=em.value; d.appendChild(sm); d.appendChild(st);
      a.appendChild(d); const ic=document.createElement('span'); ic.style.color='var(--cyan-soft)'; ic.textContent='Mail'; a.appendChild(ic);
      cWrap.appendChild(a);
    });

    const url = normUrl(cfg.primaryUrl);
    el('callBtn').href = 'tel:' + ((cfg.phones[0]&&cfg.phones[0].value)||'').replace(/[^\\d+]/g,'');
    el('emailBtn').href = 'mailto:' + ((cfg.emails[0]&&cfg.emails[0].value)||'');
    el('visitBtn').href = url;
    el('qrHost').textContent = url.replace(/^https?:\\/\\//,'').replace(/\\/$/,'');
    el('qrUrlLabel').textContent = url;
    el('miniQr').innerHTML = qrSvg(url, 2);
    el('fullQr').innerHTML = '<div style="width:210px;height:210px;">' + qrSvg(url, 3) + '</div>';
    const socWrap = el('dispSocials'); socWrap.innerHTML='';
    (cfg.socials||[]).filter(s=>s.enabled!==false).forEach(s=>{
      const a=document.createElement('a'); a.className='soc-row'; a.href=normUrl(s.url); a.target='_blank'; a.rel='noopener noreferrer';
      const left=document.createElement('div'); const st=document.createElement('strong'); st.style.fontSize='13px'; st.textContent=s.label; left.appendChild(st);
      if(s.handle){const sm=document.createElement('small');sm.textContent=s.handle;left.appendChild(sm);}
      const arr=document.createElement('span'); arr.style.color='var(--cyan-soft)'; arr.textContent='↗';
      a.appendChild(left); a.appendChild(arr); socWrap.appendChild(a);
    });
    el('dispFooter').textContent = [cfg.footerTagline, cfg.footerCredit].filter(Boolean).join('  |  ');
  }

  function downloadVcf(){
    const parts=(cfg.name||'Contact').trim().split(/\\s+/);
    const fn=parts.length>1?parts.slice(0,-1).join(' '):parts[0], ln=parts.length>1?parts[parts.length-1]:'';
    const lines=['BEGIN:VCARD','VERSION:3.0','N:'+ln+';'+fn+';;;','FN:'+cfg.name,'TITLE:'+cfg.title];
    (cfg.phones||[]).forEach((p,i)=>lines.push('TEL;TYPE=CELL'+(i===0?',PREF':'')+':'+p.value));
    (cfg.emails||[]).forEach((e,i)=>lines.push('EMAIL;TYPE=INTERNET'+(i===0?',PREF':'')+':'+e.value));
    lines.push('URL:'+normUrl(cfg.primaryUrl));
    lines.push('NOTE:'+[cfg.motto,cfg.quote].filter(Boolean).join(' | '));
    lines.push('END:VCARD');
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([lines.join('\\r\\n')],{type:'text/vcard'}));
    a.download=(cfg.name||'contact').toLowerCase().replace(/[^a-z0-9]+/g,'-')+'.vcf'; a.click();
    notify('Contact (.vcf) downloaded');
  }

  el('saveVcfBtn').onclick = downloadVcf;
  el('shareBtn').onclick = async () => {
    const url=normUrl(cfg.primaryUrl);
    if(navigator.share){try{await navigator.share({title:cfg.name,text:cfg.title,url});return;}catch(e){}}
    try{await navigator.clipboard.writeText(url);notify('Link copied');}catch(e){notify(url);}
  };
  el('openQrBtn').onclick = () => el('qrModal').classList.add('open');
  el('closeQrBtn').onclick = () => el('qrModal').classList.remove('open');
  el('copyQrBtn').onclick = async () => { try{await navigator.clipboard.writeText(normUrl(cfg.primaryUrl));notify('Link copied');}catch(e){} };

  el('editTriggerBtn').onclick = () => { el('pinInput').value=''; el('pinError').textContent=''; el('pinModal').classList.add('open'); };
  el('closePinBtn').onclick = () => el('pinModal').classList.remove('open');
  el('unlockBtn').onclick = async () => {
    const ok = await checkPin(el('pinInput').value.trim(), cfg.pinSecurity);
    if (ok) {
      el('pinModal').classList.remove('open');
      el('edName').value = cfg.name||''; el('edTitle').value = cfg.title||'';
      el('edMotto').value = cfg.motto||''; el('edQuote').value = cfg.quote||'';
      el('edPhones').value = (cfg.phones||[]).map(p=>p.label+' | '+p.value).join('\\n');
      el('edEmails').value = (cfg.emails||[]).map(e=>e.label+' | '+e.value).join('\\n');
      el('edUrl').value = cfg.primaryUrl||''; el('edPhoto').value = cfg.photoUrl||'';
      el('edPillars').value = (cfg.pillars||[]).join(', ');
      el('edSocials').value = (cfg.socials||[]).map(s=>s.label+' | '+s.url).join('\\n');
      el('edFooterTag').value = cfg.footerTagline||''; el('edFooterCred').value = cfg.footerCredit||'';
      el('edCurPin').value=''; el('edNewPin').value='';
      el('adminModal').classList.add('open');
    } else {
      el('pinError').textContent = 'Incorrect PIN';
    }
  };
  el('closeAdminBtn').onclick = () => el('adminModal').classList.remove('open');
  el('edPhotoFile').onchange = (ev) => { const f=ev.target.files[0]; if(!f)return; const r=new FileReader(); r.onload=()=>{el('edPhoto').value=r.result;notify('Portrait loaded');}; r.readAsDataURL(f); };
  el('updatePinBtn').onclick = async () => {
    const cur=el('edCurPin').value.trim(), nxt=el('edNewPin').value.trim();
    if(!/^\\d{4,8}$/.test(nxt)){notify('New PIN must be 4–8 digits');return;}
    const ok=await checkPin(cur,cfg.pinSecurity);
    if(!ok){notify('Current PIN incorrect');return;}
    cfg.pinSecurity = await hashPin(nxt);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    el('edCurPin').value=''; el('edNewPin').value='';
    notify('PIN encrypted & updated');
  };
  el('saveAdminBtn').onclick = () => {
    cfg.name = el('edName').value.trim() || cfg.name;
    cfg.title = el('edTitle').value.trim();
    cfg.motto = el('edMotto').value.trim();
    cfg.quote = el('edQuote').value.trim();
    const parseLines = (raw, prefix) => raw.split('\\n').map(l=>l.trim()).filter(Boolean).map((l,i)=>{
      const parts = l.split('|').map(x=>x.trim());
      return parts.length > 1 ? {id:prefix+i,label:parts[0]||'Contact',value:parts[1]} : {id:prefix+i,label:i===0?'Primary':'Secondary',value:parts[0]};
    }).filter(x=>x.value);
    const pArr = parseLines(el('edPhones').value,'ph'); if(pArr.length) cfg.phones=pArr;
    const eArr = parseLines(el('edEmails').value,'em'); if(eArr.length) cfg.emails=eArr;
    cfg.primaryUrl = el('edUrl').value.trim() || cfg.primaryUrl;
    cfg.photoUrl = el('edPhoto').value.trim();
    cfg.pillars = el('edPillars').value.split(',').map(s=>s.trim()).filter(Boolean);
    cfg.socials = el('edSocials').value.split('\\n').map(l=>l.trim()).filter(Boolean).map((l,i)=>{const [label,url]=l.split('|').map(x=>x.trim());return {id:'s'+i,label:label||'Link',handle:'',url:url||label,platform:'link',enabled:true};});
    cfg.footerTagline = el('edFooterTag').value.trim();
    cfg.footerCredit = el('edFooterCred').value.trim();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(cfg));
    render(); el('adminModal').classList.remove('open'); notify('Profile saved');
  };
  el('exportJsonBtn').onclick = () => {
    const a=document.createElement('a'); a.href=URL.createObjectURL(new Blob([JSON.stringify(cfg,null,2)],{type:'application/json'}));
    a.download='nfc-profile-backup.json'; a.click(); notify('JSON exported (encrypted PIN)');
  };
  el('importJsonInput').onchange = (ev) => {
    const f=ev.target.files[0]; if(!f)return;
    const r=new FileReader(); r.onload=()=>{try{cfg=Object.assign({},DEFAULT_CONFIG,JSON.parse(r.result));localStorage.setItem(STORAGE_KEY,JSON.stringify(cfg));render();el('adminModal').classList.remove('open');notify('Backup imported');}catch(e){notify('Invalid JSON');}}; r.readAsText(f);
  };
  el('resetDefaultBtn').onclick = () => { localStorage.removeItem(STORAGE_KEY); cfg=JSON.parse(JSON.stringify(DEFAULT_CONFIG)); render(); el('adminModal').classList.remove('open'); notify('Reset to default'); };

  render();

  // Full-background live technology canvas (drifting grid, radar sweep, mesh, data packets)
  const cv = el('techCanvas');
  if (cv && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    const ctx = cv.getContext('2d');
    let w=window.innerWidth, h=window.innerHeight, go=0, ang=0;
    const ns=[], pk=[];
    const mkP=()=>{const fl=Math.random()<.5,y0=Math.random()*h,sh=(Math.random()<.5?-1:1)*(40+Math.random()*80),y1=Math.max(20,Math.min(h-20,y0+sh));return {pts:fl?[{x:-20,y:y0},{x:w*.3,y:y0},{x:w*.3+Math.abs(sh),y:y1},{x:w+20,y:y1}]:[{x:w+20,y:y0},{x:w*.7,y:y0},{x:w*.7-Math.abs(sh),y:y1},{x:-20,y:y1}],s:0,t:0,sp:.009+Math.random()*.008};};
    const rs=()=>{w=window.innerWidth;h=window.innerHeight;cv.width=w;cv.height=h;ns.length=0;const cnt=w<640?28:54;for(let i=0;i<cnt;i++)ns.push({x:Math.random()*w,y:Math.random()*h,vx:(Math.random()-.5)*.4,vy:(Math.random()-.5)*.35});pk.length=0;for(let i=0;i<(w<640?6:11);i++){const p=mkP();p.s=Math.floor(Math.random()*3);p.t=Math.random();pk.push(p);}};
    rs(); window.addEventListener('resize', rs);
    const loop=()=>{
      ctx.clearRect(0,0,w,h);
      const cell=60; go=(go+0.2)%cell; ctx.strokeStyle='rgba(0,229,255,0.045)'; ctx.lineWidth=1; ctx.beginPath();
      for(let x=go-cell;x<w+cell;x+=cell){ctx.moveTo(x,0);ctx.lineTo(x,h);}
      for(let y=go-cell;y<h+cell;y+=cell){ctx.moveTo(0,y);ctx.lineTo(w,y);} ctx.stroke();
      ang+=0.0045; const mr=Math.hypot(w,h)*.58; const rg=ctx.createRadialGradient(w/2,h/2,0,w/2,h/2,mr);
      rg.addColorStop(0,'rgba(0,229,255,0.07)'); rg.addColorStop(1,'rgba(0,229,255,0)');
      ctx.beginPath(); ctx.moveTo(w/2,h/2); ctx.arc(w/2,h/2,mr,ang,ang+0.45); ctx.closePath(); ctx.fillStyle=rg; ctx.fill();
      for(let i=0;i<ns.length;i++){const a=ns[i];a.x+=a.vx;a.y+=a.vy;if(a.x<0)a.x=w;if(a.x>w)a.x=0;if(a.y<0)a.y=h;if(a.y>h)a.y=0;
        for(let j=i+1;j<ns.length;j++){const b=ns[j],d=Math.hypot(a.x-b.x,a.y-b.y);if(d<155){ctx.beginPath();ctx.moveTo(a.x,a.y);ctx.lineTo(b.x,b.y);ctx.strokeStyle='rgba(0,229,255,'+((1-d/155)*.2).toFixed(3)+')';ctx.lineWidth=.85;ctx.stroke();}}
        ctx.beginPath();ctx.arc(a.x,a.y,1.8,0,Math.PI*2);ctx.fillStyle='rgba(103,240,255,0.6)';ctx.fill();}
      for(let i=0;i<pk.length;i++){const p=pk[i];p.t+=p.sp;if(p.t>=1){p.t=0;p.s++;if(p.s>=p.pts.length-1){pk[i]=mkP();continue;}}
        const a=p.pts[p.s],b=p.pts[p.s+1],x=a.x+(b.x-a.x)*p.t,y=a.y+(b.y-a.y)*p.t,tt=Math.max(0,p.t-.35),tx=a.x+(b.x-a.x)*tt,ty=a.y+(b.y-a.y)*tt;
        const gr=ctx.createLinearGradient(tx,ty,x,y);gr.addColorStop(0,'rgba(0,229,255,0)');gr.addColorStop(1,'rgba(103,240,255,0.9)');
        ctx.beginPath();ctx.moveTo(tx,ty);ctx.lineTo(x,y);ctx.strokeStyle=gr;ctx.lineWidth=1.8;ctx.stroke();
        ctx.beginPath();ctx.arc(x,y,2.2,0,Math.PI*2);ctx.fillStyle='#e8fdff';ctx.fill();}
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }
})();
</script>
</body>
</html>`;
}

export function downloadStandaloneHtml(config: ProfileConfig): void {
  const html = buildStandaloneHtml(config);
  const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const safeName = config.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'nfc-card';
  const a = document.createElement('a');
  a.href = url;
  a.download = `${safeName}-nfc-card.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
