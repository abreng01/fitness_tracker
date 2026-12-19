import { useState, useEffect, useCallback, useRef, useMemo, Component } from "react";
import { createPortal } from "react-dom";

// ── Palette ───────────────────────────────────────────────────────────────────
// Core colours are CSS variables so one switch flips the whole app between light and dark.
// (done/partial/missed stay real hex values: the code adds alpha suffixes to them.)
const C = {
  bg:"var(--bg)", surface:"var(--card)", border:"var(--line)",
  text:"var(--text)", muted:"var(--muted)",
  done:"#3D9E6E", partial:"#E8A838", missed:"#E05C5C", empty:"var(--empty)",
};

// ── Look & feel: light/dark mode, accent colour, motion ───────────────────────
function _hexRgb(h){ const n=parseInt(String(h).replace("#","").slice(0,6),16); return [(n>>16)&255,(n>>8)&255,n&255]; }
function _rgbHex(a){ return "#"+a.map(v=>Math.max(0,Math.min(255,Math.round(v))).toString(16).padStart(2,"0")).join(""); }
function mixHex(a,b,t){ const x=_hexRgb(a),y=_hexRgb(b); return _rgbHex(x.map((v,i)=>v+(y[i]-v)*t)); }
function hexLum(h){ const c=_hexRgb(h).map(v=>{v/=255;return v<=0.03928?v/12.92:Math.pow((v+0.055)/1.055,2.4);}); return 0.2126*c[0]+0.7152*c[1]+0.0722*c[2]; }
// Accent variables for the current mode: lighter in dark mode, readable text on top of it.
function accentVars(accent,mode){
  const ok=/^#[0-9a-fA-F]{6}$/.test(accent||"")?accent:"#3D9E6E";
  const dark=mode==="dark";
  const acc=dark?mixHex(ok,"#FFFFFF",0.28):mixHex(ok,"#000000",0.08);
  return {
    "--accent":acc,
    "--accent-soft":dark?mixHex(acc,"#0D0F14",0.80):mixHex(acc,"#FFFFFF",0.86),
    "--accent-ink":dark?acc:mixHex(ok,"#000000",0.28),
    "--on-accent":hexLum(acc)>0.42?"#12141A":"#FFFFFF",
  };
}

// ── Looks: full-page themes (surfaces, accent, sidebar, shape, font, sound). "studio" = the default look. ──
// Deterministic starfield used as the Cosmos fallback background (no network needed).
function starSvg(){
  let x=12345; const r=()=>{ x=(x*1103515245+12345)&0x7fffffff; return x/0x7fffffff; };
  let c=""; for(let i=0;i<46;i++){ const big=r()>.88; c+=`<circle cx='${Math.round(r()*320)}' cy='${Math.round(r()*320)}' r='${(big?1.5:0.7+r()*0.5).toFixed(2)}' fill='white' opacity='${(0.35+r()*0.6).toFixed(2)}'/>`; }
  return `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='320' height='320'>${c}</svg>`)}")`;
}
const STAR_URL=starSvg();
// LOOKS-BEGIN
const LOOKS = [
  {id:"studio", name:"Studio", tag:"The clean default", font:null, rCard:16, rChip:10, bw:"1px"},
  {id:"neon", name:"Midnight Neon", tag:"Glow in the dark", font:null, rCard:14, rChip:10, bw:"1px",
   accents:[{n:"Violet",light:"#7C3AED",dark:"#22D3EE"},{n:"Pink",light:"#DB2777",dark:"#F472B6"},{n:"Lime",light:"#4D7C0F",dark:"#A3E635"},{n:"Orange",light:"#C2410C",dark:"#FB923C"},{n:"Blue",light:"#2563EB",dark:"#60A5FA"}],
   light:{bg:"#F4F0FF",card:"#FFFFFF",line:"#DDD3F5",text:"#1B1033",muted:"#5E5483",bg2:"#ECE6FB",empty:"#E3DBF6",hero:"#2A1659",
     shadow:"0 6px 24px rgba(124,58,237,.10)",img:"radial-gradient(900px 500px at 90% -10%,rgba(168,85,247,.16),transparent 60%),radial-gradient(700px 400px at -10% 110%,rgba(34,211,238,.12),transparent 60%)"},
   dark:{bg:"#0A0814",card:"#141026",line:"#2E2550",text:"#F1EEFF",muted:"#A59CC8",bg2:"#1C1636",empty:"#2A2347",hero:"#1E1240",
     shadow:"0 0 0 1px rgba(168,85,247,.16),0 8px 30px rgba(124,58,237,.18)",img:"radial-gradient(900px 500px at 90% -10%,rgba(168,85,247,.24),transparent 60%),radial-gradient(700px 400px at -10% 110%,rgba(34,211,238,.14),transparent 60%)"},
   side:{light:{bg:"#2A1659",text:"#F1EEFF",muted:"#BDB3E6",soft:"rgba(255,255,255,.14)",line:"rgba(255,255,255,.12)"},dark:{bg:"#0F0B20",text:"#F1EEFF",muted:"#A59CC8",soft:"rgba(255,255,255,.10)",line:"rgba(255,255,255,.10)"}},
   voice:{wave:"sawtooth",pitch:1.25,vol:.45}, cf:["#22D3EE","#A855F7","#F472B6","#FACC15"]},
  {id:"paper", name:"Paper", tag:"Warm, quiet, bookish", font:"'Fraunces','Iowan Old Style',Georgia,serif", rCard:6, rChip:6, bw:"1px",
   accents:[{n:"Terracotta",light:"#B5532F",dark:"#D9784F"},{n:"Olive",light:"#5F6B1E",dark:"#B5C15A"},{n:"Navy",light:"#2F4B7C",dark:"#8FB0E8"},{n:"Plum",light:"#7E3A6B",dark:"#D79BC8"},{n:"Teal",light:"#1F6F6B",dark:"#6FCBC4"}],
   light:{bg:"#F6EFE3",card:"#FFFBF3",line:"#E1D4BD",text:"#2B2118",muted:"#6B5B4A",bg2:"#EFE5D3",empty:"#E6DAC4",hero:"#3A2A1E",shadow:"none",img:"none"},
   dark:{bg:"#17120D",card:"#211A13",line:"#3A2F23",text:"#F2E9DA",muted:"#B5A58E",bg2:"#2A2118",empty:"#3A2F23",hero:"#2E2218",shadow:"none",img:"none"},
   side:{light:{bg:"#3A2A1E",text:"#F6EFE3",muted:"#D2BFA6",soft:"rgba(255,255,255,.12)",line:"rgba(255,255,255,.12)"},dark:{bg:"#120E0A",text:"#F2E9DA",muted:"#B5A58E",soft:"rgba(255,255,255,.09)",line:"rgba(255,255,255,.09)"}},
   voice:{wave:"sine",pitch:.85,vol:.9}, cf:["#B5532F","#E0B04F","#8A9A3A","#4F74B8"]},
  {id:"forest", name:"Forest", tag:"Moss, bark and calm", font:"'Nunito',Inter,system-ui,sans-serif", rCard:18, rChip:12, bw:"1px",
   accents:[{n:"Leaf",light:"#2F8F57",dark:"#4CC27F"},{n:"Teal",light:"#0F766E",dark:"#2DD4BF"},{n:"Gold",light:"#A16207",dark:"#FACC15"},{n:"Berry",light:"#9D174D",dark:"#F472B6"},{n:"Sky",light:"#1D6FB8",dark:"#60A5FA"}],
   light:{bg:"#E9F0E6",card:"#F8FBF6",line:"#CBDAC5",text:"#14261A",muted:"#4C6652",bg2:"#DEE9DA",empty:"#D2E0CC",hero:"#173A25",shadow:"0 2px 8px rgba(23,58,37,.08)",img:"none"},
   dark:{bg:"#0C1710",card:"#132318",line:"#22402B",text:"#E6F2E8",muted:"#9DB8A4",bg2:"#19301F",empty:"#25422E",hero:"#173A25",shadow:"0 2px 8px rgba(0,0,0,.35)",img:"none"},
   side:{light:{bg:"#173A25",text:"#E6F2E8",muted:"#A9C7B1",soft:"rgba(255,255,255,.13)",line:"rgba(255,255,255,.12)"},dark:{bg:"#08110B",text:"#E6F2E8",muted:"#9DB8A4",soft:"rgba(255,255,255,.09)",line:"rgba(255,255,255,.09)"}},
   voice:{wave:"sine",pitch:.9,vol:.9}, cf:["#4CC27F","#FACC15","#2DD4BF","#F472B6"]},
  {id:"sunset", name:"Sunset", tag:"Golden hour", font:null, rCard:20, rChip:14, bw:"1px",
   accents:[{n:"Coral",light:"#D9532B",dark:"#FF8A5C"},{n:"Rose",light:"#BE185D",dark:"#FB7185"},{n:"Violet",light:"#6D28D9",dark:"#A78BFA"},{n:"Amber",light:"#B45309",dark:"#FBBF24"},{n:"Teal",light:"#0F766E",dark:"#5EEAD4"}],
   light:{bg:"#FFEDE0",card:"#FFFAF5",line:"#F0D0B8",text:"#2E1A12",muted:"#7A5646",bg2:"#FBE6D5",empty:"#F3D9C6",hero:"#5A1F2E",shadow:"0 4px 16px rgba(217,83,43,.12)",img:"linear-gradient(160deg,#FFE3D0 0%,#FFD1D9 55%,#F1D8FF 100%)"},
   dark:{bg:"#1A0E12",card:"#26151B",line:"#432431",text:"#FBE9E4",muted:"#C9A3A0",bg2:"#2F1A22",empty:"#432431",hero:"#4A1830",shadow:"0 4px 16px rgba(0,0,0,.4)",img:"linear-gradient(160deg,#2A1218 0%,#1D0F1E 100%)"},
   side:{light:{bg:"#5A1F2E",text:"#FFEDE6",muted:"#EBC3BE",soft:"rgba(255,255,255,.14)",line:"rgba(255,255,255,.13)"},dark:{bg:"#14090D",text:"#FBE9E4",muted:"#C9A3A0",soft:"rgba(255,255,255,.09)",line:"rgba(255,255,255,.09)"}},
   voice:{wave:"triangle",pitch:.95,vol:.9}, cf:["#FF8A5C","#FB7185","#FBBF24","#A78BFA"]},
  {id:"ocean", name:"Ocean", tag:"Cool and airy", font:null, rCard:16, rChip:10, bw:"1px",
   accents:[{n:"Blue",light:"#0A78B8",dark:"#38BDF8"},{n:"Teal",light:"#0F766E",dark:"#2DD4BF"},{n:"Indigo",light:"#4338CA",dark:"#818CF8"},{n:"Coral",light:"#C2410C",dark:"#FB923C"},{n:"Green",light:"#15803D",dark:"#4ADE80"}],
   light:{bg:"#E6F3FA",card:"#FBFEFF",line:"#C5DFEC",text:"#0F2433",muted:"#4A6B80",bg2:"#DAEBF5",empty:"#CCE2EE",hero:"#0E3A5A",shadow:"0 2px 10px rgba(14,90,140,.10)",img:"linear-gradient(180deg,#DDF0FA 0%,#EEF8FC 100%)"},
   dark:{bg:"#06141F",card:"#0C2030",line:"#1B3A52",text:"#E3F2FB",muted:"#8FB3C9",bg2:"#112A3D",empty:"#1B3A52",hero:"#0E3350",shadow:"0 2px 10px rgba(0,0,0,.4)",img:"linear-gradient(180deg,#06141F 0%,#0A1E2E 100%)"},
   side:{light:{bg:"#0E3A5A",text:"#E3F2FB",muted:"#A3C8DE",soft:"rgba(255,255,255,.13)",line:"rgba(255,255,255,.12)"},dark:{bg:"#040E16",text:"#E3F2FB",muted:"#8FB3C9",soft:"rgba(255,255,255,.09)",line:"rgba(255,255,255,.09)"}},
   voice:{wave:"sine",pitch:1,vol:.9}, cf:["#38BDF8","#2DD4BF","#818CF8","#FDE047"]},
  {id:"arcade", name:"Arcade", tag:"Loud, chunky, fun", font:"'Nunito',Inter,system-ui,sans-serif", rCard:22, rChip:14, bw:"2.5px",
   accents:[{n:"Pink",light:"#D81B60",dark:"#FFD23F"},{n:"Blue",light:"#1D4ED8",dark:"#60A5FA"},{n:"Green",light:"#15803D",dark:"#4ADE80"},{n:"Orange",light:"#C2410C",dark:"#FB923C"},{n:"Purple",light:"#7E22CE",dark:"#C084FC"}],
   light:{bg:"#FFF3A8",card:"#FFFFFF",line:"#161616",text:"#161616",muted:"#4A4A4A",bg2:"#FFE680",empty:"#EFE3A0",hero:"#2B2BC8",shadow:"4px 4px 0 #161616",img:"none"},
   dark:{bg:"#14122B",card:"#1F1B3F",line:"#6F63FF",text:"#FFFFFF",muted:"#BDB7F2",bg2:"#2A2555",empty:"#342E69",hero:"#2B1F8A",shadow:"4px 4px 0 #6F63FF",img:"none"},
   side:{light:{bg:"#2B2BC8",text:"#FFFFFF",muted:"#D6D6FF",soft:"rgba(255,255,255,.18)",line:"#161616"},dark:{bg:"#0E0C20",text:"#FFFFFF",muted:"#BDB7F2",soft:"rgba(255,255,255,.12)",line:"#6F63FF"}},
   voice:{wave:"square",pitch:1,vol:.45}, cf:["#FFD23F","#D81B60","#60A5FA","#4ADE80"]},
  {id:"mono", name:"Mono", tag:"Pure and minimal", font:"'JetBrains Mono','SF Mono',ui-monospace,Menlo,Consolas,monospace", rCard:4, rChip:4, bw:"1px",
   accents:[{n:"Ink",light:"#111111",dark:"#F2F2F2"},{n:"Blue",light:"#1D4ED8",dark:"#93C5FD"},{n:"Red",light:"#B91C1C",dark:"#FCA5A5"},{n:"Green",light:"#15803D",dark:"#86EFAC"},{n:"Amber",light:"#A16207",dark:"#FCD34D"}],
   light:{bg:"#F7F7F7",card:"#FFFFFF",line:"#DADADA",text:"#0A0A0A",muted:"#5A5A5A",bg2:"#F0F0F0",empty:"#E4E4E4",hero:"#0A0A0A",shadow:"none",img:"none"},
   dark:{bg:"#0A0A0A",card:"#121212",line:"#2C2C2C",text:"#F2F2F2",muted:"#9A9A9A",bg2:"#1A1A1A",empty:"#2A2A2A",hero:"#1A1A1A",shadow:"none",img:"none"},
   side:{light:{bg:"#0A0A0A",text:"#F2F2F2",muted:"#A6A6A6",soft:"rgba(255,255,255,.12)",line:"rgba(255,255,255,.12)"},dark:{bg:"#000000",text:"#F2F2F2",muted:"#9A9A9A",soft:"rgba(255,255,255,.10)",line:"rgba(255,255,255,.10)"}},
   voice:{wave:"triangle",pitch:.7,vol:.8}, cf:["#F2F2F2","#9A9A9A","#60A5FA","#FACC15"]},
  {id:"cosmos", name:"Cosmos", tag:"Daily NASA space picture", wallpaper:true, font:"'Space Grotesk',Inter,system-ui,sans-serif", rCard:18, rChip:12, bw:"1px",
   accents:[{n:"Aurora",light:"#0A78B8",dark:"#38BDF8"},{n:"Nebula",light:"#6D28D9",dark:"#A78BFA"},{n:"Mars",light:"#C2410C",dark:"#FB923C"},{n:"Comet",light:"#15803D",dark:"#4ADE80"},{n:"Supernova",light:"#BE185D",dark:"#F472B6"}],
   light:{bg:"#E8ECFA",card:"#FFFFFF",line:"#CBD3EE",text:"#0E1430",muted:"#3E4778",bg2:"#DDE3F6",empty:"#D0D8F0",hero:"#141C45",shadow:"0 4px 18px rgba(20,28,69,.12)",
     img:"radial-gradient(900px 500px at 85% -10%,rgba(99,102,241,.16),transparent 60%),linear-gradient(180deg,#E8ECFA,#DDE3F6)",imgOff:"linear-gradient(180deg,#E8ECFA,#DDE3F6)"},
   dark:{bg:"#070B1A",card:"#0F1630",line:"#25305A",text:"#EEF2FF",muted:"#A9B4D6",bg2:"#151E40",empty:"#222C55",hero:"#141C45",shadow:"0 8px 30px rgba(0,0,0,.45)",
     img:"radial-gradient(900px 500px at 85% -10%,rgba(99,102,241,.28),transparent 60%),radial-gradient(700px 420px at -10% 110%,rgba(56,189,248,.14),transparent 60%),"+STAR_URL,
     imgOff:"radial-gradient(900px 500px at 85% -10%,rgba(99,102,241,.22),transparent 60%),radial-gradient(700px 420px at -10% 110%,rgba(56,189,248,.12),transparent 60%)"},
   side:{light:{bg:"#141C45",text:"#EEF2FF",muted:"#B4BEE6",soft:"rgba(255,255,255,.14)",line:"rgba(255,255,255,.12)"},dark:{bg:"#050814",text:"#EEF2FF",muted:"#A9B4D6",soft:"rgba(255,255,255,.10)",line:"rgba(255,255,255,.10)"}},
   voice:{wave:"sine",pitch:1.2,vol:.8}, cf:["#38BDF8","#A78BFA","#FBBF24","#F472B6"]},
  {id:"diwali", name:"Diwali", tag:"Festival of lights", seasonal:true, font:null, rCard:18, rChip:12, bw:"1px",
   accents:[{n:"Gold",light:"#B45309",dark:"#FBBF24"},{n:"Saffron",light:"#C2410C",dark:"#FB923C"},{n:"Rani pink",light:"#BE185D",dark:"#F472B6"},{n:"Peacock",light:"#0F766E",dark:"#2DD4BF"},{n:"Maroon",light:"#9F1239",dark:"#FB7185"}],
   light:{bg:"#FFF4DC",card:"#FFFBF0",line:"#EBD3A0",text:"#3A1408",muted:"#7A4A2E",bg2:"#FBEBC8",empty:"#F1DDB0",hero:"#5A1010",shadow:"0 4px 16px rgba(194,65,12,.12)",img:"radial-gradient(800px 420px at 85% -10%,rgba(251,191,36,.38),transparent 60%),radial-gradient(600px 360px at -5% 105%,rgba(194,65,12,.18),transparent 60%)"},
   dark:{bg:"#190806",card:"#27100B",line:"#4A2214",text:"#FFF1D6",muted:"#D9B38C",bg2:"#321710",empty:"#4A2214",hero:"#4A0F12",shadow:"0 4px 18px rgba(0,0,0,.45)",img:"radial-gradient(800px 420px at 85% -10%,rgba(251,191,36,.20),transparent 60%),radial-gradient(600px 360px at -5% 105%,rgba(194,65,12,.20),transparent 60%)"},
   side:{light:{bg:"#5A1010",text:"#FFF1D6",muted:"#EBC9A0",soft:"rgba(255,255,255,.14)",line:"rgba(255,255,255,.13)"},dark:{bg:"#120504",text:"#FFF1D6",muted:"#D9B38C",soft:"rgba(255,255,255,.09)",line:"rgba(255,255,255,.09)"}},
   voice:{wave:"sine",pitch:1.5,vol:.8}, cf:["#FBBF24","#F97316","#F472B6","#FDE68A"]},
  {id:"christmas", name:"Festive", tag:"Snow, pine and berries", seasonal:true, font:null, rCard:16, rChip:10, bw:"1px",
   accents:[{n:"Berry red",light:"#B91C1C",dark:"#F87171"},{n:"Pine",light:"#166534",dark:"#4ADE80"},{n:"Gold",light:"#A16207",dark:"#FACC15"},{n:"Blue",light:"#1D4ED8",dark:"#60A5FA"},{n:"Candy",light:"#BE185D",dark:"#F9A8D4"}],
   light:{bg:"#F1F6F0",card:"#FFFFFF",line:"#CFE0CC",text:"#14281A",muted:"#4C6652",bg2:"#E6EFE4",empty:"#D8E6D4",hero:"#14532D",shadow:"0 2px 10px rgba(20,83,45,.10)",img:"radial-gradient(700px 380px at 90% -10%,rgba(185,28,28,.10),transparent 60%)"},
   dark:{bg:"#0B140E",card:"#12201A",line:"#24402F",text:"#EAF5EC",muted:"#A3BEA9",bg2:"#182B21",empty:"#24402F",hero:"#14401F",shadow:"0 2px 10px rgba(0,0,0,.4)",img:"radial-gradient(700px 380px at 90% -10%,rgba(248,113,113,.12),transparent 60%)"},
   side:{light:{bg:"#14532D",text:"#EAF5EC",muted:"#B5D3BC",soft:"rgba(255,255,255,.14)",line:"rgba(255,255,255,.13)"},dark:{bg:"#06120A",text:"#EAF5EC",muted:"#A3BEA9",soft:"rgba(255,255,255,.09)",line:"rgba(255,255,255,.09)"}},
   voice:{wave:"triangle",pitch:1.5,vol:.8}, cf:["#F87171","#4ADE80","#FACC15","#FFFFFF"]},
];
// LOOKS-END
const WALL_SCRIM={light:0.82,dark:0.8};
const DEFAULT_CUSTOM={base:"#4F46E5",accent:"#0EA5E9",side:"#1E1B4B"};
const LOOK_FONTS_HREF="https://fonts.googleapis.com/css2?family=Fraunces:wght@400;600;800&family=JetBrains+Mono:wght@400;600;700&family=Nunito:wght@400;600;700;800&family=Space+Grotesk:wght@400;500;700&display=swap";
const LOOK_IDS=[...LOOKS.map(l=>l.id),"custom"];
// ── contrast helpers (used by the custom builder so any colours you pick stay readable) ──
function okHex(h,d){ return /^#[0-9a-fA-F]{6}$/.test(h||"")?h:d; }
function contrastOf(a,b){ const x=hexLum(a),y=hexLum(b); return (Math.max(x,y)+.05)/(Math.min(x,y)+.05); }
function fixContrast(fg,bg,min,target){ let c=fg; for(let i=0;i<24&&contrastOf(c,bg)<min;i++) c=mixHex(c,target,.12); return c; }
function buildCustomLook(d){
  const base=okHex(d&&d.base,DEFAULT_CUSTOM.base), acc=okHex(d&&d.accent,DEFAULT_CUSTOM.accent), sd=okHex(d&&d.side,DEFAULT_CUSTOM.side);
  const lc=mixHex(base,"#FFFFFF",.97), lbg=mixHex(base,"#FFFFFF",.9), lbg2=mixHex(base,"#FFFFFF",.84);
  let lhero=mixHex(base,"#000000",.7); for(let i=0;i<24&&contrastOf("#FFFFFF",lhero)<7;i++) lhero=mixHex(lhero,"#000000",.15);
  const light={bg:lbg,card:lc,line:fixContrast(mixHex(base,"#FFFFFF",.78),lc,1.18,"#000000"),text:fixContrast(mixHex(base,"#000000",.85),lbg2,10,"#000000"),
    muted:fixContrast(mixHex(base,"#000000",.5),lbg2,4.6,"#000000"),bg2:lbg2,empty:mixHex(base,"#FFFFFF",.78),hero:lhero,shadow:"0 2px 10px rgba(0,0,0,.08)",img:"none"};
  const dc=mixHex(base,"#000000",.82), dbg=mixHex(base,"#000000",.9), dbg2=mixHex(base,"#000000",.74), dem=mixHex(base,"#000000",.66);
  let dhero=mixHex(base,"#000000",.62); for(let i=0;i<24&&contrastOf("#FFFFFF",dhero)<7;i++) dhero=mixHex(dhero,"#000000",.15);
  const dark={bg:dbg,card:dc,line:fixContrast(mixHex(base,"#FFFFFF",.22),dc,1.18,"#FFFFFF"),text:fixContrast(mixHex(base,"#FFFFFF",.92),dem,10,"#FFFFFF"),
    muted:fixContrast(mixHex(base,"#FFFFFF",.6),dem,4.6,"#FFFFFF"),bg2:dbg2,empty:dem,hero:dhero,shadow:"0 2px 10px rgba(0,0,0,.4)",img:"none"};
  const mkSide=(s0)=>{ let s=s0; for(let i=0;i<24&&Math.max(contrastOf("#FFFFFF",s),contrastOf("#12141A",s))<7;i++) s=mixHex(s,"#000000",.15);
    const white=contrastOf("#FFFFFF",s)>=contrastOf("#12141A",s); const text=white?"#FFFFFF":"#12141A";
    return {bg:s,text,muted:fixContrast(mixHex(text,s,.3),s,4.6,text),soft:white?"rgba(255,255,255,.14)":"rgba(0,0,0,.09)",line:white?"rgba(255,255,255,.14)":"rgba(0,0,0,.12)"}; };
  return {id:"custom",name:"Custom",tag:"Your own colours",font:null,rCard:16,rChip:10,bw:"1px",
    accents:[{n:"Custom",light:acc,dark:acc}],light,dark,side:{light:mkSide(sd),dark:mkSide(mixHex(sd,"#000000",.35))},
    voice:null,cf:[acc,mixHex(acc,"#FFFFFF",.4),mixHex(base,"#FFFFFF",.35),"#FACC15"]};
}
function findLook(id,custom){ if(id==="custom") return buildCustomLook(custom); return LOOKS.find(l=>l.id===id)||LOOKS[0]; }
// Accent variables for a look: like accentVars but guarantees readable text on the accent and accent text on the card.
function accentVarsLook(accent,mode,card){
  const v=accentVars(accent,mode); const dark=mode==="dark"; const toward=dark?"#FFFFFF":"#000000";
  let acc=v["--accent"];
  // keep the accent visible on the card and make text on top of it readable
  for(let i=0;i<30;i++){
    const on=Math.max(contrastOf("#FFFFFF",acc),contrastOf("#12141A",acc));
    if(on>=4.6&&contrastOf(acc,card)>=2) break;
    acc=mixHex(acc,toward,.08);
  }
  v["--accent"]=acc;
  v["--accent-soft"]=dark?mixHex(acc,"#0D0F14",0.80):mixHex(acc,"#FFFFFF",0.86);
  v["--on-accent"]=contrastOf("#FFFFFF",acc)>=contrastOf("#12141A",acc)?"#FFFFFF":"#12141A";
  let ink=dark?acc:mixHex(acc,"#000000",0.28);
  ink=fixContrast(ink,card,4.6,toward); ink=fixContrast(ink,v["--accent-soft"],4.6,toward);
  v["--accent-ink"]=ink; return v;
}
// Which CSS variables a look sets. Studio returns {} so the stylesheet defaults (and per-person accent) apply untouched.
function lookVars(id,mode,o){
  o=o||{}; const L=findLook(id,o.custom); if(L.id==="studio") return {};
  const m=mode==="dark"?"dark":"light"; const t=L[m];
  const pick=(L.accents[o.acc|0]||L.accents[0])[m];
  const av=accentVarsLook(pick,mode,t.card);
  // Cosmos: the daily photo sits under a heavy page-colour scrim, so text on the bare page stays readable on any image.
  let bgImg=t.img;
  if(L.wallpaper){
    if(o.wallMode==="off") bgImg=t.imgOff;
    else if(o.wallMode==="full"&&o.wall&&/^https:\/\/[^"'()\s\\]+$/.test(o.wall)){ const [r,g,b]=_hexRgb(t.bg), a=WALL_SCRIM[m]; bgImg=`linear-gradient(rgba(${r},${g},${b},${a}),rgba(${r},${g},${b},${a})),url("${o.wall}")`; }
  }
  const v={
    "--bg":t.bg,"--card":t.card,"--line":t.line,"--text":t.text,"--muted":t.muted,"--bg2":t.bg2,"--empty":t.empty,"--hero":t.hero,
    "--shadow":t.shadow,"--bg-img":bgImg,"--r-card":L.rCard+"px","--r-chip":L.rChip+"px","--bw":L.bw,
    "--font":L.font||'Inter,"Helvetica Neue",system-ui,sans-serif',
    ...av,
    "--fx-grad":`linear-gradient(135deg,${t.hero},${(()=>{ let e=mixHex(t.hero,av["--accent"],.22); for(let i=0;i<20&&contrastOf("#FFFFFF",e)<4.6;i++) e=mixHex(e,"#000000",.12); return e; })()})`,
  };
  (L.cf||[]).forEach((c,i)=>{ v["--cf"+(i+1)]=c; });
  if(o.side!==false&&L.side){ const s=L.side[m]; v["--side-bg"]=s.bg; v["--side-text"]=s.text; v["--side-muted"]=s.muted; v["--side-soft"]=s.soft; v["--side-line"]=s.line; }
  return v;
}
function lookAccentHex(id,mode,o){ o=o||{}; const L=findLook(id,o.custom); if(L.id==="studio") return null; return (L.accents[o.acc|0]||L.accents[0])[mode==="dark"?"dark":"light"]; }
// Diwali falls on a different date each year (approx. window: 4 days before to 3 days after).
const DIWALI_DATES={2026:"11-08",2027:"10-29",2028:"10-17",2029:"11-05",2030:"10-26",2031:"11-14",2032:"11-02"};
function autoLookFor(d){
  const y=d.getFullYear(), dv=DIWALI_DATES[y];
  if(dv){ const c=new Date(y,+dv.slice(0,2)-1,+dv.slice(3,5)); const t0=new Date(y,d.getMonth(),d.getDate()); const diff=Math.round((t0-c)/864e5); if(diff>=-4&&diff<=3) return "diwali"; }
  const md=(d.getMonth()+1)*100+d.getDate(); if(md>=1218&&md<=1226) return "christmas";
  const h=d.getHours(); if(h>=18&&h<22) return "sunset";
  return "";
}

// ── Sound effects: tiny synthesized sounds (no audio files). Off by default; per-device toggle. ──
const SFX={on:false,ctx:null,master:null,lastEgg:0,voice:null};
function readSoundPref(){ try{ return localStorage.getItem("ff_sound")==="on"; }catch{ return false; } }
SFX.on=readSoundPref();
function sfxCtx(){
  try{
    if(!SFX.ctx){
      const AC=window.AudioContext||window.webkitAudioContext; if(!AC) return null;
      SFX.ctx=new AC(); SFX.master=SFX.ctx.createGain(); SFX.master.gain.value=0.16; SFX.master.connect(SFX.ctx.destination);
    }
    if(SFX.ctx.state==="suspended") SFX.ctx.resume();
    return SFX.ctx;
  }catch{ return null; }
}
function sfxTone(freq,t0,dur,o){
  const {type:type0="sine",vol:vol0=1,glideTo:g0}=o||{}; const c=SFX.ctx; const vc=SFX.voice;
  const type=(vc&&vc.wave)||type0, vol=vol0*(vc?vc.vol:1), pm=vc?vc.pitch:1, glideTo=g0?g0*pm:g0; freq=freq*pm;
  const osc=c.createOscillator(), g=c.createGain();
  osc.type=type; osc.frequency.setValueAtTime(freq,t0);
  if(glideTo) osc.frequency.exponentialRampToValueAtTime(glideTo,t0+dur);
  g.gain.setValueAtTime(0.0001,t0); g.gain.exponentialRampToValueAtTime(vol,t0+0.015); g.gain.exponentialRampToValueAtTime(0.0001,t0+dur);
  osc.connect(g); g.connect(SFX.master); osc.start(t0); osc.stop(t0+dur+0.05);
}
function sfx(name,delay){
  try{
    if(delay){ setTimeout(()=>sfx(name),delay); return; }
    if(!SFX.on||(typeof document!=="undefined"&&document.hidden)) return;
    const c=sfxCtx(); if(!c) return; const t=c.currentTime+0.01;
    if(name==="egg"){ SFX.lastEgg=Date.now(); sfxTone(380,t,0.13,{glideTo:720}); sfxTone(1200,t+0.11,0.05,{vol:0.3}); }
    else if(name==="log"){ [523.25,659.25,783.99].forEach((f,i)=>sfxTone(f,t+i*0.09,0.18,{type:"triangle",vol:0.8})); }
    else if(name==="gem"){ [1318.5,1568,1975.5,2637].forEach((f,i)=>sfxTone(f,t+i*0.07,0.16,{vol:0.45})); }
    else if(name==="badge"){ sfxTone(783.99,t,0.2,{type:"triangle",vol:0.7}); sfxTone(1174.7,t+0.12,0.35,{type:"triangle",vol:0.7}); }
    else if(name==="level"){
      [523.25,659.25,783.99].forEach((f,i)=>sfxTone(f,t+i*0.12,0.16,{type:"triangle",vol:0.8}));
      sfxTone(1046.5,t+0.42,0.7,{type:"triangle",vol:0.8}); sfxTone(1318.5,t+0.42,0.7,{vol:0.4}); sfxTone(1568,t+0.42,0.7,{vol:0.3});
    }
    else if(name==="on"){ sfxTone(660,t,0.14,{type:"triangle",vol:0.6}); sfxTone(880,t+0.1,0.2,{type:"triangle",vol:0.6}); }
  }catch{}
}
function readModePref(){ try{ const m=localStorage.getItem("ff_mode"); return (m==="dark"||m==="auto")?m:"light"; }catch{ return "light"; } }
function resolveMode(pref){
  if(pref==="auto"){ try{ return window.matchMedia&&window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"; }catch{ return "light"; } }
  return pref==="dark"?"dark":"light";
}
const GLOBAL_CSS = `
:root{
  --bg:#F5F6F8; --card:#FFFFFF; --line:#E4E7EC; --text:#12141A; --muted:#5B6370; --bg2:#F3F4F6; --empty:#E4E1DA;
  --hero:#12141A; --shadow:0 1px 2px rgba(16,24,40,.05);
  --t-yellow:#FFF8E1; --t-blue:#EBF2FC; --t-green:#E8F5E9; --t-orange:#FFF3E0; --t-red:#FFEBEE; --t-purple:#F3E5F5;
  --tb-blue:#90CAF9; --tb-red:#EF9A9A; --tb-orange:#FFCC80;
  --ink-orange:#B84300; --ink-brown:#7B4F00; --ink-blue:#1565C0; --ink-green:#2E7D32; --ink-red:#C62828; --ink-purple:#5E35B1;
  --accent:#3D9E6E; --accent-soft:#E6F4EC; --accent-ink:#2B7350; --on-accent:#FFFFFF;
  color-scheme:light;
}
:root[data-mode="dark"]{
  --bg:#0D0F14; --card:#151922; --line:#262C38; --text:#EDEFF4; --muted:#98A1B2; --bg2:#1B202A; --empty:#2A303C;
  --hero:#1B2132; --shadow:0 1px 2px rgba(0,0,0,.4);
  --t-yellow:#2E2713; --t-blue:#17263F; --t-green:#14301F; --t-orange:#33200F; --t-red:#3A1A1A; --t-purple:#261D3A;
  --tb-blue:#2F5C93; --tb-red:#7A3B3B; --tb-orange:#8A5A1F;
  --ink-orange:#FFB074; --ink-brown:#E8C27A; --ink-blue:#8EC0FF; --ink-green:#6FD39A; --ink-red:#FF8A80; --ink-purple:#C3A8FF;
  color-scheme:dark;
}
html[data-wallimg],html[data-wallimg] body{background-size:cover;background-position:center;}
html,body{margin:0;background:var(--bg);background-image:var(--bg-img,none);background-attachment:fixed;color:var(--text);}
body{font-family:var(--font,Inter,"Helvetica Neue",system-ui,sans-serif);-webkit-font-smoothing:antialiased;}
button,input,select,textarea{font-family:inherit;}
button{transition:transform .12s ease, background-color .15s ease, border-color .15s ease, opacity .15s ease;}
button:active:not(:disabled){transform:scale(.97);}
:focus-visible{outline:2px solid var(--accent);outline-offset:2px;}

.ff-app{display:flex;min-height:100vh;background:transparent;color:var(--text);}
.ff-side{width:232px;flex-shrink:0;box-sizing:border-box;background:var(--side-bg,var(--card));color:var(--side-text,var(--text));border-right:1px solid var(--side-line,var(--line));
  padding:24px 14px;display:flex;flex-direction:column;gap:4px;position:sticky;top:0;height:100vh;overflow-y:auto;}
.ff-logo{display:flex;align-items:center;gap:10px;padding:0 10px 20px;font-weight:800;font-size:16px;letter-spacing:-.2px;}
.ff-logo-mark{width:30px;height:30px;border-radius:9px;background:var(--accent);display:flex;align-items:center;justify-content:center;font-size:16px;}
.ff-side-label{font-size:11px;font-weight:700;letter-spacing:.8px;color:var(--side-muted,var(--muted));padding:0 10px 6px;}
.ff-nav{display:flex;align-items:center;gap:12px;padding:9px 10px;border-radius:10px;border:none;background:transparent;
  color:var(--side-text,var(--text));font-size:14px;font-weight:500;cursor:pointer;text-align:left;width:100%;white-space:nowrap;}
.ff-nav:hover{background:var(--side-soft,var(--accent-soft));}
.ff-nav[aria-current="page"]{background:var(--side-soft,var(--accent-soft));font-weight:700;}
.ff-avatar{overflow:hidden;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;flex-shrink:0;}
.ff-main{flex:1;min-width:0;display:flex;flex-direction:column;}
.ff-top{position:sticky;top:0;z-index:50;display:flex;align-items:center;gap:10px;flex-wrap:wrap;
  zoom:var(--ts,1);padding:14px 32px;background:var(--bg);background:color-mix(in srgb,var(--bg) 94%,transparent);border-bottom:1px solid var(--line);}
.ff-wrap{position:relative;width:100%;box-sizing:border-box;padding:24px 32px 56px;margin:0 auto;display:flex;flex-direction:column;gap:var(--gap2,20px);transition:max-width .2s;zoom:var(--ts,1);}
.ff-chip{display:inline-flex;align-items:center;gap:6px;height:36px;padding:0 12px;border-radius:var(--r-chip,10px);border:var(--bw,1px) solid var(--line);
  background:var(--card);color:var(--muted);font-size:13px;font-weight:600;cursor:pointer;white-space:nowrap;}
.ff-chip:hover{border-color:var(--accent);color:var(--text);}

.ff-card{background:var(--card);border:var(--bw,1px) solid var(--line);border-radius:var(--r-card,16px);box-shadow:var(--shadow);box-sizing:border-box;min-width:0;}
.mc{display:flex;flex-wrap:wrap;gap:var(--gap,16px);align-items:stretch;}
.mc>*{flex:1 1 100%;min-width:0;}
.mc>.mc-today{flex:1 1 100%;}
.mc>.mc-hero{flex:1 1 100%;}
.mc>.mc-cons{flex:1 1 100%;}
.mc>.mc-egg{flex:1 1 500px;}
.mc>.mc-gem{flex:1 1 500px;}
.mc>.mc-small{flex:1 1 400px;}
.mc>.mc-cal{flex:3 1 440px;}
.mc>.mc-pb{flex:1 1 500px;}
.mc-w:empty{display:none;}
.mc-w>*{margin-bottom:0 !important;}
.mc-w>*{height:100%;box-sizing:border-box;}
.mc>*:nth-child(2){animation-delay:0.090s;}
.mc>*:nth-child(3){animation-delay:0.135s;}
.mc>*:nth-child(4){animation-delay:0.180s;}
.mc>*:nth-child(5){animation-delay:0.225s;}
.mc>*:nth-child(6){animation-delay:0.270s;}
.mc>*:nth-child(7){animation-delay:0.315s;}
.mc>*:nth-child(8){animation-delay:0.360s;}
.mc>*:nth-child(9){animation-delay:0.405s;}
.ff-fab{position:fixed;right:24px;bottom:24px;z-index:250;height:48px;padding:0 22px;border-radius:99px;border:none;cursor:pointer;
  background:var(--accent);color:var(--on-accent);font-weight:800;font-size:15px;box-shadow:0 10px 28px rgba(0,0,0,.28);}
.ff-fab:hover{filter:brightness(1.06);}
@media (max-width:900px){.ff-fab{right:16px;bottom:16px;}}
.mc-tabs{display:flex;gap:6px;flex-wrap:wrap;}
.mc-tab{height:34px;padding:0 14px;border-radius:99px;border:1px solid var(--line);background:var(--card);color:var(--muted);
  font-size:12.5px;font-weight:600;cursor:pointer;white-space:nowrap;}
.mc-tab:hover{border-color:var(--accent);color:var(--text);}
.mc-tab.pri{background:var(--accent);border-color:var(--accent);color:var(--on-accent);}

/* Motion: gentle, fast, and switched off when the device asks for reduced motion */
@keyframes ffFadeUp{from{opacity:0;transform:translateY(10px)}to{opacity:1;transform:none}}
@keyframes ffPop{0%{transform:scale(1)}40%{transform:scale(1.18)}100%{transform:scale(1)}}
@keyframes ffSlideUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@keyframes ffSlideDown{from{opacity:0;transform:translateY(-18px)}to{opacity:1;transform:none}}
@keyframes ffRing{0%{transform:scale(.6);opacity:.9}100%{transform:scale(2.2);opacity:0}}
@keyframes ffSpark{0%{transform:scale(1) rotate(0)}30%{transform:scale(1.3) rotate(10deg)}60%{transform:scale(1.1) rotate(-6deg)}100%{transform:scale(1) rotate(0)}}
.ff-in{animation:ffFadeUp .38s cubic-bezier(.2,.8,.2,1) backwards;}
.ff-pop{animation:ffPop .45s ease;}
.ff-slideup{animation:ffSlideUp .3s cubic-bezier(.2,.8,.2,1) both;}
.ff-slidedown{animation:ffSlideDown .45s cubic-bezier(.2,.8,.2,1) both;}
.ff-cell{animation:ffCell .34s cubic-bezier(.2,.8,.2,1) backwards;}
@keyframes ffCell{from{opacity:0;transform:scale(.8)}to{opacity:1;transform:none}}
@keyframes ffSlideX{from{opacity:0;transform:translateX(18px)}to{opacity:1;transform:none}}
.ff-in-x{animation:ffSlideX .32s cubic-bezier(.2,.8,.2,1) backwards;}
@keyframes ffToastIn{from{opacity:0;transform:translate(-50%,18px)}to{opacity:1;transform:translate(-50%,0)}}
@keyframes ffFloatUp{0%{opacity:0;transform:translateY(8px)}20%{opacity:1}100%{opacity:0;transform:translateY(-34px)}}
.ff-floatup{animation:ffFloatUp 1.5s ease-out forwards;}
.ff-spark{animation:ffSpark .7s ease;}
.ff-drawer{animation:ffDrawerIn .28s cubic-bezier(.2,.8,.2,1) backwards !important;border-left:1px solid var(--line);border-radius:18px 0 0 18px;box-shadow:-16px 0 56px rgba(0,0,0,.28) !important;}
.ff-scrim{animation:ffScrimIn .22s ease backwards;backdrop-filter:blur(2px);}
.ff-closing .ff-drawer{animation:ffDrawerOut .2s ease-in forwards !important;}
.ff-closing .ff-scrim{animation:ffScrimOut .2s ease forwards;}
@keyframes ffDrawerIn{from{transform:translateX(48px);opacity:0}to{transform:none;opacity:1}}
@keyframes ffDrawerOut{from{transform:none;opacity:1}to{transform:translateX(48px);opacity:0}}
@keyframes ffScrimIn{from{opacity:0}to{opacity:1}}
@keyframes ffScrimOut{from{opacity:1}to{opacity:0}}
.ff-lift{transition:box-shadow .2s ease, transform .2s ease, border-color .2s ease;}
.ff-lift:hover{box-shadow:0 8px 24px rgba(16,24,40,.10);transform:translateY(-1px);}
.ff-bar{transition:width 1.1s cubic-bezier(.2,.8,.2,1);}

@media (max-width:900px){
  .ff-app{flex-direction:column;}
  .ff-side{width:auto;height:auto;position:static;flex-direction:row;align-items:center;gap:4px;padding:8px 10px;border-right:none;
    border-bottom:1px solid var(--side-line,var(--line));overflow-x:auto;overflow-y:hidden;}
  .ff-logo,.ff-side-label,.ff-side-sep,.ff-side-grow{display:none;}
  .ff-nav{width:auto;flex-shrink:0;padding:8px 12px;}
  .ff-top{padding:10px 14px;}
  .ff-wrap{padding:16px 14px 48px;}
}
@media (prefers-reduced-motion: reduce){
  *,*::before,*::after{animation-duration:.001ms !important;animation-iteration-count:1 !important;transition-duration:.001ms !important;scroll-behavior:auto !important;}
}
`;
// ── Theme accents — only affects neutral chrome (header, +Add button, Family tab, background tint) ──
// Never touches semantic colors (done/missed/shielded) or member-specific colors
const THEMES = [
  {id:"forest",   name:"Forest",   accent:"#3D9E6E", light:"#D7ECDF"},
  {id:"ocean",    name:"Ocean",    accent:"#2C7BB6", light:"#D6E8F5"},
  {id:"sunset",   name:"Sunset",   accent:"#E07A3F", light:"#F8DFCC"},
  {id:"lavender", name:"Lavender", accent:"#8B6FC9", light:"#E5DEF5"},
  {id:"rose",     name:"Rose",     accent:"#D4527A", light:"#F5D9E2"},
  {id:"slate",    name:"Slate",    accent:"#546A80", light:"#DCE3E9"},
  {id:"amber",    name:"Amber",    accent:"#C99A2E", light:"#F3E7C9"},
  {id:"teal",     name:"Teal",     accent:"#1F9C8F", light:"#CFEBE7"},
  {id:"midnight", name:"Midnight", accent:"#3B4A6B", light:"#D8DCE8"},
  {id:"cherry",   name:"Cherry",   accent:"#C0392B", light:"#F5D0CC"},
  {id:"mint",     name:"Mint",     accent:"#27AE7A", light:"#C8EDE0"},
  {id:"peach",    name:"Peach",    accent:"#E8855A", light:"#FAE0D4"},
  {id:"storm",    name:"Storm",    accent:"#4A6FA5", light:"#D4DCE8"},
];

// ── Background Patterns ───────────────────────────────────────────────────────
function getPatternSvg(patternId, accent){
  const a = accent;
  const patterns = {
    topo: `<svg xmlns='http://www.w3.org/2000/svg' width='400' height='400' viewBox='0 0 400 400'><g fill='none' stroke='${a}' stroke-width='1' opacity='0.4'><path d='M-20,60 C60,20 140,100 220,50 C300,0 380,80 440,40'/><path d='M-20,110 C60,70 140,150 220,100 C300,50 380,130 440,90'/><path d='M-20,160 C60,120 140,200 220,150 C300,100 380,180 440,140'/><path d='M-20,210 C60,170 140,250 220,200 C300,150 380,230 440,190'/><path d='M-20,260 C60,220 140,300 220,250 C300,200 380,280 440,240'/><path d='M-20,310 C60,270 140,350 220,300 C300,250 380,330 440,290'/><path d='M-20,360 C60,320 140,400 220,350 C300,300 380,380 440,340'/></g></svg>`,

    hex: `<svg xmlns='http://www.w3.org/2000/svg' width='60' height='52' viewBox='0 0 60 52'><g fill='none' stroke='${a}' stroke-width='1' opacity='0.35'><polygon points='30,2 58,17 58,35 30,50 2,35 2,17'/><polygon points='30,28 58,43 58,61 30,76 2,61 2,43' transform='translate(30,0)'/><polygon points='30,28 58,43 58,61 30,76 2,61 2,43' transform='translate(-30,0)'/></g></svg>`,

    dots: `<svg xmlns='http://www.w3.org/2000/svg' width='30' height='30' viewBox='0 0 30 30'><circle cx='15' cy='15' r='2' fill='${a}' opacity='0.35'/></svg>`,

    constellation: `<svg xmlns='http://www.w3.org/2000/svg' width='200' height='200' viewBox='0 0 200 200'><g stroke='${a}' opacity='0.3'><line x1='40' y1='30' x2='100' y2='80' stroke-width='0.5'/><line x1='100' y1='80' x2='160' y2='50' stroke-width='0.5'/><line x1='160' y1='50' x2='180' y2='140' stroke-width='0.5'/><line x1='180' y1='140' x2='100' y2='160' stroke-width='0.5'/><line x1='100' y1='160' x2='20' y2='120' stroke-width='0.5'/><line x1='20' y1='120' x2='40' y2='30' stroke-width='0.5'/><line x1='100' y1='80' x2='100' y2='160' stroke-width='0.5'/></g><g fill='${a}' opacity='0.5'><circle cx='40' cy='30' r='2.5'/><circle cx='100' cy='80' r='3'/><circle cx='160' cy='50' r='2'/><circle cx='180' cy='140' r='2.5'/><circle cx='100' cy='160' r='3'/><circle cx='20' cy='120' r='2'/></g></svg>`,

    waves: `<svg xmlns='http://www.w3.org/2000/svg' width='200' height='80' viewBox='0 0 200 80'><g fill='none' stroke='${a}' stroke-width='1.2' opacity='0.35'><path d='M0,20 C25,10 50,30 75,20 C100,10 125,30 150,20 C175,10 200,30 225,20'/><path d='M0,40 C25,30 50,50 75,40 C100,30 125,50 150,40 C175,30 200,50 225,40'/><path d='M0,60 C25,50 50,70 75,60 C100,50 125,70 150,60 C175,50 200,70 225,60'/></g></svg>`,

    crosshatch: `<svg xmlns='http://www.w3.org/2000/svg' width='40' height='40' viewBox='0 0 40 40'><g stroke='${a}' stroke-width='0.8' opacity='0.25'><line x1='0' y1='0' x2='40' y2='40'/><line x1='40' y1='0' x2='0' y2='40'/><line x1='20' y1='0' x2='60' y2='40'/><line x1='-20' y1='0' x2='20' y2='40'/></g></svg>`,

    zigzag: `<svg xmlns='http://www.w3.org/2000/svg' width='80' height='40' viewBox='0 0 80 40'><g fill='none' stroke='${a}' stroke-width='1.5' opacity='0.35' stroke-linejoin='round'><polyline points='0,20 10,5 20,20 30,5 40,20 50,5 60,20 70,5 80,20'/><polyline points='0,40 10,25 20,40 30,25 40,40 50,25 60,40 70,25 80,40'/></g></svg>`,

    bubbles: `<svg xmlns='http://www.w3.org/2000/svg' width='120' height='120' viewBox='0 0 120 120'><g fill='none' stroke='${a}' opacity='0.3'><circle cx='20' cy='20' r='14' stroke-width='1.5'/><circle cx='70' cy='15' r='8' stroke-width='1'/><circle cx='100' cy='40' r='18' stroke-width='1.5'/><circle cx='40' cy='70' r='22' stroke-width='1.5'/><circle cx='95' cy='90' r='12' stroke-width='1'/><circle cx='15' cy='95' r='9' stroke-width='1'/><circle cx='60' cy='55' r='6' stroke-width='1'/></g></svg>`,

    none: `<svg xmlns='http://www.w3.org/2000/svg' width='1' height='1' viewBox='0 0 1 1'></svg>`,
  };
  return patterns[patternId] || patterns.topo;
}

const PATTERN_OPTIONS = [
  {id:"topo",          name:"Topo",          emoji:"🗺️"},
  {id:"hex",           name:"Hex",           emoji:"⬡"},
  {id:"dots",          name:"Dots",          emoji:"⚬"},
  {id:"constellation", name:"Stars",         emoji:"✦"},
  {id:"waves",         name:"Waves",         emoji:"〜"},
  {id:"crosshatch",    name:"Cross",         emoji:"✕"},
  {id:"zigzag",        name:"Zigzag",        emoji:"⚡"},
  {id:"bubbles",       name:"Bubbles",       emoji:"○"},
  {id:"none",          name:"None",          emoji:"□"},
];

const MONTHS=["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const DAYS=["Sun","Mon","Tue","Wed","Thu","Fri","Sat"];
const UNIT_OPTIONS=[
  {value:"sec",  label:"Seconds (sec)"},
  {value:"min",  label:"Minutes (min)"},
  {value:"hrs",  label:"Hours (hrs)"},
  {value:"km",   label:"Kilometres (km)"},
  {value:"miles",label:"Miles"},
  {value:"steps",label:"Steps"},
  {value:"reps", label:"Reps"},
  {value:"sets", label:"Sets"},
  {value:"kg",   label:"Kilograms (kg)"},
  {value:"cal",  label:"Calories (cal)"},
];

// ── Date helpers ──────────────────────────────────────────────────────────────
let _asOf=null; // Month Wrapped only: briefly pins "today" to a past date while it computes, then restores it
function todayStr(){
  if(_asOf) return _asOf;
  const d=new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
// Timezone-safe date formatter — use this instead of d.toISOString().slice(0,10) for ANY date
// arithmetic. toISOString() converts to UTC, which silently shifts the date backward by a day
// for anyone in a timezone ahead of UTC (e.g. India, UTC+5:30) — this caused streak/PP miscalculations.
function toLocalDateStr(d){
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}
function isFuture(ds){return ds>todayStr();}
function daysInMonth(y,m){return new Date(y,m+1,0).getDate();}
function firstDayOfMonth(y,m){return new Date(y,m,1).getDay();}

// Get activity logs — handles both old and new format
// Old: logs[memberId][dateStr]
// New: logs[memberId][activityId][dateStr]
function getActivityLogs(logs, memberId, activityId){
  const mLogs = logs[memberId];
  if(!mLogs) return {};
  // Check if first value is a log entry (old format) or nested object (new format)
  const firstKey = Object.keys(mLogs)[0];
  if(!firstKey) return {};
  const firstVal = mLogs[firstKey];
  // Old format: values have {value, status}
  if(firstVal && typeof firstVal === "object" && "status" in firstVal){
    return mLogs; // old flat format — return as-is
  }
  // New format: nested under activityId
  return mLogs[activityId] || {};
}

// ── Egg-O-Meter helpers (isolated from activity/badge/streak system) ─────────
// ── Historical target resolution ──────────────────────────────────────────────
// Returns the correct target for a given activity on a given date, using:
//  1. The stamped target on the log entry itself (most accurate — set at save time)
//  2. The targetHistory log (finds what target was active on that date)
//  3. The current activity target (last resort, only correct if no changes ever made)
function getHistoricalTarget(logEntry, activityId, currentTarget, logs, memberId, dateStr){
  // First: use stamped target if present — always set for logs saved after we added stamping
  if(logEntry&&logEntry.target) return logEntry.target;
  // Second: look up targetHistory for what the target was on that date
  if(logs&&memberId&&activityId&&dateStr){
    const history = (logs[memberId]?.targetHistory?.[activityId])||[];
    if(history.length>0){
      const sorted=[...history].sort((a,b)=>a.date.localeCompare(b.date));
      // Find the most recent change ON or BEFORE the queried date
      let historicalTarget=null;
      for(const h of sorted){
        if(h.date<=dateStr) historicalTarget=h.target;
      }
      if(historicalTarget!==null) return historicalTarget;
      // All history entries are AFTER this date — the date predates the first recorded change.
      // Use prevTarget from the oldest entry (what the target WAS before it was changed)
      if(sorted[0].prevTarget!=null) return sorted[0].prevTarget;
    }
  }
  // Third: no history at all — current target has always been the target
  return currentTarget;
}

// Egg PP: 1000 per egg, doubled on the member's mystery bonus day
const EGG_PP=1000;
function eggPPFor(memberId, dateStr, count){ return (count||0)*EGG_PP*(isMysteryBonusDay(memberId, dateStr)?2:1); }
function eggPPTotal(logs, memberId, prefix){
  let t=0; for(const [d,c] of Object.entries(getEggLogs(logs,memberId))) if(!prefix||d.startsWith(prefix)) t+=eggPPFor(memberId,d,c);
  return t;
}
function getEggLogs(logs, memberId){
  const raw=(logs[memberId] && logs[memberId].eggs) || {};
  // A day whose eggs were all removed is stored as 0 (so the removal survives the cloud merge); hide those.
  const out={}; for(const d of Object.keys(raw)) if(raw[d]>0) out[d]=raw[d];
  return out;
}
function totalEggCount(logs, memberId){
  const eggs = getEggLogs(logs, memberId);
  return Object.values(eggs).reduce((sum,c)=>sum+(c||0), 0);
}

// ── General Knowledge (GK) — verbal quiz tracker, isolated, feeds into same PP pool ──
// Parent asks questions verbally; tap the button once all answered correctly.
function getGkData(logs, memberId){
  return (logs[memberId] && logs[memberId].gk) || {dailyResults:{}, weekendResults:{}};
}
function getWeekKey(dateStr){
  // Anchor to the Monday of the work-week this weekend follows, so Saturday
  // and the very next Sunday both map to the SAME key (avoids double-awarding).
  const d = new Date(dateStr+"T00:00:00");
  const dow = d.getDay(); // 0=Sun,6=Sat
  const daysSinceMonday = dow===0 ? 6 : dow-1;
  const monday = new Date(d);
  monday.setDate(d.getDate()-daysSinceMonday);
  return toLocalDateStr(monday); // e.g. "2026-07-13" — Monday's date as the unique key
}
// ── GK awards: one list, any number per day or week ───────────────────────────
// gk.entries = [{id, type:"daily"|"weekend", date, weekKey?, points, reason}] is authoritative once
// it exists (even if empty). Until the first GK change, the legacy keyed objects (dailyResults /
// weekendResults) are read and presented in the same shape with deterministic ids — nothing is
// migrated on load, and old backups keep working. Arrays merge last-saved-wins (like Bravery),
// so a delete is a real delete.
function newGkId(){ return "g"+Date.now().toString(36)+Math.random().toString(36).slice(2,6); }
function gkMaterialize(gk){
  if(Array.isArray(gk.entries)) return gk.entries;
  const out = [];
  for(const [date,v] of Object.entries(gk.dailyResults||{}))
    if(v && v.points>0) out.push({id:"d:"+date, type:"daily", date, points:v.points, reason:v.reason||""});
  for(const [weekKey,v] of Object.entries(gk.weekendResults||{}))
    if(v && v.points>0) out.push({id:"w:"+weekKey, type:"weekend", date:v.date||"", weekKey, points:v.points, reason:v.reason||""});
  return out;
}
function getGkEntries(logs, memberId){
  return gkMaterialize(getGkData(logs, memberId)).filter(e=>e && e.points>0);
}
function computeGkBonus(logs, memberId){
  const es = getGkEntries(logs, memberId);
  const daily = es.filter(e=>e.type==="daily");
  const weekend = es.filter(e=>e.type==="weekend");
  const dailyBonus = daily.reduce((s,e)=>s+e.points,0);
  const weekendBonus = weekend.reduce((s,e)=>s+e.points,0);
  return {
    total: dailyBonus+weekendBonus, dailyBonus, weekendBonus,
    dailyCount: new Set(daily.map(e=>e.date)).size,            // distinct days with a quiz
    weekendCount: new Set(weekend.map(e=>e.weekKey||e.date)).size, // distinct weeks reviewed
  };
}
// Pure writers — return a new logs tree. Used by the real save AND the Add-entry PP preview.
function applyGkEntry(logs, memberId, result){
  const gk = getGkData(logs, memberId);
  const entries = gkMaterialize(gk);
  const id = result.id || newGkId();
  if(entries.some(e=>e.id===id)) return logs; // idempotent
  const entry = result.type==="weekend"
    ? {id, type:"weekend", date:result.date, weekKey:result.weekKey||getWeekKey(result.date), points:result.points, reason:result.reason||""}
    : {id, type:"daily", date:result.date, points:result.points, reason:result.reason||""};
  return {...logs, [memberId]:{...(logs[memberId]||{}), gk:{...gk, entries:[...entries, entry]}}};
}
function applyGkUpdate(logs, memberId, id, {points, reason}){
  const gk = getGkData(logs, memberId);
  const entries = gkMaterialize(gk);
  if(!entries.some(e=>e.id===id)) return logs;
  return {...logs, [memberId]:{...(logs[memberId]||{}), gk:{...gk,
    entries:entries.map(e=>e.id===id ? {...e, points, reason:reason||""} : e)}}};
}
function applyGkDelete(logs, memberId, id){
  const gk = getGkData(logs, memberId);
  const entries = gkMaterialize(gk);
  if(!entries.some(e=>e.id===id)) return logs;
  return {...logs, [memberId]:{...(logs[memberId]||{}), gk:{...gk, entries:entries.filter(e=>e.id!==id)}}};
}

// ── Bravery Points — parent-awarded, free-form reason + points, feeds same PP pool ──
function getBraveryLog(logs, memberId){
  return (logs[memberId] && logs[memberId].bravery) || [];
}
function getIllnessLog(logs, memberId){
  const raw=(logs[memberId] && logs[memberId].illness) || {};
  const out={}; for(const d of Object.keys(raw)) if(raw[d]) out[d]=raw[d]; // removed days are stored as null
  return out;
}
function getOlympiadLog(logs, memberId){
  return (logs[memberId] && logs[memberId].olympiad) || [];
}
function computeBraveryBonus(logs, memberId){
  const entries = getBraveryLog(logs, memberId);
  const total = entries.reduce((s,e)=>s+(e.points||0),0);
  return {total, count:entries.length};
}
function computeOlympiadBonus(logs, memberId){
  const entries = getOlympiadLog(logs, memberId);
  const total = entries.reduce((s,e)=>s+(e.points||0),0);
  return {total, count:entries.length};
}

// ── Streak ────────────────────────────────────────────────────────────────────
function streakCount(al){
  let count=0;
  const today=todayStr();
  const d=new Date(today);
  // If today isn't logged yet, start counting from yesterday
  const todayLog=al[today];
  if(!todayLog||todayLog.status==="skipped") d.setDate(d.getDate()-1);
  while(true){
    const key=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    const log=al[key];
    if(!log||log.status==="skipped") break;
    count++;
    d.setDate(d.getDate()-1);
  }
  return count;
}

// Count shields used this month across all activities for a member
function shieldsUsed(logs, memberId, activities){
  const today=todayStr();
  const ym=today.slice(0,7); // YYYY-MM
  let used=0;
  const counted=new Set(); // count per (date, activityId) — each shielded activity consumes its own shield
  for(const a of(activities||[])){
    const al=getActivityLogs(logs,memberId,a.id);
    for(const[d,l]of Object.entries(al)){
      const key=`${d}__${a.id}`;
      if(d.startsWith(ym)&&l.status==="shielded"&&!counted.has(key)){
        counted.add(key);used++;
      }
    }
  }
  return used;
}

// ── All-time best value for an activity ──────────────────────────────────────
function allTimeBest(al){
  let best=0;
  const today=todayStr();
  for(const[d,l]of Object.entries(al)){
    if(d<=today&&l.status!=="skipped"){
      const sessionVals = l.sessions&&l.sessions.length>0 ? l.sessions : [l.value];
      for(const v of sessionVals) if(v>best) best=v;
    }
  }
  return best;
}

// ── Consistency ───────────────────────────────────────────────────────────────
function consPct(al,y,m,startDate){
  const today=todayStr();
  let done=0,app=0;
  for(let d=1;d<=daysInMonth(y,m);d++){
    const k=`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    if(k>today) continue;
    if(startDate&&k<startDate) continue; // before tracking start
    app++;
    const l=al[k];
    if(l&&(l.status!=="skipped")) done++;
  }
  return app===0?0:Math.round((done/app)*100);
}

// ── Month summary stats ──────────────────────────────────────────────────────
function monthSummary(al,y,m,startDate){
  const today=todayStr();
  let done=0,missed=0,remaining=0;
  for(let d=1;d<=daysInMonth(y,m);d++){
    const k=`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    if(startDate&&k<startDate) continue; // before tracking start
    if(k>today){remaining++;continue;}
    const l=al[k];
    if(!l){if(k===today){remaining++;}else{missed++;}continue;}
    if(l.status==="shielded") continue;
    if(l.status!=="skipped") done++;
    else missed++;
  }
  return{done,missed,remaining};
}

// ── Infer the earliest date an activity actually has logs (for newly added activities) ──
function getActivityEffectiveStart(logs, memberId, activityId, memberStartDate){
  const al = getActivityLogs(logs, memberId, activityId);
  const dates = Object.keys(al);
  if(dates.length===0) return memberStartDate||null; // no logs yet — nothing to exclude anyway
  const firstLog = dates.reduce((min,d)=>d<min?d:min, dates[0]);
  if(memberStartDate && memberStartDate > firstLog) return memberStartDate;
  return firstLog;
}

// ── Member-level consistency (handles alternating) ───────────────────────────
function memberConsPct(member, logs, y, m){
  const sd=member.startDate||null;
  if(!member.alternating) {
    const acts=member.activities||[];
    const pcts=acts.map(a=>{
      const effectiveStart = getActivityEffectiveStart(logs, member.id, a.id, sd);
      return consPct(getActivityLogs(logs,member.id,a.id),y,m,effectiveStart);
    });
    return pcts.length?Math.round(pcts.reduce((a,b)=>a+b,0)/pcts.length):0;
  }
  // Alternating: day is done if ANY activity was done
  const today=todayStr();
  const acts=member.activities||[];
  let done=0,app=0;
  const dim_=daysInMonth(y,m);
  for(let d=1;d<=dim_;d++){
    const k=`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    if(sd&&k<sd) continue; // before start date
    if(k>today) continue;
    app++;
    const anyDone=acts.some(a=>{
      const l=getActivityLogs(logs,member.id,a.id)[k];
      return l&&l.status!=="skipped"&&l.status!=="shielded"&&l.value>0;
    });
    const anyShielded=acts.some(a=>{
      const l=getActivityLogs(logs,member.id,a.id)[k];
      return l&&l.status==="shielded";
    });
    if(anyShielded){done++;continue;} // shield counts
    if(anyDone) done++;
  }
  return app===0?0:Math.round((done/app)*100);
}

// ── Member-level month summary (handles alternating) ──────────────────────────
function memberMonthSummary(member, logs, y, m){
  const sd = member.startDate || null;
  const acts = member.activities || [];
  const today = todayStr();

  if(!member.alternating || acts.length <= 1){
    const summaries = acts.map(a=>{
      const effectiveStart = getActivityEffectiveStart(logs, member.id, a.id, sd);
      return monthSummary(getActivityLogs(logs,member.id,a.id),y,m,effectiveStart);
    });
    const done = summaries.length?Math.max(...summaries.map(s=>s.done)):0;
    const missed = summaries.length?Math.max(...summaries.map(s=>s.missed)):0;
    const remaining = summaries[0]?.remaining||0;
    return{done,missed,remaining};
  }

  // Alternating: day is done if ANY activity was logged, missed only if NONE were
  let done=0,missed=0,remaining=0;
  const dim_ = daysInMonth(y,m);
  for(let d=1;d<=dim_;d++){
    const k=`${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
    if(sd&&k<sd) continue;
    if(k>today){remaining++;continue;}
    const anyDone=acts.some(a=>{
      const l=getActivityLogs(logs,member.id,a.id)[k];
      return l&&l.status!=="skipped"&&l.status!=="shielded"&&l.value>0;
    });
    const anyShielded=acts.some(a=>{
      const l=getActivityLogs(logs,member.id,a.id)[k];
      return l&&l.status==="shielded";
    });
    const anyLogged=acts.some(a=>getActivityLogs(logs,member.id,a.id)[k]);
    if(anyShielded){done++;continue;}
    if(anyDone){done++;continue;}
    if(k===today&&!anyLogged){remaining++;continue;}
    missed++;
  }
  return{done,missed,remaining};
}

// ── Member-level streak (handles alternating — any activity keeps streak alive) ──
function memberStreakCount(member, logs){
  const acts = member.activities || [];
  if(!acts.length) return 0;
  if(acts.length === 1) return streakCount(getActivityLogs(logs,member.id,acts[0].id));

  // For any member with multiple activities: streak continues if ANY activity was logged that day
  // This correctly handles both alternating and non-alternating multi-activity members
  const today = todayStr();
  const anyToday = acts.some(a=>{
    const l = getActivityLogs(logs,member.id,a.id)[today];
    return l && l.status!=="skipped";
  });
  let d = new Date(today+"T00:00:00");
  if(!anyToday) d.setDate(d.getDate()-1);

  let count = 0;
  while(true){
    const key = `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    const anyLogged = acts.some(a=>{
      const l = getActivityLogs(logs,member.id,a.id)[key];
      return l && l.status!=="skipped";
    });
    if(!anyLogged) break;
    count++;
    d.setDate(d.getDate()-1);
    if(count>2000) break;
  }
  return count;
}

// ── Day status for calendar cell ──────────────────────────────────────────────
function dayStatus(member,logs,ds){
  const acts=member.activities||[];
  if(!acts.length) return "empty";
  const loggedActs=acts.map(a=>{
    const l=getActivityLogs(logs,member.id,a.id)[ds];
    return l?{status:l.status,value:l.value,target:l.target||a.target}:null;
  }).filter(Boolean);
  if(loggedActs.length===0) return "empty";
  if(loggedActs.every(l=>l.status==="shielded")) return "shielded";
  const doneActs=loggedActs.filter(l=>l.status!=="skipped"&&l.status!=="shielded");
  if(doneActs.length===0){
    // For alternating members: if any activity is shielded, show as shielded not skipped
    if(member.alternating && loggedActs.some(l=>l.status==="shielded")) return "shielded";
    return "skipped";
  }
  return "done";
}

// ── Migration: old format → new format ───────────────────────────────────────
function migrateData(raw){
  // Already new format
  if(raw.members && raw.logs) return raw;

  // Old format: ft_members + ft_logs
  const oldMembers = raw.ft_members || [];
  const oldLogs    = raw.ft_logs    || {};

  const members = oldMembers.map(m => ({
    id:    m.id,
    name:  m.name,
    emoji: m.emoji,
    color: m.color,
    activities: [{
      id:     m.id + "_act",
      name:   m.activity || "Activity",
      unit:   m.unit     || "min",
      target: m.target   || 30,
    }]
  }));

  const logs = {};
  for(const [mid, mLogs] of Object.entries(oldLogs)){
    const member = members.find(m => m.id === mid);
    if(!member) continue; // skip ghost members like the test one
    const actId = member.activities[0].id;
    // Check if already nested (new format)
    const firstVal = Object.values(mLogs||{})[0];
    const alreadyNested = firstVal && typeof firstVal==="object" && !("status" in firstVal);
    logs[mid] = alreadyNested ? mLogs : { [actId]: mLogs };
  }

  return { members, logs };
}

// ── Volume formatter ─────────────────────────────────────────────────────────
function formatVol(val, unit){
  if(unit==="sec"){
    const h=Math.floor(val/3600);
    const m=Math.floor((val%3600)/60);
    const s=val%60;
    if(h>0) return `${h}h ${m}m ${s}s`;
    if(m>0) return `${m}m ${s}s`;
    return `${s}s`;
  }
  if(unit==="min"){
    const h=Math.floor(val/60);
    const m=val%60;
    return h>0?`${h}h ${m}m`:`${m}m`;
  }
  if(unit==="km") return `${val.toFixed(1)} km`;
  if(unit==="miles") return `${val.toFixed(1)} mi`;
  if(unit==="steps") return `${val.toLocaleString()} steps`;
  if(unit==="cal") return `${val} cal`;
  return `${val} ${unit}`;
}

// ── Power Points System ──────────────────────────────────────────────────────
const PP_LEVELS = [
  {level:1,  pp:0,      title:"Rookie",       icon:"🌱"},
  {level:2,  pp:200,    title:"Trainee",      icon:"🔰"},
  {level:3,  pp:500,    title:"Cadet",        icon:"🥉"},
  {level:4,  pp:900,    title:"Scout",        icon:"🎯"},
  {level:5,  pp:1500,   title:"Fighter",      icon:"⚔️"},
  {level:6,  pp:2500,   title:"Brawler",      icon:"🥊"},
  {level:7,  pp:4000,   title:"Warrior",      icon:"🛡️"},
  {level:8,  pp:6000,   title:"Gladiator",    icon:"🏟️"},
  {level:9,  pp:7200,   title:"Spartan",      icon:"⚡"},
  {level:10, pp:8600,   title:"Centurion",    icon:"🎖️"},
  {level:11, pp:10300,  title:"Champion",     icon:"🏆"},
  {level:12, pp:12300,  title:"Conqueror",    icon:"🗡️"},
  {level:13, pp:14700,  title:"Vanguard",     icon:"🚩"},
  {level:14, pp:17600,  title:"Hero",         icon:"🦸"},
  {level:15, pp:21000,  title:"Guardian",     icon:"🏰"},
  {level:16, pp:25100,  title:"Sentinel",     icon:"🗿"},
  {level:17, pp:30000,  title:"Legend",       icon:"🌟"},
  {level:18, pp:36000,  title:"Mythic",       icon:"🔱"},
  {level:19, pp:43000,  title:"Paragon",      icon:"💠"},
  {level:20, pp:51500,  title:"Master",       icon:"💎"},
  {level:21, pp:66500,  title:"Elite",        icon:"👑"},
  {level:22, pp:81500,  title:"Ascendant",    icon:"✨"},
  {level:23, pp:96500,  title:"Titan",        icon:"🌋"},
  {level:24, pp:111500, title:"Warlord",      icon:"🔥"},
  {level:25, pp:126500, title:"Legendary",    icon:"🌠"},
  {level:26, pp:141500, title:"Demigod",      icon:"⚡👑"},
  {level:27, pp:156500, title:"Overlord",     icon:"🔱👑"},
  {level:28, pp:171500, title:"Eternal",      icon:"💫"},
  {level:29, pp:186500, title:"Transcendent", icon:"🌌✨"},
  {level:30, pp:201500, title:"Celestial",    icon:"🌙"},
  {level:31, pp:221500, title:"Astral",       icon:"⭐"},
  {level:32, pp:241500, title:"Cosmic",       icon:"🌌"},
  {level:33, pp:261500, title:"Nebula",       icon:"🌠"},
  {level:34, pp:281500, title:"Galactic",     icon:"🪐"},
  {level:35, pp:301500, title:"Universal",    icon:"🌐"},
  {level:36, pp:321500, title:"Omnipotent",   icon:"🗿"},
  {level:37, pp:341500, title:"Absolute",     icon:"💥"},
  {level:38, pp:361500, title:"Supreme",      icon:"🏵️"},
  {level:39, pp:381500, title:"Peerless",     icon:"🥇"},
  {level:40, pp:401500, title:"Ultimate",     icon:"🌌"},
  {level:41, pp:426500, title:"Sovereign",    icon:"👑"},
  {level:42, pp:451500, title:"Zenith",       icon:"🌅"},
  {level:43, pp:476500, title:"Radiant",      icon:"🔆"},
  {level:44, pp:501500, title:"Luminous",     icon:"💡"},
  {level:45, pp:526500, title:"Paramount",    icon:"🏔️"},
  {level:46, pp:551500, title:"Empyrean",     icon:"🌌🔥"},
  {level:47, pp:576500, title:"Divine",       icon:"🕊️"},
  {level:48, pp:601500, title:"Colossal",     icon:"🔮"},
  {level:49, pp:626500, title:"Everlasting",  icon:"⏳"},
  {level:50, pp:651500, title:"Boundless",    icon:"🌊"},
  {level:51, pp:681500, title:"Primordial",   icon:"🌋"},
  {level:52, pp:711500, title:"Genesis",      icon:"🌱"},
  {level:53, pp:741500, title:"Apex",         icon:"🏔️👑"},
  {level:54, pp:771500, title:"Unbound",     icon:"🔓"},
  {level:55, pp:800000, title:"Ethereal",    icon:"🌫️"},
  {level:56, pp:840000, title:"Exalted",     icon:"⚜️"},
  {level:57, pp:880000, title:"Solstice",     icon:"🌅"},
  {level:58, pp:920000, title:"Aurora",       icon:"🌄"},
  {level:59, pp:960000, title:"Luminary",     icon:"💫"},
  {level:60, pp:1000000,title:"Colossus",     icon:"🗼"},
  {level:61, pp:1050000,title:"Ironclad",     icon:"🔩⚔️"},
  {level:62, pp:1100000,title:"Cascade",      icon:"🌊✨"},
  {level:63, pp:1150000,title:"Crucible",     icon:"🔥🏺"},
  {level:64, pp:1200000,title:"Paladin",      icon:"⚔️🛡️"},
  {level:65, pp:1250000,title:"Axiom",        icon:"📐"},
  {level:66, pp:1300000,title:"Nexus",        icon:"🔗"},
  {level:67, pp:1350000,title:"Tempest",      icon:"🌪️"},
  {level:68, pp:1400000,title:"Valhalla",     icon:"🪓"},
  {level:69, pp:1450000,title:"Phantasm",     icon:"🌑"},
  {level:70, pp:1500000,title:"Revenant",     icon:"👁️‍🗨️"},
  {level:71, pp:1550000,title:"Zenon",        icon:"⚛️"},
  {level:72, pp:1600000,title:"Pyrrhic",      icon:"🔥⚔️"},
  {level:73, pp:1650000,title:"Stygian",      icon:"🖤"},
  {level:74, pp:1700000,title:"Aurelius",     icon:"🏛️⚡"},
  {level:75, pp:1750000,title:"Obsidian",     icon:"🌑⚡"},
  {level:76, pp:1800000,title:"Zenith Prime", icon:"🏔️✨"},
  {level:77, pp:1850000,title:"Juggernaut",   icon:"🦏"},
  {level:78, pp:1900000,title:"Behemoth",     icon:"🐘"},
  {level:79, pp:1950000,title:"Leviathan",    icon:"🐋"},
  {level:80, pp:2000000,title:"Phoenix",      icon:"🪶"},
  {level:81, pp:2075000,title:"Dreadnought",  icon:"🚢"},
  {level:82, pp:2150000,title:"Stormbringer", icon:"🌩️"},
  {level:83, pp:2225000,title:"Eclipse",      icon:"🌒"},
  {level:84, pp:2300000,title:"Monolith",     icon:"🧱"},
  {level:85, pp:2375000,title:"Inferno",      icon:"❤️‍🔥"},
  {level:86, pp:2450000,title:"Dragonheart",  icon:"🐉"},
  {level:87, pp:2525000,title:"Quasar",       icon:"🔭"},
  {level:88, pp:2600000,title:"Pulsar",       icon:"📡"},
  {level:89, pp:2675000,title:"Supernova",    icon:"🎆"},
  {level:90, pp:2750000,title:"Singularity",  icon:"🕳️"},
  {level:91, pp:2825000,title:"Archon",       icon:"🧿"},
  {level:92, pp:2900000,title:"Seraph",       icon:"👼"},
  {level:93, pp:2975000,title:"Starforged",   icon:"⚒️"},
  {level:94, pp:3050000,title:"Elysian",      icon:"🌸"},
  {level:95, pp:3125000,title:"Kraken",       icon:"🦑"},
  {level:96, pp:3200000,title:"Worldbreaker", icon:"🎇"},
  {level:97, pp:3275000,title:"Resplendent",  icon:"🌍"},
  {level:98, pp:3350000,title:"Majestic",     icon:"🦅"},
  {level:99, pp:3425000,title:"Infinite",     icon:"♾️"},
  {level:100, pp:3500000,title:"Immortal",     icon:"🌌👑"},
];

// Pass the member to get their custom level names (see Level name themes below)
function getLevel(pp, member){
  let current = PP_LEVELS[0];
  for(const l of PP_LEVELS){ if(pp >= l.pp) current = l; else break; }
  return member ? namedLevel(member, current) : current;
}
function getNextLevel(pp, member){
  for(const l of PP_LEVELS){ if(pp < l.pp) return member ? namedLevel(member, l) : l; }
  return null; // already at max
}
// ── Level name themes ────────────────────────────────────────────────────────
// Five tiers per theme (levels 1–20, 21–40, 41–60, 61–80, 81–100) so names get grander as levels climb.
// Names are solid nouns, titles, heroes and legends — no filler adjectives. Major deities that families worship
// today are left out on purpose; anyone can still type their own name for a level.
const LEVEL_THEMES = {
  classic:{label:"Classic", icon:"⚔️", tiers:[
    "Recruit|Novice|Trainee|Squire|Page|Apprentice|Footman|Archer|Slinger|Spearman|Watchman|Lookout|Runner|Pathfinder|Tracker|Rider|Herald|Courier|Striker|Grappler|Duelist|Yeoman|Bowman|Sentry|Bannerman|Torchbearer|Swordhand|Shieldbearer|Skirmisher|Hunter|Trapper|Forager|Militiaman|Drummer|Outrider|Rookie|Cadet|Scout|Brawler|Fighter",
    "Soldier|Corporal|Sergeant|Legionary|Hoplite|Centurion|Knight|Paladin|Templar|Crusader|Lancer|Cavalier|Dragoon|Hussar|Musketeer|Grenadier|Marksman|Sharpshooter|Commando|Vanguard|Sentinel|Guardian|Protector|Defender|Enforcer|Raider|Marauder|Berserker|Viking|Spartan|Huscarl|Myrmidon|Praetorian|Ironclad|Trooper|Warden|Warrior|Gladiator|Ranger|Avenger",
    "Lieutenant|Captain|Major|Colonel|Commander|Champion|Conqueror|Vanquisher|Warmaster|Warlord|Warchief|Chieftain|Baron|Viscount|Earl|Marquis|Duke|Archduke|Prince|Regent|Governor|Consul|Tribune|Legate|General|Marshal|Admiral|Commodore|Brigadier|Strategist|Tactician|Battlemaster|Swordmaster|Blademaster|Castellan|Constable|Seneschal|Viceroy|Lord Commander|Knight Commander",
    "Monarch|Sovereign|Emperor|Kaiser|Tsar|Sultan|Shah|Pharaoh|Maharaja|Samrat|Chakravarti|Caesar|Imperator|Overlord|High King|Highlord|Lord Protector|Grand Marshal|Field Marshal|Supreme Commander|Grand Admiral|Grand Duke|Archon|Hegemon|Khan|Great Khan|Doge|Lionheart|Kingmaker|Ironheart|Battlelord|Conqueror King|Battle King|Iron Emperor|High Commander|Chief of Chiefs|Lord of War|Crown Prince|Emperor-General|King of the Hill",
    "Legend|Myth|Icon|Immortal|Titan|Colossus|Juggernaut|Leviathan|Behemoth|Paragon|Exemplar|Grandmaster|Ascendant|Apex|Pinnacle|Zenith|Demigod|Olympian|Hall of Famer|The GOAT|Worldbreaker|Stormbringer|Lightbringer|Dawnbringer|Oathkeeper|Grand Champion|World Champion|Mythmaker|Legendmaker|King of Kings|Lord of Legends|Champion of Ages|Conqueror of Worlds|Champion of Champions|Hall of Legends|Crownbearer|Thronekeeper|Legend of Legends|Hero of Ages|Master of All",
  ]},
  space:{label:"Space", icon:"🚀", tiers:[
    "Stargazer|Skywatcher|Spotter|Observer|Comet|Meteor|Meteorite|Asteroid|Moonlet|Satellite|Sputnik|Rocket|Booster|Capsule|Lander|Rover|Probe|Glider|Shuttle|Payload|Orbiter|Photon|Proton|Neutron|Electron|Quark|Mercury|Luna|Phobos|Deimos|Ceres|Vesta|Pallas|Halley|Vostok|Gemini|Aryabhata|Rohini|Chandrayaan|Mangalyaan|Launchpad|Countdown",
    "Pilot|Navigator|Astronaut|Cosmonaut|Gaganaut|Spacewalker|Voyager|Pioneer|Explorer|Mariner|Discovery|Endeavour|Columbia|Atlantis|Challenger|Odyssey|Cassini|Galileo|Kepler|Hubble|Juno|Rosetta|Perseverance|Curiosity|Ingenuity|Venus|Mars|Europa|Ganymede|Callisto|Enceladus|Triton|Charon|Pluto|Starship|Falcon|Orion|Artemis|Gaganyaan|Aditya-L1",
    "Star Captain|Star Commander|Mission Commander|Station Chief|Moonwalker|Starfarer|Starfighter|Starhawk|Star Ranger|Sunrunner|Saturn|Jupiter|Neptune|Sirius|Vega|Rigel|Altair|Deneb|Polaris|Arcturus|Aldebaran|Antares|Betelgeuse|Canopus|Capella|Procyon|Spica|Regulus|Pollux|Castor|Fomalhaut|Achernar|Bellatrix|Mira|Pulsar|Quasar|Magnetar|Nova|Titan Station|Lunar Base",
    "Supernova|Hypernova|Nebula|Galaxy|Milky Way|Andromeda|Triangulum|Sombrero|Whirlpool|Pinwheel|Crab Nebula|Eagle Nebula|Horsehead|Pillars of Creation|Constellation|Starforge|Star Admiral|Fleet Admiral|Galactic Admiral|Starlord|Sunlord|Red Giant|Blue Giant|Neutron Star|Binary Star|Star Cluster|Pleiades|Hyades|Omega Centauri|Proxima|Alpha Centauri|Event Horizon|Wormhole|Warp Drive|Hyperdrive|Lightspeed|Starbreaker|Comet King|Orbit Master|Galaxy Ranger",
    "Black Hole|Singularity|Sagittarius A*|Big Bang|Multiverse|Universe|Cosmos|Infinity|Eternity|Omniverse|Dark Matter|Dark Energy|Gamma Ray Burst|Great Attractor|Laniakea|Supercluster|Hypergiant|UY Scuti|Cosmic Dawn|Starmaker|Starborn|Voidwalker|Cosmic Titan|Celestial Emperor|Galactic Emperor|Star Emperor|Sun King|Cosmic Overlord|Lord of the Cosmos|Master of Galaxies|Ruler of Stars|Keeper of Light|Quantum Lord|Time Lord|Space-Time|Spacefarer Prime|Cosmic Legend|Galaxy Lord|Nebula Lord|Universe Prime",
  ]},
  myth:{label:"Mythology", icon:"🏛️", tiers:[
    "Satyr|Faun|Dryad|Sprite|Pixie|Kobold|Imp|Gnome|Elf|Dwarf|Yaksha|Gandharva|Kinnara|Vanara|Naga|Scarab|Icarus|Argonaut|Cyclops|Harpy|Siren|Gorgon|Chimera|Griffin|Hippogriff|Basilisk|Wyvern|Troll|Ogre|Golem|Djinn|Genie|Selkie|Banshee|Kelpie|Brownie|Leprechaun|Will-o'-wisp|Fire Imp|Rune Bearer",
    "Pegasus|Minotaur|Hydra|Kraken|Phoenix|Unicorn|Sphinx|Manticore|Cerberus|Sleipnir|Valkyrie|Einherjar|Jason|Theseus|Perseus|Odysseus|Ajax|Hector|Bellerophon|Atalanta|Orpheus|Abhimanyu|Ghatotkacha|Nakula|Sahadeva|Eklavya|Lakshmana|Sugriva|Angada|Jatayu|Sampati|Anubis|Sobek|Bastet|Khepri|Enkidu|Fenrir|Talos|Argus|Cu Chulainn",
    "Achilles|Hercules|Beowulf|Sigurd|Ragnar|Arjuna|Bhima|Karna|Bhishma|Drona|Yudhishthira|Ashwatthama|Garuda|Airavata|Tyr|Heimdall|Baldur|Freyr|Njord|Ullr|Vidar|Thoth|Sekhmet|Apollo|Ares|Hermes|Hephaestus|Athena|Prometheus|Atlas|Hyperion|Helios|Nike|Gilgamesh|Lancelot|Galahad|Merlin|Fionn|Mahabali|Bhagiratha",
    "Thor|Loki|Freya|Frigg|Poseidon|Hades|Ra|Osiris|Horus|Set|Amun|Indra|Surya|Agni|Vayu|Varuna|Jormungandr|Ymir|Surtr|Typhon|Oceanus|Leviathan|Behemoth|Marduk|King Arthur|Valhalla|Olympus|Asgard|Avalon|Camelot|Amaravati|Svarga|Bifrost|Aegis|Golden Fleece|Trident|Vimana|Kamadhenu|Kalpavriksha|Pushpaka",
    "Zeus|Odin|Kronos|Gaia|Chaos|Atum|Amun-Ra|Yggdrasil|Ragnarok|Mount Meru|Mjolnir|Gungnir|Excalibur|Brahmastra|Vajra|Gandiva|Ouroboros|Titanomachy|Elysium|Hall of Heroes|Sky Father|World Tree|Allfather|Thunderbolt|Sun Chariot|Flame of Olympus|Phoenix King|Dragon Emperor|Titan King|Lord of Olympus|King of Asgard|Ruler of Valhalla|Keeper of Meru|Bearer of Vajra|Wielder of Mjolnir|Master of Brahmastra|Rider of Garuda|Slayer of Hydra|Legend of Troy|Mythborn",
  ]},
  ninja:{label:"Ninja", icon:"🥷", tiers:[
    "Pupil|Deshi|Kohai|Genin|Ashigaru|White Belt|Yellow Belt|Orange Belt|Green Belt|Blue Belt|Purple Belt|Brown Belt|Red Belt|Kunai|Shuriken|Tanto|Kama|Nunchaku|Sai|Tonfa|Bokken|Shinai|Bo Staff|Hanbo|Tessen|Fukiya|Kusari|Makibishi|Shadow|Smoke|Mist|Leaf|Reed|Pebble|Ember|Spark|Dojo Kid|Sparrer|Kata Runner|Rooftop Runner",
    "Shinobi|Ninja|Kunoichi|Chunin|Senpai|Ronin|Bushi|Yamabushi|Sohei|Kenshi|Kendoka|Karateka|Judoka|Aikidoka|Ninjato|Katana|Wakizashi|Naginata|Yari|Kusarigama|Nightblade|Shadowblade|Black Belt|Iga Shinobi|Koga Shinobi|Onmitsu|Shadowrunner|Shadow Strike|Night Watch|Moonblade|Steel Fist|Iron Palm|Wind Walker|Fire Fist|Storm Blade|Mist Walker|Shadow Fang|Rain Blade|Thunder Kick|Dojo Champion",
    "Jonin|Sensei|Shihan|Hanshi|Kyoshi|Renshi|Shidoshi|Hatamoto|Oniwaban|Kage|Oni|Tengu|Iga Master|Koga Master|Shadow Master|Katana Master|Dojo Master|Ishikawa Goemon|Momochi Sandayu|Fujibayashi|Mochizuki|Shadow Captain|Master of Silence|Head Sensei|Night Master|Mist Master|Storm Master|Iron Sensei|Black Lotus|Lotus Blade|Jade Fist|Katana of Dawn|Silver Shuriken|Phantom Blade|Ghost Step|Shadow Clan|Blade Saint|Lotus Master|Scroll Keeper|Temple Guardian",
    "Kensei|Soke|Daimyo|Shogun|Shadow Lord|Shadow Shogun|Mist Lord|Hattori Hanzo|Fuma Kotaro|Miyamoto Musashi|Sasaki Kojiro|Tsukahara Bokuden|Yagyu Munenori|Oda Nobunaga|Tokugawa Ieyasu|Takeda Shingen|Uesugi Kenshin|Date Masamune|Sanada Yukimura|Honda Tadakatsu|Grand Shinobi|Ninja Lord|Blade Emperor|Iron Shogun|Storm Shogun|Night Emperor|Phantom Lord|Ghost Shogun|Clan Leader|Master of Shadows|Lord of Blades|Keeper of Scrolls|Grand Kensei|Shogun of Mist|Dragon Fist|Sword Saint|Thousand Blades|Ten Thousand Steps|Emperor of Shadows|Sensei of Legends",
    "Raijin|Fujin|Susanoo|Kusanagi|Masamune|Muramasa|Honjo Masamune|Shadow Emperor|Phantom|Spectre|Void|Ghost|Wraith|Legend of Koga|Ninja Legend|Kage of Kages|Grand Shogun|Shogun of Ages|Shadow God|Storm God|Thunder God|Wind God|Blade of Heaven|Mountain Sage|Heaven's Edge|Mist Phantom|Void Walker|Night Sovereign|Lord of the Void|Master of Elements|Sage of Six Blades|Thousand Shadows|Midnight|Typhoon|Shinobi Prime|Way of the Sword|Bushido|Path of Shadows|Ronin King|Legend of Iga",
  ]},
};
const LEVEL_THEME_IDS = Object.keys(LEVEL_THEMES);
const LEVEL_NAME_POOLS = Object.fromEntries(LEVEL_THEME_IDS.map(id=>[id, LEVEL_THEMES[id].tiers.map(t=>t.split("|"))]));
const levelNameTier = lv => Math.min(4, Math.floor((lv-1)/20));
const LEVEL_NAME_MAX = 24, LEVEL_SEEN_CAP = 900;

// Name for a level as this member sees it (their custom name, else the original)
function levelTitleFor(member, l){
  const n = member && member.levelNames && member.levelNames[l.level];
  return (typeof n==="string" && n.trim()) ? n : l.title;
}
function namedLevel(member, l){
  if(!l) return l; const t=levelTitleFor(member,l), ic=levelIconFor(member,l);
  if(t===l.title && ic===l.icon) return l;
  return {...l, title:t, icon:ic, ...(t!==l.title?{origTitle:l.title}:{}), ...(ic!==l.icon?{origIcon:l.icon}:{})};
}
function levelsOf(member){ return PP_LEVELS.map(l=>namedLevel(member,l)); }

// Suggest a fresh name for a level: from the theme's tier for that level, never a name another level of this
// member already shows, never one they've already been shown (until that tier's pool runs out).
function suggestLevelName(member, level, theme, extraUsed, extraSeen){
  const pools = LEVEL_NAME_POOLS[theme] || LEVEL_NAME_POOLS.classic;
  const norm = s => String(s||"").trim().toLowerCase();
  const used = new Set();
  for(const l of PP_LEVELS) if(l.level!==level) used.add(norm(levelTitleFor(member,l)));
  for(const x of (extraUsed||[])) used.add(norm(x));
  const cur = norm(levelTitleFor(member, PP_LEVELS[level-1]||{level,title:""}));
  const seen = new Set([...(member.levelSeen||[]), ...(extraSeen||[])].map(norm));
  const t = levelNameTier(level);
  const order = [t, t+1, t-1, t+2, t-2].filter(x=>x>=0&&x<=4);
  for(const pass of [0,1]){ // pass 0 skips names already seen; pass 1 allows them again once a tier is exhausted
    for(const ti of order){
      const c = pools[ti].filter(n=>{ const k=norm(n); return !used.has(k) && k!==cur && (pass===1 || !seen.has(k)); });
      if(c.length) return c[Math.floor(Math.random()*c.length)];
    }
  }
  return null;
}
function addSeen(seen, names){
  const out=[...(seen||[])]; for(const n of names) if(n && !out.includes(n)) out.push(n);
  return out.length>LEVEL_SEEN_CAP ? out.slice(out.length-LEVEL_SEEN_CAP) : out;
}
// ── Level icon themes ────────────────────────────────────────────────────────
// Same five tiers as the names. Higher tiers lean on paired emojis (like the originals' 🌌👑) so there are
// enough distinct icons; a shared general pool tops up any theme that runs short.
const LEVEL_ICON_THEMES = {
  classic:[
    "🪵 🪨 🏹 🗡️ 🛡️ 🪓 🔨 🧭 🥾 🎒 🪃 🔦 🕯️ 🧱 ⛺ 🎯 🥊 🧗 🪢 ⚒️ 🔰 📜 🥉 🏃 🛶 🪝 🔧 🗺️ ⛏️ 🪖",
    "⚔️ 🤺 🏇 🏰 🥈 🏅 ⚜️ 🔱 ⛓️ 🗝️ 🔑 🪙 💂 🏯 🗼 🚩 🏁 ⚓ 🎌 🎖️ 🏟️ 🛡️⚔️ 🗡️🛡️ 🏹🎯 ⚒️🔥 🪖⚔️ 🏰🚩 🔨⚡ 🥈⚔️ 🏅🛡️",
    "🥇 🏆 🎗️ 🏛️ ⚖️ 💠 🔶 🔷 🎇 🎆 🗻 ⛰️ 🌋 🏔️ 🔥 ⚡ 🌪️ 🌊 🗿 🧿 🥇⚔️ 🏆🔥 🏛️⚡ ⚖️👑 🔥⚔️ ⚡🛡️ 🗻🚩 🌋🔥 🏔️🚩 🎖️✨",
    "👑 🤴 🫅 💎 💍 🪄 🌞 🌟 ☀️ 🌅 🌄 🌠 🎺 👑🔥 👑⚔️ 👑🛡️ 💎👑 🏰👑 🌟👑 ☀️👑 🏆👑 ⚜️👑 🔱👑 💍✨ 💎⚔️ 🌅⚔️ 🌄👑 🦁? 🎺👑 🪄✨",
    "🐐 ♾️ 💫 ✨ 🌈 🔮 🏟️👑 🌌 🌌👑 ♾️👑 💫👑 ✨👑 🌈👑 🔮👑 🗿👑 🐐👑 🏆✨ 🥇👑 🌟✨ ⚡👑 🔥👑 💥👑 🌋👑 🏔️👑 🗻👑 ☄️👑 🌠👑 💎✨ 🏛️👑 🎖️👑",
  ],
  space:[
    "🔭 📡 🛰️ 🚀 🌑 🌒 🌓 🌔 🌕 🌖 🌗 🌘 🌙 🌚 🌛 🌜 🌝 ☄️ 🌠 ⭐ 🧑‍🚀 👨‍🚀 👩‍🚀 🌍 🌎 🌏 🪨 🔦 🧭 🌐",
    "🪐 🛸 👽 👾 🌞 ☀️ 🌟 ✨ 💫 🌌 🚀✨ 🛰️✨ 🌕✨ 🌙✨ ☄️✨ 🔭✨ 📡✨ 🌍✨ 🪐✨ 🛸✨ 👽✨ 🧑‍🚀✨ 🌑✨ 🌒✨ 🌓✨ 🌔✨ 🌖✨ 🌗✨ 🌘✨ ⭐✨",
    "🌌⭐ 🪐⭐ 🌞⭐ 💫⭐ 🌠⭐ ☄️⭐ 🚀⭐ 🛸⭐ 🌙⭐ 🌕⭐ 🔭⭐ 🧑‍🚀⭐ 🌍⭐ 📡⭐ 🛰️⭐ 👽⭐ 🌑⭐ 🌟⭐ ☀️⭐ 🌝⭐ 🌛⭐ 🌜⭐ 🌚⭐ 🌎⭐ 🌏⭐ 🪨⭐ 👾⭐ 🌐⭐ 🌒⭐ 🌘⭐",
    "🌌💫 🪐💫 🌞💫 🌠💫 ☄️💫 🚀💫 🛸💫 🌙💫 🌕💫 🌟💫 ☀️💫 🌍💫 🔭💫 🧑‍🚀💫 🛰️💫 📡💫 👽💫 🌑💫 🌌🔥 🪐🔥 ☄️🔥 🚀🔥 🌞🔥 🌟🔥 ☀️🔥 🌠🔥 🌙🔥 🌕🔥 🛸🔥 💥✨",
    "🌌👑 🪐👑 🌞👑 🌠👑 ☄️👑 🚀👑 🛸👑 🌙👑 🌕👑 🌟👑 ☀️👑 🌍👑 🔭👑 🧑‍🚀👑 🛰️👑 💫👑 ✨👑 🕳️ 🕳️✨ 🕳️👑 ♾️ ♾️✨ 🌌♾️ 🌀 🌀✨ 🌀👑 💥 💥👑 🌈🌌 🔮🌌",
  ],
  myth:[
    "🧚 🧝 🧙 🧞 🧜 🪄 🏺 📜 🗝️ 🕯️ 🔮 🧿 🍄 🌿 🌳 🪶 🐚 🪨 🗿 🏹 🛡️ 🗡️ 🌒 🔥 💧 🌬️ ⚱️ 🪬 🧌 👹",
    "🐉 🦄 🦅 🐍 🦁 🐂 🦂 🐺 🐎 🪽 🔱 ⚔️ 🏛️ ⚱️✨ 🏺✨ 🧿✨ 📜✨ 🔮✨ 🪄✨ 🐉✨ 🦄✨ 🦅✨ 🐍✨ 🦁✨ 🐂✨ 🐺✨ 🪽✨ 🧙✨ 🧞✨ 🧝✨",
    "⚡ 🌞 🌙 🌊 🌋 🌪️ 🏛️⚡ 🔱⚡ 🐉🔥 🦅🔥 🦁🔥 🐂⚡ 🐍⚡ 🐺🌙 🪽⚡ 🏹⚡ ⚔️⚡ 🛡️⚡ 🔥⚔️ 🌊🔱 🌋🔥 🌞🔥 🌙✨ 🪶⚡ 🗿⚡ 🧙⚡ 🧞⚡ 🔮⚡ 🪄⚡ 🏺⚡",
    "🏛️👑 🔱👑 🐉👑 🦅👑 🦁👑 🐂👑 🐍👑 🐺👑 🪽👑 ⚡👑 🌞👑 🌙👑 🌊👑 🌋👑 🌪️👑 🏔️⚡ 🌈 🌈⚡ 🌳✨ 🌳⚡ 🌳👑 🪐⚡ 🌠⚡ ☄️⚡ 💫⚡ ✨⚡ 🔥👑 🌊⚡ 🏹👑 ⚔️👑",
    "♾️ 🌌 🌌⚡ 🌌👑 ♾️⚡ ♾️👑 🌀 🌀⚡ 🌀👑 💥 💥⚡ 🔨⚡ 🔱🌊 🏹🔥 🗡️⚡ 🛡️👑 🌳🌌 🐉🌌 🦅🌌 🔮🌌 🏛️🌌 🌞🌌 🌋🌌 💎⚡ 💎👑 🌈👑 🪽👑✨ 🐉👑✨ ⚡⚡ 🔥🔥",
  ],
  ninja:[
    "🥋 🤸 🧘 🎋 🎍 🍃 🌿 🎐 🪷 🍵 🍙 🏮 📜 🪭 🌫️ 💨 🌑 🌒 🪵 🪨 🎎 ⛩️? 🗾 🎏 🀄 🎴 🥢 🎑 🪁 🌸",
    "🥷 ⚔️ 🗡️ 🔪 🏯 🌙 🌘 🌗 ⭐ 💫 🌸✨ 🥋✨ 🥷✨ 🗡️✨ 🏯✨ 🌙✨ 🎋✨ 🍃✨ 🏮✨ 📜✨ 🪭✨ 🌫️✨ 💨✨ 🎐✨ 🪷✨ 🥢✨ 🎴✨ 🗾✨ 🌑✨ 🌒✨",
    "🥷⚡ ⚔️⚡ 🗡️⚡ 🏯⚡ 🌙⚡ 🌑⚡ 🌫️⚡ 💨⚡ 🍃⚡ 🌸⚡ 🔥 ⚡ 🌪️ 🌊 🥷🔥 ⚔️🔥 🗡️🔥 🏯🔥 🌙🔥 🍃🔥 🌸🔥 🏮🔥 📜🔥 🪭🔥 🥋🔥 🥋⚡ 🌑🔥 🌫️🔥 💨🔥 🪷⚡",
    "🥷👑 ⚔️👑 🗡️👑 🏯👑 🌙👑 🌑👑 🌫️👑 💨👑 🍃👑 🌸👑 🏮👑 📜👑 🪭👑 🥋👑 🗾👑 🌪️👑 🌊👑 🔥👑 ⚡👑 🗻 🗻⚡ 🗻👑 🗻✨ 🌋 🌋⚡ 🌋👑 🐉 🐉⚡ 🐉👑 🐉🔥",
    "🌩️ 🌩️👑 🌪️⚡ 🌊⚡ 🌑🌙 🥷🌑 🥷🌌 ⚔️🌌 🗡️🌌 🏯🌌 🌌 🌌👑 ♾️ ♾️👑 🌀 🌀👑 💥 💥👑 🌋🔥 🗻🔥 🐉🌌 🥷💫 ⚔️💫 🌙💫 🌸🌌 🍃🌌 💨🌌 🌫️🌌 🔥🔥 ⚡⚡",
  ],
};
const LEVEL_ICON_GENERAL = "⭐ 🌟 ✨ 💫 ⚡ 🔥 💥 🌈 🌀 ☄️ 🌙 ☀️ 🌊 🌋 🏔️ ⛰️ 🗻 🌲 🌳 🍀 🌸 🌻 🍁 ❄️ 💧 🌪️ 🎯 🎲 🏹 🎖️ 🏅 🥇 🥈 🥉 🏆 🎗️ 🎨 🎼 🥁 🎺 🚀 🛸 🛰️ ⛵ 🏎️ 🛹 🏂 🪂 🏄 🧗 🚴 🤸 🏋️ 🤺 🏇 💎 💍 👑 🔮 🪄 🧿 🗝️ 🔑 🛡️ ⚔️ 🗡️ 🏰 🏯 🗼 🏛️ ⚖️ 🧲 🔭 ⚗️ 🧪 🧬 💡 🔦 🕯️ 📜 📯 🔔 🎁 🎉 🧩 ♟️ 🪐 🌍 🌌 ♾️ 🧭 ⏳ ⚓ 🪶 🧱 🔱 ⚜️ 💠 🔶 🔷 🟣 🟠 🟡 🟢 🔵 🔴".split(" ");
const LEVEL_ICON_POOLS = Object.fromEntries(Object.entries(LEVEL_ICON_THEMES).map(([id,tiers])=>[id, tiers.map(t=>t.split(" ").filter(x=>x&&!x.includes("?")))]));
const LEVEL_ICON_MAX = 16;

function levelIconFor(member, l){
  const n = member && member.levelIcons && member.levelIcons[l.level];
  return (typeof n==="string" && n.trim()) ? n : l.icon;
}
// First one or two emoji graphemes of typed text, or "" if it holds no emoji
function cleanEmoji(text){
  const t=String(text||"").trim(); if(!t) return "";
  let parts;
  try{ parts=[...new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(t)].map(x=>x.segment); }catch{ parts=Array.from(t); }
  parts=parts.filter(g=>/\p{Extended_Pictographic}|\p{Regional_Indicator}/u.test(g)).slice(0,2);
  return parts.join("").slice(0,LEVEL_ICON_MAX);
}
// Suggest a fresh icon: theme tier first, then neighbouring tiers, then the general pool; never one another level
// of this member shows, never one they've been shown already (until the pools run out).
function suggestLevelIcon(member, level, theme, extraUsed, extraSeen){
  const pools = LEVEL_ICON_POOLS[theme] || LEVEL_ICON_POOLS.classic;
  const used = new Set();
  for(const l of PP_LEVELS) if(l.level!==level) used.add(levelIconFor(member,l));
  for(const x of (extraUsed||[])) used.add(x);
  const cur = levelIconFor(member, PP_LEVELS[level-1]||{level,icon:""});
  const seen = new Set([...(member.iconSeen||[]), ...(extraSeen||[])]);
  const t = levelNameTier(level);
  const lists = [t, t+1, t-1, t+2, t-2].filter(x=>x>=0&&x<=4).map(i=>pools[i]).concat([LEVEL_ICON_GENERAL]);
  for(const pass of [0,1]){
    for(const list of lists){
      const c = list.filter(n=>!used.has(n) && n!==cur && (pass===1 || !seen.has(n)));
      if(c.length) return c[Math.floor(Math.random()*c.length)];
    }
  }
  return null;
}

function getStreakMultiplier(streak){
  if(streak >= 30) return 5;
  if(streak >= 14) return 3;
  if(streak >= 7)  return 2;
  if(streak >= 3)  return 2;
  return 1;
}

function getWeekNumber(dateStr){
  const d = new Date(dateStr + "T00:00:00");
  const startOfYear = new Date(d.getFullYear(), 0, 1);
  return Math.ceil(((d - startOfYear) / 86400000 + startOfYear.getDay() + 1) / 7);
}

function simpleStringHash(str){
  let hash = 5381;
  for(let i=0;i<str.length;i++){
    hash = ((hash << 5) + hash + str.charCodeAt(i)) >>> 0;
  }
  return hash;
}

function isMysteryBonusDay(memberId, dateStr){
  // Properly mixed hash so different members never collide on the same bonus day
  const d = new Date(dateStr + "T00:00:00");
  const year = d.getFullYear();
  const week = getWeekNumber(dateStr);
  const memberHash = simpleStringHash(memberId);
  const weekKey = year*100 + week;
  let mixed = (memberHash ^ Math.imul(weekKey, 2654435761)) >>> 0;
  mixed = Math.imul(mixed ^ (mixed >>> 16), 2246822507) >>> 0;
  mixed = Math.imul(mixed ^ (mixed >>> 13), 3266489909) >>> 0;
  mixed = (mixed ^ (mixed >>> 16)) >>> 0;
  const bonusDow = mixed % 7;
  return d.getDay() === bonusDow;
}

function computePowerPoints(member, logs){
  const today = todayStr();
  const acts = member.activities || [];
  const sd = member.startDate || null;

  // Collect all days across all activities AND egg logs
  const allDates = new Set();
  for(const a of acts){
    const al = getActivityLogs(logs, member.id, a.id);
    for(const d of Object.keys(al)) if(d <= today && (!sd || d >= sd)) allDates.add(d);
  }
  // Also include egg log dates so level crossings driven by eggs are correctly dated
  const eggLogDates = getEggLogs(logs, member.id);
  for(const d of Object.keys(eggLogDates)) if(d <= today && (!sd || d >= sd)) allDates.add(d);
  // Also include GK (verbal quiz) dates for the same reason
  // Any number of GK awards can land on the same date, so sum per date (daily quizzes and
  // weekly reviews kept separate so their day-tags stay distinct).
  const gkDailyByDate = {};   // dateStr -> total daily-quiz points
  const gkWeekendByDate = {}; // dateStr -> total weekly-review points
  for(const e of getGkEntries(logs, member.id)){
    if(!e.date || e.date > today || (sd && e.date < sd)) continue;
    allDates.add(e.date);
    const bucket = e.type==="weekend" ? gkWeekendByDate : gkDailyByDate;
    bucket[e.date] = (bucket[e.date]||0) + e.points;
  }
  // Bravery Points — multiple awards can land on the same date, so aggregate per date first
  const braveryByDate = {}; // dateStr -> total bravery points that date
  for(const entry of getBraveryLog(logs, member.id)){
    if(entry.date && entry.date <= today && (!sd || entry.date >= sd) && entry.points>0){
      allDates.add(entry.date);
      braveryByDate[entry.date] = (braveryByDate[entry.date]||0) + entry.points;
    }
  }
  // Olympiad Points — same pattern as Bravery
  const olympiadByDate = {};
  for(const entry of getOlympiadLog(logs, member.id)){
    if(entry.date && entry.date <= today && (!sd || entry.date >= sd) && entry.points>0){
      allDates.add(entry.date);
      olympiadByDate[entry.date] = (olympiadByDate[entry.date]||0) + entry.points;
    }
  }
  // Gem trades — PP lands on the trade's day (kept out of pace/"earned" figures via tradeByDate)
  const tradeByDate = {};
  const tradeOnlyDates = new Set(); // days with nothing but a trade: skip the daily scoring so the trade can't change it
  for(const t of [...getGemTrades(logs, member.id), ...getBadgeTrades(logs, member.id)]){
    if(t.day > today || !(t.pp>0)) continue;
    if(!allDates.has(t.day)) tradeOnlyDates.add(t.day);
    allDates.add(t.day);
    tradeByDate[t.day] = (tradeByDate[t.day]||0) + t.pp;
  }
  const sortedDates = [...allDates].sort();

  let totalPP = 100; // base starting points
  let breakdown = {atTarget:0, aboveTarget:0, belowTarget:0, pb:0, shielded:0, skipped:0, streakBonus:0, streakBreak:0, mysteryDays:0, eggBonus:0, gkBonus:0, braveryBonus:0, olympiadBonus:0, gemTradeBonus:0, extraSessionBonus:0, distanceBonus:0};
  let prevStreak = 0;
  let levelHistory = []; // [{level, title, icon, date}]
  let lastLevelSeen = 1;
  let dailyEarned = {}; // dateStr -> net PP change that day (for accurate weekPP/pace)
  let dailyTags = {}; // dateStr -> array of tag strings (pb/above/at/below/shielded/skipped/mystery)
  let dailyBreakdown = {}; // dateStr -> array of per-activity detail objects, for the detailed day view

  // Track all-time best per activity for PB detection
  const actBests = {};
  for(const a of acts) actBests[a.id] = 0;

  for(const dateStr of sortedDates){
    const ppBeforeDay = totalPP;
    if(tradeOnlyDates.has(dateStr)){
      const tp = tradeByDate[dateStr]||0;
      totalPP += tp; breakdown.gemTradeBonus += tp;
      dailyTags[dateStr]=["gemTrade"];
      dailyEarned[dateStr] = totalPP - ppBeforeDay;
      const lv = getLevel(totalPP, member);
      if(lv.level > lastLevelSeen){ levelHistory.push({level:lv.level, title:lv.title, icon:lv.icon, date:dateStr}); lastLevelSeen = lv.level; }
      continue;
    }
    // Compute streak up to this day
    let streakOnDay = 0;
    const d = new Date(dateStr + "T00:00:00");
    const checkD = new Date(d);
    while(true){
      const k = toLocalDateStr(checkD);
      if(k > dateStr) { checkD.setDate(checkD.getDate()-1); continue; }
      let anyLogged = false;
      if(member.alternating && acts.length > 1){
        anyLogged = acts.some(a => {
          const l = getActivityLogs(logs, member.id, a.id)[k];
          return l && l.status !== "skipped" && l.value > 0;
        });
      } else {
        anyLogged = acts.some(a => {
          const l = getActivityLogs(logs, member.id, a.id)[k];
          return l && l.status !== "skipped" && l.value > 0;
        });
      }
      if(!anyLogged) break;
      streakOnDay++;
      checkD.setDate(checkD.getDate()-1);
      if(streakOnDay > 200) break; // safety
    }

    const multiplier = getStreakMultiplier(streakOnDay);

    // Streak break penalty — only for days that are genuinely over (past days), or where the
    // person explicitly tapped Skip. A day that just hasn't been logged yet (today, still pending)
    // should never be treated as a confirmed miss — that's not what happened, it just hasn't happened yet.
    if(prevStreak >= 7){
      const allSkipped = acts.every(a => {
        const l = getActivityLogs(logs, member.id, a.id)[dateStr];
        if(!l) return dateStr < today;
        return l.status === "skipped";
      });
      if(allSkipped && streakOnDay === 0){
        totalPP = Math.max(0, totalPP - 100);
        breakdown.streakBreak -= 100;
      }
    }
    prevStreak = streakOnDay;

    // For alternating members — day is one unit
    if(member.alternating && acts.length > 1){
      const shieldedActs = acts.filter(a => {
        const l = getActivityLogs(logs, member.id, a.id)[dateStr];
        return l && l.status === "shielded";
      });
      const doneActs = acts.filter(a => {
        const l = getActivityLogs(logs, member.id, a.id)[dateStr];
        return l && l.status !== "skipped" && l.status !== "shielded" && l.value > 0;
      });
      const hasExplicitSkip = acts.some(a => {
        const l = getActivityLogs(logs, member.id, a.id)[dateStr];
        return l && l.status === "skipped";
      });
      // Same principle as above: don't treat "nothing logged yet today" as a miss unless the day
      // is actually over, or the person explicitly marked it skipped.
      const nothingHappened = shieldedActs.length===0 && doneActs.length===0 && (dateStr < today || hasExplicitSkip);

      if(nothingHappened){
        totalPP = Math.max(0, totalPP - 100); breakdown.skipped -= 100; dailyTags[dateStr]=["skipped"];
      } else {
        const tags=[];
        let dayEarned=0;
        // Shielded activities contribute 0 PP — shields are protection, not performance
        for(const a of shieldedActs){
          dayEarned += 0;
          breakdown.shielded += 0;
          tags.push("shielded");
          if(!dailyBreakdown[dateStr]) dailyBreakdown[dateStr]=[];
          dailyBreakdown[dateStr].push({
            activityName: a.name, activityUnit: a.unit, shielded: true, total: 0,
          });
        }
        // Done activities score via Stack Points (sum all) or best-of, same as before
        if(doneActs.length > 0 && member.stackPoints){
          for(const a of doneActs){
            const l = getActivityLogs(logs, member.id, a.id)[dateStr];
            const effectiveTarget = getHistoricalTarget(l, a.id, a.target, logs, member.id, dateStr);
            const sessionVals = l.sessions&&l.sessions.length>0 ? l.sessions : [l.value];
            const maxSession = Math.max(...sessionVals);
            const isPB = maxSession > actBests[a.id] && maxSession > effectiveTarget;
            if(isPB) actBests[a.id] = maxSession;
            // First session scores full tier × all multipliers (same as before)
            const rawTier = isPB ? 300 : l.value > effectiveTarget ? 200 : l.value >= effectiveTarget ? 100 : 100;
            const basePts = Math.round(rawTier * (a.ppMultiplier ?? 1));
            const distancePts = Math.round(Math.max(0, l.value - effectiveTarget) * (a.distanceBonusRate ?? 0) / 100) * 100;
            const mysteryMult = isMysteryBonusDay(member.id, dateStr) ? 2 : 1;
            const tierEarned = Math.round(basePts * multiplier * mysteryMult / 100) * 100;
            const distanceEarned = Math.round(distancePts * multiplier * mysteryMult / 100) * 100;
            // Extra sessions: each scores full tier PP based on its own reps vs target, WITH streak and mystery
            let extraPts = 0;
            if(sessionVals.length > 1){
              for(let si=1; si<sessionVals.length; si++){
                const sv = sessionVals[si];
                const sTier = sv > effectiveTarget ? 200 : sv >= effectiveTarget ? 100 : 100;
                extraPts += Math.round(sTier * (a.ppMultiplier ?? 1));
              }
            }
            const extraEarned = Math.round(extraPts * multiplier * mysteryMult / 100) * 100;
            dayEarned += tierEarned + extraEarned + distanceEarned;
            if(rawTier === 250) breakdown.pb += tierEarned;
            else if(rawTier === 200) breakdown.aboveTarget += tierEarned;
            else if(rawTier === 100) breakdown.atTarget += tierEarned;
            else breakdown.belowTarget += tierEarned;
            if(extraEarned>0) breakdown.extraSessionBonus += extraEarned;
            if(distanceEarned>0) breakdown.distanceBonus += distanceEarned;
            breakdown.streakBonus += (tierEarned-basePts)+(distanceEarned-distancePts);
            if(!dailyBreakdown[dateStr]) dailyBreakdown[dateStr]=[];
            dailyBreakdown[dateStr].push({
              activityName: a.name, activityUnit: a.unit, value: l.value, target: effectiveTarget,
              tierLabel: rawTier===300?"pb":rawTier===200?"above":rawTier===100?"at":"below",
              rawTier, ppMultiplier: a.ppMultiplier ?? 1, basePts,
              streakMultiplier: multiplier, mysteryMultiplier: mysteryMult,
              tierEarned, extraSessions: sessionVals.length>1?sessionVals.length:0, extraEarned,
              distanceEarned, total: tierEarned+extraEarned+distanceEarned,
              sessions: sessionVals.length>1?sessionVals:[],
            });
            if(rawTier===300) tags.push("pb");
            else if(rawTier===200) tags.push("above");
            else if(rawTier===100) tags.push("at");
            else tags.push("below");
            if(extraEarned>0) tags.push("extraSession");
            if(mysteryMult===2) tags.push("mystery");
          }
        } else if(doneActs.length > 0){
          // Use best activity for scoring
          let bestPts = 0;
          let bestRawTier = 0;
          let bestSessionCount = 1;
          let bestDistancePts = 0;
          let bestActivity = null;
          for(const a of doneActs){
            const l = getActivityLogs(logs, member.id, a.id)[dateStr];
            const effectiveTarget = getHistoricalTarget(l, a.id, a.target, logs, member.id, dateStr);
            const sessionVals = l.sessions&&l.sessions.length>0 ? l.sessions : [l.value];
            const maxSession = Math.max(...sessionVals);
            const isPB = maxSession > actBests[a.id] && maxSession > effectiveTarget;
            if(isPB) actBests[a.id] = maxSession;
            const rawTier = isPB ? 300 : l.value > effectiveTarget ? 200 : l.value >= effectiveTarget ? 100 : 100;
            const basePts = Math.round(rawTier * (a.ppMultiplier ?? 1));
            if(basePts > bestPts){
              bestPts = basePts; bestRawTier = rawTier; bestSessionCount = sessionVals.length;
              bestDistancePts = Math.round(Math.max(0, l.value - effectiveTarget) * (a.distanceBonusRate ?? 0) / 100) * 100;
              bestActivity = {a, l, effectiveTarget};
            }
          }
          const mysteryMult = isMysteryBonusDay(member.id, dateStr) ? 2 : 1;
          const tierEarned = Math.round(bestPts * multiplier * mysteryMult / 100) * 100;
          // Extra sessions on best activity: each scores full tier base PP (no multipliers)
          let extraPts = 0;
          if(bestActivity && bestSessionCount > 1){
            const bestSessions = bestActivity.l.sessions||[];
            for(let si=1; si<bestSessions.length; si++){
              const sv = bestSessions[si];
              const sTier = sv > bestActivity.effectiveTarget ? 200 : sv >= bestActivity.effectiveTarget ? 100 : 100;
              extraPts += Math.round(sTier * (bestActivity.a.ppMultiplier ?? 1));
            }
          }
          const extraEarned = Math.round(extraPts * multiplier * mysteryMult / 100) * 100;
          const distanceEarned = Math.round(bestDistancePts * multiplier * mysteryMult / 100) * 100;
          dayEarned += tierEarned + extraEarned + distanceEarned;
          if(bestActivity){
            if(!dailyBreakdown[dateStr]) dailyBreakdown[dateStr]=[];
            dailyBreakdown[dateStr].push({
              activityName: bestActivity.a.name, activityUnit: bestActivity.a.unit,
              value: bestActivity.l.value, target: bestActivity.effectiveTarget,
              tierLabel: bestRawTier===300?"pb":bestRawTier===200?"above":bestRawTier===100?"at":"below",
              rawTier: bestRawTier, ppMultiplier: bestActivity.a.ppMultiplier ?? 1, basePts: bestPts,
              streakMultiplier: multiplier, mysteryMultiplier: mysteryMult,
              tierEarned, extraSessions: bestSessionCount>1?bestSessionCount:0, extraEarned,
              distanceEarned, total: tierEarned+extraEarned+distanceEarned,
              sessions: bestSessionCount>1?(bestActivity.l.sessions||[]):[],
              note: doneActs.length>1 ? "Best of " + doneActs.length + " activities today" : null,
            });
          }
          if(bestRawTier === 300) breakdown.pb += tierEarned;
          else if(bestRawTier === 200) breakdown.aboveTarget += tierEarned;
          else if(bestRawTier === 100) breakdown.atTarget += tierEarned;
          else breakdown.belowTarget += tierEarned;
          if(extraEarned>0) breakdown.extraSessionBonus += extraEarned;
          if(distanceEarned>0) breakdown.distanceBonus += distanceEarned;
          breakdown.streakBonus += (tierEarned-bestPts) + (extraEarned-extraPts) + (distanceEarned-bestDistancePts);
          if(bestRawTier===300) tags.push("pb");
          else if(bestRawTier===200) tags.push("above");
          else if(bestRawTier===100) tags.push("at");
          else tags.push("below");
          if(extraEarned>0) tags.push("extraSession");
          if(mysteryMult===2) tags.push("mystery");
        }
        totalPP += dayEarned;
        dailyTags[dateStr]=tags;
      }
    } else {
      // Non-alternating: score each activity
      for(const a of acts){
        const al = getActivityLogs(logs, member.id, a.id);
        const l = al[dateStr];
        if(!l) continue;
        const effectiveTarget = getHistoricalTarget(l, a.id, a.target, logs, member.id, dateStr);
        if(l.status === "shielded"){
          totalPP += 0; breakdown.shielded += 0; dailyTags[dateStr]=["shielded"];
          if(!dailyBreakdown[dateStr]) dailyBreakdown[dateStr]=[];
          dailyBreakdown[dateStr].push({activityName: a.name, activityUnit: a.unit, shielded: true, total: 0});
        }
        else if(l.status === "skipped"){ totalPP = Math.max(0, totalPP - 100); breakdown.skipped -= 100; dailyTags[dateStr]=["skipped"]; }
        else if(l.value > 0){
          const sessionVals = l.sessions&&l.sessions.length>0 ? l.sessions : [l.value];
          const maxSession = Math.max(...sessionVals);
          const isPB = maxSession > actBests[a.id] && maxSession > effectiveTarget;
          if(isPB) actBests[a.id] = maxSession;
          const rawTier = isPB ? 300 : l.value > effectiveTarget ? 200 : l.value >= effectiveTarget ? 100 : 100;
          const basePts = Math.round(rawTier * (a.ppMultiplier ?? 1));
          // Extra sessions: each scores full tier base PP (no multipliers) based on its own reps vs target
          let extraPts = 0;
          if(sessionVals.length > 1){
            for(let si=1; si<sessionVals.length; si++){
              const sv = sessionVals[si];
              const sTier = sv > effectiveTarget ? 200 : sv >= effectiveTarget ? 100 : 100;
              extraPts += Math.round(sTier * (a.ppMultiplier ?? 1));
            }
          }
          const distancePts = Math.round(Math.max(0, l.value - effectiveTarget) * (a.distanceBonusRate ?? 0) / 100) * 100;
          const mysteryMult = isMysteryBonusDay(member.id, dateStr) ? 2 : 1;
          const tierEarned = Math.round(basePts * multiplier * mysteryMult / 100) * 100;
          const extraEarned = Math.round(extraPts * multiplier * mysteryMult / 100) * 100;
          const distanceEarned = Math.round(distancePts * multiplier * mysteryMult / 100) * 100;
          const earned = tierEarned + extraEarned + distanceEarned;
          const bonus = (tierEarned-basePts) + (extraEarned-extraPts) + (distanceEarned-distancePts);
          totalPP += earned;
          if(rawTier === 250) breakdown.pb += tierEarned;
          else if(rawTier === 200) breakdown.aboveTarget += tierEarned;
          else if(rawTier === 100) breakdown.atTarget += tierEarned;
          else breakdown.belowTarget += tierEarned;
          if(extraEarned>0) breakdown.extraSessionBonus += extraEarned;
          if(distanceEarned>0) breakdown.distanceBonus += distanceEarned;
          breakdown.streakBonus += bonus;
          if(!dailyBreakdown[dateStr]) dailyBreakdown[dateStr]=[];
          dailyBreakdown[dateStr].push({
            activityName: a.name, activityUnit: a.unit, value: l.value, target: effectiveTarget,
            tierLabel: rawTier===300?"pb":rawTier===200?"above":rawTier===100?"at":"below",
            rawTier, ppMultiplier: a.ppMultiplier ?? 1, basePts,
            streakMultiplier: multiplier, mysteryMultiplier: mysteryMult,
            tierEarned, extraSessions: sessionVals.length>1?sessionVals.length:0, extraEarned,
            distanceEarned, total: earned,
            sessions: sessionVals.length>1?sessionVals:[],
          });
          const tags=[];
          if(rawTier===300) tags.push("pb");
          else if(rawTier===200) tags.push("above");
          else if(rawTier===100) tags.push("at");
          else tags.push("below");
          if(extraEarned>0) tags.push("extraSession");
          if(mysteryMult===2) tags.push("mystery");
          dailyTags[dateStr]=tags;
        }
      }
    }
    totalPP = Math.max(0, totalPP);

    // Add egg PP for this date inside the loop so levelHistory sees it correctly
    const eggsThisDay = eggLogDates[dateStr] || 0;
    if(eggsThisDay > 0){
      const eggPP = eggPPFor(member.id, dateStr, eggsThisDay);
      totalPP += eggPP;
      breakdown.eggBonus += eggPP;
      if(!dailyTags[dateStr]) dailyTags[dateStr]=[];
      dailyTags[dateStr].push("egg");
      if(eggPP > eggsThisDay*EGG_PP && !dailyTags[dateStr].includes("mystery")) dailyTags[dateStr].push("mystery");
    }

    // Add GK (verbal quiz) PP for this date inside the loop, same pattern as eggs
    const gkDailyPts = gkDailyByDate[dateStr]||0;
    if(gkDailyPts>0){
      totalPP += gkDailyPts;
      breakdown.gkBonus += gkDailyPts;
      if(!dailyTags[dateStr]) dailyTags[dateStr]=[];
      dailyTags[dateStr].push("gk");
    }
    const gkWeekendPts = gkWeekendByDate[dateStr]||0;
    if(gkWeekendPts>0){
      totalPP += gkWeekendPts;
      breakdown.gkBonus += gkWeekendPts;
      if(!dailyTags[dateStr]) dailyTags[dateStr]=[];
      dailyTags[dateStr].push("gkWeekend");
    }

    // Add Bravery Points for this date inside the loop, same pattern as eggs/GK
    const braveryPts = braveryByDate[dateStr]||0;
    if(braveryPts>0){
      totalPP += braveryPts;
      breakdown.braveryBonus += braveryPts;
      if(!dailyTags[dateStr]) dailyTags[dateStr]=[];
      dailyTags[dateStr].push("bravery");
    }

    // Olympiad Points — same pattern as Bravery
    const olympiadPts = olympiadByDate[dateStr]||0;
    if(olympiadPts>0){
      totalPP += olympiadPts;
      breakdown.olympiadBonus += olympiadPts;
      if(!dailyTags[dateStr]) dailyTags[dateStr]=[];
      dailyTags[dateStr].push("olympiad");
    }

    const tradePts = tradeByDate[dateStr]||0;
    if(tradePts>0){
      totalPP += tradePts;
      breakdown.gemTradeBonus += tradePts;
      if(!dailyTags[dateStr]) dailyTags[dateStr]=[];
      dailyTags[dateStr].push("gemTrade");
    }

    dailyEarned[dateStr] = totalPP - ppBeforeDay; // net change this day, multiplier + eggs + GK + Bravery included

    // Track level-up moments
    const dayLevel = getLevel(totalPP, member);
    if(dayLevel.level > lastLevelSeen){
      levelHistory.push({level:dayLevel.level, title:dayLevel.title, icon:dayLevel.icon, date:dateStr});
      lastLevelSeen = dayLevel.level;
    }
  }

  // Egg-O-Meter bonus — already processed inside loop above, no double counting needed

  // This week's PP — sum of actual net daily earnings (multiplier + mystery bonus + eggs already applied)
  const weekStart = new Date(today);
  weekStart.setDate(weekStart.getDate() - 6);
  const weekStartStr = toLocalDateStr(weekStart);
  let weekPP = 0;
  for(const dateStr of sortedDates){
    if(dateStr < weekStartStr) continue;
    weekPP += Math.max(0, (dailyEarned[dateStr] || 0) - (tradeByDate[dateStr] || 0));
  }

  return { total: Math.round(totalPP), breakdown, weekPP, levelHistory, dailyEarned, dailyTags, dailyBreakdown, tradeByDate };
}

// ── PP Pace Projection ────────────────────────────────────────────────────────
function projectNextLevel(member, logs){
  const {total, weekPP} = computePowerPoints(member, logs);
  const nextLevel = getNextLevel(total, member);
  if(!nextLevel) return null; // maxed out
  if(weekPP <= 0) return { nextLevel, daysAway: null, weeksAway: null };

  const ppNeeded = nextLevel.pp - total;
  const dailyRate = weekPP / 7;
  const daysAway = Math.max(1, Math.ceil(ppNeeded / dailyRate));
  const weeksAway = Math.ceil(daysAway / 7);
  return { nextLevel, daysAway, weeksAway, ppNeeded, weekPP };
}

// ── Badge Engine ──────────────────────────────────────────────────────────────
const BADGES=[
  {id:"streak_3",  e:"🌱",label:"Seedling",         desc:"3-day streak",                    tier:"bronze",check:s=>s.bestStreak>=3},
  {id:"streak_7",  e:"🔥",label:"On Fire",           desc:"7-day streak",                    tier:"silver",check:s=>s.bestStreak>=7},
  {id:"streak_14", e:"⚡",label:"Electric",          desc:"14-day streak",                   tier:"silver",check:s=>s.bestStreak>=14},
  {id:"streak_21", e:"🌊",label:"In the Flow",       desc:"21-day streak",                   tier:"gold",  check:s=>s.bestStreak>=21},
  {id:"streak_30", e:"🏆",label:"Unstoppable",       desc:"30-day streak",                   tier:"gold",  check:s=>s.bestStreak>=30},
  {id:"streak_60", e:"🦁",label:"Lion Heart",        desc:"60-day streak",                   tier:"gold",  check:s=>s.bestStreak>=60},
  {id:"streak_90", e:"🌋",label:"Force of Nature",   desc:"90-day streak",                   tier:"gold",  check:s=>s.bestStreak>=90},
  {id:"days_1",    e:"👣",label:"First Step",        desc:"Logged your first day",           tier:"bronze",check:s=>s.totalDone>=1},
  {id:"days_7",    e:"🎯",label:"Week One",          desc:"7 days logged",                   tier:"bronze",check:s=>s.totalDone>=7},
  {id:"days_14",   e:"💪",label:"Two Weeks In",      desc:"14 days logged",                  tier:"bronze",check:s=>s.totalDone>=14},
  {id:"days_30",   e:"🥉",label:"Month Strong",      desc:"30 days logged",                  tier:"silver",check:s=>s.totalDone>=30},
  {id:"days_60",   e:"🥈",label:"Two Months",        desc:"60 days logged",                  tier:"silver",check:s=>s.totalDone>=60},
  {id:"days_100",  e:"🥇",label:"Century",           desc:"100 days logged",                 tier:"gold",  check:s=>s.totalDone>=100},
  {id:"days_200",  e:"🚀",label:"Launch Pad",        desc:"200 days logged",                 tier:"gold",  check:s=>s.totalDone>=200},
  {id:"days_365",  e:"🌍",label:"Around the Sun",    desc:"365 days logged",                 tier:"gold",  check:s=>s.totalDone>=365},
  {id:"perf_3",    e:"✨",label:"Spark",             desc:"3 days at/above target in a row", tier:"bronze",check:s=>s.bestPerf>=3},
  {id:"perf_7",    e:"⭐",label:"Perfect Week",      desc:"7 days at/above target in a row", tier:"silver",check:s=>s.bestPerf>=7},
  {id:"perf_14",   e:"🌟",label:"Perfect Fortnight", desc:"14 days at/above target in a row",tier:"gold",  check:s=>s.bestPerf>=14},
  {id:"perf_30",   e:"💫",label:"Perfect Month",     desc:"30 days at/above target in a row",tier:"gold",  check:s=>s.bestPerf>=30},
  {id:"cons_50",   e:"🌤️",label:"Getting There",    desc:"50%+ consistency in a month",     tier:"bronze",check:s=>s.bestMonPct>=50},
  {id:"cons_80",   e:"📈",label:"On Track",          desc:"80%+ consistency in a month",     tier:"silver",check:s=>s.bestMonPct>=80},
  {id:"cons_100",  e:"💎",label:"Flawless Month",    desc:"100% consistency in a month",     tier:"gold",  check:s=>s.bestMonPct>=100},
  {id:"cons_3mo",  e:"🏅",label:"Hat Trick",         desc:"3 months with 80%+ consistency",  tier:"gold",  check:s=>s.highMons>=3},
  {id:"cons_6mo",  e:"🎖️",label:"Half Year Hero",   desc:"6 months with 80%+ consistency",  tier:"gold",  check:s=>s.highMons>=6},
  {id:"pb_first",  e:"🎉",label:"New Record",        desc:"Beat your initial target",        tier:"bronze",check:s=>s.hasPB},
  {id:"pb_110",    e:"📊",label:"110%",              desc:"Hit 110% of target",              tier:"silver",check:s=>s.bestPct>=110},
  {id:"pb_150",    e:"🚀",label:"150% Club",         desc:"Hit 150% of target",              tier:"gold",  check:s=>s.bestPct>=150},
  {id:"pb_200",    e:"🌠",label:"Double Down",       desc:"Hit 200% of target",              tier:"gold",  check:s=>s.bestPct>=200},
  {id:"week_5",    e:"🗓️",label:"5-Day Week",       desc:"5 days logged in a week",         tier:"bronze",check:s=>s.bestWeek>=5},
  {id:"week_7",    e:"🗃️",label:"Full Week",        desc:"All 7 days in a week",            tier:"silver",check:s=>s.bestWeek>=7},
  {id:"week_4x",   e:"📆",label:"4-Week Run",        desc:"5+ days for 4 weeks straight",    tier:"gold",  check:s=>s.consec5w>=4},
  {id:"comeback",  e:"🦅",label:"Comeback King",     desc:"3+ days after a 7+ day gap",      tier:"silver",check:s=>s.comeback},
  {id:"monday",    e:"☀️",label:"Monday Warrior",    desc:"Every Monday logged in a month",  tier:"silver",check:s=>s.perfMon},
  {id:"weekend",   e:"🏖️",label:"Weekend Warrior",  desc:"Both Sat & Sun for 4 weekends",   tier:"silver",check:s=>s.perfWknd>=4},
  {id:"no_excuses",e:"🌅",label:"No Excuses",        desc:"Every Sunday logged in a month",  tier:"silver",check:s=>s.perfSun},
  {id:"month_1",   e:"🎂",label:"One Month Club",    desc:"Tracking for 1 month",            tier:"bronze",check:s=>s.trackDays>=30},
  {id:"month_3",   e:"🏋️",label:"Quarter Strong",   desc:"Tracking for 3 months",           tier:"silver",check:s=>s.trackDays>=90},
  {id:"month_6",   e:"🌿",label:"Half Year",         desc:"Tracking for 6 months",           tier:"gold",  check:s=>s.trackDays>=180},
  {id:"month_12",  e:"🌳",label:"One Full Year",     desc:"Tracking for 12 months",          tier:"gold",  check:s=>s.trackDays>=365},
  {id:"over7",     e:"🦸",label:"Overachiever",      desc:"20%+ above target 7 days in a row",tier:"silver",check:s=>s.overStreak>=7},
  {id:"steady7",   e:"🎻",label:"Steady Eddie",      desc:"Within 10% of target 7 days",    tier:"silver",check:s=>s.steadyStreak>=7},
  {id:"steady14",  e:"🎯",label:"Dead Accurate",     desc:"Within 10% of target 14 days",   tier:"gold",  check:s=>s.steadyStreak>=14},
  // ── 📅 Monthly days logged (within a single calendar month)
  {id:"mon_10",  e:"🗓️",label:"10-Day Month",     desc:"10+ days logged in a month",      tier:"bronze",check:s=>s.bestMonthDays>=10},
  {id:"mon_15",  e:"📅",label:"15-Day Month",     desc:"15+ days logged in a month",      tier:"bronze",check:s=>s.bestMonthDays>=15},
  {id:"mon_20",  e:"🌟",label:"20-Day Month",     desc:"20+ days logged in a month",      tier:"silver",check:s=>s.bestMonthDays>=20},
  {id:"mon_25",  e:"💎",label:"25-Day Month",     desc:"25+ days logged in a month",      tier:"silver",check:s=>s.bestMonthDays>=25},
  {id:"mon_28",  e:"🏆",label:"Near Perfect",     desc:"28+ days logged in a month",      tier:"gold",  check:s=>s.bestMonthDays>=28},
  {id:"mon_30",  e:"🌌",label:"Perfect Month",    desc:"Every single day in a month",     tier:"gold",  check:s=>s.bestMonthDays>=30},
  {id:"fam_day",   e:"🤝",label:"Family Day",        desc:"All members logged same day",     tier:"bronze",check:s=>s.famDays>=1},
  {id:"fam_10",    e:"👨‍👩‍👦",label:"Family Strong",  desc:"10 days all members logged",      tier:"silver",check:s=>s.famDays>=10},
  {id:"fam_week",  e:"🏡",label:"Family Week",       desc:"All members 5+ days in a week",   tier:"silver",check:s=>s.famWeeks>=1},
  {id:"fam_trio",  e:"🌈",label:"The Trio",          desc:"All members have 7+ days",        tier:"bronze",check:s=>s.famActive},
  // ── 🧗 Cumulative hang time (sec unit) ── every 15 min up to 10 hrs
  {id:"hang_900",   e:"🪝",label:"First Quarter",    desc:"15 min total hang time",          tier:"bronze",check:s=>s.unit==="sec"&&s.totalVol>=900},
  {id:"hang_1800",  e:"💪",label:"Half Hour",        desc:"30 min total hang time",          tier:"bronze",check:s=>s.unit==="sec"&&s.totalVol>=1800},
  {id:"hang_2700",  e:"🔥",label:"45 Minutes",       desc:"45 min total hang time",          tier:"bronze",check:s=>s.unit==="sec"&&s.totalVol>=2700},
  {id:"hang_3600",  e:"🦾",label:"One Hour",         desc:"1 hr total hang time",            tier:"silver",check:s=>s.unit==="sec"&&s.totalVol>=3600},
  {id:"hang_4500",  e:"⚡",label:"75 Minutes",       desc:"1 hr 15 min total hang time",     tier:"silver",check:s=>s.unit==="sec"&&s.totalVol>=4500},
  {id:"hang_5400",  e:"🔩",label:"90 Minutes",       desc:"1 hr 30 min total hang time",     tier:"silver",check:s=>s.unit==="sec"&&s.totalVol>=5400},
  {id:"hang_6300",  e:"🌊",label:"105 Minutes",      desc:"1 hr 45 min total hang time",     tier:"silver",check:s=>s.unit==="sec"&&s.totalVol>=6300},
  {id:"hang_7200",  e:"🏋️",label:"Two Hours",       desc:"2 hr total hang time",            tier:"silver",check:s=>s.unit==="sec"&&s.totalVol>=7200},
  {id:"hang_9000",  e:"🎯",label:"150 Minutes",      desc:"2 hr 30 min total hang time",     tier:"silver",check:s=>s.unit==="sec"&&s.totalVol>=9000},
  {id:"hang_10800", e:"🌿",label:"Three Hours",      desc:"3 hr total hang time",            tier:"gold",  check:s=>s.unit==="sec"&&s.totalVol>=10800},
  {id:"hang_14400", e:"🏔️",label:"Four Hours",      desc:"4 hr total hang time",            tier:"gold",  check:s=>s.unit==="sec"&&s.totalVol>=14400},
  {id:"hang_18000", e:"🌋",label:"Five Hours",       desc:"5 hr total hang time",            tier:"gold",  check:s=>s.unit==="sec"&&s.totalVol>=18000},
  {id:"hang_21600", e:"🦁",label:"Six Hours",        desc:"6 hr total hang time",            tier:"gold",  check:s=>s.unit==="sec"&&s.totalVol>=21600},
  {id:"hang_28800", e:"🌠",label:"Eight Hours",      desc:"8 hr total hang time",            tier:"gold",  check:s=>s.unit==="sec"&&s.totalVol>=28800},
  {id:"hang_36000", e:"🌌",label:"Legendary Grip",   desc:"10 hr total hang time",           tier:"gold",  check:s=>s.unit==="sec"&&s.totalVol>=36000},
  // ── 🚶 Cumulative distance (km unit) ── every 10 km
  {id:"walk_10",   e:"🥾",label:"First 10km",        desc:"10 km total distance",            tier:"bronze",check:s=>s.unit==="km"&&s.totalVol>=10},
  {id:"walk_25",   e:"🌿",label:"Quarter Century",   desc:"25 km total distance",            tier:"bronze",check:s=>s.unit==="km"&&s.totalVol>=25},
  {id:"walk_42",   e:"🎽",label:"Marathon",          desc:"42.2 km total distance",          tier:"silver",check:s=>s.unit==="km"&&s.totalVol>=42.2},
  {id:"walk_50",   e:"🏃",label:"50km Club",         desc:"50 km total distance",            tier:"silver",check:s=>s.unit==="km"&&s.totalVol>=50},
  {id:"walk_100",  e:"🌍",label:"Century Walks",     desc:"100 km total distance",           tier:"silver",check:s=>s.unit==="km"&&s.totalVol>=100},
  {id:"walk_150",  e:"🏅",label:"150km",             desc:"150 km total distance",           tier:"gold",  check:s=>s.unit==="km"&&s.totalVol>=150},
  {id:"walk_200",  e:"🚶",label:"200km",             desc:"200 km total distance",           tier:"gold",  check:s=>s.unit==="km"&&s.totalVol>=200},
  {id:"walk_250",  e:"🏆",label:"Long Hauler",       desc:"250 km total distance",           tier:"gold",  check:s=>s.unit==="km"&&s.totalVol>=250},
  {id:"walk_500",  e:"🚀",label:"500 Club",          desc:"500 km total distance",           tier:"gold",  check:s=>s.unit==="km"&&s.totalVol>=500},
  // ── 🚶 NEW: extended km milestones + single-session PBs
  {id:"walk_750",  e:"🌄",label:"750km",             desc:"750 km total distance",           tier:"gold",  check:s=>s.unit==="km"&&s.totalVol>=750},
  {id:"walk_1000", e:"🌍",label:"1000km Club",       desc:"1000 km total distance",          tier:"gold",  check:s=>s.unit==="km"&&s.totalVol>=1000},
  {id:"km_pb5",     e:"🏃",label:"5km Session",       desc:"5 km in one session",             tier:"bronze",check:s=>s.unit==="km"&&s.bestVal>=5},
  {id:"km_pb10",    e:"🎽",label:"10km Session",      desc:"10 km in one session",            tier:"silver",check:s=>s.unit==="km"&&s.bestVal>=10},
  // ── 🧗 NEW: single-session hang PBs (sec)
  {id:"hang_pb60",  e:"⏱️",label:"One Minute",       desc:"Single hang of 60 sec",           tier:"bronze",check:s=>s.unit==="sec"&&s.bestVal>=60},
  {id:"hang_pb90",  e:"🥋",label:"90 Seconds",       desc:"Single hang of 90 sec",           tier:"silver",check:s=>s.unit==="sec"&&s.bestVal>=90},
  {id:"hang_pb120", e:"🦅",label:"Two Minutes",      desc:"Single hang of 2 min",            tier:"silver",check:s=>s.unit==="sec"&&s.bestVal>=120},
  {id:"hang_pb180", e:"🏰",label:"Three Minutes",    desc:"Single hang of 3 min",            tier:"gold",  check:s=>s.unit==="sec"&&s.bestVal>=180},
  {id:"hang_pb300", e:"🌌",label:"Five Minutes",     desc:"Single hang of 5 min",            tier:"gold",  check:s=>s.unit==="sec"&&s.bestVal>=300},
  // ── 🏋️ NEW: reps unit milestones (squats, push-ups etc.) — brand new unit type
  {id:"reps_50",   e:"🌱",label:"50 Reps",           desc:"50 total reps logged",            tier:"bronze",check:s=>s.unit==="reps"&&s.totalVol>=50},
  {id:"reps_100",  e:"💯",label:"Century Reps",      desc:"100 total reps logged",           tier:"bronze",check:s=>s.unit==="reps"&&s.totalVol>=100},
  {id:"reps_250",  e:"🔥",label:"250 Reps",          desc:"250 total reps logged",           tier:"silver",check:s=>s.unit==="reps"&&s.totalVol>=250},
  {id:"reps_500",  e:"💪",label:"500 Reps",          desc:"500 total reps logged",           tier:"silver",check:s=>s.unit==="reps"&&s.totalVol>=500},
  {id:"reps_1000", e:"🏆",label:"1000 Reps",         desc:"1000 total reps logged",          tier:"gold",  check:s=>s.unit==="reps"&&s.totalVol>=1000},
  {id:"reps_2500", e:"🌟",label:"2500 Reps",         desc:"2500 total reps logged",          tier:"gold",  check:s=>s.unit==="reps"&&s.totalVol>=2500},
  {id:"reps_pb10", e:"🎯",label:"10 in a Row",       desc:"10 reps in one session",          tier:"bronze",check:s=>s.unit==="reps"&&s.bestVal>=10},
  {id:"reps_pb20", e:"⚡",label:"20 in a Row",       desc:"20 reps in one session",          tier:"silver",check:s=>s.unit==="reps"&&s.bestVal>=20},
  {id:"reps_pb30", e:"🦾",label:"30 in a Row",       desc:"30 reps in one session",          tier:"silver",check:s=>s.unit==="reps"&&s.bestVal>=30},
  {id:"reps_pb50", e:"🌋",label:"50 in a Row",       desc:"50 reps in one session",          tier:"gold",  check:s=>s.unit==="reps"&&s.bestVal>=50},
  // ── ⏱️ NEW: min unit milestones (strength training etc.)
  {id:"min_60",    e:"⏱️",label:"First Hour",        desc:"60 total minutes logged",         tier:"bronze",check:s=>s.unit==="min"&&s.totalVol>=60},
  {id:"min_300",   e:"🔥",label:"5 Hours",           desc:"300 total minutes logged",        tier:"bronze",check:s=>s.unit==="min"&&s.totalVol>=300},
  {id:"min_600",   e:"💪",label:"10 Hours",          desc:"600 total minutes logged",        tier:"silver",check:s=>s.unit==="min"&&s.totalVol>=600},
  {id:"min_pb30",  e:"🌱",label:"30 Min Session",    desc:"Single session of 30 min",        tier:"bronze",check:s=>s.unit==="min"&&s.bestVal>=30},
  {id:"min_pb45",  e:"🎯",label:"45 Min Session",    desc:"Single session of 45 min",        tier:"silver",check:s=>s.unit==="min"&&s.bestVal>=45},
];
const FAM_IDS=new Set(["fam_day","fam_10","fam_week","fam_trio"]);
// ── Get relevant badges for a member based on their actual activity units ─────
function getMemberBadges(member){
  const units = new Set((member.activities||[]).map(a=>a.unit));
  return BADGES.filter(b=>{
    if(FAM_IDS.has(b.id)) return false;
    // Prefix-based unit detection — most reliable
    if(b.id.startsWith("hang_")) return units.has("sec");
    if(b.id.startsWith("reps_")) return units.has("reps");
    if(b.id.startsWith("walk_")||b.id.startsWith("km_")) return units.has("km");
    if(b.id.startsWith("min_")) return units.has("min");
    return true; // generic badge — applies to everyone
  });
}
const TC={
  bronze:{bg:"#FDF0E0",bd:"#C97D3A",tx:"#7A4A1E",gl:"#C97D3A33"},
  silver:{bg:"#F0F4F8",bd:"#8A9BB0",tx:"#3A4A5E",gl:"#8A9BB033"},
  gold:  {bg:"var(--t-yellow)",bd:"#C9A800",tx:"#7A6200",gl:"#C9A80033"},
};

function computeStats(al,target){
  al=al||{};
  const today=todayStr();
  const entries=Object.entries(al).filter(([d])=>d<=today).sort(([a],[b])=>a.localeCompare(b));
  let totalDone=0,bestVal=0;
  for(const[,l]of entries) if(l.status!=="skipped"&&l.status!=="shielded"&&l.value>0){
    totalDone++;
    const sessionVals=l.sessions&&l.sessions.length>0?l.sessions:[l.value];
    const maxSession=Math.max(...sessionVals);
    if(maxSession>bestVal)bestVal=maxSession;
  }
  const bestPct=target>0?Math.round((bestVal/target)*100):0;
  const streak=streakCount(al);
  let bestPerf=0,cp=0;
  for(const[,l]of entries){
    if(l.status==="shielded"){cp=0;continue;} // shields break perfect streaks
    if(l.status!=="skipped"&&l.value>=target){cp++;if(cp>bestPerf)bestPerf=cp;}else cp=0;
  }
  const mons=[...new Set(entries.map(([d])=>d.slice(0,7)))];
  let bestMonPct=0,highMons=0;
  for(const ym of mons){const[y,m]=ym.split("-").map(Number);const p=consPct(al,y,m-1);if(p>bestMonPct)bestMonPct=p;if(p>=80)highMons++;}
  let trackDays=0;
  if(entries.length>0) trackDays=Math.round((new Date(today)-new Date(entries[0][0]))/86400000)+1;
  const wm={};
  for(const[ds,l]of entries){
    if(l.status==="skipped"||!l.value) continue;
    const d=new Date(ds+"T00:00:00");const dow=(d.getDay()+6)%7;
    const mon=new Date(d);mon.setDate(d.getDate()-dow);
    const wk=toLocalDateStr(mon);
    wm[wk]=(wm[wk]||0)+1;
  }
  const wvals=Object.values(wm);const bestWeek=wvals.length?Math.max(...wvals):0;
  const wkeys=Object.keys(wm).sort();let consec5w=0,c5=0;
  for(const wk of wkeys){if(wm[wk]>=5){c5++;if(c5>consec5w)consec5w=c5;}else c5=0;}
  let comeback=false,lastL=null,gap=0,pg=0;
  for(const[ds,l]of entries){
    if(l.status==="skipped"||!l.value){
      if(lastL){const g=Math.round((new Date(ds)-new Date(lastL))/86400000);if(g>=7){gap=g;pg=0;}}
      continue;
    }
    if(gap>=7){pg++;if(pg>=3){comeback=true;break;}}
    lastL=ds;
  }
  let perfMon=false,perfSun=false,perfTue=false,perfThu=false;
  for(const ym of mons){
    const[y,m]=ym.split("-").map(Number);const dm=new Date(y,m,0).getDate();
    let am=true,hm=false,as_=true,hs=false,at=true,ht=false,ath=true,hth=false;
    for(let day=1;day<=dm;day++){
      const dt=new Date(y,m-1,day);const dow=dt.getDay();
      const key=`${y}-${String(m).padStart(2,"0")}-${String(day).padStart(2,"0")}`;
      if(key>today) continue;
      if(dow===1){hm=true;const l=al[key];if(!l||l.status==="skipped")am=false;}
      if(dow===0){hs=true;const l=al[key];if(!l||l.status==="skipped")as_=false;}
      if(dow===2){ht=true;const l=al[key];if(!l||l.status==="skipped")at=false;}
      if(dow===4){hth=true;const l=al[key];if(!l||l.status==="skipped")ath=false;}
    }
    if(hm&&am)perfMon=true;if(hs&&as_)perfSun=true;
    if(ht&&at)perfTue=true;if(hth&&ath)perfThu=true;
  }
  const wem={};
  for(const[ds,l]of entries){
    if(l.status==="skipped"||!l.value) continue;
    const d=new Date(ds+"T00:00:00");const dow=d.getDay();
    if(dow!==0&&dow!==6) continue;
    const sat=new Date(d);sat.setDate(d.getDate()-(dow===0?1:0));
    const wk=toLocalDateStr(sat);
    if(!wem[wk])wem[wk]=new Set();wem[wk].add(dow);
  }
  const perfWknd=Object.values(wem).filter(s=>s.size===2).length;
  let overStreak=0,co=0,steadyStreak=0,cs=0;
  for(const[,l]of entries){
    if(l.status!=="skipped"&&l.value>=target*1.2){co++;if(co>overStreak)overStreak=co;}else co=0;
    const ok=l.status!=="skipped"&&l.value>=target*0.9&&l.value<=target*1.1;
    if(ok){cs++;if(cs>steadyStreak)steadyStreak=cs;}else cs=0;
  }
  let totalVol=0;
  for(const[,l]of entries) if(l.status!=="skipped"&&l.status!=="shielded"&&l.value>0) totalVol+=l.value;

  // Best days in a single calendar month
  let bestMonthDays=0;
  const allMonths=[...new Set(entries.map(([d])=>d.slice(0,7)))];
  for(const ym of allMonths){
    const[y,m]=ym.split("-").map(Number);
    let daysInMon=0;
    for(const[ds,l]of entries){
      if(ds.startsWith(ym)&&l.status!=="skipped"&&l.status!=="shielded"&&l.value>0) daysInMon++;
    }
    if(daysInMon>bestMonthDays) bestMonthDays=daysInMon;
  }

  // Best streak ever (not just current) — shields don't break streaks
  let bestStreak=0,bsRun=0;
  for(const[,l]of entries){
    if(l.status==="shielded"){bsRun++;if(bsRun>bestStreak)bestStreak=bsRun;} // shield counts as streak-preserving
    else if(l.status!=="skipped"&&l.value>0){bsRun++;if(bsRun>bestStreak)bestStreak=bsRun;}
    else bsRun=0;
  }

  return{totalDone,bestVal,bestPct,streak,bestStreak,bestPerf,bestMonPct,highMons,hasPB:bestVal>target,
    bestWeek,consec5w,comeback,perfMon,perfSun,perfTue,perfThu,perfWknd,trackDays,overStreak,steadyStreak,
    totalVol,unit:"",bestMonthDays,famDays:0,famWeeks:0,famActive:false};
}

// ── Member-level stats for badges (handles alternating — any activity logged counts) ──
function computeMemberLevelStats(member, logs){
  const acts = member.activities || [];
  const today = todayStr();
  const sd = member.startDate || null;

  // Build a virtual combined log: one entry per day, reflecting whether
  // ANY activity was done/shielded/skipped that day — not per-activity.
  const allDatesSet = new Set();
  for(const a of acts){
    const al = getActivityLogs(logs, member.id, a.id);
    for(const d of Object.keys(al)) if(d <= today && (!sd || d >= sd)) allDatesSet.add(d);
  }
  const virtualAl = {};
  for(const d of allDatesSet){
    let anyDone=false, anyShielded=false, anySkipped=false;
    for(const a of acts){
      const l = getActivityLogs(logs, member.id, a.id)[d];
      if(!l) continue;
      if(l.status === "shielded") anyShielded = true;
      else if(l.status === "skipped") anySkipped = true;
      else if(l.value > 0) anyDone = true;
    }
    if(anyDone) virtualAl[d] = {value:1, status:"done"};
    else if(anyShielded) virtualAl[d] = {value:1, status:"done"}; // shields preserve streaks
    else if(anySkipped) virtualAl[d] = {value:0, status:"skipped"};
  }

  const stats = computeStats(virtualAl, 1); // target=1 with dummy value=1 → presence/status is all that matters
  return {
    totalDone: stats.totalDone,
    bestStreak: stats.bestStreak,
    bestMonPct: stats.bestMonPct,
    highMons: stats.highMons,
    trackDays: stats.trackDays,
    bestWeek: stats.bestWeek,
    consec5w: stats.consec5w,
    comeback: stats.comeback,
    perfMon: stats.perfMon,
    perfSun: stats.perfSun,
    perfTue: stats.perfTue,
    perfThu: stats.perfThu,
    perfWknd: stats.perfWknd,
    bestMonthDays: stats.bestMonthDays,
  };
}

function computeFamStats(members,logs){
  if(!members||members.length<2) return{famDays:0,famWeeks:0,famActive:false};
  const today=todayStr();
  const sets=members.map(m=>{
    const s=new Set();
    for(const a of(m.activities||[])){
      const al=getActivityLogs(logs,m.id,a.id);
      for(const[d,l]of Object.entries(al)) if(d<=today&&l.status!=="skipped"&&l.value>0)s.add(d);
    }
    return s;
  });
  const famDays=[...sets[0]].filter(d=>sets.every(s=>s.has(d))).length;
  const wm={};
  for(const m of members){
    for(const a of(m.activities||[])){
      const al=getActivityLogs(logs,m.id,a.id);
      for(const[ds,l]of Object.entries(al)){
        if(ds>today||l.status==="skipped"||!l.value) continue;
        const d=new Date(ds+"T00:00:00");const dow=(d.getDay()+6)%7;
        const mon=new Date(d);mon.setDate(d.getDate()-dow);
        const wk=toLocalDateStr(mon);
        if(!wm[wk])wm[wk]={};if(!wm[wk][m.id])wm[wk][m.id]=new Set();
        wm[wk][m.id].add(ds);
      }
    }
  }
  let famWeeks=0;
  for(const w of Object.values(wm)) if(members.every(m=>(w[m.id]?.size||0)>=5))famWeeks++;
  const famActive=members.every(m=>{
    let t=0;
    for(const a of(m.activities||[])){
      const al=getActivityLogs(logs,m.id,a.id);
      t+=Object.entries(al).filter(([d,l])=>d<=today&&l.status!=="skipped"&&l.value>0).length;
    }
    return t>=7;
  });
  return{famDays,famWeeks,famActive};
}

function earnedBadges(al,target,unit="",extra={}){
  const s={...computeStats(al,target),...extra,unit};
  return BADGES.filter(b=>!FAM_IDS.has(b.id)&&b.check(s)).map(b=>b.id);
}
function earnedFamBadges(members,logs){
  const fs=computeFamStats(members,logs);
  return BADGES.filter(b=>FAM_IDS.has(b.id)&&b.check({...fs}));
}

// ── Default data ──────────────────────────────────────────────────────────────
const DEF_MEMBERS=[
  {id:"son", name:"Son", emoji:"🧗",color:"#5B8FD4",activities:[{id:"son_act",name:"Passive Hang",unit:"sec",target:75}]},
  {id:"wife",name:"Wife",emoji:"🚶‍♀️",color:"#D47B9E",activities:[{id:"wife_act",name:"Walking",unit:"km",target:3}]},
];

// ── JSONBin Storage ───────────────────────────────────────────────────────────
const JSONBIN_BIN_ID  = import.meta.env.VITE_JSONBIN_BIN_ID;
const JSONBIN_API_KEY = import.meta.env.VITE_JSONBIN_API_KEY;
const JSONBIN_URL     = `https://api.jsonbin.io/v3/b/${JSONBIN_BIN_ID}`;
let _saveTimer=null;
let _saveStatusCb=null;
// Cloud sync state — if the cloud can't be read on load, this device only has a possibly-stale copy,
// so saving is blocked to stop old data from ever overwriting the real data in JSONBin.
let _cloud = { ok:true, status:null, message:"", lastSync:null };
function _readErr(res){ return res.text().then(t=>{ try{ const j=JSON.parse(t); return j.message||t; }catch{ return t; } }).catch(()=>""); }
function _markSynced(){ const t=new Date().toISOString(); _cloud.lastSync=t; try{localStorage.setItem("ff_last_sync",t);}catch{} }

// ── Lossless cloud compression ────────────────────────────────────────────────
// JSONBin's free plan rejects any update over 100 KB. Once the saved JSON passes CLOUD_PLAIN_MAX bytes it is
// stored compressed (LZ, ~80% smaller). Every write is decoded again and compared with the original BEFORE it is
// sent, and a checksum is stored so a bad read is detected rather than trusted. Small data stays plain JSON.
// LZ-string core below: (c) 2013 Pieroxy, MIT/WTFPL licence, https://github.com/pieroxy/lz-string
const LZString = (function() {

// private property
var f = String.fromCharCode;
var keyStrBase64 = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/=";
var keyStrUriSafe = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+-$";
var baseReverseDic = {};

function getBaseValue(alphabet, character) {
  if (!baseReverseDic[alphabet]) {
    baseReverseDic[alphabet] = {};
    for (var i=0 ; i<alphabet.length ; i++) {
      baseReverseDic[alphabet][alphabet.charAt(i)] = i;
    }
  }
  return baseReverseDic[alphabet][character];
}

var LZString = {
  compressToBase64 : function (input) {
    if (input == null) return "";
    var res = LZString._compress(input, 6, function(a){return keyStrBase64.charAt(a);});
    switch (res.length % 4) { // To produce valid Base64
    default: // When could this happen ?
    case 0 : return res;
    case 1 : return res+"===";
    case 2 : return res+"==";
    case 3 : return res+"=";
    }
  },

  decompressFromBase64 : function (input) {
    if (input == null) return "";
    if (input == "") return null;
    return LZString._decompress(input.length, 32, function(index) { return getBaseValue(keyStrBase64, input.charAt(index)); });
  },

  compressToUTF16 : function (input) {
    if (input == null) return "";
    return LZString._compress(input, 15, function(a){return f(a+32);}) + " ";
  },

  decompressFromUTF16: function (compressed) {
    if (compressed == null) return "";
    if (compressed == "") return null;
    return LZString._decompress(compressed.length, 16384, function(index) { return compressed.charCodeAt(index) - 32; });
  },

  //compress into uint8array (UCS-2 big endian format)
  compressToUint8Array: function (uncompressed) {
    var compressed = LZString.compress(uncompressed);
    var buf=new Uint8Array(compressed.length*2); // 2 bytes per character

    for (var i=0, TotalLen=compressed.length; i<TotalLen; i++) {
      var current_value = compressed.charCodeAt(i);
      buf[i*2] = current_value >>> 8;
      buf[i*2+1] = current_value % 256;
    }
    return buf;
  },

  //decompress from uint8array (UCS-2 big endian format)
  decompressFromUint8Array:function (compressed) {
    if (compressed===null || compressed===undefined){
        return LZString.decompress(compressed);
    } else {
        var buf=new Array(compressed.length/2); // 2 bytes per character
        for (var i=0, TotalLen=buf.length; i<TotalLen; i++) {
          buf[i]=compressed[i*2]*256+compressed[i*2+1];
        }

        var result = [];
        buf.forEach(function (c) {
          result.push(f(c));
        });
        return LZString.decompress(result.join(''));

    }

  },


  //compress into a string that is already URI encoded
  compressToEncodedURIComponent: function (input) {
    if (input == null) return "";
    return LZString._compress(input, 6, function(a){return keyStrUriSafe.charAt(a);});
  },

  //decompress from an output of compressToEncodedURIComponent
  decompressFromEncodedURIComponent:function (input) {
    if (input == null) return "";
    if (input == "") return null;
    input = input.replace(/ /g, "+");
    return LZString._decompress(input.length, 32, function(index) { return getBaseValue(keyStrUriSafe, input.charAt(index)); });
  },

  compress: function (uncompressed) {
    return LZString._compress(uncompressed, 16, function(a){return f(a);});
  },
  _compress: function (uncompressed, bitsPerChar, getCharFromInt) {
    if (uncompressed == null) return "";
    var i, value,
        context_dictionary= {},
        context_dictionaryToCreate= {},
        context_c="",
        context_wc="",
        context_w="",
        context_enlargeIn= 2, // Compensate for the first entry which should not count
        context_dictSize= 3,
        context_numBits= 2,
        context_data=[],
        context_data_val=0,
        context_data_position=0,
        ii;

    for (ii = 0; ii < uncompressed.length; ii += 1) {
      context_c = uncompressed.charAt(ii);
      if (!Object.prototype.hasOwnProperty.call(context_dictionary,context_c)) {
        context_dictionary[context_c] = context_dictSize++;
        context_dictionaryToCreate[context_c] = true;
      }

      context_wc = context_w + context_c;
      if (Object.prototype.hasOwnProperty.call(context_dictionary,context_wc)) {
        context_w = context_wc;
      } else {
        if (Object.prototype.hasOwnProperty.call(context_dictionaryToCreate,context_w)) {
          if (context_w.charCodeAt(0)<256) {
            for (i=0 ; i<context_numBits ; i++) {
              context_data_val = (context_data_val << 1);
              if (context_data_position == bitsPerChar-1) {
                context_data_position = 0;
                context_data.push(getCharFromInt(context_data_val));
                context_data_val = 0;
              } else {
                context_data_position++;
              }
            }
            value = context_w.charCodeAt(0);
            for (i=0 ; i<8 ; i++) {
              context_data_val = (context_data_val << 1) | (value&1);
              if (context_data_position == bitsPerChar-1) {
                context_data_position = 0;
                context_data.push(getCharFromInt(context_data_val));
                context_data_val = 0;
              } else {
                context_data_position++;
              }
              value = value >> 1;
            }
          } else {
            value = 1;
            for (i=0 ; i<context_numBits ; i++) {
              context_data_val = (context_data_val << 1) | value;
              if (context_data_position ==bitsPerChar-1) {
                context_data_position = 0;
                context_data.push(getCharFromInt(context_data_val));
                context_data_val = 0;
              } else {
                context_data_position++;
              }
              value = 0;
            }
            value = context_w.charCodeAt(0);
            for (i=0 ; i<16 ; i++) {
              context_data_val = (context_data_val << 1) | (value&1);
              if (context_data_position == bitsPerChar-1) {
                context_data_position = 0;
                context_data.push(getCharFromInt(context_data_val));
                context_data_val = 0;
              } else {
                context_data_position++;
              }
              value = value >> 1;
            }
          }
          context_enlargeIn--;
          if (context_enlargeIn == 0) {
            context_enlargeIn = Math.pow(2, context_numBits);
            context_numBits++;
          }
          delete context_dictionaryToCreate[context_w];
        } else {
          value = context_dictionary[context_w];
          for (i=0 ; i<context_numBits ; i++) {
            context_data_val = (context_data_val << 1) | (value&1);
            if (context_data_position == bitsPerChar-1) {
              context_data_position = 0;
              context_data.push(getCharFromInt(context_data_val));
              context_data_val = 0;
            } else {
              context_data_position++;
            }
            value = value >> 1;
          }


        }
        context_enlargeIn--;
        if (context_enlargeIn == 0) {
          context_enlargeIn = Math.pow(2, context_numBits);
          context_numBits++;
        }
        // Add wc to the dictionary.
        context_dictionary[context_wc] = context_dictSize++;
        context_w = String(context_c);
      }
    }

    // Output the code for w.
    if (context_w !== "") {
      if (Object.prototype.hasOwnProperty.call(context_dictionaryToCreate,context_w)) {
        if (context_w.charCodeAt(0)<256) {
          for (i=0 ; i<context_numBits ; i++) {
            context_data_val = (context_data_val << 1);
            if (context_data_position == bitsPerChar-1) {
              context_data_position = 0;
              context_data.push(getCharFromInt(context_data_val));
              context_data_val = 0;
            } else {
              context_data_position++;
            }
          }
          value = context_w.charCodeAt(0);
          for (i=0 ; i<8 ; i++) {
            context_data_val = (context_data_val << 1) | (value&1);
            if (context_data_position == bitsPerChar-1) {
              context_data_position = 0;
              context_data.push(getCharFromInt(context_data_val));
              context_data_val = 0;
            } else {
              context_data_position++;
            }
            value = value >> 1;
          }
        } else {
          value = 1;
          for (i=0 ; i<context_numBits ; i++) {
            context_data_val = (context_data_val << 1) | value;
            if (context_data_position == bitsPerChar-1) {
              context_data_position = 0;
              context_data.push(getCharFromInt(context_data_val));
              context_data_val = 0;
            } else {
              context_data_position++;
            }
            value = 0;
          }
          value = context_w.charCodeAt(0);
          for (i=0 ; i<16 ; i++) {
            context_data_val = (context_data_val << 1) | (value&1);
            if (context_data_position == bitsPerChar-1) {
              context_data_position = 0;
              context_data.push(getCharFromInt(context_data_val));
              context_data_val = 0;
            } else {
              context_data_position++;
            }
            value = value >> 1;
          }
        }
        context_enlargeIn--;
        if (context_enlargeIn == 0) {
          context_enlargeIn = Math.pow(2, context_numBits);
          context_numBits++;
        }
        delete context_dictionaryToCreate[context_w];
      } else {
        value = context_dictionary[context_w];
        for (i=0 ; i<context_numBits ; i++) {
          context_data_val = (context_data_val << 1) | (value&1);
          if (context_data_position == bitsPerChar-1) {
            context_data_position = 0;
            context_data.push(getCharFromInt(context_data_val));
            context_data_val = 0;
          } else {
            context_data_position++;
          }
          value = value >> 1;
        }


      }
      context_enlargeIn--;
      if (context_enlargeIn == 0) {
        context_enlargeIn = Math.pow(2, context_numBits);
        context_numBits++;
      }
    }

    // Mark the end of the stream
    value = 2;
    for (i=0 ; i<context_numBits ; i++) {
      context_data_val = (context_data_val << 1) | (value&1);
      if (context_data_position == bitsPerChar-1) {
        context_data_position = 0;
        context_data.push(getCharFromInt(context_data_val));
        context_data_val = 0;
      } else {
        context_data_position++;
      }
      value = value >> 1;
    }

    // Flush the last char
    while (true) {
      context_data_val = (context_data_val << 1);
      if (context_data_position == bitsPerChar-1) {
        context_data.push(getCharFromInt(context_data_val));
        break;
      }
      else context_data_position++;
    }
    return context_data.join('');
  },

  decompress: function (compressed) {
    if (compressed == null) return "";
    if (compressed == "") return null;
    return LZString._decompress(compressed.length, 32768, function(index) { return compressed.charCodeAt(index); });
  },

  _decompress: function (length, resetValue, getNextValue) {
    var dictionary = [],
        next,
        enlargeIn = 4,
        dictSize = 4,
        numBits = 3,
        entry = "",
        result = [],
        i,
        w,
        bits, resb, maxpower, power,
        c,
        data = {val:getNextValue(0), position:resetValue, index:1};

    for (i = 0; i < 3; i += 1) {
      dictionary[i] = i;
    }

    bits = 0;
    maxpower = Math.pow(2,2);
    power=1;
    while (power!=maxpower) {
      resb = data.val & data.position;
      data.position >>= 1;
      if (data.position == 0) {
        data.position = resetValue;
        data.val = getNextValue(data.index++);
      }
      bits |= (resb>0 ? 1 : 0) * power;
      power <<= 1;
    }

    switch (next = bits) {
      case 0:
          bits = 0;
          maxpower = Math.pow(2,8);
          power=1;
          while (power!=maxpower) {
            resb = data.val & data.position;
            data.position >>= 1;
            if (data.position == 0) {
              data.position = resetValue;
              data.val = getNextValue(data.index++);
            }
            bits |= (resb>0 ? 1 : 0) * power;
            power <<= 1;
          }
        c = f(bits);
        break;
      case 1:
          bits = 0;
          maxpower = Math.pow(2,16);
          power=1;
          while (power!=maxpower) {
            resb = data.val & data.position;
            data.position >>= 1;
            if (data.position == 0) {
              data.position = resetValue;
              data.val = getNextValue(data.index++);
            }
            bits |= (resb>0 ? 1 : 0) * power;
            power <<= 1;
          }
        c = f(bits);
        break;
      case 2:
        return "";
    }
    dictionary[3] = c;
    w = c;
    result.push(c);
    while (true) {
      if (data.index > length) {
        return "";
      }

      bits = 0;
      maxpower = Math.pow(2,numBits);
      power=1;
      while (power!=maxpower) {
        resb = data.val & data.position;
        data.position >>= 1;
        if (data.position == 0) {
          data.position = resetValue;
          data.val = getNextValue(data.index++);
        }
        bits |= (resb>0 ? 1 : 0) * power;
        power <<= 1;
      }

      switch (c = bits) {
        case 0:
          bits = 0;
          maxpower = Math.pow(2,8);
          power=1;
          while (power!=maxpower) {
            resb = data.val & data.position;
            data.position >>= 1;
            if (data.position == 0) {
              data.position = resetValue;
              data.val = getNextValue(data.index++);
            }
            bits |= (resb>0 ? 1 : 0) * power;
            power <<= 1;
          }

          dictionary[dictSize++] = f(bits);
          c = dictSize-1;
          enlargeIn--;
          break;
        case 1:
          bits = 0;
          maxpower = Math.pow(2,16);
          power=1;
          while (power!=maxpower) {
            resb = data.val & data.position;
            data.position >>= 1;
            if (data.position == 0) {
              data.position = resetValue;
              data.val = getNextValue(data.index++);
            }
            bits |= (resb>0 ? 1 : 0) * power;
            power <<= 1;
          }
          dictionary[dictSize++] = f(bits);
          c = dictSize-1;
          enlargeIn--;
          break;
        case 2:
          return result.join('');
      }

      if (enlargeIn == 0) {
        enlargeIn = Math.pow(2, numBits);
        numBits++;
      }

      if (dictionary[c]) {
        entry = dictionary[c];
      } else {
        if (c === dictSize) {
          entry = w + w.charAt(0);
        } else {
          return null;
        }
      }
      result.push(entry);

      // Add w+entry[0] to the dictionary.
      dictionary[dictSize++] = w + entry.charAt(0);
      enlargeIn--;

      w = entry;

      if (enlargeIn == 0) {
        enlargeIn = Math.pow(2, numBits);
        numBits++;
      }

    }
  }
};
  return LZString;
})();
const CLOUD_ENC="lz-b64-v1";
const CLOUD_PLAIN_MAX=60000; // bytes
// "ft_members" is deliberately a non-array string: older app versions that don't understand this format then fail
// to read it and drop into read-only mode, instead of mistaking it for empty data and saving over it.
const CLOUD_GUARD="COMPRESSED_FORMAT_V1__refresh_the_app_to_the_latest_version";
function _h32(s){let h=0x811c9dc5;for(let i=0;i<s.length;i++){h^=s.charCodeAt(i);h=Math.imul(h,0x01000193);}return (h>>>0).toString(16);}
function _unwrapJson(raw){
  if(raw&&typeof raw==="object"&&"enc" in raw){
    if(raw.enc!==CLOUD_ENC) throw new Error("Cloud data uses an unknown format ("+raw.enc+")");
    const json=LZString.decompressFromBase64(raw.z);
    if(typeof json!=="string"||json.length!==raw.n||_h32(json)!==raw.h) throw new Error("Cloud data failed its integrity check");
    return json;
  }
  return JSON.stringify(raw);
}
function cloudDecode(raw){ return JSON.parse(_unwrapJson(raw)); }
function cloudEncode(json){
  if(new TextEncoder().encode(json).length<=CLOUD_PLAIN_MAX) return json;
  const wrapped=JSON.stringify({ft_members:CLOUD_GUARD,enc:CLOUD_ENC,n:json.length,h:_h32(json),z:LZString.compressToBase64(json)});
  if(_unwrapJson(JSON.parse(wrapped))!==json) throw new Error("Compression self-check failed — nothing was sent");
  return wrapped;
}

// ── Deletions that survive the cloud merge ───────────────────────────────────
// The merge below keeps anything either copy has, so a deleted entry would be brought back by the next save.
// A deleted day-entry is remembered here until a save that carried the deletion succeeds, and removed from the
// merged result before it is written. Re-logging the same activity/day cancels the pending deletion.
let _tombs=[];
function _tombAdd(mid,actId,date){ _tombs=_tombs.filter(t=>!(t.mid===mid&&t.actId===actId&&t.date===date)); _tombs.push({mid,actId,date}); }
function _tombClear(mid,actId,date){ _tombs=_tombs.filter(t=>!(t.mid===mid&&t.actId===actId&&t.date===date)); }
function _tombApply(logs){
  if(!_tombs.length) return logs;
  let out=logs;
  for(const t of _tombs){
    const al=out&&out[t.mid]&&out[t.mid][t.actId];
    if(al&&Object.prototype.hasOwnProperty.call(al,t.date)){ const na={...al}; delete na[t.date]; out={...out,[t.mid]:{...out[t.mid],[t.actId]:na}}; }
  }
  return out;
}
// Deleted members: remembered in the saved data itself ("deletedMembers"), so a device that still has the person
// in its copy can't bring them back on its next save. A deliberate restore from a backup lifts the deletion.
let _memberDel=new Set(), _memberUndel=new Set();
function _memberDelAdd(id){ _memberDel.add(id); _memberUndel.delete(id); }
function _memberDelLoad(d){ if(d&&Array.isArray(d.deletedMembers)) for(const id of d.deletedMembers) if(!_memberUndel.has(id)) _memberDel.add(id); }
function _memberDelLift(ids){ for(const id of ids){ _memberDel.delete(id); _memberUndel.add(id); } }
function _memberDelMerge(remote, members){
  const del=new Set([...(Array.isArray(remote&&remote.deletedMembers)?remote.deletedMembers:[]),..._memberDel].filter(id=>!_memberUndel.has(id)));
  for(const id of del) _memberDel.add(id);
  return {members:(members||[]).filter(m=>!del.has(m.id)), deletedMembers:[...del]};
}
function _tombDone(applied){ _tombs=_tombs.filter(t=>!applied.some(a=>a.mid===t.mid&&a.actId===t.actId&&a.date===t.date)); }

// Deep-merge two log trees
// right now, which represents the most recent deliberate action.
function deepMergeLogs(remote, local){
  if(remote == null) return local;
  if(local == null) return remote;
  // Arrays that are sub-keys of a log entry (like sessions, bravery, olympiad, challenges)
  // must NOT be merged by union — local always has the authoritative latest version.
  // Union-by-value would silently drop duplicate session values (e.g. two 20-rep sessions
  // both stringify to "20" and the second gets treated as a duplicate and dropped).
  if(Array.isArray(local) && Array.isArray(remote)){
    // For flat arrays of primitives or objects that are ordered records (sessions, bravery etc),
    // local wins entirely — it reflects the most recent user action.
    // We only union for top-level arrays where items are independent (handled by mergeMembers).
    return local;
  }
  if(typeof local === 'object' && typeof remote === 'object' && !Array.isArray(local) && !Array.isArray(remote)){
    const merged = {...remote};
    for(const key of Object.keys(local)){
      if(key in remote){
        if(typeof local[key]==='object' && local[key]!==null){
          merged[key] = deepMergeLogs(remote[key], local[key]);
        } else {
          merged[key] = local[key];
        }
      } else {
        merged[key] = local[key];
      }
    }
    return merged;
  }
  return local;
}
// Members merge by id — union of members present on either side, preferring local's
// profile fields for members that exist on both (most recent edit wins for settings).
function mergeMembers(remote, local){
  const remoteArr = Array.isArray(remote) ? remote : [];
  const localArr = Array.isArray(local) ? local : [];
  const byId = new Map();
  for(const m of remoteArr) byId.set(m.id, m);
  for(const m of localArr) byId.set(m.id, m); // local overwrites on id conflict — latest edit wins
  return Array.from(byId.values());
}

// ── Backup & Restore ──────────────────────────────────────────────────────────
const BACKUP_PREFIX = "ff_backup_";
const MAX_BACKUPS = 7;

function saveLocalBackup(data){
  try{
    const today = todayStr();
    const key = BACKUP_PREFIX + today;
    // Only snapshot once per day
    if(localStorage.getItem(key)) return;
    localStorage.setItem(key, JSON.stringify(data));
    // Prune old backups beyond MAX_BACKUPS
    const keys = [];
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      if(k&&k.startsWith(BACKUP_PREFIX)) keys.push(k);
    }
    keys.sort().reverse(); // newest first
    for(const old of keys.slice(MAX_BACKUPS)) localStorage.removeItem(old);
  }catch{}
}

function getLocalBackups(){
  const backups = [];
  try{
    for(let i=0;i<localStorage.length;i++){
      const k=localStorage.key(i);
      if(k&&k.startsWith(BACKUP_PREFIX)){
        const dateStr = k.replace(BACKUP_PREFIX,"");
        backups.push({key:k, date:dateStr});
      }
    }
  }catch{}
  return backups.sort((a,b)=>b.date.localeCompare(a.date)); // newest first
}

function getLocalBackup(key){
  try{
    const r=localStorage.getItem(key);
    return r?JSON.parse(r):null;
  }catch{ return null; }
}

function summariseBackup(data){
  // Per member: number of distinct days with a logged value, and the latest such day
  const out=[];
  for(const m of (data.members||[])){
    const days=new Set();
    const ml=(data.logs||{})[m.id]||{};
    for(const a of (m.activities||[])){
      for(const [ds,l] of Object.entries(ml[a.id]||{})){ if(l&&l.value) days.add(ds); }
    }
    const sorted=[...days].sort();
    out.push({name:m.name, days:days.size, latest:sorted[sorted.length-1]||null});
  }
  return out;
}
function downloadBackup(data, dateStr){
  const blob = new Blob([JSON.stringify(data,null,2)], {type:"application/json"});
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `fitness_backup_${dateStr||todayStr()}.json`;
  a.click();
  URL.revokeObjectURL(url);
}


// ── Cloudflare store (D1 database behind a Worker) ───────────────────────────
// STORE_MODE:  "jsonbin" = JSONBin only (the original behaviour)
//              "dual"    = JSONBin is the source of truth; every successful save is also copied to Cloudflare
//              "cf"      = Cloudflare is the source of truth; JSONBin only gets a write-only copy of each save
// The Worker only accepts a write that names the version it was based on, so a device working from an old copy
// is refused instead of overwriting newer data; the app then re-reads, merges and retries.
const CF_URL   = "https://ff-store.abrg0104.workers.dev";
const CF_TOKEN = "4de559c8478bd81ef7d43d77ba4203091b9e9fcd4256151d";
const STORE_MODE = "cf";
const JSONBIN_MIRROR = true;      // in "cf" mode: keep writing a copy to JSONBin (stops by itself if its quota runs out)
const CF_ON = STORE_MODE!=="jsonbin" && !!CF_URL && !!CF_TOKEN;
_cloud.cf = { state: CF_ON?"idle":"off", v:null, at:null, message:"" };
function _cfNote(state, extra){ _cloud.cf = { ..._cloud.cf, state, at:new Date().toISOString(), message:"", ...extra }; }
async function cfGet(){
  const res=await fetch(`${CF_URL}/state`,{headers:{'X-FF-Token':CF_TOKEN},cache:'no-store'});
  if(!res.ok) throw new Error("Cloudflare read failed ("+res.status+")");
  return res.json(); // {v, data, updated}
}
async function cfPut(base, data){
  const res=await fetch(`${CF_URL}/state`,{method:'PUT',headers:{'Content-Type':'application/json','X-FF-Token':CF_TOKEN},body:JSON.stringify({base,data})});
  if(res.status===409) return {conflict:true};
  if(!res.ok) throw new Error("Cloudflare write failed ("+res.status+")");
  return res.json(); // {ok:true, v}
}
function cfDecodeState(cur){ return cur&&cur.data ? cloudDecode(JSON.parse(cur.data)) : null; }
// Read-only comparison of the two stores (members, logs, theme, pattern). Costs 1 JSONBin read. Writes nothing.
function _leafMap(o,path=[],out=new Map()){
  if(o!==null&&typeof o==="object"){ const ks=Object.keys(o); if(!ks.length) out.set(path.join(" › ")+" (empty)","{}"); for(const k of ks) _leafMap(o[k],path.concat(k),out); }
  else out.set(path.join(" › "),o);
  return out;
}
async function compareStores(){
  if(!CF_ON) throw new Error("Cloudflare isn't switched on in this version");
  if(!(JSONBIN_BIN_ID&&JSONBIN_API_KEY)) throw new Error("JSONBin isn't configured");
  const [jr,cur]=await Promise.all([
    fetch(`${JSONBIN_URL}/latest`,{headers:{'X-Master-Key':JSONBIN_API_KEY,'X-Bin-Meta':'false'},cache:'no-store'}),
    cfGet(),
  ]);
  if(!jr.ok) throw new Error("JSONBin read failed ("+jr.status+")");
  const jb=cloudDecode(await jr.json()), cfd=cfDecodeState(cur);
  if(!cfd) throw new Error("Cloudflare is still empty");
  const norm=d=>({members:d.members||[],logs:d.logs||{},theme:d.theme??null,pattern:d.pattern??null});
  const a=_leafMap(norm(jb)), b=_leafMap(norm(cfd));
  const onlyJ=[],onlyC=[],diff=[];
  for(const [k,v] of a){ if(!b.has(k)) onlyJ.push(k); else if(b.get(k)!==v) diff.push(k); }
  for(const k of b.keys()) if(!a.has(k)) onlyC.push(k);
  return {nJ:a.size, nC:b.size, v:cur.v, onlyJ, onlyC, diff, same:!onlyJ.length&&!onlyC.length&&!diff.length, at:new Date().toISOString()};
}
// Copy a finished JSON string to Cloudflare (dual mode). Never throws: a Cloudflare problem must not affect saving.
async function cfMirror(s){
  if(!CF_ON) return;
  try{
    const data=cloudEncode(s);
    for(let i=0;i<3;i++){
      const cur=await cfGet();
      const r=await cfPut(cur.v,data);
      if(!r.conflict){ _cfNote("ok",{v:r.v}); return; }
    }
    throw new Error("Cloudflare kept changing underneath this save");
  }catch(e){ _cfNote("error",{message:String(e&&e.message||e).slice(0,160)}); }
}
// "cf" mode only: write-only copy to JSONBin. Never throws.
async function jsonbinMirror(s){
  if(!JSONBIN_MIRROR||!(JSONBIN_BIN_ID&&JSONBIN_API_KEY)) return;
  try{ await fetch(JSONBIN_URL,{method:'PUT',headers:{'Content-Type':'application/json','X-Master-Key':JSONBIN_API_KEY},body:cloudEncode(s)}); }catch{}
}

// First run only: if Cloudflare has nothing yet, copy what was just loaded from JSONBin into it. Not awaited.
async function cfSeedIfEmpty(d){
  try{
    const cur=await cfGet();
    if(cur.v===0 && !cur.data){ await cfMirror(JSON.stringify(d)); }
    else _cfNote("ok",{v:cur.v});
  }catch(e){ _cfNote("error",{message:String(e&&e.message||e).slice(0,160)}); }
}
async function loadData(){
  try{ _cloud.lastSync = localStorage.getItem("ff_last_sync"); }catch{}
  if(STORE_MODE==="cf" && CF_ON){
    try{
      const cur=await cfGet();
      const raw=cfDecodeState(cur);
      if(raw){
        const d=migrateData(raw); _memberDelLoad(d); if(Array.isArray(d.members)) d.members=d.members.filter(m=>!_memberDel.has(m.id));
        try{localStorage.setItem("ff_data",JSON.stringify(d));}catch{}
        saveLocalBackup(d);
        _cloud.ok=true; _markSynced(); _cfNote("ok",{v:cur.v});
        return d;
      }
      // Cloudflare is still empty: fall through to JSONBin once, and the first save will fill Cloudflare.
    }catch(e){
      // Cloudflare unreachable: never fall back to another store and write from a possibly older copy.
      _cloud = {..._cloud, ok:false, status:null, message:String(e&&e.message||e).slice(0,160)};
      _cfNote("error",{message:_cloud.message});
      try{const r=localStorage.getItem("ff_data");if(r)return JSON.parse(r);}catch{}
      return null;
    }
  }
  if(JSONBIN_BIN_ID&&JSONBIN_API_KEY){
    try{
      const res=await fetch(`${JSONBIN_URL}/latest`,{
        headers:{'X-Master-Key':JSONBIN_API_KEY,'X-Bin-Meta':'false'},
        cache:'no-store',
      });
      if(res.ok){
        const raw=cloudDecode(await res.json());
        const d=migrateData(raw); _memberDelLoad(d); if(Array.isArray(d.members)) d.members=d.members.filter(m=>!_memberDel.has(m.id));
        try{localStorage.setItem("ff_data",JSON.stringify(d));}catch{}
        // Daily snapshot — silently saves once per day before any writes happen
        saveLocalBackup(d);
        _cloud.ok=true; _markSynced();
        if(CF_ON) cfSeedIfEmpty(d);
        return d;
      }
      _cloud = {..._cloud, ok:false, status:res.status, message:(await _readErr(res)).slice(0,160)};
    }catch(e){
      _cloud = {..._cloud, ok:false, status:null, message:String(e&&e.message||e).slice(0,160)};
    }
  }
  try{const r=localStorage.getItem("ff_data");if(r)return JSON.parse(r);}catch{}
  return null;
}
async function saveDataCf(p){
  try{
    for(let attempt=0;attempt<5;attempt++){
      const cur=await cfGet();
      const remote=cfDecodeState(cur)||{};
      const tombsNow=_tombs.slice();
      const merged={
        ..._memberDelMerge(remote, mergeMembers(remote.members, p.members)),
        logs: _tombApply(deepMergeLogs(remote.logs||{}, p.logs||{})),
        theme: p.theme,
        pattern: p.pattern,
      };
      const s=JSON.stringify(merged);
      try{localStorage.setItem("ff_data",s);}catch{}
      const data=cloudEncode(s); // throws (nothing is sent) if the compressed copy doesn't decode back to exactly s
      const r=await cfPut(cur.v,data);
      if(r.conflict) continue; // another device saved in between: re-read, merge again, retry
      _cfNote("ok",{v:r.v}); _markSynced(); _tombDone(tombsNow);
      if(_saveStatusCb) _saveStatusCb("saved");
      jsonbinMirror(s);
      return;
    }
    throw new Error("Couldn't save: another device kept saving at the same moment. Try again.");
  }catch(e){
    _cloud.status=null; _cloud.message=String(e&&e.message||e).slice(0,160); _cfNote("error",{message:_cloud.message});
    try{localStorage.setItem("ff_data",JSON.stringify(p));}catch{}
    if(_saveStatusCb) _saveStatusCb("error");
  }
}
async function saveData(p){
  if(!_cloud.ok){ if(_saveStatusCb) _saveStatusCb("readonly"); return; } // loaded from a stale local copy — never write
  if(_saveStatusCb) _saveStatusCb("saving");
  if(STORE_MODE==="cf" && CF_ON) return saveDataCf(p);
  if(!(JSONBIN_BIN_ID&&JSONBIN_API_KEY)){
    try{localStorage.setItem("ff_data",JSON.stringify(p));}catch{}
    if(_saveStatusCb) _saveStatusCb("saved");
    return;
  }
  try{
    const res=await fetch(`${JSONBIN_URL}/latest`,{
      headers:{'X-Master-Key':JSONBIN_API_KEY,'X-Bin-Meta':'false'},
      cache:'no-store',
    });
    if(!res.ok){
      // Never write blind: without the latest cloud copy we can't merge, and an unmerged write could erase newer data.
      _cloud.status=res.status; _cloud.message=(await _readErr(res)).slice(0,160);
      try{localStorage.setItem("ff_data",JSON.stringify(p));}catch{}
      if(_saveStatusCb) _saveStatusCb("error");
      return;
    }
    const remote=cloudDecode(await res.json());
    const tombsNow=_tombs.slice();
    const merged={
      ..._memberDelMerge(remote, mergeMembers(remote.members, p.members)),
      logs: _tombApply(deepMergeLogs(remote.logs||{}, p.logs||{})),
      theme: p.theme,
      pattern: p.pattern,
    };
    const s=JSON.stringify(merged);
    try{localStorage.setItem("ff_data",s);}catch{}
    const body=cloudEncode(s); // throws (nothing is sent) if the compressed copy doesn't decode back to exactly s
    const put=await fetch(JSONBIN_URL,{method:'PUT',headers:{'Content-Type':'application/json','X-Master-Key':JSONBIN_API_KEY},body});
    if(!put.ok){
      _cloud.status=put.status; _cloud.message=(await _readErr(put)).slice(0,160);
      if(_saveStatusCb) _saveStatusCb("error");
      return;
    }
    _markSynced(); _tombDone(tombsNow);
    if(_saveStatusCb) _saveStatusCb("saved");
    if(STORE_MODE==="dual") cfMirror(s); // copy to Cloudflare; never affects this save
  }catch(e){
    _cloud.status=null; _cloud.message=String(e&&e.message||e).slice(0,160);
    try{localStorage.setItem("ff_data",JSON.stringify(p));}catch{}
    if(_saveStatusCb) _saveStatusCb("error");
  }
}
function scheduleSave(p){
  clearTimeout(_saveTimer);
  if(!_cloud.ok){ if(_saveStatusCb) _saveStatusCb("readonly"); return; } // stale copy — never save
  if(_saveStatusCb) _saveStatusCb("pending");
  _saveTimer=setTimeout(()=>saveData(p),1200);
}

// ── Shared styles ─────────────────────────────────────────────────────────────
const navBtn={background:"var(--card)",border:"1px solid var(--line)",borderRadius:8,padding:"6px 12px",cursor:"pointer",fontSize:16,color:"var(--text)"};
const iStyle={width:"100%",padding:"8px 10px",borderRadius:8,border:"1.5px solid var(--line)",fontSize:13,color:"var(--text)",boxSizing:"border-box",outline:"none",background:"var(--bg2)"};
const lStyle={fontSize:11,color:"var(--muted)",display:"block",marginBottom:4,fontWeight:600};

// ── ConsistencyBar ────────────────────────────────────────────────────────────
function ConsistencyBar({pct}){
  return <div style={{width:"100%",background:C.border,borderRadius:99,height:7,overflow:"hidden"}}>
    <div style={{height:"100%",width:`${pct}%`,background:pct>=80?C.done:pct>=50?C.partial:C.missed,borderRadius:99,transition:"width 0.5s"}}/>
  </div>;
}

// ── Milestone Celebration Screen ─────────────────────────────────────────────
const MAJOR_MILESTONE_IDS = new Set([
  "streak_30","streak_60","streak_90",
  "days_100","days_200","days_365",
  "perfect_30","cons_100",
  "month_3","month_6","month_12",
  "hang_36000","walk_500",
  "mon_30","fam_trio",
  // PP level ups (levels 5+ get celebration, spread across all 55 levels)
  "pp_level_5","pp_level_7","pp_level_9","pp_level_11","pp_level_13",
  "pp_level_15","pp_level_17","pp_level_19","pp_level_21","pp_level_23",
  "pp_level_25","pp_level_27","pp_level_29","pp_level_31","pp_level_33",
  "pp_level_35","pp_level_37","pp_level_39","pp_level_41","pp_level_43",
  "pp_level_45","pp_level_47","pp_level_49","pp_level_51","pp_level_53","pp_level_55",
  "pp_level_57","pp_level_59","pp_level_60"
]);

function CelebrationScreen({badge, memberName, onClose}){
  const tc=TC[badge.tier];
  useEffect(()=>{ sfx("level",250); },[]);
  useEffect(()=>{
    const t=setTimeout(onClose,3800);
    return()=>clearTimeout(t);
  },[]);

  // Confetti follows the active look when one sets a palette
  const cfPalette=(()=>{ try{ const cs=getComputedStyle(document.documentElement); const a=[1,2,3,4].map(i=>cs.getPropertyValue("--cf"+i).trim()).filter(Boolean); return a.length===4?a:null; }catch{ return null; } })();
  // Generate confetti pieces
  const confetti = Array.from({length:40},(_,i)=>({
    id:i,
    left:Math.random()*100,
    delay:Math.random()*0.6,
    duration:2+Math.random()*1.5,
    size:6+Math.random()*8,
    color:(cfPalette?[tc.bd,...cfPalette]:[tc.bd,"#FFD700","#3D9E6E","#5B8FD4","#D47B9E"])[Math.floor(Math.random()*5)],
    rotate:Math.random()*360,
  }));

  return <div onClick={onClose} style={{
    position:"fixed",inset:0,zIndex:500,
    background:"rgba(0,0,0,0.55)",backdropFilter:"blur(2px)",
    display:"flex",alignItems:"center",justifyContent:"center",
    cursor:"pointer",animation:"fadeInOverlay 0.3s ease",
  }}>
    <style>{`
      @keyframes fadeInOverlay{from{opacity:0}to{opacity:1}}
      @keyframes confettiFall{
        0%{transform:translateY(-20px) rotate(0deg);opacity:1}
        100%{transform:translateY(100vh) rotate(720deg);opacity:0.3}
      }
      @keyframes celebPopIn{
        0%{transform:scale(0.3) translateY(30px);opacity:0}
        60%{transform:scale(1.08) translateY(-6px);opacity:1}
        100%{transform:scale(1) translateY(0);opacity:1}
      }
      @keyframes crownBounce{
        0%,100%{transform:translateY(0)}
        50%{transform:translateY(-8px)}
      }
    `}</style>

    {/* Confetti */}
    {confetti.map(c=>(
      <div key={c.id} style={{
        position:"fixed",top:0,left:`${c.left}%`,
        width:c.size,height:c.size*0.6,
        background:c.color,borderRadius:2,
        animation:`confettiFall ${c.duration}s ${c.delay}s ease-in forwards`,
        transform:`rotate(${c.rotate}deg)`,
      }}/>
    ))}

    {/* Main card */}
    <div onClick={e=>e.stopPropagation()} style={{
      background:`linear-gradient(160deg, ${tc.bg}, #fff)`,
      border:`3px solid ${tc.bd}`,borderRadius:24,
      padding:"40px 36px",maxWidth:340,width:"90%",textAlign:"center",
      boxShadow:`0 20px 60px ${tc.gl}, 0 8px 24px rgba(0,0,0,0.15)`,
      animation:"celebPopIn 0.5s cubic-bezier(0.34,1.56,0.64,1)",
    }}>
      <div style={{fontSize:64,marginBottom:8,animation:"crownBounce 1.2s ease-in-out infinite"}}>{badge.e}</div>
      <div style={{fontSize:12,fontWeight:800,color:tc.tx,letterSpacing:2,textTransform:"uppercase",opacity:0.7,marginBottom:6}}>
        {badge.tier} milestone!
      </div>
      <div style={{fontSize:24,fontWeight:900,color:tc.tx,marginBottom:6,lineHeight:1.2}}>
        {badge.label}
      </div>
      <div style={{fontSize:14,color:tc.tx,opacity:0.75,marginBottom:18,lineHeight:1.4}}>
        {memberName} just unlocked this!<br/>{badge.desc}
      </div>
      <div style={{fontSize:11,color:tc.tx,opacity:0.5}}>Tap anywhere to continue</div>
    </div>
  </div>;
}

// ── Badge Toast ───────────────────────────────────────────────────────────────
function Toast({badge,onDismiss}){
  const tc=TC[badge.tier];
  const isLevel=String(badge.id||"").startsWith("pp_level_");
  useEffect(()=>{ sfx(isLevel?"level":"badge",isLevel?250:0); },[]);
  useEffect(()=>{const t=setTimeout(onDismiss,isLevel?4500:4000);return()=>clearTimeout(t);},[]);
  if(isLevel) return <div role="status" className="ff-slidedown" onClick={onDismiss} style={{position:"fixed",top:16,left:0,right:0,margin:"0 auto",width:"min(340px, 84vw)",zIndex:300,cursor:"pointer",
    background:"var(--hero)",color:"#fff",borderRadius:16,padding:"16px 20px",display:"flex",alignItems:"center",gap:16,
    border:"1px solid rgba(255,213,74,0.5)",boxShadow:"0 12px 40px rgba(0,0,0,0.35)"}}>
    <div style={{position:"relative",width:52,height:52,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0}}>
      <span style={{position:"absolute",inset:0,borderRadius:"50%",border:"3px solid #FFD54A",animation:"ffRing .9s ease-out 2"}}/>
      <span style={{fontSize:30}}>{badge.e}</span>
    </div>
    <div style={{minWidth:0}}>
      <div style={{fontSize:11,fontWeight:700,letterSpacing:1,color:"#FFD54A"}}>LEVEL UP</div>
      <div style={{fontSize:17,fontWeight:800,lineHeight:1.2}}>{badge.memberName?`${badge.memberName} · `:""}{badge.label}</div>
    </div>
  </div>;
  return <div style={{position:"fixed",bottom:28,left:"50%",transform:"translateX(-50%)",animation:"ffToastIn .3s cubic-bezier(.2,.8,.2,1) both",zIndex:300,
    background:tc.bg,border:`2px solid ${tc.bd}`,borderRadius:16,padding:"14px 22px",
    boxShadow:`0 8px 40px ${tc.gl}`,display:"flex",alignItems:"center",gap:14,minWidth:280,maxWidth:400}}>
    <span style={{fontSize:36}}>{badge.e}</span>
    <div style={{flex:1}}>
      <div style={{fontSize:11,fontWeight:700,color:tc.tx,letterSpacing:1,textTransform:"uppercase",opacity:0.7}}>{badge.tier} badge!</div>
      <div style={{fontSize:16,fontWeight:800,color:tc.tx}}>{badge.label}</div>
      <div style={{fontSize:12,color:tc.tx,opacity:0.7}}>{badge.desc}</div>
    </div>
    <button onClick={onDismiss} style={{background:"none",border:"none",fontSize:18,color:tc.tx,opacity:0.5,cursor:"pointer"}}>×</button>
  </div>;
}

// ── Multi-activity Log Modal ──────────────────────────────────────────────────
function LogModal({dateStr,member,logs,shieldsLeft,onSaveAll,onDeleteEntry,onClose}){
  const displayDate=new Date(dateStr+"T00:00:00").toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"short"});
  const isDecimal=(u)=>["km","miles","kg","hrs"].includes(u);

  // Build initial state — track per-activity: alreadySaved (logged before modal opened), editing, value, status
  const init=member.activities.map(a=>{
    const ex=getActivityLogs(logs,member.id,a.id)[dateStr];
    const alreadySaved=ex&&(ex.status==="done"||ex.status==="skipped"||ex.status==="shielded");
    return{
      actId:a.id,
      status:ex?.status??"done",
      value:ex?.value??a.target,
      originalValue:ex?.value??0, // snapshot of what was logged before this edit — used for "add session"
      sessions:ex?.sessions||null, // individual session values, if this day has more than one
      mode:"replace", // 'add' = sum onto existing, 'replace' = overwrite (default for fresh entries)
      alreadySaved:!!alreadySaved,
      editing:false, // true when user taps edit on an already-saved activity
    };
  });
  const[entries,setEntries]=useState(init);
  const upd=(id,f,v)=>setEntries(p=>p.map(e=>e.actId===id?{...e,[f]:v}:e));
  const startEdit=(id)=>setEntries(p=>p.map(e=>{
    if(e.actId!==id) return e;
    // Only offer "add session" for done activities with a real logged value — not skipped/shielded
    const canAdd = e.status==="done" && e.originalValue>0;
    return{...e, editing:true, mode:canAdd?"add":"replace", value:canAdd?0:e.originalValue};
  }));
  const switchMode=(id,mode)=>setEntries(p=>p.map(e=>{
    if(e.actId!==id) return e;
    return{...e, mode, value:mode==="replace"?e.originalValue:0};
  }));
  const saveSingle=(actId)=>{
    // Save just this one activity, keeping others as-is
    const entry=entries.find(e=>e.actId===actId);
    if(!entry) return;
    const act=member.activities.find(a=>a.id===actId);
    const isAdding = entry.mode==="add" && entry.status==="done";
    const finalValue = isAdding ? (entry.originalValue||0) + (entry.value||0) : entry.value;
    // Track individual sessions so PB detection can tell "170 total" apart from "a genuine 110 single session"
    let sessions;
    if(isAdding){
      const ex=getActivityLogs(logs,member.id,actId)[dateStr];
      const priorSessions = ex?.sessions || (ex?.value>0 ? [ex.value] : []);
      sessions = [...priorSessions, entry.value||0];
    } else if(entry.status==="done"){
      // Preserve existing sessions unless user explicitly changed the value (Correct Total)
      // If the value matches originalValue, user didn't change anything — keep sessions
      const valueChanged = entry.value !== entry.originalValue;
      sessions = valueChanged ? undefined : (entry.sessions||undefined);
    }
    // Build full entries array — for unsaved activities, pass their current logged value or skip
    const toSave=member.activities.map(a=>{
      if(a.id===actId) return{actId:a.id,value:finalValue,status:entry.status,target:a.target,sessions};
      // For other activities, use whatever is already logged (if anything)
      const ex=getActivityLogs(logs,member.id,a.id)[dateStr];
      if(ex) return{actId:a.id,value:ex.value,status:ex.status,target:a.target,sessions:ex.sessions};
      return null; // not yet logged, don't touch
    }).filter(Boolean);
    onSaveAll(toSave);
    // Mark as saved in local state, updating originalValue to the new total for any future "add"
    setEntries(p=>p.map(e=>e.actId===actId?{...e,value:finalValue,originalValue:finalValue,sessions:sessions||null,alreadySaved:true,editing:false,mode:"replace"}:e));
  };

  const deleteSession=(actId,sessionIdx)=>{
    const entry=entries.find(e=>e.actId===actId);
    if(!entry||!entry.sessions) return;
    const act=member.activities.find(a=>a.id===actId);
    const newSessions=entry.sessions.filter((_,i)=>i!==sessionIdx);
    const newValue=newSessions.reduce((s,v)=>s+v,0);
    const finalSessions=newSessions.length>1?newSessions:undefined; // collapse back to plain value if only one left
    const toSave=member.activities.map(a=>{
      if(a.id===actId) return{actId:a.id,value:newValue,status:newValue>0?"done":"skipped",target:a.target,sessions:finalSessions};
      const ex=getActivityLogs(logs,member.id,a.id)[dateStr];
      if(ex) return{actId:a.id,value:ex.value,status:ex.status,target:a.target,sessions:ex.sessions};
      return null;
    }).filter(Boolean);
    onSaveAll(toSave);
    setEntries(p=>p.map(e=>e.actId===actId?{...e,value:newValue,originalValue:newValue,sessions:finalSessions||null,status:newValue>0?"done":"skipped"}:e));
  };

  const deleteThisEntry=(actId)=>{
    if(!window.confirm("Delete this entry completely? This cannot be undone.")) return;
    onDeleteEntry(member.id, actId, dateStr);
    const act=member.activities.find(a=>a.id===actId);
    setEntries(p=>p.map(e=>e.actId===actId?{
      ...e, status:"done", value:act?.target??0, originalValue:0, sessions:null,
      alreadySaved:false, editing:false, mode:"replace",
    }:e));
  };

  const allSaved=entries.every(e=>e.alreadySaved);
  const noneSaved=entries.every(e=>!e.alreadySaved);

  return <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:16}} onClick={onClose}>
    <div style={{background:C.surface,borderRadius:18,padding:24,width:"100%",maxWidth:360,boxShadow:"0 8px 40px rgba(0,0,0,0.2)",maxHeight:"88vh",overflowY:"auto"}} onClick={e=>e.stopPropagation()}>
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:18}}>
        <span style={{fontSize:26}}><Face m={member}/></span>
        <div><div style={{fontWeight:700,fontSize:16}}>{member.name}</div><div style={{fontSize:12,color:C.muted}}>{displayDate}</div></div>
      </div>

      {member.activities.map((act,i)=>{
        const en=entries.find(e=>e.actId===act.id);
        if(!en) return null;
        const isActive=!en.alreadySaved||en.editing;

        return <div key={act.id}>
          {/* Already saved — show as greyed summary with Edit button */}
          {!isActive ? (
            <div style={{padding:"10px 12px",background:C.bg,borderRadius:10,marginBottom:4}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <span style={{fontSize:16,color:en.status==="skipped"?C.missed:C.done}}>
                    {en.status==="skipped"?"✗":"✓"}
                  </span>
                  <div>
                    <div style={{fontWeight:600,fontSize:13,color:C.text}}>{act.name}</div>
                    <div style={{fontSize:11,color:C.muted}}>
                      {en.status==="skipped"?"Skipped":en.status==="shielded"?"Shielded":`${en.value} ${act.unit}${en.sessions&&en.sessions.length>1?` (${en.sessions.length} sessions)`:""}`}
                    </div>
                  </div>
                </div>
                <button onClick={()=>startEdit(act.id)} style={{background:"none",border:`1px solid ${C.border}`,
                  borderRadius:7,padding:"4px 10px",cursor:"pointer",fontSize:11,fontWeight:600,color:C.muted}}>
                  Edit
                </button>
              </div>
              {/* Session breakdown with per-session delete */}
              {en.sessions&&en.sessions.length>1&&<div style={{marginTop:8,paddingTop:8,borderTop:`1px solid ${C.border}`,display:"flex",flexDirection:"column",gap:4}}>
                {en.sessions.map((sv,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",fontSize:11,color:C.muted}}>
                    <span>Session {i+1}: <strong style={{color:C.text}}>{sv} {act.unit}</strong></span>
                    <button onClick={()=>deleteSession(act.id,i)} style={{background:"none",border:"none",
                      color:C.missed,cursor:"pointer",fontSize:11,fontWeight:600,padding:"2px 6px"}}>Remove</button>
                  </div>
                ))}
              </div>}
            </div>
          ) : (
            /* Active — show full input */
            <div style={{border:`1.5px solid ${member.color}33`,borderRadius:12,padding:"12px 14px",marginBottom:4}}>
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
                <div>
                  <div style={{fontWeight:700,fontSize:14}}>{act.name}</div>
                  <div style={{fontSize:11,color:C.muted}}>Target: {act.target} {act.unit}</div>
                </div>
                <div style={{display:"flex",gap:6}}>
                  <button onClick={()=>upd(act.id,"status","done")}
                    style={{padding:"5px 10px",borderRadius:8,border:`1.5px solid ${en.status==="done"?member.color:C.border}`,
                    background:en.status==="done"?member.color:"transparent",color:en.status==="done"?"#fff":C.muted,
                    fontWeight:600,cursor:"pointer",fontSize:12}}>✓ Done</button>
                  <button onClick={()=>upd(act.id,"status","skipped")}
                    style={{padding:"5px 10px",borderRadius:8,border:`1.5px solid ${en.status==="skipped"?C.missed:C.border}`,
                    background:en.status==="skipped"?C.missed:"transparent",color:en.status==="skipped"?"#fff":C.muted,
                    fontWeight:600,cursor:"pointer",fontSize:12}}>✗ Skip</button>
                  {(shieldsLeft>0||en.status==="shielded")&&<button onClick={()=>{upd(act.id,"status","shielded");upd(act.id,"value",0);}}
                    style={{padding:"5px 10px",borderRadius:8,border:`1.5px solid ${en.status==="shielded"?"#1976D2":C.border}`,
                    background:en.status==="shielded"?"#1976D2":"transparent",color:en.status==="shielded"?"#fff":C.muted,
                    fontWeight:600,cursor:"pointer",fontSize:12}}>🛡️ Shield</button>}
                </div>
              </div>

              {en.status==="shielded"&&<div style={{fontSize:11,color:"#1976D2",background:"var(--t-blue)",
                border:"1px solid var(--tb-blue)",borderRadius:8,padding:"8px 10px",marginBottom:10}}>
                🛡️ This will protect just <strong>{act.name}</strong>'s streak today — {shieldsLeft} of 4 shields left this month.
              </div>}

              {/* Add-session vs replace-total mode toggle — only shown when there's an existing logged value */}
              {en.status==="done"&&en.alreadySaved&&en.originalValue>0&&<div style={{display:"flex",gap:6,marginBottom:10}}>
                <button onClick={()=>switchMode(act.id,"add")} style={{flex:1,padding:"6px 0",borderRadius:7,
                  border:`1.5px solid ${en.mode==="add"?member.color:C.border}`,
                  background:en.mode==="add"?member.color+"15":"none",
                  color:en.mode==="add"?member.color:C.muted,cursor:"pointer",fontWeight:600,fontSize:11}}>
                  ➕ Add Session
                </button>
                <button onClick={()=>switchMode(act.id,"replace")} style={{flex:1,padding:"6px 0",borderRadius:7,
                  border:`1.5px solid ${en.mode==="replace"?member.color:C.border}`,
                  background:en.mode==="replace"?member.color+"15":"none",
                  color:en.mode==="replace"?member.color:C.muted,cursor:"pointer",fontWeight:600,fontSize:11}}>
                  ✏️ Correct Total
                </button>
              </div>}

              {en.alreadySaved&&<button onClick={()=>deleteThisEntry(act.id)} style={{
                background:"none",border:"none",color:C.missed,cursor:"pointer",
                fontSize:11,fontWeight:600,padding:"4px 0",marginBottom:8,textDecoration:"underline",
              }}>🗑️ Delete this entry</button>}

              {en.status==="done"&&en.mode==="add"&&en.originalValue>0&&<div style={{fontSize:11,color:C.muted,marginBottom:6}}>
                Already logged: <strong style={{color:C.text}}>{en.originalValue} {act.unit}</strong> today
              </div>}

              {en.status==="done"&&<div style={{display:"flex",alignItems:"center",gap:10,marginBottom:6}}>
                <input type="number" min={0} step={isDecimal(act.unit)?0.1:1}
                  value={en.value} onChange={e=>upd(act.id,"value",parseFloat(e.target.value)||0)}
                  placeholder={en.mode==="add"?"e.g. this session's amount":undefined}
                  style={{flex:1,padding:"8px 10px",borderRadius:8,border:`1.5px solid ${C.border}`,
                  fontSize:20,fontWeight:700,outline:"none",background:"var(--card)"}}/>
                <span style={{fontSize:13,color:C.muted,fontWeight:600,minWidth:36}}>{act.unit}</span>
              </div>}

              {en.status==="done"&&en.mode==="add"&&en.originalValue>0&&<div style={{fontSize:12,color:member.color,fontWeight:600,marginBottom:10}}>
                New total: {(en.originalValue||0)+(en.value||0)} {act.unit}
              </div>}

              <button onClick={()=>saveSingle(act.id)} style={{width:"100%",padding:"9px 0",borderRadius:8,
                border:"none",background:member.color,color:"#fff",cursor:"pointer",fontWeight:700,fontSize:13}}>
                {en.mode==="add"&&en.originalValue>0?`➕ Add to ${act.name}`:`Save ${act.name}`}
              </button>
            </div>
          )}
          {i<member.activities.length-1&&<div style={{height:8}}/>}
        </div>;
      })}

      {/* Footer buttons */}
      <div style={{display:"flex",gap:8,marginTop:16}}>
        {noneSaved&&<button onClick={()=>setEntries(p=>p.map(e=>({...e,status:"skipped"})))}
          style={{flex:1,padding:"10px 0",borderRadius:8,border:`1.5px solid ${C.border}`,
          background:"none",cursor:"pointer",fontWeight:600,color:C.muted,fontSize:13}}>Skip all</button>}
        <button onClick={onClose}
          style={{flex:1,padding:"10px 0",borderRadius:8,border:`1.5px solid ${C.border}`,
          background:"none",cursor:"pointer",fontWeight:600,color:C.muted}}>
          {allSaved?"Done":"Cancel"}
        </button>
        {!allSaved&&<button onClick={()=>onSaveAll(entries.map(e=>{
          const act=member.activities.find(a=>a.id===e.actId);
          const finalValue = (e.mode==="add" && e.status==="done") ? (e.originalValue||0)+(e.value||0) : e.value;
          return{actId:e.actId,value:finalValue,status:e.status,target:act?.target,sessions:e.sessions||undefined};
        }))} style={{flex:2,padding:"10px 0",borderRadius:8,border:"none",
          background:member.color,color:"#fff",cursor:"pointer",fontWeight:700,fontSize:14}}>Save all</button>}
      </div>
    </div>
  </div>;
}

// ── Quick-log helpers ─────────────────────────────────────────────────────────
// Looks at an activity's own history (never the day being edited): the 3 most-used session sizes of the last 60
// logged days (plus the last one), so the one-tap buttons are each person's own numbers.
function quickValueStats(logs,memberId,actId,skipDate){
  const al=getActivityLogs(logs,memberId,actId)||{};
  const days=Object.keys(al).filter(d=>/^\d{4}-\d{2}-\d{2}$/.test(d)&&d!==skipDate&&al[d]&&al[d].status==="done"&&al[d].value>0).sort().slice(-60);
  const freq=new Map(); let last=null;
  days.forEach((d,i)=>{
    const l=al[d]; const vals=l.sessions&&l.sessions.length>1?l.sessions:[l.value];
    vals.forEach(v=>{ if(!(v>0)) return; const f=freq.get(v)||{n:0,at:0}; f.n++; f.at=i; freq.set(v,f); });
    const lv=vals[vals.length-1]; if(lv>0) last=lv;
  });
  const common=[...freq.entries()].sort((a,b)=>b[1].n-a[1].n||b[1].at-a[1].at).slice(0,3).map(e=>e[0]);
  return {last,common,usual:common.length?common[0]:last};
}
function quickStep(a,usual){
  if(["km","miles","kg","hrs"].includes(a.unit)) return 0.5;
  if(a.unit==="steps") return 500;
  const ref=Math.max(a.target||0,usual||0);
  return ref>=20?5:ref>=8?2:1;
}
const _fmtClock=ms=>{const t=Math.max(0,Math.floor(ms/1000));return String(Math.floor(t/60)).padStart(2,"0")+":"+String(t%60).padStart(2,"0");};

// ── Alternating Log Modal (pick one or more activities) ──────────────────────
function AlternatingLogModal({dateStr,member,logs,shieldsLeft,onSaveAll,onDeleteEntry,onClose}){
  const displayDate=new Date(dateStr+"T00:00:00").toLocaleDateString("en-IN",{weekday:"long",day:"numeric",month:"short"});
  const acts=member.activities||[];

  // Build initial state
  const init=acts.map(a=>{
    const ex=getActivityLogs(logs,member.id,a.id)[dateStr];
    const alreadyLogged = ex&&ex.status==="done"&&ex.value>0;
    return{
      actId:a.id,
      selected:ex&&ex.status!=="skipped"&&ex.status!=="shielded",
      status:ex?.status??"none",
      hadEntry:!!ex,
      value:ex?.value??(quickValueStats(logs,member.id,a.id,dateStr).usual??a.target), // your usual value (most-used recently), else the target
      originalValue:ex?.value??0, // snapshot for "add session"
      sessions:ex?.sessions||null, // MUST preserve existing sessions array
      alreadyLogged:!!alreadyLogged,
      mode:"replace", // 'add' sums onto existing, 'replace' overwrites (default, matches pre-filled value)
    };
  });
  const[entries,setEntries]=useState(init);
  const[isRest,setIsRest]=useState(init.every(e=>e.status==="skipped"));

  // ── Quick log: one tap logs a session instantly; the last tap can be undone for 5 seconds ──
  const qstats=useMemo(()=>Object.fromEntries(acts.map(a=>[a.id,quickValueStats(logs,member.id,a.id,dateStr)])),[logs,member.id,dateStr]);
  const quickChips=(a)=>{ const st=qstats[a.id]||{}; const out=[]; const add=v=>{ if(v>0&&!out.includes(v)) out.push(v); }; (st.common||[]).forEach(add); add(st.last); add(a.target); return out.slice(0,4); };
  const[editOpen,setEditOpen]=useState({});
  const[undo,setUndo]=useState(null);
  const[committed,setCommitted]=useState(false);
  const undoT=useRef(null);
  useEffect(()=>()=>clearTimeout(undoT.current),[]);
  const round2=n=>Math.round(n*100)/100;
  function commitQuick(a,v){
    v=round2(Number(v)); if(!(v>0)) return;
    const en=entries.find(e=>e.actId===a.id); if(!en||en.status==="shielded") return;
    const hadDone=!!(en.alreadyLogged&&en.originalValue>0);
    const prior=hadDone?(en.sessions&&en.sessions.length>0?en.sessions:[en.originalValue]):[];
    const sessions=prior.length?[...prior,v]:undefined;
    const total=round2(prior.reduce((t,x)=>t+x,0)+v);
    const snapshot=en;
    onSaveAll([{actId:a.id,value:total,status:"done",target:a.target,sessions}],{keepOpen:true});
    setIsRest(false); setCommitted(true);
    setEntries(p=>p.map(e=>e.actId===a.id?{...e,selected:true,status:"done",alreadyLogged:true,hadEntry:true,originalValue:total,value:total,sessions:sessions||null,mode:"replace"}:e));
    clearTimeout(undoT.current);
    setUndo({label:`${a.name} +${v} ${a.unit}`,total,unit:a.unit,run:()=>{
      if(snapshot.hadEntry){
        if(hadDone) onSaveAll([{actId:a.id,value:snapshot.originalValue,status:"done",target:a.target,sessions:snapshot.sessions&&snapshot.sessions.length>1?snapshot.sessions:undefined}],{keepOpen:true});
        else onSaveAll([{actId:a.id,value:0,status:snapshot.status==="shielded"?"shielded":"skipped",target:a.target}],{keepOpen:true});
      } else onDeleteEntry(member.id,a.id,dateStr);
      setEntries(p=>p.map(e=>e.actId===a.id?snapshot:e));
    }});
    undoT.current=setTimeout(()=>setUndo(null),5000);
  }
  function doUndo(){ if(!undo) return; clearTimeout(undoT.current); const r=undo.run; setUndo(null); r(); }
  const stepVal=(a,d)=>setEntries(p=>p.map(e=>e.actId===a.id?{...e,value:Math.max(0,round2((e.value||0)+d))}:e));

  // ── Optional stopwatch for sec/min activities (kept in localStorage so it survives closing the sheet) ──
  const tKey=a=>`ff_timer_${member.id}_${a.id}`;
  const[timers,setTimers]=useState(()=>{ const o={}; for(const a of acts){ try{ const r=localStorage.getItem(`ff_timer_${member.id}_${a.id}`); if(r){ const j=JSON.parse(r); if(j&&j.t0&&Date.now()-j.t0<12*3600*1000) o[a.id]=j.t0; } }catch{} } return o; });
  const[tick,setTick]=useState(Date.now());
  useEffect(()=>{ if(!Object.keys(timers).length) return; const i=setInterval(()=>setTick(Date.now()),500); return ()=>clearInterval(i); },[timers]);
  function startTimer(a){ const t0=Date.now(); try{localStorage.setItem(tKey(a),JSON.stringify({t0}));}catch{} setTick(t0); setTimers(p=>({...p,[a.id]:t0})); }
  function dropTimer(a){ try{localStorage.removeItem(tKey(a));}catch{} setTimers(p=>{ const n={...p}; delete n[a.id]; return n; }); }
  function stopTimer(a){ const t0=timers[a.id]; if(!t0) return; const secs=(Date.now()-t0)/1000; const v=a.unit==="sec"?Math.round(secs):Math.max(1,Math.round(secs/60)); dropTimer(a); if(v>0) commitQuick(a,v); }

  const toggleAct=(actId)=>{
    setIsRest(false);
    setEntries(p=>p.map(e=>e.actId===actId?{...e,selected:!e.selected,status:!e.selected?"done":"none"}:e));
  };
  const toggleShield=(actId)=>setEntries(p=>p.map(e=>{
    if(e.actId!==actId) return e;
    const isShielded = e.status==="shielded";
    return{...e, selected:false, status:isShielded?"none":"shielded"};
  }));
  const updVal=(actId,val)=>setEntries(p=>p.map(e=>e.actId===actId?{...e,value:val}:e));
  const switchMode=(actId,mode)=>setEntries(p=>p.map(e=>{
    if(e.actId!==actId) return e;
    return{...e, mode, value:mode==="add"?0:e.originalValue};
  }));
  const deleteThisEntry=(actId)=>{
    if(!window.confirm("Delete this entry completely? This cannot be undone.")) return;
    onDeleteEntry(member.id, actId, dateStr);
    const act=acts.find(a=>a.id===actId);
    setEntries(p=>p.map(e=>e.actId===actId?{
      ...e, selected:false, status:"none", value:act?.target??0,
      originalValue:0, alreadyLogged:false, mode:"replace",
    }:e));
  };

  const deleteSession=(actId,sessionIdx)=>{
    const entry=entries.find(e=>e.actId===actId);
    if(!entry||!entry.sessions) return;
    const act=acts.find(a=>a.id===actId);
    const newSessions=entry.sessions.filter((_,i)=>i!==sessionIdx);
    const newValue=newSessions.reduce((s,v)=>s+v,0);
    const finalSessions=newSessions.length>1?newSessions:undefined;
    const toSave=acts.map(a=>{
      if(a.id===actId) return{actId:a.id,value:newValue,status:newValue>0?"done":"skipped",target:a.target,sessions:finalSessions};
      const ex=getActivityLogs(logs,member.id,a.id)[dateStr];
      if(ex) return{actId:a.id,value:ex.value,status:ex.status,target:a.target,sessions:ex.sessions};
      return null;
    }).filter(Boolean);
    onSaveAll(toSave);
    setEntries(p=>p.map(e=>e.actId===actId?{
      ...e,value:newValue,originalValue:newValue,
      sessions:finalSessions||null,
      status:newValue>0?"done":"skipped",
      alreadyLogged:newValue>0,
    }:e));
  };
  const isDecimal=(u)=>["km","miles","kg","hrs"].includes(u);
  const anySelected=entries.some(e=>e.selected);

  const handleSave=()=>{
    const result=acts.map(a=>{
      const en=entries.find(e=>e.actId===a.id);
      if(isRest) return{actId:a.id,value:0,status:"skipped",target:a.target};
      if(en?.status==="shielded"){
        return{actId:a.id,value:0,status:"shielded",target:a.target};
      }
      if(en?.selected){
        const isAdding = en.mode==="add" && en.alreadyLogged;
        const finalValue = isAdding ? (en.originalValue||0)+(en.value||0) : en.value;
        let sessions;
        if(isAdding){
          const ex=getActivityLogs(logs,member.id,a.id)[dateStr];
          const priorSessions = ex?.sessions || (ex?.value>0 ? [ex.value] : []);
          sessions = [...priorSessions, en.value||0];
        } else {
          // Preserve existing sessions array — do NOT wipe it just because mode is "replace"
          sessions = en.sessions||undefined;
        }
        return{actId:a.id,value:finalValue,status:"done",target:a.target,sessions};
      }
      return{actId:a.id,value:0,status:"skipped",target:a.target};
    });
    onSaveAll(result);
  };

  return <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center",padding:16}} onClick={onClose}>
    <div style={{background:C.surface,borderRadius:18,padding:24,width:"100%",maxWidth:360,boxShadow:"0 8px 40px rgba(0,0,0,0.2)",maxHeight:"88vh",overflowY:"auto"}} onClick={e=>e.stopPropagation()}>
      {/* Header */}
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:18}}>
        <span style={{fontSize:26}}><Face m={member}/></span>
        <div><div style={{fontWeight:700,fontSize:16}}>{member.name}</div><div style={{fontSize:12,color:C.muted}}>{displayDate}</div></div>
      </div>

      {/* Activity selector */}
      <div style={{fontSize:12,fontWeight:700,color:C.muted,marginBottom:10,letterSpacing:0.3}}>WHAT DID YOU DO TODAY?</div>
      <div style={{display:"flex",flexDirection:"column",gap:8,marginBottom:16}}>
        {acts.map(a=>{
          const en=entries.find(e=>e.actId===a.id);
          const selected=en?.selected&&!isRest;
          const isShielded=en?.status==="shielded"&&!isRest;
          const logged=!!(en?.alreadyLogged&&en.originalValue>0&&!isRest&&!isShielded);
          const editing=!!editOpen[a.id];
          const showPanel=!!(selected&&(!logged||editing));
          const chips=quickChips(a);
          const timed=(a.unit==="sec"||a.unit==="min")&&dateStr===todayStr();
          const t0=timers[a.id];
          return <div key={a.id}>
            <div style={{
              display:"flex",alignItems:"center",gap:12,padding:"12px 14px",
              borderRadius:isShielded?"10px 10px 0 0":10,
              border:`2px solid ${selected?member.color:isShielded?"#1976D2":C.border}`,
              background:selected?member.color+"0F":isShielded?"var(--t-blue)":"transparent",
              transition:"all 0.15s",
            }}>
              <div onClick={()=>toggleAct(a.id)} style={{
                width:22,height:22,borderRadius:"50%",flexShrink:0,cursor:"pointer",
                background:selected?member.color:isShielded?"#1976D2":C.border,
                display:"flex",alignItems:"center",justifyContent:"center",
              }}>
                {selected&&<span style={{color:"#fff",fontSize:13,fontWeight:700}}>✓</span>}
                {isShielded&&<span style={{fontSize:12}}>🛡️</span>}
              </div>
              <div onClick={()=>toggleAct(a.id)} style={{flex:1,cursor:"pointer"}}>
                <div style={{fontWeight:600,fontSize:14,color:C.text}}>{a.name}</div>
                <div style={{fontSize:11,color:C.muted}}>Target: {a.target} {a.unit}</div>
              </div>
              {(shieldsLeft>0||isShielded)&&<button onClick={(e)=>{e.stopPropagation();toggleShield(a.id);}} style={{
                background:isShielded?"#1976D2":"none",color:isShielded?"#fff":"#1976D2",
                border:"1.5px solid #1976D2",borderRadius:8,padding:"5px 9px",
                cursor:"pointer",fontWeight:600,fontSize:11,whiteSpace:"nowrap",
              }}>{isShielded?"🛡️ Shielded":"🛡️ Shield"}</button>}
            </div>
            {isShielded&&<div style={{fontSize:11,color:"#1976D2",background:"var(--t-blue)",
              border:"1.5px solid var(--tb-blue)",borderTop:"none",borderRadius:"0 0 10px 10px",
              padding:"8px 14px",marginTop:-2}}>
              Protects just <strong>{a.name}</strong>'s streak today — {shieldsLeft} of 4 shields left this month.
            </div>}
            {!isShielded&&<div style={{padding:"8px 14px 4px"}}>
              {logged&&<div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:6}}>
                <span style={{fontSize:12,color:C.text}}>Today: <strong>{en.originalValue} {a.unit}</strong>{en.sessions&&en.sessions.length>1?` · ${en.sessions.length} sessions`:""}</span>
                <button onClick={()=>setEditOpen(pv=>({...pv,[a.id]:!pv[a.id]}))} style={{background:"none",border:`1px solid ${C.border}`,borderRadius:7,padding:"3px 10px",cursor:"pointer",fontSize:11,fontWeight:600,color:C.muted}}>{editing?"Close edit":"Edit"}</button>
              </div>}
              <div style={{display:"flex",flexWrap:"wrap",alignItems:"center",gap:6}}>
                <span style={{fontSize:10,fontWeight:700,color:C.muted,letterSpacing:0.3}}>{logged?"ADD SESSION":"QUICK LOG"}</span>
                {chips.map(v=><button key={v} onClick={()=>commitQuick(a,v)} style={{padding:"6px 12px",borderRadius:99,border:`1.5px solid ${member.color}`,background:member.color+"12",color:member.color,cursor:"pointer",fontWeight:700,fontSize:13}}>{logged?"+":""}{v}</button>)}
                {timed&&(t0
                  ?<>
                    <span style={{fontSize:13,fontWeight:700,color:C.text,fontVariantNumeric:"tabular-nums"}}>⏱ {_fmtClock(tick-t0)}</span>
                    <button onClick={()=>stopTimer(a)} style={{padding:"6px 12px",borderRadius:99,border:"none",background:member.color,color:"#fff",cursor:"pointer",fontWeight:700,fontSize:12}}>Stop & log</button>
                    <button onClick={()=>dropTimer(a)} aria-label="Cancel timer" style={{padding:"6px 9px",borderRadius:99,border:`1px solid ${C.border}`,background:"none",color:C.muted,cursor:"pointer",fontSize:12}}>✕</button>
                  </>
                  :<button onClick={()=>startTimer(a)} style={{padding:"6px 12px",borderRadius:99,border:`1.5px dashed ${C.border}`,background:"none",color:C.muted,cursor:"pointer",fontWeight:600,fontSize:12}}>⏱ Start timer</button>)}
              </div>
            </div>}
            {/* Value input when selected */}
            {showPanel&&<div style={{background:member.color+"0D",borderRadius:"0 0 10px 10px",padding:"10px 14px",marginTop:-4}}>
              {/* Add Session / Correct Total toggle — only when this activity was already logged today */}
              {en.alreadyLogged&&en.originalValue>0&&<div style={{display:"flex",gap:6,marginBottom:8}}>
                <button onClick={()=>switchMode(a.id,"add")} style={{flex:1,padding:"6px 0",borderRadius:7,
                  border:`1.5px solid ${en.mode==="add"?member.color:C.border}`,
                  background:en.mode==="add"?member.color+"15":"none",
                  color:en.mode==="add"?member.color:C.muted,cursor:"pointer",fontWeight:600,fontSize:11}}>
                  ➕ Add Session
                </button>
                <button onClick={()=>switchMode(a.id,"replace")} style={{flex:1,padding:"6px 0",borderRadius:7,
                  border:`1.5px solid ${en.mode==="replace"?member.color:C.border}`,
                  background:en.mode==="replace"?member.color+"15":"none",
                  color:en.mode==="replace"?member.color:C.muted,cursor:"pointer",fontWeight:600,fontSize:11}}>
                  ✏️ Correct Total
                </button>
              </div>}
              {en.alreadyLogged&&<button onClick={()=>deleteThisEntry(a.id)} style={{
                background:"none",border:"none",color:C.missed,cursor:"pointer",
                fontSize:11,fontWeight:600,padding:"4px 0",marginBottom:8,textDecoration:"underline",
              }}>🗑️ Delete this entry</button>}
              {en.alreadyLogged&&en.mode==="add"&&en.originalValue>0&&<div style={{fontSize:11,color:C.muted,marginBottom:6}}>
                Already logged: <strong style={{color:C.text}}>{en.originalValue} {a.unit}</strong> today
              </div>}
              <div style={{display:"flex",alignItems:"center",gap:6}}>
                <button onClick={()=>stepVal(a,-quickStep(a,(qstats[a.id]||{}).usual))} style={{padding:"8px 9px",borderRadius:8,border:`1.5px solid ${C.border}`,background:"var(--card)",cursor:"pointer",fontWeight:700,fontSize:12,color:C.muted}}>−{quickStep(a,(qstats[a.id]||{}).usual)}</button>
                <input type="number" min={0} step={isDecimal(a.unit)?0.1:1}
                  value={en.value} onChange={e=>updVal(a.id,parseFloat(e.target.value)||0)}
                  style={{flex:1,minWidth:0,padding:"8px 10px",borderRadius:8,border:`1.5px solid ${C.border}`,fontSize:20,fontWeight:700,outline:"none",background:"var(--card)"}}/>
                <button onClick={()=>stepVal(a,quickStep(a,(qstats[a.id]||{}).usual))} style={{padding:"8px 9px",borderRadius:8,border:`1.5px solid ${C.border}`,background:"var(--card)",cursor:"pointer",fontWeight:700,fontSize:12,color:C.muted}}>+{quickStep(a,(qstats[a.id]||{}).usual)}</button>
                <span style={{fontSize:13,color:C.muted,fontWeight:600,minWidth:28}}>{a.unit}</span>
              </div>
              {en.alreadyLogged&&en.mode==="add"&&en.originalValue>0&&<div style={{fontSize:12,color:member.color,fontWeight:600,marginTop:6}}>
                New total: {(en.originalValue||0)+(en.value||0)} {a.unit}
              </div>}
              {/* Session breakdown with per-session delete — shown when 2+ sessions exist */}
              {en.sessions&&en.sessions.length>1&&<div style={{marginTop:8,paddingTop:8,borderTop:`1px solid ${C.border}`,display:"flex",flexDirection:"column",gap:4}}>
                <div style={{fontSize:10,fontWeight:700,color:C.muted,letterSpacing:0.3,marginBottom:2}}>SESSIONS — tap Remove to delete one</div>
                {en.sessions.map((sv,si)=>(
                  <div key={si} style={{display:"flex",alignItems:"center",justifyContent:"space-between",fontSize:11,color:C.muted}}>
                    <span>S{si+1}: <strong style={{color:C.text}}>{sv} {a.unit}</strong></span>
                    <button onClick={()=>deleteSession(a.id,si)} style={{background:"none",border:"none",
                      color:C.missed,cursor:"pointer",fontSize:11,fontWeight:600,padding:"2px 6px"}}>Remove</button>
                  </div>
                ))}
              </div>}
            </div>}
          </div>;
        })}

        {/* Rest day option */}
        <div onClick={()=>{setIsRest(r=>!r);if(!isRest)setEntries(p=>p.map(e=>({...e,selected:false})));}} style={{
          display:"flex",alignItems:"center",gap:12,padding:"12px 14px",
          borderRadius:10,border:`2px solid ${isRest?C.missed:C.border}`,
          background:isRest?C.missed+"0F":"transparent",cursor:"pointer",transition:"all 0.15s",
        }}>
          <div style={{width:22,height:22,borderRadius:"50%",flexShrink:0,background:isRest?C.missed:C.border,display:"flex",alignItems:"center",justifyContent:"center"}}>
            {isRest&&<span style={{color:"#fff",fontSize:13,fontWeight:700}}>✓</span>}
          </div>
          <div>
            <div style={{fontWeight:600,fontSize:14,color:C.text}}>Rest day</div>
            <div style={{fontSize:11,color:C.muted}}>Skip today — streak will break</div>
          </div>
        </div>
      </div>

      {/* Undo toast for the last quick-log tap */}
      {undo&&<div role="status" style={{position:"sticky",bottom:0,marginBottom:10,background:"#1F2933",color:"#fff",borderRadius:12,padding:"10px 14px",display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,boxShadow:"0 4px 16px rgba(0,0,0,0.25)",zIndex:5}}>
        <span style={{fontSize:12,lineHeight:1.4}}>✓ Logged <b>{undo.label}</b><br/><span style={{opacity:0.75}}>Total today: {undo.total} {undo.unit}</span></span>
        <button onClick={doUndo} style={{background:"none",border:"1.5px solid #fff",color:"#fff",borderRadius:8,padding:"6px 14px",cursor:"pointer",fontWeight:700,fontSize:12}}>Undo</button>
      </div>}
      {/* Footer */}
      <div style={{display:"flex",gap:8}}>
        <button onClick={onClose} style={{flex:1,padding:"10px 0",borderRadius:8,border:`1.5px solid ${C.border}`,background:"none",cursor:"pointer",fontWeight:600,color:C.muted}}>{committed?"Done":"Cancel"}</button>
        <button onClick={handleSave} disabled={!anySelected&&!isRest&&!entries.some(e=>e.status==="shielded")} style={{
          flex:2,padding:"10px 0",borderRadius:8,border:"none",
          background:(!anySelected&&!isRest&&!entries.some(e=>e.status==="shielded"))?C.border:member.color,
          color:"#fff",cursor:(!anySelected&&!isRest&&!entries.some(e=>e.status==="shielded"))?"not-allowed":"pointer",fontWeight:700,fontSize:14,
        }}>Save</button>
      </div>
    </div>
  </div>;
}

// ── Calendar Cell ─────────────────────────────────────────────────────────────
function CalCell({dateStr,member,logs,isToday,onClick,ppByDate,idx}){
  const future=isFuture(dateStr)||(member.startDate&&dateStr<member.startDate);
  const status=future?"future":dayStatus(member,logs,dateStr);
  const bg={future:"transparent",empty:C.empty,skipped:C.missed,done:C.done,shielded:"var(--tb-blue)"}[status]||C.empty;
  const illnessEntry = !future ? getIllnessLog(logs, member.id)[dateStr] : null;

  const acts=member.activities||[];
  let aboveTarget=false;
  let isPB=false;
  let displayVal=null;
  const tooltipLines=[];
  if(!future&&status==="done"&&acts.length>0){
    for(const a of acts){
      const al=getActivityLogs(logs,member.id,a.id);
      const l=al[dateStr];
      if(l&&l.status!=="skipped"&&l.value>0){
        const effectiveTarget=getHistoricalTarget(l, a.id, a.target, logs, member.id, dateStr);
        if(l.value>effectiveTarget){
          aboveTarget=true;
          if(acts.length===1) displayVal=`${l.value}${a.unit}`;
        }
        const sessionVals=l.sessions&&l.sessions.length>0?l.sessions:[l.value];
        const maxSessionToday=Math.max(...sessionVals);
        const best=allTimeBest(al);
        if(maxSessionToday===best&&maxSessionToday>effectiveTarget){
          isPB=true;
          tooltipLines.push(`🏆 PB: ${maxSessionToday}${a.unit} (${a.name})`);
        } else {
          tooltipLines.push(`${a.name}: ${l.value}${a.unit}`);
        }
      }
    }
  }
  if(status==="skipped") tooltipLines.push("❌ Skipped");
  if(status==="shielded") tooltipLines.push("🛡️ Shielded");
  if(illnessEntry) tooltipLines.push(`🤒 Sick: ${illnessEntry.reason}`);
  const dayPP = ppByDate&&ppByDate[dateStr];
  if(dayPP!==undefined&&dayPP!==0){
    const isMystery = isMysteryBonusDay(member.id, dateStr);
    tooltipLines.push(`⚡ ${dayPP>0?"+":""}${dayPP.toLocaleString()} PP${isMystery?" 🎁 2x Mystery!":""}`);
  }

  if(!future){ const eg=getEggLogs(logs,member.id)[dateStr]; if(eg>0) tooltipLines.push(`🥚 ${eg} egg${eg===1?"":"s"}`); }
  const borderColor = illnessEntry?"#8E5FA8":aboveTarget?"#C9A800":isToday?member.color:C.border;
  const borderWidth = illnessEntry||aboveTarget||isToday?"2px":"1px";
  const bgColor = illnessEntry?"var(--t-purple)":aboveTarget?"#2E8B57":bg;

  const[showTip,setShowTip]=useState(false);

  return <div className="ff-cell" onClick={()=>!future&&onClick(dateStr)} style={{
    animationDelay:`${Math.min((idx||0),40)*0.012}s`,background:bgColor,border:`${borderWidth} solid ${borderColor}`,
    borderRadius:7,minHeight:46,cursor:future?"default":"pointer",
    opacity:future?0.3:1,display:"flex",flexDirection:"column",
    alignItems:"center",justifyContent:"center",gap:1,
    transition:"transform 0.1s",position:"relative",
  }}
  onMouseEnter={e=>{if(!future){e.currentTarget.style.transform="scale(1.07)";setShowTip(true);}}}
  onMouseLeave={e=>{e.currentTarget.style.transform="scale(1)";setShowTip(false);}}>
    {status==="shielded"&&!illnessEntry&&<span style={{fontSize:16}}>🛡️</span>}
    {illnessEntry&&<span style={{fontSize:16}}>🤒</span>}
    {isPB&&<span style={{position:"absolute",top:1,right:2,fontSize:9,lineHeight:1}}>👑</span>}
    {!isPB&&aboveTarget&&<span style={{position:"absolute",top:2,right:3,fontSize:8,lineHeight:1}}>⭐</span>}
    <span style={{fontSize:10,color:(status==="empty"||future||illnessEntry)?C.muted:"#fff",fontWeight:600}}>
      {new Date(dateStr+"T00:00:00").getDate()}
    </span>
    {(isPB||displayVal)&&<span style={{fontSize:8,color:"rgba(255,255,255,0.9)",fontWeight:700,lineHeight:1}}>
      {isPB?`PB ${displayVal||""}`:displayVal}
    </span>}
    {showTip&&!future&&<div style={{
      position:"absolute",...((idx||0)<7?{top:"110%"}:{bottom:"110%"}),left:"50%",transform:"translateX(-50%)",
      background:"rgba(20,20,20,0.92)",color:"#fff",borderRadius:8,padding:"6px 10px",
      fontSize:10,whiteSpace:"nowrap",zIndex:100,pointerEvents:"none",
      boxShadow:"0 4px 12px rgba(0,0,0,0.3)",lineHeight:1.6,
    }}>
      <div style={{fontWeight:700,opacity:0.8,marginBottom:2}}>{new Date(dateStr+"T00:00:00").toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"})}</div>
      {tooltipLines.length===0&&<div style={{opacity:0.7}}>Nothing logged</div>}
      {tooltipLines.map((l,i)=><div key={i}>{l}</div>)}
    </div>}
  </div>;
}


// ── Badge Drawer ──────────────────────────────────────────────────────────────
// Badge trade panel inside the Badges drawer — achievement badges only (level badges are PP milestones)
function BadgeTradePanel({member,logs,allMembers,heldList,onBadgeTrade,onBack,onShow}){
  const today=todayStr();
  const[sel,setSel]=useState(()=>new Set());
  const {son,dad}=agreeParties(allMembers||[]);
  const cools=true; // the 6-month cooldown applies to everyone
  const opensOn=cools?badgeTradeOpensOn(logs,member.id):null;
  const locked=!!opensOn;
  const byTier=["gold","silver","bronze"].map(t=>({t,list:heldList.filter(b=>b.tier===t)}));
  const total=heldList.filter(b=>sel.has(b.id)).reduce((s,b)=>s+(BADGE_TRADE_PP[b.tier]||0),0);
  const allPP=heldList.reduce((s,b)=>s+(BADGE_TRADE_PP[b.tier]||0),0);
  const toggle=id=>locked?null:setSel(s=>{ const n=new Set(s); n.has(id)?n.delete(id):n.add(id); return n; });
  const setTier=(list,on)=>locked?null:setSel(s=>{ const n=new Set(s); for(const b of list) on?n.add(b.id):n.delete(b.id); return n; });
  let before=0, pact=null;
  try{ before=computePowerPoints(member,logs).total||0;
    if(dad&&son&&dad.id===member.id&&total>0){ const sonPP=computePowerPoints(son,logs).total||0; if(before+total>sonPP) pact={ahead:before+total-sonPP}; } }catch{}
  const trades=getBadgeTrades(logs,member.id).slice().reverse();
  const all=getMemberBadges(member);
  const doTrade=()=>{
    if(!total||locked) return;
    const ids=heldList.filter(b=>sel.has(b.id)).map(b=>b.id);
    const tid="bt_"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    onBadgeTrade(member.id,tid,{day:today,at:new Date().toISOString(),badges:ids,pp:total});
    const items=heldList.filter(b=>sel.has(b.id)).map(b=>({icon:b.e,color:TC[b.tier].bd,n:1,pp:BADGE_TRADE_PP[b.tier]}));
    setSel(new Set());
    onShow({items,pp:total,before,after:before+total,freezeUntil:null,label:"Cashing in the badges…",note:cools?`🔒 Next badge trade opens ${_niceDay(badgeOpensAfterTrade(today))} ${badgeOpensAfterTrade(today).slice(0,4)}`:null});
  };
  return <div data-testid="btrade-panel" style={{marginTop:16}}>
    <button onClick={onBack} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:13,padding:0,marginBottom:12}}>‹ Back to badges</button>
    <div style={{fontSize:16,fontWeight:800,color:C.text,marginBottom:4}}>💱 Trade badges for Power Points</div>
    <div style={{fontSize:12,color:C.muted,marginBottom:12,lineHeight:1.5}}>Gold {BADGE_TRADE_PP.gold} · Silver {BADGE_TRADE_PP.silver} · Bronze {BADGE_TRADE_PP.bronze} PP. Traded badges can't be earned again. They stay in "Earned" with a traded stamp. Level badges can't be traded. Same-day undo.{cools?(today<BADGE_TRADE_BDAY_OPEN?" After a trade, the next badge trade opens on Vik's birthday, 15 Mar 2027.":" After a trade, the next badge trade opens 6 months later."):""}</div>
    {locked&&<div data-testid="btrade-locked" style={{fontSize:13,padding:"10px 12px",borderRadius:10,background:"var(--t-yellow)",color:"var(--ink-orange)",marginBottom:12,fontWeight:700,lineHeight:1.5}}>🔒 Next badge trade opens on {_niceDay(opensOn)} {opensOn.slice(0,4)} ({_daysBetweenStr(today,opensOn)} days{opensOn===BADGE_TRADE_BDAY_OPEN?", Vik's birthday 🎂":""}). {member.name} keeps earning badges in the meantime.</div>}
    {heldList.length===0&&<div style={{fontSize:13,color:C.muted,padding:"16px 0"}}>No achievement badges left to trade.</div>}
    {byTier.filter(x=>x.list.length).map(({t,list})=>{ const tc=TC[t]; const allOn=list.every(b=>sel.has(b.id));
      return <div key={t} style={{marginBottom:12,...(locked?{opacity:0.45,pointerEvents:"none"}:{})}}>
        <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
          <span style={{fontSize:11,fontWeight:800,color:tc.tx,textTransform:"uppercase",letterSpacing:0.5}}>{t} · {list.length} × {BADGE_TRADE_PP[t]} PP</span>
          <button data-testid={"btrade-tier-"+t} onClick={()=>setTier(list,!allOn)} style={{marginLeft:"auto",padding:"3px 10px",borderRadius:8,border:`1.5px solid ${tc.bd}`,background:"none",color:tc.tx,fontSize:11,fontWeight:700,cursor:"pointer"}}>{allOn?"None":"All "+t}</button>
        </div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:6}}>
          {list.map(b=>{ const on=sel.has(b.id);
            return <button key={b.id} data-testid={"btrade-b-"+b.id} onClick={()=>toggle(b.id)} style={{display:"flex",alignItems:"center",gap:8,padding:"8px 10px",borderRadius:10,textAlign:"left",cursor:"pointer",
              background:on?tc.bg:C.bg,border:`1.5px solid ${on?tc.bd:C.border}`,boxShadow:on?`0 0 0 2px ${tc.gl}`:"none"}}>
              <span style={{fontSize:20}}>{b.e}</span>
              <span style={{flex:1,minWidth:0,fontSize:12,fontWeight:700,color:on?tc.tx:C.text,lineHeight:1.25}}>{b.label}</span>
              <span style={{fontSize:14}}>{on?"✅":"⬜"}</span>
            </button>; })}
        </div>
      </div>; })}
    {heldList.length>0&&!locked&&<div style={{display:"flex",gap:8}}>
      <button data-testid="btrade-all" onClick={()=>setSel(new Set(heldList.map(b=>b.id)))} style={{flex:1,padding:"8px 0",borderRadius:10,border:`1.5px solid ${C.border}`,background:C.surface,color:C.text,fontWeight:700,fontSize:12,cursor:"pointer"}}>Select everything ({_fmtPP(allPP)} PP)</button>
      <button disabled={!sel.size} onClick={()=>setSel(new Set())} style={{padding:"8px 14px",borderRadius:10,border:`1.5px solid ${C.border}`,background:C.surface,color:C.muted,fontWeight:700,fontSize:12,cursor:"pointer",opacity:sel.size?1:.5}}>Clear</button>
    </div>}
    {total>0&&cools&&!locked&&<div data-testid="btrade-cooldown-warn" style={{fontSize:12,padding:"10px 12px",borderRadius:10,background:"var(--t-yellow)",color:"var(--ink-orange)",marginTop:12,lineHeight:1.5}}>
      🔒 <b>After this trade, {member.name}'s next badge trade opens on {_niceDay(badgeOpensAfterTrade(today))} {badgeOpensAfterTrade(today).slice(0,4)}</b>{badgeOpensAfterTrade(today)===BADGE_TRADE_BDAY_OPEN?" (Vik's birthday 🎂)":" (6 months)"}. Badges keep being earned as normal. Same-day undo lifts the lock.</div>}
    {pact&&<div data-testid="btrade-pact-warn" style={{fontSize:12,padding:"10px 12px",borderRadius:10,background:"var(--t-red)",color:"var(--ink-red)",marginTop:12,lineHeight:1.5}}>
      🚨 <b>This breaks the Power Points Pact.</b> It puts you {_fmtPP(pact.ahead)} PP ahead of {son.name}.</div>}
    {heldList.length>0&&!locked&&<button data-testid="btrade-go" disabled={!total} onClick={doTrade} style={{width:"100%",marginTop:12,padding:"13px 0",borderRadius:12,border:"none",cursor:total?"pointer":"default",
      background:total?"linear-gradient(135deg,#F9A825,#FF7043)":C.border,color:total?"#2B1A00":C.muted,fontWeight:900,fontSize:15}}>
      {total?`Trade ${sel.size} badge${sel.size===1?"":"s"} for +${_fmtPP(total)} PP`:"Pick badges to trade"}</button>}
    {trades.length>0&&<div style={{marginTop:20}}>
      <div style={{fontSize:10,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:8}}>TRADE HISTORY</div>
      {trades.map(t=><div key={t.id} data-testid="btrade-hist" style={{display:"flex",alignItems:"center",gap:8,padding:"8px 0",borderBottom:`1px solid ${C.border}`,fontSize:12,color:C.text}}>
        <div style={{flex:1,minWidth:0}}>
          <div><b>+{_fmtPP(t.pp)} PP</b> <span style={{color:C.muted}}>· {_niceDay(t.day)} · {t.badges.length} badge{t.badges.length===1?"":"s"}</span></div>
          <div style={{color:C.muted,marginTop:2,overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap"}}>{t.badges.map(id=>(all.find(b=>b.id===id)||{e:"🏅"}).e).join(" ")}</div>
        </div>
        {t.day===today&&<button data-testid="btrade-undo" onClick={()=>onBadgeTrade(member.id,t.id,null)} style={{padding:"5px 10px",borderRadius:8,border:`1.5px solid ${C.border}`,background:"none",color:C.text,fontSize:11,fontWeight:700,cursor:"pointer"}}>Undo</button>}
      </div>)}
    </div>}
  </div>;
}

function BadgeDrawerImpl({member, allEarned, acts, logs, allMembers, onBadgeTrade, onClose}){
  const personalBadges = getMemberBadges(member);
  const earnedList     = personalBadges.filter(b=>allEarned.has(b.id));
  const tradedIds      = tradedBadgeIds(logs, member.id);
  const heldList       = earnedList.filter(b=>!tradedIds.has(b.id));
  const tradedCount    = earnedList.length - heldList.length;
  const [bview, setBview] = useState("main");
  const bOpens = badgeTradeOpensOn(logs,member.id);
  const [bshow, setBshow] = useState(null);
  const lockedList     = personalBadges.filter(b=>!allEarned.has(b.id));

  // Level badges — use PP total to determine earned/locked (same as PowerPointsPanel)
  // This ensures Level 1 is always earned (0 PP threshold) and no gaps from levelHistory
  const {total: memberPPTotal, levelHistory} = computePowerPoints(member, logs);
  const earnedLevels = levelsOf(member).filter(l => memberPPTotal >= l.pp)
    .map(l => {
      // Enrich with date from levelHistory if available
      const hist = levelHistory.find(h => h.level === l.level);
      return {...l, date: hist?.date || null};
    });
  const lockedLevelsList = levelsOf(member).filter(l => memberPPTotal < l.pp);

  function levelBadgeTier(lvl){
    if(lvl>=50) return {bg:"#E8F4FD",bd:"#1565C0",tx:"#0D47A1",tier:"Diamond"};
    if(lvl>=30) return {bg:"var(--t-yellow)",bd:"#F9A825",tx:"#E65100",tier:"Gold"};
    if(lvl>=20) return {bg:"var(--bg2)",bd:"#9E9E9E",tx:"#424242",tier:"Silver"};
    if(lvl>=10) return {bg:"#FBF0E6",bd:"#A0522D",tx:"#795548",tier:"Bronze"};
    return {bg:C.bg,bd:C.border,tx:C.muted,tier:"Iron"};
  }

  // Total earned = activity badges + earned level badges
  const totalEarned = earnedList.length + earnedLevels.length;
  // Total possible = activity badges + all 60 levels
  const totalBadges = personalBadges.length + PP_LEVELS.length;

  function getProgress(badge){
    const s = badge.check.toString();
    const streakM  = s.match(/s\.bestStreak>=([\d]+)/);
    const daysM    = s.match(/s\.totalDone>=([\d]+)/);
    const trackM   = s.match(/s\.trackDays>=([\d]+)/);
    const weekM    = s.match(/s\.bestWeek>=([\d]+)/);
    const perfM    = s.match(/s\.bestPerf>=([\d]+)/);
    const volSecM  = s.match(/s\.unit==="sec"&&s\.totalVol>=([\d]+)/);
    const volKmM   = s.match(/s\.unit==="km"&&s\.totalVol>=([\d.]+)/);
    const today = todayStr();
    let curStreak=0,curDays=0,curTrack=0,curWeek=0,curPerf=0,curVolSec=0,curVolKm=0;
    for(const a of acts){
      const al=getActivityLogs(logs,member.id,a.id);
      const entries=Object.entries(al).filter(([d])=>d<=today).sort(([x],[y])=>x.localeCompare(y));
      const sc=streakCount(al); if(sc>curStreak) curStreak=sc;
      const done=entries.filter(([,l])=>l.status!=="skipped"&&l.value>0);
      curDays+=done.length;
      if(entries.length>0){const td=Math.round((new Date(today)-new Date(entries[0][0]))/86400000)+1;if(td>curTrack)curTrack=td;}
      const wm={};
      for(const[ds,l]of entries){
        if(l.status==="skipped"||!l.value) continue;
        const d=new Date(ds+"T00:00:00");const dow=(d.getDay()+6)%7;
        const mon=new Date(d);mon.setDate(d.getDate()-dow);
        const wk=toLocalDateStr(mon);wm[wk]=(wm[wk]||0)+1;
      }
      const wv=Object.values(wm);if(wv.length&&Math.max(...wv)>curWeek)curWeek=Math.max(...wv);
      let bp=0,cp=0;
      for(const[,l]of entries){if(l.status!=="skipped"&&l.value>=a.target){cp++;if(cp>bp)bp=cp;}else cp=0;}
      if(bp>curPerf) curPerf=bp;
      if(a.unit==="sec") for(const[,l]of done) curVolSec+=l.value;
      if(a.unit==="km")  for(const[,l]of done) curVolKm+=l.value;
    }
    if(streakM){
      let best=0;
      for(const a of acts){
        const al=getActivityLogs(logs,member.id,a.id);
        const es=Object.entries(al).filter(([d])=>d<=today).sort(([x],[y])=>x.localeCompare(y));
        let r=0;for(const[,l]of es){if(l.status!=="skipped"&&l.value>0){r++;if(r>best)best=r;}else r=0;}
      }
      return {cur:best,max:parseInt(streakM[1]),label:"day streak"};
    }
    if(daysM)  return {cur:curDays,  max:parseInt(daysM[1]),  label:"days logged"};
    if(trackM) return {cur:curTrack, max:parseInt(trackM[1]), label:"days tracking"};
    if(weekM)  return {cur:curWeek,  max:parseInt(weekM[1]),  label:"days in a week"};
    if(perfM)  return {cur:curPerf,  max:parseInt(perfM[1]),  label:"days at target"};
    if(volSecM){const sec=parseInt(volSecM[1]);return {cur:curVolSec,max:sec,label:`sec (${Math.round(sec/60)}min)`};}
    if(volKmM) {const km=parseFloat(volKmM[1]);return {cur:Math.round(curVolKm*10)/10,max:km,label:"km"};}
    return null;
  }

  const nextUp=lockedList.map(b=>({b,prog:getProgress(b)})).filter(x=>x.prog&&x.prog.cur>0)
    .sort((a,b)=>(b.prog.cur/b.prog.max)-(a.prog.cur/a.prog.max)).slice(0,5);
  const tierOrder={bronze:0,silver:1,gold:2};

  return <>
    <div className="ff-scrim" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:400}}/>
    <div className="ff-drawer" style={{position:"fixed",top:0,right:0,height:"100%",width:"min(480px,92vw)",
      background:C.surface,zIndex:401,boxShadow:"-8px 0 40px rgba(0,0,0,0.15)",
      display:"flex",flexDirection:"column",animation:"slideInRight 0.28s cubic-bezier(0.4,0,0.2,1)"}}>
      <style>{`@keyframes slideInRight{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>
      <div style={{padding:"20px 24px 16px",borderBottom:`1px solid ${C.border}`,flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:28}}><Face m={member}/></span>
            <div>
              <div style={{fontWeight:800,fontSize:18}}>{member.name}</div>
              <div style={{fontSize:12,color:C.muted}}>Achievement progress</div>
            </div>
          </div>
          <button onClick={onClose} style={{background:"none",border:`1px solid ${C.border}`,borderRadius:8,
            padding:"6px 10px",cursor:"pointer",fontSize:18,color:C.muted,lineHeight:1}}>×</button>
        </div>
        <div style={{display:"flex",gap:12}}>
          {[
            {label:"Earned",val:totalEarned,color:C.done},
            {label:"Locked",val:totalBadges-totalEarned,color:C.muted},
            {label:"Total",val:totalBadges,color:C.text},
          ].map(x=><div key={x.label} style={{flex:1,background:C.bg,borderRadius:10,padding:"10px 0",textAlign:"center"}}>
            <div style={{fontWeight:800,fontSize:22,color:x.color}}>{x.val}</div>
            <div style={{fontSize:11,color:C.muted}}>{x.label}</div>
          </div>)}
        </div>
        <div style={{marginTop:12,background:C.border,borderRadius:99,height:6,overflow:"hidden"}}>
          <div style={{height:"100%",width:`${Math.round((totalEarned/totalBadges)*100)}%`,
            background:C.done,borderRadius:99,transition:"width 0.6s"}}/>
        </div>
        <div style={{fontSize:10,color:C.muted,marginTop:4,textAlign:"right"}}>
          {tradedCount>0&&<span data-testid="badges-traded" style={{float:"left"}}>💱 {tradedCount} traded · {heldList.length} achievement badges left</span>}
          {Math.round((totalEarned/totalBadges)*100)}% complete
        </div>
        {onBadgeTrade&&bview==="main"&&<button data-testid="open-btrade" onClick={()=>setBview("trade")} style={{marginTop:10,width:"100%",padding:"10px 0",borderRadius:10,border:"none",cursor:"pointer",
          background:"linear-gradient(135deg,#F9A825,#FF7043)",color:"#2B1A00",fontWeight:900,fontSize:14}}>{bOpens?`🔒 Next badge trade opens ${_niceDay(bOpens)} ${bOpens.slice(0,4)}`:"💱 Trade badges for PP"}</button>}
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"0 24px 24px"}}>
        {bview==="trade"&&<BadgeTradePanel member={member} logs={logs} allMembers={allMembers} heldList={heldList} onBadgeTrade={onBadgeTrade} onBack={()=>setBview("main")} onShow={setBshow}/>}
        {bview==="main"&&<>
        {nextUp.length>0&&<div style={{marginTop:20}}>
          <div style={{fontSize:12,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:12}}>🔜 COMING UP NEXT</div>
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {nextUp.map(({b,prog})=>{
              const tc=TC[b.tier];
              const pct=Math.min(100,Math.round((prog.cur/prog.max)*100));
              return <div key={b.id} style={{background:tc.bg,border:`1.5px solid ${tc.bd}`,borderRadius:12,padding:"12px 14px"}}>
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:8}}>
                  <span style={{fontSize:22}}>{b.e}</span>
                  <div style={{flex:1}}>
                    <div style={{fontWeight:700,fontSize:13,color:tc.tx}}>{b.label}</div>
                    <div style={{fontSize:11,color:tc.tx,opacity:0.7}}>{b.desc}</div>
                  </div>
                  <div style={{fontSize:13,fontWeight:800,color:tc.tx}}>{pct}%</div>
                </div>
                <div style={{background:"rgba(0,0,0,0.08)",borderRadius:99,height:5,overflow:"hidden"}}>
                  <div style={{height:"100%",width:`${pct}%`,background:tc.bd,borderRadius:99,transition:"width 0.5s"}}/>
                </div>
                <div style={{fontSize:10,color:tc.tx,opacity:0.6,marginTop:4}}>
                  {prog.cur} / {prog.max} {prog.label}
                </div>
              </div>;
            })}
          </div>
        </div>}
        {(earnedList.length>0||earnedLevels.length>0)&&<div style={{marginTop:24}}>
          <div style={{fontSize:12,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:12}}>🏆 EARNED ({totalEarned})</div>
          {/* All earned badges in one unified 2-col grid — activity badges first, then level badges */}
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
            {[...earnedList].sort((a,b)=>(tradedIds.has(a.id)-tradedIds.has(b.id))||(tierOrder[b.tier]-tierOrder[a.tier])).map(b=>{
              const tc=TC[b.tier]; const tr=tradedIds.has(b.id);
              return <div key={b.id} data-testid={tr?"badge-traded":"badge-held"} style={{background:tc.bg,border:`1.5px solid ${tc.bd}`,borderRadius:12,padding:"12px 14px",
                display:"flex",alignItems:"center",gap:10,position:"relative",...(tr?{opacity:0.5,filter:"grayscale(0.85)"}:{})}}>
                {tr&&<span style={{position:"absolute",top:6,right:6,fontSize:9,fontWeight:900,letterSpacing:0.5,color:"#fff",background:"#E65100",borderRadius:6,padding:"2px 6px",transform:"rotate(4deg)"}}>💱 TRADED</span>}
                <span style={{fontSize:24,flexShrink:0}}>{b.e}</span>
                <div style={{minWidth:0}}>
                  <div style={{fontSize:11,fontWeight:700,color:tc.tx,textTransform:"uppercase",letterSpacing:0.3,opacity:0.6}}>{b.tier}</div>
                  <div style={{fontSize:13,fontWeight:700,color:tc.tx,lineHeight:1.3}}>{b.label}</div>
                  <div style={{fontSize:10,color:tc.tx,opacity:0.6,marginTop:1,lineHeight:1.3}}>{b.desc}</div>
                </div>
              </div>;
            })}
            {earnedLevels.map(lv=>{
              const t=levelBadgeTier(lv.level);
              const dateLabel=new Date(lv.date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"});
              return <div key={`lvl-${lv.level}`} style={{background:t.bg,border:`1.5px solid ${t.bd}`,borderRadius:12,padding:"12px 14px",
                display:"flex",alignItems:"center",gap:10}}>
                <span style={{fontSize:24,flexShrink:0}}>{lv.icon}</span>
                <div style={{minWidth:0}}>
                  <div style={{fontSize:11,fontWeight:700,color:t.tx,textTransform:"uppercase",letterSpacing:0.3,opacity:0.6}}>{t.tier} · Lv {lv.level}</div>
                  <div style={{fontSize:13,fontWeight:700,color:t.tx,lineHeight:1.3}}>{lv.title}</div>
                  <div style={{fontSize:10,color:t.tx,opacity:0.6,marginTop:1,lineHeight:1.3}}>{dateLabel}</div>
                </div>
              </div>;
            })}
          </div>
        </div>}
        {(()=>{
          // Locked levels = all PP_LEVELS not yet reached
          const totalLocked = lockedList.length + lockedLevelsList.length;
          if(totalLocked===0) return null;
          return <div style={{marginTop:24}}>
            <div style={{fontSize:12,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:12}}>🔒 LOCKED ({totalLocked})</div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:8}}>
              {lockedList.map(b=><div key={b.id} style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:12,padding:"12px 14px",
                display:"flex",alignItems:"center",gap:10,opacity:0.5,filter:"grayscale(1)"}}>
                <span style={{fontSize:24,flexShrink:0}}>{b.e}</span>
                <div style={{minWidth:0}}>
                  <div style={{fontSize:11,fontWeight:700,color:C.muted,textTransform:"uppercase",letterSpacing:0.3}}>{b.tier}</div>
                  <div style={{fontSize:13,fontWeight:700,color:C.muted,lineHeight:1.3}}>{b.label}</div>
                  <div style={{fontSize:10,color:C.muted,marginTop:1,lineHeight:1.3}}>{b.desc}</div>
                </div>
              </div>)}
              {lockedLevelsList.map(lv=>{
                const t=levelBadgeTier(lv.level);
                return <div key={`locked-lvl-${lv.level}`} style={{background:C.bg,border:`1px solid ${C.border}`,borderRadius:12,padding:"12px 14px",
                  display:"flex",alignItems:"center",gap:10,opacity:0.4,filter:"grayscale(1)"}}>
                  <span style={{fontSize:24,flexShrink:0}}>{lv.icon}</span>
                  <div style={{minWidth:0}}>
                    <div style={{fontSize:11,fontWeight:700,color:C.muted,textTransform:"uppercase",letterSpacing:0.3}}>{t.tier} · Lv {lv.level}</div>
                    <div style={{fontSize:13,fontWeight:700,color:C.muted,lineHeight:1.3}}>{lv.title}</div>
                    <div style={{fontSize:10,color:C.muted,marginTop:1}}>{lv.pp.toLocaleString()} PP to unlock</div>
                  </div>
                </div>;
              })}
            </div>
          </div>;
        })()}
        </>}
      </div>
    </div>
    {bshow&&<GemTradeShow {...bshow} member={member} onDone={()=>setBshow(null)}/>}
  </>;
}


// ── Power Points Drawer ──────────────────────────────────────────────────────
// ── Power Points Panel (in-flow, tabbed — sits beside the card via flexbox, never fixed/floating) ──
// ── Level display helpers (display only — never write data or affect scoring) ──
const BadgeDrawer=withSlide(BadgeDrawerImpl);
function levelTierName(lvl){
  if(lvl>=50) return "Diamond";
  if(lvl>=30) return "Gold";
  if(lvl>=20) return "Silver";
  if(lvl>=10) return "Bronze";
  return "Starter";
}
function fmtPPShort(n){
  if(n>=1000000) return (n/1000000).toFixed(3).replace(/\.?0+$/,"")+"M";
  if(n>=1000) return (Math.round(n/100)/10).toString().replace(/\.0$/,"")+"k";
  return String(n);
}
function levelPosition(total){
  // 0..1 position on the Lv 1 → Lv max track, including progress towards the next level
  const cur=getLevel(total), nxt=getNextLevel(total);
  const frac = nxt ? Math.max(0,Math.min(1,(total-cur.pp)/(nxt.pp-cur.pp))) : 0;
  const maxLv = PP_LEVELS[PP_LEVELS.length-1].level;
  return Math.min(1, ((cur.level-1)+frac)/(maxLv-1));
}

function LevelPathStrip({total, color, onOpen, member}){
  const cur = getLevel(total, member);
  const idx = PP_LEVELS.findIndex(l=>l.level===cur.level);
  const SHOW = 8; // up to 8 levels; the ones that don't fit the row's width are hidden (they wrap onto a clipped 2nd line)
  const start = Math.max(0, Math.min(idx, PP_LEVELS.length-SHOW));
  const path = levelsOf(member).slice(start, start+SHOW);
  return <div data-testid="lvpath" onClick={onOpen} title="See all levels" style={{
      display:"flex",alignItems:"center",gap:8,whiteSpace:"nowrap",
      background:C.surface,border:`1px solid ${C.border}`,borderRadius:12,padding:"8px 10px",
      marginBottom:12,cursor:"pointer"}}>
    <span style={{fontSize:10,fontWeight:700,color:C.muted,letterSpacing:0.5,flexShrink:0}}>🪜 PATH</span>
    <div style={{flex:1,minWidth:0,display:"flex",flexWrap:"wrap",alignItems:"center",columnGap:6,rowGap:20,height:28,overflow:"hidden"}}>
    {path.map((l,i)=>{
      const isCur = l.level===cur.level, done = total>=l.pp && !isCur, isNext = l.level===cur.level+1;
      return <span key={l.level} data-testid="lvpath-item" style={{display:"inline-flex",alignItems:"center",gap:4,flexShrink:0,height:28}}>
        {i>0&&<span style={{color:C.muted,fontSize:10}}>→</span>}
        <span title={`Level ${l.level}: ${l.title}`} style={{display:"inline-flex",alignItems:"center",gap:4,padding:"3px 8px",borderRadius:99,
          background:isCur?"#1a1a2e":"transparent",
          border:`1px solid ${isCur?"#FFD700":isNext?(color||C.border):C.border}`,
          opacity:isCur||isNext||done?1:0.55}}>
          <span style={{fontSize:12}}>{l.icon}</span>
          <span style={{fontSize:11,fontWeight:isCur?800:600,color:isCur?"#FFD700":C.text}}>{l.title}</span>
          {(isCur||isNext)&&<span style={{fontSize:10,color:isCur?"rgba(255,255,255,0.5)":C.muted}}>
            {isCur?`Lv ${l.level}`:`${fmtPPShort(l.pp-total)} to go`}
          </span>}
          {!isCur&&!isNext&&<span style={{fontSize:9,color:C.muted}}>{l.level}</span>}
        </span>
      </span>;
    })}
    </div>
    <span style={{fontSize:11,color:C.muted,flexShrink:0,paddingLeft:2}}>›</span>
  </div>;
}

// Theme picker + rename-all bar shown above the level list
function LevelNameBar({member, onPatchMember}){
  const theme = LEVEL_THEMES[member.levelTheme] ? member.levelTheme : "classic";
  const custom = Object.values(member.levelNames||{}).filter(v=>typeof v==="string"&&v.trim()).length;
  const customIcons = Object.values(member.levelIcons||{}).filter(v=>typeof v==="string"&&v.trim()).length;
  const [confirm, setConfirm] = useState(null); // "all" | "icons" | "reset" | "resetIcons"
  useEffect(()=>{ if(!confirm) return; const t=setTimeout(()=>setConfirm(null),4000); return ()=>clearTimeout(t); },[confirm]);
  const renameAll = ()=>{
    // placeholders stand in for not-yet-named levels so the original titles don't block the theme's names
    const ph={}; for(const l of PP_LEVELS) ph[l.level]="\u0000"+l.level;
    const names={}, shown=[]; let tmp={...member, levelNames:ph};
    for(const l of PP_LEVELS){
      const n = suggestLevelName(tmp, l.level, theme, Object.values(names), shown) || l.title;
      names[l.level]=n; shown.push(n); tmp={...tmp, levelNames:{...ph,...names}};
    }
    onPatchMember(member.id,{levelNames:names, levelSeen:addSeen(member.levelSeen, shown)});
    setConfirm(null);
  };
  const reiconAll = ()=>{
    const ph={}; for(const l of PP_LEVELS) ph[l.level]="\u0000"+l.level;
    const icons={}, shown=[]; let tmp={...member, levelIcons:ph};
    for(const l of PP_LEVELS){
      const n = suggestLevelIcon(tmp, l.level, theme, Object.values(icons), shown) || l.icon;
      icons[l.level]=n; shown.push(n); tmp={...tmp, levelIcons:{...ph,...icons}};
    }
    onPatchMember(member.id,{levelIcons:icons, iconSeen:addSeen(member.iconSeen, shown)});
    setConfirm(null);
  };
  const two = (key, fn) => ()=>{ if(confirm===key) fn(); else setConfirm(key); };
  const chip = on => ({padding:"5px 10px",borderRadius:99,border:`1.5px solid ${on?"#F9A825":C.border}`,background:on?"var(--t-yellow)":C.surface,
    color:on?"var(--ink-orange)":C.text,fontWeight:on?800:600,fontSize:12,cursor:"pointer",whiteSpace:"nowrap"});
  return <div data-testid="lvname-bar" style={{padding:"10px 12px 8px",borderBottom:`1px solid ${C.border}`,flexShrink:0}}>
    <div style={{fontSize:10,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:6}}>NAME & ICON THEME · {member.name.toUpperCase()}'S LEVELS</div>
    <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
      {LEVEL_THEME_IDS.map(id=><button key={id} data-testid={"lvtheme-"+id} onClick={()=>onPatchMember(member.id,{levelTheme:id})} style={chip(id===theme)}>{LEVEL_THEMES[id].icon} {LEVEL_THEMES[id].label}</button>)}
    </div>
    <div style={{display:"flex",gap:6,marginTop:8,alignItems:"center",flexWrap:"wrap"}}>
      <button data-testid="lvname-all" onClick={()=>confirm==="all"?renameAll():setConfirm("all")} style={{padding:"6px 12px",borderRadius:8,border:"none",cursor:"pointer",fontWeight:800,fontSize:12,
        background:confirm==="all"?"#E65100":"linear-gradient(135deg,#F9A825,#FF7043)",color:confirm==="all"?"#fff":"#2B1A00"}}>
        {confirm==="all"?`Tap again to rename all ${PP_LEVELS.length}`:`🎲 Rename all (${LEVEL_THEMES[theme].label})`}</button>
      <button data-testid="lvicon-all" onClick={two("icons",reiconAll)} style={{padding:"6px 12px",borderRadius:8,border:"none",cursor:"pointer",fontWeight:800,fontSize:12,
        background:confirm==="icons"?"#6A1B9A":"linear-gradient(135deg,#AB47BC,#5C6BC0)",color:"#fff"}}>
        {confirm==="icons"?`Tap again for ${PP_LEVELS.length} new icons`:`🎨 New icons for all`}</button>
    </div>
    <div style={{display:"flex",gap:6,marginTop:6,alignItems:"center",flexWrap:"wrap"}}>
      {custom>0&&<button data-testid="lvname-reset" onClick={two("reset",()=>{ onPatchMember(member.id,{levelNames:{}}); setConfirm(null); })} style={{padding:"5px 10px",borderRadius:8,border:`1.5px solid ${confirm==="reset"?"#C62828":C.border}`,background:C.surface,color:confirm==="reset"?"#C62828":C.muted,fontWeight:700,fontSize:11,cursor:"pointer"}}>
        {confirm==="reset"?"Tap again to restore names":"↺ Original names"}</button>}
      {customIcons>0&&<button data-testid="lvicon-reset" onClick={two("resetIcons",()=>{ onPatchMember(member.id,{levelIcons:{}}); setConfirm(null); })} style={{padding:"5px 10px",borderRadius:8,border:`1.5px solid ${confirm==="resetIcons"?"#C62828":C.border}`,background:C.surface,color:confirm==="resetIcons"?"#C62828":C.muted,fontWeight:700,fontSize:11,cursor:"pointer"}}>
        {confirm==="resetIcons"?"Tap again to restore icons":"↺ Original icons"}</button>}
      <span style={{fontSize:11,color:C.muted,marginLeft:"auto"}}>{custom||customIcons?[custom&&`${custom} renamed`,customIcons&&`${customIcons} new icons`,"✏️ name · 🎨 icon"].filter(Boolean).join(" · "):"✏️ renames a level · 🎨 changes its icon"}</span>
    </div>
  </div>;
}

// Inline editor for one level's name: 🎲 suggests, type your own, ✓ keeps, ↺ restores the original
function LevelNameEditor({member, l: shownLevel, onPatchMember, onDone}){
  const l = PP_LEVELS[shownLevel.level-1]; // the original (unrenamed) level
  const theme = LEVEL_THEMES[member.levelTheme] ? member.levelTheme : "classic";
  const [val, setVal] = useState(()=>levelTitleFor(member,l));
  const [shown, setShown] = useState([]);
  const roll = ()=>{
    const n = suggestLevelName(member, l.level, theme, [], shown);
    if(n){ setVal(n); setShown(x=>[...x,n]); }
  };
  useEffect(()=>{ roll(); },[]);
  const clean = String(val||"").replace(/\s+/g," ").trim().slice(0,LEVEL_NAME_MAX);
  const norm = x=>String(x||"").trim().toLowerCase();
  const clash = clean && PP_LEVELS.some(o=>o.level!==l.level && norm(levelTitleFor(member,o))===norm(clean));
  const save = ()=>{
    if(!clean||clash) return;
    const names = {...(member.levelNames||{})};
    if(clean===l.title) delete names[l.level]; else names[l.level]=clean;
    onPatchMember(member.id,{levelNames:names, levelSeen:addSeen(member.levelSeen, shown)});
    onDone();
  };
  const restore = ()=>{ const names={...(member.levelNames||{})}; delete names[l.level]; onPatchMember(member.id,{levelNames:names, levelSeen:addSeen(member.levelSeen, shown)}); onDone(); };
  const btn = {height:30,minWidth:30,borderRadius:8,border:`1.5px solid ${C.border}`,background:C.surface,color:C.text,fontSize:14,fontWeight:800,cursor:"pointer",padding:"0 8px"};
  return <div data-testid="lvname-editor" onClick={e=>e.stopPropagation()} style={{marginTop:6,marginLeft:30,display:"flex",flexDirection:"column",gap:6}}>
    <div style={{display:"flex",gap:6,alignItems:"center"}}>
      <input data-testid="lvname-input" value={val} maxLength={LEVEL_NAME_MAX} onChange={e=>setVal(e.target.value)} onKeyDown={e=>{ if(e.key==="Enter") save(); if(e.key==="Escape") onDone(); }}
        style={{flex:1,minWidth:0,height:30,borderRadius:8,border:`1.5px solid ${clash?"#C62828":"#F9A825"}`,padding:"0 10px",fontSize:13,fontWeight:700,background:C.bg,color:C.text}}/>
      <button data-testid="lvname-roll" title="New name" onClick={roll} style={btn}>🎲</button>
      <button data-testid="lvname-save" title="Keep" disabled={!clean||clash} onClick={save} style={{...btn,background:"#2E7D32",borderColor:"#2E7D32",color:"#fff",opacity:!clean||clash?0.4:1}}>✓</button>
      <button title="Cancel" onClick={onDone} style={btn}>✕</button>
    </div>
    <div style={{display:"flex",gap:8,alignItems:"center",fontSize:11,color:clash?"#C62828":C.muted}}>
      {clash?<span>Another level already uses this name</span>:<span>{LEVEL_THEMES[theme].icon} {LEVEL_THEMES[theme].label} theme · original: {l.title}</span>}
      {levelTitleFor(member,l)!==l.title&&<button data-testid="lvname-restore" onClick={restore} style={{marginLeft:"auto",background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:11,fontWeight:700,textDecoration:"underline"}}>↺ Use original</button>}
    </div>
  </div>;
}

// Inline editor for one level's icon: 🎲 suggests, tap one from the grid or paste any emoji, ✓ keeps
function LevelIconEditor({member, l: shownLevel, onPatchMember, onDone}){
  const l = PP_LEVELS[shownLevel.level-1];
  const theme = LEVEL_THEMES[member.levelTheme] ? member.levelTheme : "classic";
  const [val, setVal] = useState(()=>levelIconFor(member,l));
  const [typed, setTyped] = useState("");
  const [shown, setShown] = useState([]);
  const roll = ()=>{ const n=suggestLevelIcon(member, l.level, theme, [], shown); if(n){ setVal(n); setShown(x=>[...x,n]); } };
  useEffect(()=>{ roll(); },[]);
  const usedBy = ic => PP_LEVELS.find(o=>o.level!==l.level && levelIconFor(member,o)===ic);
  const clashL = val && val!==l.icon ? usedBy(val) : null;
  const grid = useMemo(()=>{
    const pools=LEVEL_ICON_POOLS[theme]||LEVEL_ICON_POOLS.classic, t=levelNameTier(l.level);
    const out=[]; for(const ic of [...pools[t], ...(pools[t+1]||[]), ...(pools[t-1]||[])]) if(!out.includes(ic) && !usedBy(ic)) out.push(ic);
    return out.slice(0,30);
  },[theme, member.levelIcons]);
  const save = ()=>{
    if(!val||clashL) return;
    const icons={...(member.levelIcons||{})};
    if(val===l.icon) delete icons[l.level]; else icons[l.level]=val;
    onPatchMember(member.id,{levelIcons:icons, iconSeen:addSeen(member.iconSeen, shown)}); onDone();
  };
  const restore = ()=>{ const icons={...(member.levelIcons||{})}; delete icons[l.level]; onPatchMember(member.id,{levelIcons:icons, iconSeen:addSeen(member.iconSeen, shown)}); onDone(); };
  const btn = {height:30,minWidth:30,borderRadius:8,border:`1.5px solid ${C.border}`,background:C.surface,color:C.text,fontSize:14,fontWeight:800,cursor:"pointer",padding:"0 8px"};
  return <div data-testid="lvicon-editor" onClick={e=>e.stopPropagation()} style={{marginTop:6,marginLeft:30,display:"flex",flexDirection:"column",gap:6}}>
    <div style={{display:"flex",gap:6,alignItems:"center"}}>
      <div data-testid="lvicon-preview" style={{minWidth:48,height:36,borderRadius:10,border:`1.5px solid ${clashL?"#C62828":"#AB47BC"}`,display:"flex",alignItems:"center",justifyContent:"center",fontSize:22,background:C.bg,padding:"0 6px"}}>{val}</div>
      <button data-testid="lvicon-roll" title="New icon" onClick={roll} style={btn}>🎲</button>
      <input data-testid="lvicon-input" value={typed} placeholder="or paste an emoji" onChange={e=>{ setTyped(e.target.value); const c=cleanEmoji(e.target.value); if(c) setVal(c); }}
        style={{flex:1,minWidth:0,height:30,borderRadius:8,border:`1.5px solid ${C.border}`,padding:"0 8px",fontSize:13,background:C.bg,color:C.text}}/>
      <button data-testid="lvicon-save" title="Keep" disabled={!val||!!clashL} onClick={save} style={{...btn,background:"#2E7D32",borderColor:"#2E7D32",color:"#fff",opacity:!val||clashL?0.4:1}}>✓</button>
      <button title="Cancel" onClick={onDone} style={btn}>✕</button>
    </div>
    <div data-testid="lvicon-grid" style={{display:"flex",flexWrap:"wrap",gap:4}}>
      {grid.map(ic=><button key={ic} onClick={()=>{ setVal(ic); setShown(x=>x.includes(ic)?x:[...x,ic]); }} style={{minWidth:34,height:32,borderRadius:8,border:`1.5px solid ${ic===val?"#AB47BC":C.border}`,background:ic===val?"var(--t-purple, rgba(171,71,188,.12))":C.surface,fontSize:16,cursor:"pointer",padding:"0 4px"}}>{ic}</button>)}
    </div>
    <div style={{display:"flex",gap:8,alignItems:"center",fontSize:11,color:clashL?"#C62828":C.muted}}>
      {clashL?<span>Level {clashL.level} already uses this icon</span>:<span>{LEVEL_THEMES[theme].icon} {LEVEL_THEMES[theme].label} icons · original: {l.icon}</span>}
      {levelIconFor(member,l)!==l.icon&&<button data-testid="lvicon-restore" onClick={restore} style={{marginLeft:"auto",background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:11,fontWeight:700,textDecoration:"underline"}}>↺ Use original</button>}
    </div>
  </div>;
}

function LevelsList({total, level, nextLevel, completeLevelDates, member, onPatchMember}){
  const [editing, setEditing] = useState(null); // {level, kind:"name"|"icon"}
  const groups = [];
  for(const l of levelsOf(member)){
    const g = l.level<10 ? 0 : Math.min(9, Math.floor(l.level/10));
    if(!groups[g]) groups[g] = {key:g, levels:[]};
    groups[g].levels.push(l);
  }
  const list = groups.filter(Boolean);
  const curGroup = list.find(g=>g.levels.some(l=>l.level===level.level))?.key;
  const [open, setOpen] = useState(()=>new Set([curGroup]));
  const boxRef = useRef(null), curRef = useRef(null);
  useEffect(()=>{
    const box=boxRef.current, row=curRef.current;
    if(box&&row) box.scrollTop = Math.max(0, row.offsetTop - box.clientHeight/2 + row.offsetHeight/2);
  }, []);
  const toggle = k => setOpen(prev=>{ const n=new Set(prev); n.has(k)?n.delete(k):n.add(k); return n; });
  const allOpen = open.size===list.length;
  const nextPct = nextLevel ? Math.round(((total-level.pp)/(nextLevel.pp-level.pp))*100) : 100;

  return <div ref={boxRef} style={{flex:1,overflowY:"auto",padding:"8px 12px 16px",position:"relative"}}>
    <div style={{display:"flex",justifyContent:"flex-end",marginBottom:6}}>
      <button onClick={()=>setOpen(allOpen?new Set([curGroup]):new Set(list.map(g=>g.key)))}
        style={{background:"none",border:`1px solid ${C.border}`,borderRadius:7,padding:"3px 9px",cursor:"pointer",fontSize:11,color:C.muted}}>
        {allOpen?"Collapse others":"Expand all"}</button>
    </div>
    {list.map(g=>{
      const first=g.levels[0].level, last=g.levels[g.levels.length-1].level;
      const earned=g.levels.filter(l=>total>=l.pp).length;
      const isOpen=open.has(g.key), isCurG=g.key===curGroup;
      return <div key={g.key} style={{marginBottom:6}}>
        <div onClick={()=>toggle(g.key)} style={{display:"flex",alignItems:"center",gap:8,padding:"7px 10px",borderRadius:8,cursor:"pointer",
          background:isCurG?"var(--t-yellow)":C.bg,border:`1px solid ${isCurG?"#F9A825":C.border}`}}>
          <span style={{fontSize:11,color:C.muted,width:10}}>{isOpen?"▾":"▸"}</span>
          <span style={{flex:1,fontSize:12,fontWeight:700,color:C.text}}>Lv {first}–{last} <span style={{fontWeight:500,color:C.muted}}>· {levelTierName(first)}</span></span>
          <span style={{fontSize:11,fontWeight:700,color:earned===g.levels.length?"#2E7D32":C.muted}}>
            {earned===g.levels.length?"✓ ":""}{earned}/{g.levels.length}</span>
        </div>
        {isOpen&&<div style={{paddingTop:4}}>
          {g.levels.map(l=>{
            const isCur = l.level===level.level, isEarned = total>=l.pp, isNext = nextLevel&&l.level===nextLevel.level;
            const dateStr = completeLevelDates[l.level];
            const dateLabel = dateStr ? new Date(dateStr+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"}) : null;
            const isEd = !!editing && editing.level===l.level;
            return <div key={l.level} data-testid={"lvrow-"+l.level} ref={isCur?curRef:null} style={{padding:"7px 10px",
              background:isCur?"#1a1a2e":"transparent",borderRadius:8,marginBottom:3,
              opacity:isEarned||isNext||isEd?1:0.35,
              border:`1px solid ${isCur?"#FFD700":isNext?"#F9A825":"transparent"}`}}>
              <div style={{display:"flex",alignItems:"center",gap:8}}>
                <span style={{fontSize:10,fontWeight:700,color:isCur?"#FFD700":C.muted,minWidth:22,textAlign:"right"}}>{l.level}</span>
                {onPatchMember&&member
                  ? <button data-testid={"lviconbtn-"+l.level} title="Change this level's icon" onClick={()=>setEditing({level:l.level,kind:"icon"})} style={{fontSize:14,minWidth:22,background:"none",border:"none",padding:0,cursor:"pointer",lineHeight:1.2}}>{l.icon}</button>
                  : <span style={{fontSize:14,minWidth:22}}>{l.icon}</span>}
                <span style={{flex:1,fontSize:12,fontWeight:isCur||isNext?700:500,color:isCur?"#FFD700":C.text}}>
                  {l.title}
                  {l.origTitle&&<span title={"Originally "+l.origTitle} style={{marginLeft:5,fontSize:9,color:isCur?"rgba(255,255,255,0.45)":C.muted}}>({l.origTitle})</span>}
                  {isCur&&<span style={{marginLeft:6,fontSize:9,fontWeight:800,color:"#1a1a2e",background:"#FFD700",borderRadius:99,padding:"1px 6px"}}>YOU</span>}
                  {isNext&&<span style={{marginLeft:6,fontSize:9,fontWeight:800,color:"var(--ink-orange)",background:"var(--t-orange)",borderRadius:99,padding:"1px 6px"}}>NEXT</span>}
                </span>
                <span style={{fontSize:9,color:isCur?"rgba(255,255,255,0.4)":C.muted,textAlign:"right"}}>
                  {l.pp.toLocaleString()} PP
                  {isEarned&&dateLabel&&<span style={{display:"block"}}>{dateLabel}</span>}
                </span>
                {onPatchMember&&member&&!isEd&&<button data-testid={"lviconedit-"+l.level} title="Change this level's icon" aria-label="Change icon" onClick={()=>setEditing({level:l.level,kind:"icon"})} style={{background:"none",border:"none",cursor:"pointer",fontSize:12,padding:"2px 4px",opacity:0.75}}>🎨</button>}
                {onPatchMember&&member&&!isEd&&<button data-testid={"lvedit-"+l.level} title="Rename this level" aria-label="Rename" onClick={()=>setEditing({level:l.level,kind:"name"})} style={{background:"none",border:"none",cursor:"pointer",fontSize:12,padding:"2px 4px",opacity:0.75}}>✏️</button>}
              </div>
              {isEd&&editing.kind==="name"&&<LevelNameEditor member={member} l={l} onPatchMember={onPatchMember} onDone={()=>setEditing(null)}/>}
              {isEd&&editing.kind==="icon"&&<LevelIconEditor member={member} l={l} onPatchMember={onPatchMember} onDone={()=>setEditing(null)}/>}
              {isNext&&<div style={{marginTop:6,marginLeft:30}}>
                <div style={{background:C.bg,borderRadius:99,height:5,overflow:"hidden",border:`1px solid ${C.border}`}}>
                  <div style={{height:"100%",width:`${nextPct}%`,background:"linear-gradient(90deg,#FFD700,#FFA500)"}}/>
                </div>
                <div style={{fontSize:10,color:"var(--ink-orange)",fontWeight:600,marginTop:3}}>{(l.pp-total).toLocaleString()} PP to go · {nextPct}%</div>
              </div>}
            </div>;
          })}
        </div>}
      </div>;
    })}
  </div>;
}

function FamilyLevelLadder({members, logs}){
  if(!members||members.length===0) return null;
  const maxLv = PP_LEVELS[PP_LEVELS.length-1].level;
  const rows = members.map(m=>{
    const total = computePowerPoints(m, logs).total;
    return {m, total, lv:getLevel(total, m), next:getNextLevel(total, m), pos:levelPosition(total)};
  }).sort((a,b)=>b.total-a.total);
  const leader = rows[0];
  const ticks = [1,25,50,75,maxLv];
  return <div style={{background:C.surface,border:`1.5px solid ${C.border}`,borderRadius:16,padding:"14px 20px",boxShadow:"0 2px 12px rgba(0,0,0,0.05)"}}>
    <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",marginBottom:12,gap:8,flexWrap:"wrap"}}>
      <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5}}>🪜 LEVEL LADDER</div>
      <div style={{fontSize:11,color:C.muted}}>Lv 1 → Lv {maxLv}</div>
    </div>
    <div style={{display:"flex",flexDirection:"column",gap:14}}>
      {rows.map((r,i)=>(
        <div key={r.m.id}>
          <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:8,marginBottom:6,flexWrap:"wrap"}}>
            <div style={{display:"flex",alignItems:"center",gap:6,minWidth:0}}>
              <span style={{fontSize:15}}><Face m={r.m}/></span>
              <span style={{fontSize:12,fontWeight:700,color:C.text}}>{r.m.name}</span>
              <span style={{fontSize:12,fontWeight:800,color:C.text,marginLeft:4}}>Lv {r.lv.level}</span>
              <span style={{fontSize:12,fontWeight:600,color:C.muted}}>· {r.lv.title}</span>
            </div>
            <div style={{fontSize:10,color:C.muted}}>
              {i===0 ? (r.next?`${fmtPPShort(r.next.pp-r.total)} to Lv ${r.next.level}`:"Max level")
                     : (leader.lv.level===r.lv.level ? `Same level as ${leader.m.name}` : `${leader.lv.level-r.lv.level} level${leader.lv.level-r.lv.level===1?"":"s"} behind ${leader.m.name}`)}
            </div>
          </div>
          <div style={{position:"relative",height:12,margin:"0 12px",background:C.bg,border:`1px solid ${C.border}`,borderRadius:99}}>
            <div style={{position:"absolute",left:0,top:0,bottom:0,width:`${r.pos*100}%`,background:r.m.color||"#FFD700",borderRadius:99,opacity:0.85}}/>
            <div title={`${r.lv.title} · Level ${r.lv.level}`} style={{position:"absolute",top:"50%",left:`${r.pos*100}%`,transform:"translate(-50%,-50%)",
              width:24,height:24,borderRadius:"50%",background:C.surface,border:`2px solid ${r.m.color||"#FFD700"}`,
              display:"flex",alignItems:"center",justifyContent:"center",fontSize:12,boxShadow:"0 1px 4px rgba(0,0,0,0.15)"}}>{r.lv.icon}</div>
          </div>
        </div>
      ))}
      <div style={{position:"relative",height:12,margin:"-4px 12px 0"}}>
        {ticks.map(t=>(
          <span key={t} style={{position:"absolute",left:`${((t-1)/(maxLv-1))*100}%`,transform:t===1?"none":t===maxLv?"translateX(-100%)":"translateX(-50%)",
            fontSize:9,color:C.muted}}>{t}</span>
        ))}
      </div>
    </div>
  </div>;
}

function PowerPointsPanel({member, logs, onClose, onPatchMember, view="main", viewNonce=0}){
  const {total, breakdown, weekPP, levelHistory, dailyEarned, dailyTags, dailyBreakdown} = computePowerPoints(member, logs);
  const projection = projectNextLevel(member, logs);
  const level = getLevel(total, member);
  const nextLevel = getNextLevel(total, member);
  const pct = nextLevel ? Math.round(((total - level.pp) / (nextLevel.pp - level.pp)) * 100) : 100;
  const [tab, setTab] = useState("overview"); // overview | history | info
  const [showLevels, setShowLevels] = useState(view==="levels");
  useEffect(()=>{ setShowLevels(view==="levels"); }, [viewNonce]); // re-open on the requested view each time the card asks
  const panelRef = useRef(null);
  useEffect(()=>{ // on narrow screens the drawer sits below the card — bring it into view when opened
    try{ if(window.innerWidth<900 && panelRef.current) panelRef.current.scrollIntoView({behavior:"smooth",block:"start"}); }catch{}
  }, [viewNonce]);
  const [expandedDay, setExpandedDay] = useState(null);

  // Build complete level crossing dates — fill gaps via cumulative daily sum
  const completeLevelDates = {};
  for(const h of levelHistory) completeLevelDates[h.level] = h.date;

  // Build a merged daily PP map that includes egg bonuses per day
  const eggLogsForDates = getEggLogs(logs, member.id);
  const allDailyPP = {...dailyEarned};
  for(const [d, count] of Object.entries(eggLogsForDates)){
    allDailyPP[d] = (allDailyPP[d]||0) + eggPPFor(member.id, d, count);
  }
  const sortedDailyDates = Object.keys(allDailyPP).sort();
  let running = 100;
  for(const d of sortedDailyDates){
    running += (allDailyPP[d]||0);
    for(const l of PP_LEVELS){
      if(!completeLevelDates[l.level] && running>=l.pp) completeLevelDates[l.level] = d;
    }
  }


  const earnedLevels = levelsOf(member).filter(l => total >= l.pp);
  const lockedLevels = levelsOf(member).filter(l => total < l.pp);

  const TAG_INFO = {
    pb:{icon:"🌟",label:"PB"}, above:{icon:"💪",label:"Above"}, at:{icon:"✅",label:"At target"},
    below:{icon:"📉",label:"Below"}, shielded:{icon:"🛡️",label:"Shielded"}, skipped:{icon:"❌",label:"Skipped"},
    mystery:{icon:"🎁",label:"Mystery"}, egg:{icon:"🥚",label:"Egg"},
    gk:{icon:"🧠",label:"GK Quiz"}, gkWeekend:{icon:"🏆",label:"Weekly Review"},
    bravery:{icon:"🦁",label:"Bravery"}, gemTrade:{icon:"💱",label:"Trade"}, extraSession:{icon:"➕",label:"Extra Session"}, distance:{icon:"🏃",label:"Distance Bonus"},
  };

  return <div ref={panelRef} style={{background:C.surface,border:`1.5px solid ${C.border}`,borderRadius:16,
    boxShadow:"0 4px 20px rgba(0,0,0,0.08)",overflow:"hidden",display:"flex",flexDirection:"column",
    maxHeight:"calc(100vh - 40px)",position:"sticky",top:20}}>

    {/* Header */}
    <div style={{padding:"16px 18px",background:"var(--fx-grad,linear-gradient(135deg,#1a1a2e,#16213e))",flexShrink:0}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
        <div style={{display:"flex",alignItems:"center",gap:8}}>
          <span style={{fontSize:20}}><Face m={member}/></span>
          <span style={{fontWeight:700,fontSize:14,color:"#fff"}}>{member.name}</span>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:6}}>
            <button onClick={()=>setShowLevels(true)} style={{background:"none",border:"1px solid rgba(255,255,255,0.2)",borderRadius:7,
              padding:"4px 8px",cursor:"pointer",fontSize:11,fontWeight:600,color:"rgba(255,255,255,0.6)"}}>📖 Levels</button>
            <button onClick={onClose} style={{background:"none",border:"1px solid rgba(255,255,255,0.2)",borderRadius:7,
              padding:"4px 8px",cursor:"pointer",fontSize:15,color:"rgba(255,255,255,0.6)"}}>×</button>
          </div>
      </div>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
        <div>
          <div style={{fontSize:26,fontWeight:900,color:"#FFD700",lineHeight:1}}>{total.toLocaleString()}</div>
          {weekPP>0&&<div style={{fontSize:10,color:"rgba(255,255,255,0.4)",marginTop:2}}>+{weekPP.toLocaleString()} this week</div>}
        </div>
        <div style={{textAlign:"right"}}>
          <div style={{fontSize:22}}>{level.icon}</div>
          <div style={{fontSize:12,fontWeight:700,color:"#FFD700"}}>{level.title}</div>
        </div>
      </div>
      {nextLevel && <>
        <div style={{background:"rgba(255,255,255,0.1)",borderRadius:99,height:6,overflow:"hidden",marginBottom:4}}>
          <div style={{height:"100%",width:`${pct}%`,background:"linear-gradient(90deg,#FFD700,#FFA500)",borderRadius:99}}/>
        </div>
        <div style={{fontSize:10,color:"rgba(255,255,255,0.4)"}}>{(nextLevel.pp-total).toLocaleString()} PP to {nextLevel.icon} {nextLevel.title}</div>
      </>}
    </div>

    {/* Levels sub-view — replaces tabs+content when open */}
    {showLevels ? <>
      <div style={{display:"flex",alignItems:"center",gap:10,padding:"12px 16px",borderBottom:`1px solid ${C.border}`,flexShrink:0}}>
        <button onClick={()=>setShowLevels(false)} style={{background:"none",border:`1px solid ${C.border}`,borderRadius:7,
          padding:"4px 10px",cursor:"pointer",fontSize:12,fontWeight:600,color:C.muted}}>← Back</button>
        <span style={{fontWeight:700,fontSize:13}}>📖 All {PP_LEVELS.length} Levels</span>
      </div>
      {onPatchMember&&<LevelNameBar member={member} onPatchMember={onPatchMember}/>}
      <LevelsList total={total} level={level} nextLevel={nextLevel} completeLevelDates={completeLevelDates} member={member} onPatchMember={onPatchMember}/>
    </> : <>
    {/* Tabs */}
    <div style={{display:"flex",borderBottom:`1px solid ${C.border}`,flexShrink:0}}>
      {[{id:"overview",label:"Overview"},{id:"history",label:"History"},{id:"info",label:"Info"}].map(t=>(
        <button key={t.id} onClick={()=>setTab(t.id)} style={{
          flex:1,padding:"10px 0",border:"none",borderBottom:`2px solid ${tab===t.id?"#FFD700":"transparent"}`,
          background:"none",cursor:"pointer",fontWeight:tab===t.id?700:500,fontSize:12,
          color:tab===t.id?C.text:C.muted,
        }}>{t.label}</button>
      ))}
    </div>

    {/* Content */}
    <div style={{flex:1,overflowY:"auto",padding:16}}>

      {tab==="overview"&&<>
        {projection&&projection.daysAway!==null&&<div style={{
          background:"var(--t-yellow)",border:"1px solid #F9A825",borderRadius:10,padding:"10px 12px",marginBottom:14,
        }}>
          <div style={{fontSize:11,color:"var(--ink-brown)"}}>
            🔮 At this pace, <strong>{projection.nextLevel.icon} {projection.nextLevel.title}</strong> in{" "}
            <strong>{projection.daysAway===1?"~1 day":projection.daysAway<7?`~${projection.daysAway} days`:projection.weeksAway===1?"~1 week":`~${projection.weeksAway} weeks`}</strong>
          </div>
        </div>}

        <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:8}}>HOW YOU EARNED IT</div>
        <div style={{background:C.bg,borderRadius:10,overflow:"hidden",marginBottom:16}}>
          {[
            {label:"PB days",val:breakdown.pb,show:breakdown.pb>0},
            {label:"Above target",val:breakdown.aboveTarget,show:breakdown.aboveTarget>0},
            {label:"At target",val:breakdown.atTarget,show:breakdown.atTarget>0},
            {label:"Below target",val:breakdown.belowTarget,show:breakdown.belowTarget>0},
            {label:"Shielded",val:breakdown.shielded,show:breakdown.shielded>0},
            {label:"Streak bonus",val:breakdown.streakBonus,show:breakdown.streakBonus>0},
            {label:"🥚 Eggs",val:breakdown.eggBonus,show:breakdown.eggBonus>0},
            {label:"🧠 GK Learning",val:breakdown.gkBonus,show:breakdown.gkBonus>0},
            {label:"🦁 Bravery",val:breakdown.braveryBonus,show:breakdown.braveryBonus>0},
            {label:"🏅 Olympiad",val:breakdown.olympiadBonus,show:breakdown.olympiadBonus>0},
            {label:"💱 Gem & badge trades",val:breakdown.gemTradeBonus,show:breakdown.gemTradeBonus>0},
            {label:"➕ Extra sessions",val:breakdown.extraSessionBonus,show:breakdown.extraSessionBonus>0},
            {label:"🏃 Distance bonus",val:breakdown.distanceBonus,show:breakdown.distanceBonus>0},
            {label:"Starting bonus",val:100,show:true},
            {label:"Skipped",val:breakdown.skipped,show:breakdown.skipped<0},
            {label:"Streak breaks",val:breakdown.streakBreak,show:breakdown.streakBreak<0},
          ].filter(r=>r.show).map((row,i,arr)=>(
            <div key={row.label} style={{display:"flex",justifyContent:"space-between",padding:"7px 12px",
              borderBottom:i<arr.length-1?`1px solid ${C.border}`:"none",fontSize:11}}>
              <span style={{color:C.text}}>{row.label}</span>
              <span style={{fontWeight:700,color:row.val>=0?(row.val>0?C.done:C.muted):C.missed}}>{row.val>0?"+":""}{row.val.toLocaleString()}</span>
            </div>
          ))}
        </div>

        {(()=>{
          const chartLevels = earnedLevels.filter(l=>completeLevelDates[l.level]||l.level===1);
          if(chartLevels.length<2) return null;
          const points = chartLevels.map(l=>({
            level: l.level,
            date: completeLevelDates[l.level] || todayStr(),
          })).sort((a,b)=>a.date.localeCompare(b.date));

          const W=320, H=110, padL=28, padR=12, padT=10, padB=20;
          const cW=W-padL-padR, cH=H-padT-padB;
          const firstDate = new Date(points[0].date+"T00:00:00");
          const lastDate = new Date(points[points.length-1].date+"T00:00:00");
          const totalDays = Math.max(1,(lastDate-firstDate)/86400000);
          const maxLevel = points[points.length-1].level;
          const minLevel = points[0].level;
          const levelRange = Math.max(1, maxLevel-minLevel);

          function xPos(dateStr){
            const d = new Date(dateStr+"T00:00:00");
            return padL + ((d-firstDate)/86400000/totalDays)*cW;
          }
          function yPos(lvl){
            return padT + cH - ((lvl-minLevel)/levelRange)*cH;
          }
          const pathD = points.map((p,i)=>{
            const x=xPos(p.date), y=yPos(p.level);
            return i===0?`M${x},${y}`:`L${x},${y}`;
          }).join(" ");

          return <>
            <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:8}}>LEVEL PROGRESSION</div>
            <div style={{marginBottom:16,background:C.bg,borderRadius:10,padding:"10px 12px"}}>
              <svg viewBox={`0 0 ${W} ${H}`} style={{width:"100%",height:"auto"}}>
                {[minLevel,Math.round((minLevel+maxLevel)/2),maxLevel].map(lv=>(
                  <g key={lv}>
                    <line x1={padL} y1={yPos(lv)} x2={W-padR} y2={yPos(lv)} stroke={C.border} strokeWidth={1} strokeDasharray="3,3"/>
                    <text x={padL-4} y={yPos(lv)+3} textAnchor="end" fontSize={8} fill={C.muted}>{lv}</text>
                  </g>
                ))}
                <path d={pathD} fill="none" stroke="#FFD700" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"/>
                {points.map((p,i)=>(
                  <circle key={i} cx={xPos(p.date)} cy={yPos(p.level)} r={i===points.length-1?4:2.5}
                    fill={i===points.length-1?"#FFD700":"#1a1a2e"} stroke="#fff" strokeWidth={1}/>
                ))}
                <text x={padL} y={H-4} fontSize={8} fill={C.muted}>{firstDate.toLocaleDateString("en-IN",{day:"numeric",month:"short"})}</text>
                <text x={W-padR} y={H-4} textAnchor="end" fontSize={8} fill={C.muted}>{lastDate.toLocaleDateString("en-IN",{day:"numeric",month:"short"})}</text>
              </svg>
            </div>
          </>;
        })()}

        <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:8}}>LEVELS UNLOCKED ({earnedLevels.length}/{PP_LEVELS.length})</div>
        <div style={{display:"flex",flexDirection:"column",gap:5}}>
          {[...earnedLevels].reverse().slice(0,5).map(l=>{
            const dateStr = completeLevelDates[l.level];
            const dateLabel = dateStr ? new Date(dateStr+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"}) : (l.level===1?"Day 1":null);
            return <div key={l.level} style={{display:"flex",alignItems:"center",gap:8,padding:"6px 10px",
              background:l.level===level.level?"#1a1a2e":C.bg,borderRadius:8,
              border:`1px solid ${l.level===level.level?"#FFD700":C.border}`}}>
              <span style={{fontSize:10,fontWeight:700,color:l.level===level.level?"#FFD700":C.muted,minWidth:16,textAlign:"right"}}>{l.level}</span>
              <span style={{fontSize:15}}>{l.icon}</span>
              <div style={{flex:1,minWidth:0}}>
                <span style={{fontWeight:700,fontSize:11,color:l.level===level.level?"#FFD700":C.text}}>{l.title}</span>
                {dateLabel&&<span style={{fontSize:9,color:l.level===level.level?"rgba(255,255,255,0.4)":C.muted,marginLeft:6}}>{dateLabel}</span>}
              </div>
            </div>;
          })}
          {earnedLevels.length>5&&<div style={{fontSize:10,color:C.muted,textAlign:"center",marginTop:2}}>+{earnedLevels.length-5} more — see Info tab</div>}
        </div>
      </>}

      {tab==="history"&&(()=>{
        const dates = Object.keys(dailyEarned).filter(d=>dailyEarned[d]!==0 || (dailyTags[d]&&dailyTags[d].length>0)).sort((a,b)=>b.localeCompare(a));
        if(dates.length===0) return <div style={{fontSize:12,color:C.muted,textAlign:"center",padding:20}}>No history yet.</div>;
        return <div>
          {dates.map((d,i)=>{
            const pts = dailyEarned[d]||0;
            const tags = dailyTags[d]||[];
            const dateLabel = new Date(d+"T00:00:00").toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"});
            const details = dailyBreakdown[d]||[];
            const isExpanded = expandedDay===d;
            return <div key={d} style={{borderBottom:i<dates.length-1?`1px solid ${C.border}`:"none"}}>
              <div onClick={()=>details.length>0&&setExpandedDay(isExpanded?null:d)} style={{
                display:"flex",alignItems:"center",justifyContent:"space-between",
                padding:"9px 4px",cursor:details.length>0?"pointer":"default",
              }}>
                <div>
                  <div style={{fontSize:12,fontWeight:600,color:C.text,display:"flex",alignItems:"center",gap:5}}>
                    {dateLabel}
                    {details.length>0&&<span style={{fontSize:9,color:C.muted}}>{isExpanded?"▾":"▸"}</span>}
                  </div>
                  <div style={{display:"flex",gap:5,marginTop:2,flexWrap:"wrap"}}>
                    {tags.map(t=>TAG_INFO[t]&&<span key={t} style={{fontSize:9,color:C.muted}}>{TAG_INFO[t].icon} {TAG_INFO[t].label}</span>)}
                  </div>
                </div>
                <span style={{fontSize:12,fontWeight:700,color:pts>=0?(pts>0?C.done:C.muted):C.missed}}>{pts>0?"+":""}{pts.toLocaleString()}</span>
              </div>
              {isExpanded&&<div style={{background:C.bg,borderRadius:10,padding:"10px 12px",marginBottom:10,display:"flex",flexDirection:"column",gap:10}}>
                {details.map((det,di)=>(
                  <div key={di} style={{fontSize:11,paddingBottom:di<details.length-1?8:0,borderBottom:di<details.length-1?`1px solid ${C.border}`:"none"}}>
                    <div style={{fontWeight:700,color:C.text,marginBottom:4,display:"flex",justifyContent:"space-between"}}>
                      <span>{det.activityName}</span>
                      <span style={{color:member.color}}>+{det.total.toLocaleString()}</span>
                    </div>
                    {det.shielded ? (
                      <div style={{color:C.muted}}>🛡️ Shielded — 0 PP (protection, not points)</div>
                    ) : (
                      <div style={{color:C.muted,display:"flex",flexDirection:"column",gap:2}}>
                        <div>{det.value}{det.activityUnit} vs target {det.target}{det.activityUnit} → {TAG_INFO[det.tierLabel]?.label||det.tierLabel} ({det.rawTier} base{det.ppMultiplier!==1?` × ${det.ppMultiplier} activity multiplier`:""})</div>
                        <div>
                          {(det.ppMultiplier!==1?Math.round(det.rawTier*det.ppMultiplier):det.rawTier).toLocaleString()} base
                          {det.streakMultiplier>1&&<> × {det.streakMultiplier} streak</>}
                          {det.mysteryMultiplier===2&&<> × 2 🎁 mystery</>}
                          {" "}= {det.tierEarned.toLocaleString()}
                        </div>
                        {det.extraEarned>0&&<div>➕ {det.extraSessions-1} extra session{det.extraSessions-1>1?"s":""} bonus: +{det.extraEarned.toLocaleString()}</div>}
                        {det.sessions&&det.sessions.length>1&&<div style={{marginTop:3,paddingTop:3,borderTop:`1px solid ${C.border}`,display:"flex",flexWrap:"wrap",gap:4}}>
                          {det.sessions.map((s,si)=>(
                            <span key={si} style={{fontSize:10,background:C.bg,border:`1px solid ${C.border}`,
                              borderRadius:5,padding:"1px 6px",color:C.muted,fontWeight:600}}>
                              S{si+1}: {s}{det.activityUnit}
                            </span>
                          ))}
                        </div>}
                        {det.distanceEarned>0&&<div>🏃 Distance bonus: +{det.distanceEarned.toLocaleString()}</div>}
                      </div>
                    )}
                  </div>
                ))}
              </div>}
            </div>;
          })}
        </div>;
      })()}

      {tab==="info"&&<>
        <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:8}}>DAILY POINTS</div>
        <div style={{marginBottom:16}}>
          {[
            {icon:"🌟",label:"Personal best",val:"+300"},
            {icon:"💪",label:"Above target",val:"+200"},
            {icon:"✅",label:"At target",val:"+100"},
            {icon:"📉",label:"Below target",val:"+100"},
            {icon:"🛡️",label:"Shielded",val:"0"},
            {icon:"❌",label:"Skipped",val:"-100"},
            {icon:"💔",label:"Breaking 7+ streak",val:"-100"},
          ].map(r=><div key={r.label} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:`1px solid ${C.border}`,fontSize:11}}>
            <span>{r.icon} {r.label}</span>
            <span style={{fontWeight:700,color:r.val.startsWith("-")?C.missed:C.done}}>{r.val}</span>
          </div>)}
        </div>
        <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:8}}>STREAK MULTIPLIERS</div>
        <div style={{marginBottom:16}}>
          {[{s:"30+ days",m:"5x"},{s:"14–29 days",m:"3x"},{s:"7–13 days",m:"2x"},{s:"3–6 days",m:"2x"},{s:"1–2 days",m:"1x"}].map(r=>
            <div key={r.s} style={{display:"flex",justifyContent:"space-between",padding:"5px 0",borderBottom:`1px solid ${C.border}`,fontSize:11}}>
              <span>🔥 {r.s}</span><span style={{fontWeight:700,color:"#E8A838"}}>{r.m}</span>
            </div>)}
        </div>
      </>}
    </div>
    </>}
  </div>;
}


// ── Mystery Bonus Reveal ─────────────────────────────────────────────────────
function MysteryBonusReveal({normalPP, bonusPP, onClose}){
  useEffect(()=>{const t=setTimeout(onClose,5000);return()=>clearTimeout(t);},[]);
  return <div onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.6)",zIndex:500,
    display:"flex",alignItems:"center",justifyContent:"center",backdropFilter:"blur(3px)",
    animation:"fadeInOverlay 0.3s ease"}}>
    <style>{`
      @keyframes fadeInOverlay{from{opacity:0}to{opacity:1}}
      @keyframes mysteryPop{0%{transform:scale(0.3) rotate(-5deg);opacity:0}60%{transform:scale(1.1) rotate(2deg);opacity:1}100%{transform:scale(1) rotate(0deg);opacity:1}}
      @keyframes giftBounce{0%,100%{transform:translateY(0) rotate(0deg)}25%{transform:translateY(-12px) rotate(-10deg)}75%{transform:translateY(-8px) rotate(10deg)}}
      @keyframes shimmer{0%{background-position:-200% 0}100%{background-position:200% 0}}
    `}</style>
    <div onClick={e=>e.stopPropagation()} style={{
      background:"var(--fx-grad,linear-gradient(135deg,#1a1a2e,#16213e,#0f3460))",
      border:"3px solid #FFD700",borderRadius:24,padding:"36px 32px",
      maxWidth:320,width:"90%",textAlign:"center",
      boxShadow:"0 0 60px rgba(255,215,0,0.4), 0 20px 60px rgba(0,0,0,0.5)",
      animation:"mysteryPop 0.5s cubic-bezier(0.34,1.56,0.64,1)",
    }}>
      <div style={{fontSize:60,marginBottom:8,animation:"giftBounce 1.5s ease-in-out infinite"}}>🎁</div>
      <div style={{fontSize:13,fontWeight:800,color:"#FFD700",letterSpacing:2,textTransform:"uppercase",marginBottom:8}}>
        Mystery Bonus Day!
      </div>
      <div style={{fontSize:14,color:"rgba(255,255,255,0.7)",marginBottom:20,lineHeight:1.5}}>
        Today was secretly a<br/><strong style={{color:"#FFD700"}}>Double PP Day!</strong>
      </div>
      <div style={{background:"rgba(255,255,255,0.05)",borderRadius:14,padding:"16px 20px",marginBottom:20}}>
        <div style={{display:"flex",justifyContent:"space-between",marginBottom:8,paddingBottom:8,borderBottom:"1px solid rgba(255,255,255,0.1)"}}>
          <span style={{fontSize:13,color:"rgba(255,255,255,0.5)"}}>Normal</span>
          <span style={{fontSize:13,color:"rgba(255,255,255,0.5)"}}>+{normalPP} ⚡</span>
        </div>
        <div style={{display:"flex",justifyContent:"space-between",marginBottom:8,paddingBottom:8,borderBottom:"1px solid rgba(255,255,255,0.1)"}}>
          <span style={{fontSize:13,color:"#FFD700"}}>🎁 Bonus</span>
          <span style={{fontSize:13,color:"#FFD700"}}>+{normalPP} ⚡</span>
        </div>
        <div style={{display:"flex",justifyContent:"space-between"}}>
          <span style={{fontSize:15,fontWeight:800,color:"#fff"}}>Total earned</span>
          <span style={{fontSize:15,fontWeight:900,color:"#FFD700"}}>+{bonusPP} ⚡ 🔥</span>
        </div>
      </div>
      <button onClick={onClose} style={{
        background:"linear-gradient(135deg,#FFD700,#FFA500)",
        border:"none",borderRadius:12,padding:"12px 32px",
        fontSize:15,fontWeight:800,color:"#1a1a2e",cursor:"pointer",
        boxShadow:"0 4px 20px rgba(255,215,0,0.4)",
      }}>Awesome! 🎉</button>
      <div style={{fontSize:11,color:"rgba(255,255,255,0.3)",marginTop:12}}>Tap anywhere to continue</div>
    </div>
  </div>;
}

// ── Egg-O-Meter (isolated bonus PP feature) ───────────────────────────────────
// ── Egg History Drawer — calendar view + monthly total ──────────────────────
function EggHistoryDrawerImpl({member, logs, onEggChange, onClose}){
  const now = new Date();
  const[yr, setYr] = useState(now.getFullYear());
  const[mo, setMo] = useState(now.getMonth());
  const[selectedDate, setSelectedDate] = useState(null);
  const eggLogs = getEggLogs(logs, member.id);
  const today = todayStr();
  const isCurMo = yr===now.getFullYear() && mo===now.getMonth();

  const prevMo = ()=>{ setSelectedDate(null); if(mo===0){setYr(y=>y-1);setMo(11);}else setMo(m=>m-1); };
  const nextMo = ()=>{ setSelectedDate(null); if(mo===11){setYr(y=>y+1);setMo(0);}else setMo(m=>m+1); };

  const monthPrefix = `${yr}-${String(mo+1).padStart(2,"0")}`;
  const monthTotal = Object.entries(eggLogs)
    .filter(([d])=>d.startsWith(monthPrefix))
    .reduce((s,[,c])=>s+(c||0), 0);

  const dCount = daysInMonth(yr, mo);
  const firstDay = firstDayOfMonth(yr, mo);
  const cells = [];
  for(let i=0;i<firstDay;i++) cells.push(null);
  for(let d=1;d<=dCount;d++) cells.push(d);

  const selectedCount = selectedDate ? (eggLogs[selectedDate] || 0) : 0;

  return <>
    <div className="ff-scrim" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:400}}/>
    <div className="ff-drawer" style={{position:"fixed",top:0,right:0,height:"100%",width:"min(400px,92vw)",
      background:C.surface,zIndex:401,boxShadow:"-8px 0 40px rgba(0,0,0,0.15)",
      display:"flex",flexDirection:"column",animation:"slideInRight 0.28s cubic-bezier(0.4,0,0.2,1)"}}>
      <style>{`@keyframes slideInRight{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>
      <div style={{padding:"20px 24px 16px",borderBottom:`1px solid ${C.border}`,flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:26}}><Face m={member}/></span>
            <div>
              <div style={{fontWeight:800,fontSize:16}}>🥚 Egg History</div>
              <div style={{fontSize:11,color:C.muted}}>{member.name} · tap any day to edit</div>
            </div>
          </div>
          <button onClick={onClose} style={{background:"none",border:`1px solid ${C.border}`,
            borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:18,color:C.muted}}>×</button>
        </div>
      </div>

      <div style={{flex:1,overflowY:"auto",padding:"16px 20px 24px"}}>
        {/* Month nav + total */}
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14}}>
          <button onClick={prevMo} style={{background:"none",border:`1px solid ${C.border}`,borderRadius:7,
            padding:"4px 10px",cursor:"pointer",fontSize:14,color:C.text}}>‹</button>
          <div style={{textAlign:"center"}}>
            <div style={{fontWeight:700,fontSize:14}}>{MONTHS[mo]} {yr}</div>
          </div>
          <button onClick={nextMo} disabled={isCurMo} style={{background:"none",border:`1px solid ${C.border}`,
            borderRadius:7,padding:"4px 10px",cursor:"pointer",fontSize:14,color:C.text,opacity:isCurMo?0.3:1}}>›</button>
        </div>

        <div style={{background:"linear-gradient(135deg,var(--t-blue),var(--t-blue))",border:"1.5px solid #5B8FD4",
          borderRadius:12,padding:"14px 16px",marginBottom:16,textAlign:"center"}}>
          <div style={{fontSize:10,fontWeight:700,color:"var(--ink-blue)",letterSpacing:0.5,marginBottom:2}}>MONTHLY TOTAL</div>
          <div style={{fontSize:24,fontWeight:900,color:"var(--ink-blue)"}}>{monthTotal % 1 === 0 ? monthTotal : monthTotal.toFixed(1)} <span style={{fontSize:14}}>🥚</span></div>
          <div style={{fontSize:11,color:"var(--ink-blue)"}}>+{eggPPTotal(logs, member.id, monthPrefix).toLocaleString()} ⚡ this month</div>
        </div>

        {/* Inline editor for selected date */}
        {selectedDate&&<div style={{background:"var(--t-blue)",border:"1.5px solid #5B8FD4",borderRadius:12,
          padding:"14px 16px",marginBottom:14}}>
          <div style={{fontWeight:700,fontSize:13,color:"var(--ink-blue)",marginBottom:10}}>
            🥚 {new Date(selectedDate+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"})}
            {selectedDate===today ? " (Today)" : ""}
          </div>
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8}}>
            <div style={{display:"flex",gap:6}}>
              {selectedCount>0&&<button onClick={()=>onEggChange(member.id,selectedDate,-0.5)} style={{
                background:"none",border:"1.5px solid #5B8FD4",borderRadius:8,padding:"6px 12px",
                cursor:"pointer",fontWeight:700,fontSize:13,color:"var(--ink-blue)",
              }}>−½</button>}
              {selectedCount>0&&<button onClick={()=>onEggChange(member.id,selectedDate,-1)} style={{
                background:"none",border:"1.5px solid #5B8FD4",borderRadius:8,padding:"6px 12px",
                cursor:"pointer",fontWeight:700,fontSize:13,color:"var(--ink-blue)",
              }}>−1</button>}
            </div>
            <div style={{fontSize:22,fontWeight:900,color:"var(--ink-blue)",minWidth:40,textAlign:"center"}}>
              {selectedCount % 1 === 0 ? selectedCount : selectedCount.toFixed(1)} 🥚
            </div>
            <div style={{display:"flex",gap:6}}>
              <button onClick={()=>onEggChange(member.id,selectedDate,0.5)} style={{
                background:"none",border:"1.5px solid #5B8FD4",borderRadius:8,padding:"6px 12px",
                cursor:"pointer",fontWeight:700,fontSize:13,color:"var(--ink-blue)",
              }}>+½</button>
              <button onClick={()=>onEggChange(member.id,selectedDate,1)} style={{
                background:"#5B8FD4",color:"#fff",border:"none",borderRadius:8,padding:"6px 12px",
                cursor:"pointer",fontWeight:700,fontSize:13,
              }}>+1</button>
            </div>
          </div>
        </div>}

        {/* Calendar grid */}
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:4,marginBottom:4}}>
          {DAYS.map(d=><div key={d} style={{textAlign:"center",fontSize:10,color:C.muted,fontWeight:600,padding:"4px 0"}}>{d}</div>)}
        </div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:4}}>
          {cells.map((d,i)=>{
            if(d===null) return <div key={`e${i}`}/>;
            const dateStr = `${yr}-${String(mo+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`;
            const count = eggLogs[dateStr] || 0;
            const isToday = dateStr===today;
            const isFutureDate = dateStr>today;
            const isSelected = selectedDate===dateStr;
            return <div key={d} onClick={()=>{ if(!isFutureDate) setSelectedDate(isSelected?null:dateStr); }}
              style={{
              aspectRatio:"1",borderRadius:7,display:"flex",flexDirection:"column",
              alignItems:"center",justifyContent:"center",gap:1,
              background:isSelected?"#2C5FA8":count>0?"#5B8FD4":C.bg,
              border:isSelected?"2px solid #1A4A8A":isToday?"2px solid #2C5FA8":`1px solid ${C.border}`,
              opacity:isFutureDate?0.3:1,
              cursor:isFutureDate?"default":"pointer",
              transition:"background 0.1s",
            }}>
              <span style={{fontSize:10,fontWeight:600,color:(count>0||isSelected)?"#fff":C.muted}}>{d}</span>
              {count>0&&<span style={{fontSize:9,color:"#fff"}}>🥚{count===0.5?"½":count>1?count:""}{isMysteryBonusDay(member.id,dateStr)?"🎁":""}</span>}
            </div>;
          })}
        </div>
      </div>
    </div>
  </>;
}

const EggHistoryDrawer=withSlide(EggHistoryDrawerImpl);
function EggMeter({member, logs, onEggChange, onNewBadge}){
  const today = todayStr();
  const eggLogs = getEggLogs(logs, member.id);
  const todayCount = eggLogs[today] || 0;
  const totalCount = totalEggCount(logs, member.id);
  const[celebrate,setCelebrate]=useState(false);
  const[celebrateHalf,setCelebrateHalf]=useState(false);
  const[showHistory,setShowHistory]=useState(false);

  function handleTap(delta){
    if(delta>0) sfx("egg");
    if(delta>0){
      if(delta===0.5){ setCelebrateHalf(true); setTimeout(()=>setCelebrateHalf(false),1400); }
      else { setCelebrate(true); setTimeout(()=>setCelebrate(false),1400); }
    }
    const prevLevel = getLevel(computePowerPoints(member, logs).total, member);
    onEggChange(member.id, today, delta);
    setTimeout(()=>{
      const nextLogs = {...logs, [member.id]: {...(logs[member.id]||{})}};
      const eggs = {...(nextLogs[member.id].eggs||{})};
      const newCount = Math.max(0, (eggs[today]||0)+delta);
      if(newCount===0) delete eggs[today]; else eggs[today]=newCount;
      nextLogs[member.id].eggs = eggs;
      const newLevel = getLevel(computePowerPoints(member, nextLogs).total, member);
      if(newLevel.level > prevLevel.level && onNewBadge){
        onNewBadge({id:`pp_level_${newLevel.level}`,e:newLevel.icon,
          label:`Level ${newLevel.level}: ${newLevel.title}!`,
          desc:`You reached ${newLevel.title}! Keep going!`,
          tier:newLevel.level>=49?'gold':newLevel.level>=29?'silver':'bronze'}, member.name);
      }
    },100);
  }

  const ppLabel = `+${eggPPTotal(logs, member.id).toLocaleString()} ⚡ total`;
  const mystToday = isMysteryBonusDay(member.id, today);

  return <>
  <div style={{
    background:"linear-gradient(135deg,var(--t-blue),var(--t-blue))",border:"1.5px solid #5B8FD4",
    borderRadius:12,padding:"12px 16px",marginBottom:12,position:"relative",overflow:"hidden",
    display:"flex",alignItems:"center",justifyContent:"space-between",gap:12,
  }}>
    <style>{`
      @keyframes henBounce{
        0%{transform:translateY(0) rotate(0deg)}
        25%{transform:translateY(-6px) rotate(-4deg)}
        50%{transform:translateY(2px) rotate(0deg)}
        75%{transform:translateY(-3px) rotate(4deg)}
        100%{transform:translateY(0) rotate(0deg)}
      }
      @keyframes eggDrop{
        0%{transform:translateY(-8px) scale(0.3);opacity:0}
        40%{opacity:1}
        60%{transform:translateY(4px) scale(1.15)}
        80%{transform:translateY(-2px) scale(0.95)}
        100%{transform:translateY(0) scale(1);opacity:1}
      }
      @keyframes ppFloat{
        0%{transform:translateY(0);opacity:0}
        20%{opacity:1}
        100%{transform:translateY(-32px);opacity:0}
      }
    `}</style>
    {celebrate&&<div style={{position:"absolute",top:6,right:16,display:"flex",flexDirection:"column",alignItems:"center",pointerEvents:"none",zIndex:5}}>
      <span style={{fontSize:24,display:"inline-block",animation:"henBounce 0.7s ease-in-out"}}>🐔</span>
      <span style={{fontSize:16,display:"inline-block",animation:"eggDrop 0.9s 0.3s ease-out both",marginTop:-4}}>🥚</span>
      <span style={{position:"absolute",top:0,right:-6,fontSize:12,fontWeight:800,color:"#F9A825",
        whiteSpace:"nowrap",animation:"ppFloat 1.2s 0.2s ease-out both"}}>{mystToday?"+2,000 ⚡ 🎁 2×":"+1,000 ⚡"}</span>
    </div>}
    {celebrateHalf&&<div style={{position:"absolute",top:6,right:16,display:"flex",flexDirection:"column",alignItems:"center",pointerEvents:"none",zIndex:5}}>
      <span style={{fontSize:20,display:"inline-block",animation:"henBounce 0.7s ease-in-out"}}>🐔</span>
      <span style={{fontSize:13,display:"inline-block",animation:"eggDrop 0.9s 0.3s ease-out both",marginTop:-4}}>🥚½</span>
      <span style={{position:"absolute",top:0,right:-6,fontSize:12,fontWeight:800,color:"#F9A825",
        whiteSpace:"nowrap",animation:"ppFloat 1.2s 0.2s ease-out both"}}>{mystToday?"+1,000 ⚡ 🎁 2×":"+500 ⚡"}</span>
    </div>}
    <div>
      <div style={{fontSize:11,fontWeight:700,color:"var(--ink-blue)",letterSpacing:0.5,marginBottom:2}}>🥚 EGG-O-METER</div>
      <div style={{display:"flex",alignItems:"baseline",gap:8}}>
        <Pop v={totalCount} style={{fontSize:20,fontWeight:900,color:"var(--ink-blue)"}}>{totalCount % 1 === 0 ? totalCount : totalCount.toFixed(1)}</Pop>
        <span style={{fontSize:11,color:"var(--ink-blue)"}}>eggs · {ppLabel}</span>
      </div>
      {todayCount>0&&<div data-testid="egg-today" style={{fontSize:11,color:"var(--ink-blue)",marginTop:2}}>{todayCount % 1 === 0 ? todayCount : todayCount.toFixed(1)} today{mystToday&&<b> · 🎁 2× Mystery day: +{eggPPFor(member.id,today,todayCount).toLocaleString()} ⚡</b>}</div>}
    </div>
    <div style={{display:"flex",alignItems:"center",gap:8}}>
      <button onClick={()=>setShowHistory(true)} style={{
        background:"none",border:"1.5px solid #5B8FD4",borderRadius:8,
        width:32,height:32,cursor:"pointer",fontSize:14,color:"var(--ink-blue)",
      }}>📅</button>
      {todayCount>0&&<button onClick={()=>handleTap(-0.5)} style={{
        background:"none",border:"1.5px solid #5B8FD4",borderRadius:8,
        width:32,height:32,cursor:"pointer",fontSize:13,color:"var(--ink-blue)",fontWeight:700,
      }}>−½</button>}
      {todayCount>0&&<button onClick={()=>handleTap(-1)} style={{
        background:"none",border:"1.5px solid #5B8FD4",borderRadius:8,
        width:32,height:32,cursor:"pointer",fontSize:16,color:"var(--ink-blue)",fontWeight:700,
      }}>−</button>}
      <div style={{display:"flex",flexDirection:"column",gap:4}}>
        <button onClick={()=>handleTap(0.5)} style={{
          background:"none",border:"1.5px solid #5B8FD4",color:"var(--ink-blue)",borderRadius:8,
          padding:"4px 10px",cursor:"pointer",fontWeight:700,fontSize:11,whiteSpace:"nowrap",
        }}>🥚 +½</button>
        <button onClick={()=>handleTap(1)} style={{
          background:"#5B8FD4",color:"#fff",border:"none",borderRadius:8,
          padding:"4px 10px",cursor:"pointer",fontWeight:700,fontSize:11,whiteSpace:"nowrap",
        }}>🥚 +1</button>
      </div>
    </div>
  </div>
  {showHistory&&<EggHistoryDrawer member={member} logs={logs} onEggChange={onEggChange} onClose={()=>setShowHistory(false)}/>}
  </>;
}

// ── Member Card ───────────────────────────────────────────────────────────────
// ── Gap Tracker — gap between this member and a chosen target member ────────
// All figures are net PP straight from computePowerPoints (the same scoring as everywhere else), so the
// numbers tie exactly to the totals shown on each card. Nothing here uses a "last 7 days" window.
//  • Since the 1st of the month: a fixed anchor, so it only moves when someone actually earns/loses points.
//  • Pace: net PP per day over the last 28 COMPLETED days (ending yesterday). Each weekday is counted
//    equally, and it does not change as the day goes on.
// Device switch: off by default, remembered only on this device (never synced), so it can be shown on
// one person's devices and stay hidden on another's.
function gapVisibleOnDevice(){ try{return localStorage.getItem("ff_gap_visible")==="1";}catch{return false;} }
function setGapVisibleOnDevice(v){ try{ if(v) localStorage.setItem("ff_gap_visible","1"); else localStorage.removeItem("ff_gap_visible"); }catch{} }

function _ppEarnedBetween(res, fromStr, toStr){
  let t=0;
  for(const [d,v] of Object.entries(res.dailyEarned||{})) if(d>=fromStr && d<=toStr) t+=(v||0);
  return t;
}
// Same, minus PP that came from gem trades — for pace figures, which should reflect effort, not cash-ins
function _ppPaceBetween(res, fromStr, toStr){
  let t=_ppEarnedBetween(res, fromStr, toStr);
  for(const [d,v] of Object.entries(res.tradeByDate||{})) if(d>=fromStr && d<=toStr) t-=(v||0);
  return t;
}
function _addDaysStr(dateStr, n){
  const d=new Date(dateStr+"T00:00:00"); d.setDate(d.getDate()+n); return toLocalDateStr(d);
}
function _daysBetweenStr(a, b){ // whole days from a to b
  return Math.round((new Date(b+"T00:00:00")-new Date(a+"T00:00:00"))/86400000);
}
// ── PP trend chart: week / month / year / all, with hover (or touch) values ──────────────
function fmtK(n){ const a=Math.abs(n); return a>=1000000?(n/1000000).toFixed(a>=10000000?0:1)+"M":a>=1000?(n/1000).toFixed(a>=10000?0:1)+"k":String(Math.round(n)); }
function PPTrendChart({members,logs,title}){
  const[range,setRange]=useState("month");
  const[hov,setHov]=useState(null);
  const today=todayStr();
  const series=useMemo(()=>members.map(m=>{
    let de={}; try{ de=computePowerPoints(m,logs).dailyEarned||{}; }catch{}
    const ds=Object.keys(de).filter(d=>d<=today).sort(); let run=0; const cum=ds.map(d=>{ run+=de[d]||0; return [d,run]; });
    return {id:m.id,name:m.name,color:m.color,cum};
  }),[members,logs,today]);
  const axis=useMemo(()=>{
    const n=range==="week"?7:range==="month"?30:range==="year"?365:0;
    let start;
    if(n) start=_addDaysStr(today,-(n-1));
    else { const firsts=series.map(x=>x.cum[0]&&x.cum[0][0]).filter(Boolean).sort(); start=firsts[0]||today; }
    const out=[]; let d=start; let guard=0; while(d<=today&&guard++<4000){ out.push(d); d=_addDaysStr(d,1); }
    return out;
  },[range,series,today]);
  const lines=useMemo(()=>series.map(sr=>{
    const at=(d)=>{ let v=0; for(const [dd,t] of sr.cum){ if(dd<=d) v=t; else break; } return v; };
    const base=range==="all"?0:at(_addDaysStr(axis[0]||today,-1));
    const total=axis.map(d=>at(d));
    return {...sr,vals:total.map(t=>t-base),totals:total};
  }),[series,axis,range,today]);
  const W=640,H=230,padL=46,padR=14,padT=14,padB=28, cW=W-padL-padR, cH=H-padT-padB;
  const allVals=lines.flatMap(l=>l.vals); let yMin=Math.min(0,...allVals), yMax=Math.max(1,...allVals);
  if(yMax===yMin) yMax=yMin+1;
  const x=(i)=>padL+(axis.length<=1?cW/2:(i/(axis.length-1))*cW);
  const y=(v)=>padT+cH-((v-yMin)/(yMax-yMin))*cH;
  const ticks=[0,1,2,3].map(k=>yMin+((yMax-yMin)*k)/3);
  const labelIdx=axis.length<=1?[0]:[0,1,2,3,4].map(k=>Math.round((k/4)*(axis.length-1)));
  const flat=allVals.every(v=>v===0);
  function onMove(e){
    const r=e.currentTarget.getBoundingClientRect(); if(!r.width) return;
    const vx=((e.clientX-r.left)/r.width)*W;
    const i=Math.round(((vx-padL)/cW)*(axis.length-1));
    setHov(axis.length?Math.max(0,Math.min(axis.length-1,i)):null);
  }
  const fmtD=(d)=>new Date(d+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",...(range==="year"||range==="all"?{year:"2-digit"}:{})});
  const RB=[["week","Week"],["month","Month"],["year","Year"],["all","All"]];
  return <div>
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,flexWrap:"wrap",marginBottom:10}}>
      <div style={{fontSize:11,fontWeight:700,letterSpacing:0.9,color:C.muted}}>{(title||"POWER POINTS").toUpperCase()} · {range==="all"?"TOTAL":"GAINED"}</div>
      <div role="group" aria-label="Chart range" style={{display:"flex",gap:4,background:C.bg,padding:3,borderRadius:99}}>
        {RB.map(([k,l])=><button key={k} onClick={()=>{setRange(k);setHov(null);}} aria-pressed={range===k}
          style={{border:"none",borderRadius:99,padding:"4px 12px",fontSize:12,fontWeight:600,cursor:"pointer",
            background:range===k?"var(--accent)":"transparent",color:range===k?"var(--on-accent)":C.muted}}>{l}</button>)}
      </div>
    </div>
    <div style={{position:"relative"}}>
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`Power points ${range==="all"?"total":"gained"} over time`}
        style={{width:"100%",height:"auto",display:"block",touchAction:"pan-y"}}
        onPointerMove={onMove} onPointerDown={onMove} onPointerLeave={()=>setHov(null)}>
        {ticks.map((t,k)=><g key={k}>
          <line x1={padL} x2={W-padR} y1={y(t)} y2={y(t)} stroke={C.border} strokeWidth={1} strokeDasharray={k===0?"":"3,4"}/>
          <text x={padL-6} y={y(t)+3} textAnchor="end" fontSize={10} fill={C.muted}>{fmtK(t)}</text>
        </g>)}
        {labelIdx.map((i,k)=><text key={k} x={x(i)} y={H-8} textAnchor={k===0?"start":k===labelIdx.length-1?"end":"middle"} fontSize={10} fill={C.muted}>{axis[i]?fmtD(axis[i]):""}</text>)}
        {lines.map(l=><g key={l.id}>
          <path d={l.vals.map((v,i)=>`${i===0?"M":"L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" ")} fill="none" stroke={l.color} strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round"/>
          {l.vals.length>0&&<circle cx={x(l.vals.length-1)} cy={y(l.vals[l.vals.length-1])} r={4} fill={l.color} stroke="var(--card)" strokeWidth={2}/>}
        </g>)}
        {hov!==null&&axis[hov]&&<g>
          <line x1={x(hov)} x2={x(hov)} y1={padT} y2={padT+cH} stroke={C.muted} strokeWidth={1} strokeDasharray="3,3"/>
          {lines.map(l=><circle key={l.id} cx={x(hov)} cy={y(l.vals[hov])} r={5} fill={l.color} stroke="var(--card)" strokeWidth={2}/>)}
        </g>}
      </svg>
      {flat&&<div style={{position:"absolute",inset:0,display:"flex",alignItems:"center",justifyContent:"center",color:C.muted,fontSize:13,pointerEvents:"none"}}>No PP earned in this period</div>}
      {hov!==null&&axis[hov]&&<div role="status" data-testid="trend-tip" style={{position:"absolute",top:6,
        ...(x(hov)/W>0.6?{right:`${(1-x(hov)/W)*100+2}%`}:{left:`${(x(hov)/W)*100+2}%`}),
        background:"var(--hero)",color:"#fff",borderRadius:10,padding:"8px 12px",fontSize:12,lineHeight:1.55,pointerEvents:"none",boxShadow:"0 6px 20px rgba(0,0,0,.3)",whiteSpace:"nowrap",zIndex:5}}>
        <div style={{fontWeight:700,opacity:0.8,marginBottom:2}}>{fmtD(axis[hov])}</div>
        {lines.map(l=><div key={l.id} style={{display:"flex",alignItems:"center",gap:6}}>
          <span style={{width:8,height:8,borderRadius:"50%",background:l.color,display:"inline-block"}}/>
          <span>{l.name}</span><b style={{marginLeft:"auto",paddingLeft:10}}>{range==="all"?l.vals[hov].toLocaleString():`+${l.vals[hov].toLocaleString()}`}</b>
          {range!=="all"&&<span style={{opacity:0.65}}>({l.totals[hov].toLocaleString()})</span>}
        </div>)}
      </div>}
    </div>
    <div style={{display:"flex",flexWrap:"wrap",gap:"4px 14px",marginTop:8,fontSize:12,color:C.muted}}>
      {lines.map(l=><span key={l.id} style={{display:"inline-flex",alignItems:"center",gap:6}}>
        <span style={{width:10,height:10,borderRadius:3,background:l.color}}/>{l.name}
        <b style={{color:C.text}}>{range==="all"?"":"+"}{(l.vals[l.vals.length-1]||0).toLocaleString()}</b>
      </span>)}
      {range!=="all"&&<span style={{marginLeft:"auto"}}>Hover or touch the chart · (totals in brackets)</span>}
    </div>
  </div>;
}
function _dailyArr(res, fromStr, toStr){ // net PP for every calendar day in the range (0 where nothing happened)
  const E=res.dailyEarned||{}, X=res.tradeByDate||{}, out=[]; let d=fromStr;
  while(d<=toStr){ out.push((E[d]||0)-(X[d]||0)); d=_addDaysStr(d,1); }
  return out;
}
function _bestWindowPace(arr, n){ // best average PP/day over any n consecutive days (null if history is shorter than n)
  if(arr.length<n) return null;
  let sum=0; for(let i=0;i<n;i++) sum+=arr[i];
  let best=sum; for(let i=n;i<arr.length;i++){ sum+=arr[i]-arr[i-n]; if(sum>best) best=sum; }
  return Math.round(best/n);
}
function _bestDay(res, toStr){
  let best=null;
  for(const [d,v0] of Object.entries(res.dailyEarned||{})){ const v=v0-((res.tradeByDate||{})[d]||0); if(d<=toStr && (best===null||v>best.v)) best={v:Math.round(v),date:d}; }
  return best;
}
function computeGapStats(member, target, logs){
  const today = todayStr();
  const me = computePowerPoints(member, logs);
  const tg = computePowerPoints(target, logs);
  const gap = tg.total - me.total;                  // + = member is behind, - = member is ahead

  // Since the 1st of this month (includes today)
  const monthStart = today.slice(0,8)+"01";
  const myMonth = Math.round(_ppEarnedBetween(me, monthStart, today));
  const tgMonth = Math.round(_ppEarnedBetween(tg, monthStart, today));
  const monthChange = tgMonth - myMonth;            // + = gap widened (target out-earned member), - = narrowed

  // Pace: last 28 completed days, shortened if the later-starting member has fewer days of history
  const yesterday = _addDaysStr(today, -1);
  const first = x => Object.keys(x.dailyEarned||{}).sort()[0] || today;
  let from = _addDaysStr(today, -28);
  const laterStart = [first(me), first(tg)].sort().pop();
  if(laterStart > from) from = laterStart;
  const paceDays = Math.max(0, _daysBetweenStr(from, yesterday) + 1);
  const myPace = paceDays>0 ? Math.round(_ppPaceBetween(me, from, yesterday)/paceDays) : 0;
  const tgPace = paceDays>0 ? Math.round(_ppPaceBetween(tg, from, yesterday)/paceDays) : 0;

  // Catch-up forecast at those paces
  const closePerDay = myPace - tgPace;               // + = member gaining on target
  let daysToCatch = null, catchDate = null;
  if(gap>0 && closePerDay>0){
    daysToCatch = Math.ceil(gap/closePerDay);
    catchDate = _addDaysStr(today, daysToCatch);
  }
  // Daily PP the member would need to close the gap in N days, if the target keeps their pace
  const needed = n => gap>0 ? Math.ceil(tgPace + gap/n) : 0;

  // Month by month (from the month the later-starting member began, to now). Newest first.
  const months = [];
  {
    const curKey = today.slice(0,7);
    let y = +laterStart.slice(0,4), m = +laterStart.slice(5,7);
    for(let guard=0; guard<240; guard++){
      const key = y+"-"+String(m).padStart(2,"0");
      const my = Math.round(_ppEarnedBetween(me, key+"-01", key+"-31"));
      const tgE = Math.round(_ppEarnedBetween(tg, key+"-01", key+"-31"));
      const label = new Date(key+"-01T00:00:00").toLocaleDateString("en-IN",{month:"short",year: key.slice(0,4)!==today.slice(0,4)?"2-digit":undefined});
      months.push({key, label, my, tg: tgE, change: tgE-my, partial: key===curKey});
      if(key>=curKey) break;
      m++; if(m>12){m=1;y++;}
    }
    months.reverse();
  }
  // During the first 3 days of a month, keep last month's closing figures in view
  const closedMonth = (parseInt(today.slice(8,10),10)<=3 && months.length>1) ? months[1] : null;

  // Momentum: last 14 full days vs the 14 before them (only once there are 28 full days of history)
  let momentum = null;
  if(paceDays===28){
    const r = (res, a, b) => Math.round(_ppPaceBetween(res, a, b)/14);
    const mk = res => { const recent=r(res,_addDaysStr(today,-14),yesterday), prior=r(res,_addDaysStr(today,-28),_addDaysStr(today,-15));
      const diff=recent-prior, rel=Math.abs(diff)/Math.max(1,Math.abs(prior));
      return {recent, prior, dir: rel<0.05 ? 0 : (diff>0 ? 1 : -1)}; };
    momentum = {my: mk(me), tg: mk(tg)};
  }

  // Is the pace needed realistic? Compare with the best the member has ever sustained / done in a day.
  const myBest28 = _bestWindowPace(_dailyArr(me, first(me), yesterday), 28);
  const tgBest28 = _bestWindowPace(_dailyArr(tg, first(tg), yesterday), 28);
  const myBestDay = _bestDay(me, yesterday), tgBestDay = _bestDay(tg, yesterday);

  return {
    myTotal: me.total, tgTotal: tg.total, gap,
    monthStart, myMonth, tgMonth, monthChange,
    paceDays, myPace, tgPace, closePerDay, daysToCatch, catchDate,
    needed30: needed(30), needed90: needed(90), needed180: needed(180),
    months, closedMonth, momentum, myBest28, tgBest28, myBestDay, tgBestDay,
  };
}


// ── Gem Vault ─────────────────────────────────────────────────────────────────
// 8 collectible gems earned through specific real achievements.
// Purely prestige — no PP value. Each gem stacks; count grows over time.
// ── Gem → PP trade ───────────────────────────────────────────────────────────
// Trades live in logs[mid].gemTrades as {tradeId: {day, at, gems:{id:n}, pp, freeze}}; an undone trade is set to
// null (not deleted) so the undo wins over the cloud copy on merge. A trade with freeze>0 stops new gems being
// earned for that many days, starting the day after the trade (gems earned earlier that day are kept).
const GEM_TRADE_PP={diamond:1000,platinum:900,gold:800,ruby:700,sapphire:600,silver:500,emerald:400};
const GEM_FREEZE_DAYS=30;
function getGemTrades(logs, mid){
  const raw=(logs&&logs[mid]&&logs[mid].gemTrades)||{};
  return Object.entries(raw).filter(([,t])=>t&&t.day&&t.gems).map(([id,t])=>({id,...t}))
    .sort((a,b)=>String(a.at||a.day).localeCompare(String(b.at||b.day)));
}
// Badge trades: logs[mid].badgeTrades = {tradeId: {day, at, badges:[badgeId], pp, freeze}}; undone → null
const BADGE_TRADE_PP={gold:1000,silver:900,bronze:800};
function getBadgeTrades(logs, mid){
  const raw=(logs&&logs[mid]&&logs[mid].badgeTrades)||{};
  return Object.entries(raw).filter(([,t])=>t&&t.day&&Array.isArray(t.badges)).map(([id,t])=>({id,...t}))
    .sort((a,b)=>String(a.at||a.day).localeCompare(String(b.at||b.day)));
}
function tradedBadgeIds(logs, mid){
  const s=new Set(), today=todayStr();
  for(const t of getBadgeTrades(logs,mid)) if(t.day<=today) for(const id of t.badges) s.add(id);
  return s;
}
// Only gem trades freeze the Gem Vault (badge trades have a 6-month cooldown instead)
function gemFreezeWindows(logs, mid){
  return getGemTrades(logs,mid).filter(t=>t.freeze>0).map(t=>[_addDaysStr(t.day,1),_addDaysStr(t.day,t.freeze)]);
}
// Badge trade cooldown (everyone): after a badge trade, the next one opens 6 calendar months later
const BADGE_COOLDOWN_MONTHS=6;
function _addMonthsStr(ds, n){
  const [y,m,d]=ds.split("-").map(Number); const t=new Date(Date.UTC(y,m-1+n,1));
  const last=new Date(Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+1,0)).getUTCDate();
  return `${t.getUTCFullYear()}-${String(t.getUTCMonth()+1).padStart(2,"0")}-${String(Math.min(d,last)).padStart(2,"0")}`;
}
// Special opening day: badge trades made before Vik's birthday (15 Mar 2027) unlock on that day instead of 6 months later
const BADGE_TRADE_BDAY_OPEN="2027-03-15";
function badgeOpensAfterTrade(day){
  return day<BADGE_TRADE_BDAY_OPEN ? BADGE_TRADE_BDAY_OPEN : _addMonthsStr(day, BADGE_COOLDOWN_MONTHS);
}
function badgeTradeOpensOn(logs, mid){ // date the next badge trade is allowed, or null if open now
  const ts=getBadgeTrades(logs,mid); if(!ts.length) return null;
  const last=ts.reduce((m,t)=>t.day>m?t.day:m, ts[0].day);
  const opens=badgeOpensAfterTrade(last);
  return opens>todayStr() ? opens : null;
}
function gemFreezeUntil(logs, mid, today){ // last frozen day still ahead (or today), else null
  let end=null; for(const [a,b] of gemFreezeWindows(logs,mid)) if(b>=today && (!end||b>end)) end=b;
  return end;
}
// Countdown for the vault freeze: {start,end,total,left,pending,text,short} or null when not frozen
function _daysBetween(a,b){ return Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/86400000); }
function gemFreezeInfo(logs, mid, today){
  const live=gemFreezeWindows(logs,mid).filter(([,b])=>b>=today);
  if(!live.length) return null;
  const start=live.reduce((m,[a])=>a<m?a:m,live[0][0]), end=live.reduce((m,[,b])=>b>m?b:m,live[0][1]);
  const total=_daysBetween(start,end)+1, pending=start>today;
  const left=pending?total:_daysBetween(today,end)+1;
  const until=_niceDay(_addDaysStr(end,1));
  const text=pending?`Freeze starts tomorrow · ${total} days, gems resume ${until}`
    : left===1?`Last frozen day · gems resume tomorrow (${until})`
    : `Frozen · ${left} days left · gems resume ${until}`;
  return {start,end,total,left,pending,text,short:pending?`starts tomorrow`:`${left}d left`};
}
function computeGemTraded(member, logs){
  const out={}; const today=todayStr();
  for(const t of getGemTrades(logs,member.id)){ if(t.day>today) continue; for(const [g,n] of Object.entries(t.gems)) out[g]=(out[g]||0)+(n||0); }
  return out;
}
function computeGemHeld(member, logs){
  const earned=computeGemVault(member,logs), traded=computeGemTraded(member,logs), out={};
  for(const g of GEM_DEFS) out[g.id]=Math.max(0,(earned[g.id]||0)-(traded[g.id]||0));
  return out;
}

const GEM_DEFS = [
  {
    id:"diamond", icon:"💎", name:"Diamond", color:"#00BCD4",
    rarity:"Legendary",
    desc:"Perfect month — every day logged, zero misses",
  },
  {
    id:"platinum", icon:"🌟", name:"Platinum", color:"#9E9E9E",
    rarity:"Epic",
    desc:"30-day unbroken streak completed",
  },
  {
    id:"gold", icon:"🪙", name:"Gold", color:"#F9A825",
    rarity:"Rare",
    desc:"7-day streak completed",
  },
  {
    id:"ruby", icon:"🔴", name:"Ruby", color:"#E53935",
    rarity:"Rare",
    desc:"PB beaten by 20%+ over previous best",
  },
  {
    id:"sapphire", icon:"💠", name:"Sapphire", color:"#1E88E5",
    rarity:"Uncommon",
    desc:"Above target 7 days in a row",
  },
  {
    id:"silver", icon:"🥈", name:"Silver", color:"#78909C",
    rarity:"Uncommon",
    desc:"Any personal best set",
  },
  {
    id:"pearl", icon:"🤍", name:"Pearl", color:"#EC407A",
    rarity:"Uncommon",
    desc:"Comeback — logged after a 3+ day miss",
  },
  {
    id:"emerald", icon:"🟢", name:"Emerald", color:"#43A047",
    rarity:"Common",
    desc:"3 or more sessions in a single day",
  },
];

function computeGemVault(member, logs){
  const today = todayStr();
  const acts = member.activities || [];
  const sd = member.startDate || null;
  if(acts.length === 0) return {};

  // Collect all dates across all activities
  const allDates = new Set();
  for(const a of acts){
    const al = getActivityLogs(logs, member.id, a.id);
    for(const d of Object.keys(al)) if(d <= today && (!sd || d >= sd)) allDates.add(d);
  }
  const sortedDates = [...allDates].sort();
  if(sortedDates.length === 0) return {};

  // helpers
  function dayDone(ds){
    if(member.alternating && acts.length>1){
      return acts.some(a=>{
        const l=getActivityLogs(logs,member.id,a.id)[ds];
        return l&&(l.status==="shielded"||(l.status!=="skipped"&&l.value>0));
      });
    }
    return acts.some(a=>{
      const l=getActivityLogs(logs,member.id,a.id)[ds];
      return l&&l.status!=="skipped"&&l.value>0;
    });
  }
  function daySkipped(ds){
    return acts.some(a=>{
      const l=getActivityLogs(logs,member.id,a.id)[ds];
      return l&&l.status==="skipped";
    });
  }
  function dayAboveTarget(ds){
    return acts.some(a=>{
      const l=getActivityLogs(logs,member.id,a.id)[ds];
      if(!l||l.status==="skipped"||l.status==="shielded") return false;
      return l.value>(l.target||a.target);
    });
  }
  function sessionCount(ds){
    let total=0;
    for(const a of acts){
      const l=getActivityLogs(logs,member.id,a.id)[ds];
      if(l&&l.status!=="skipped"&&l.status!=="shielded"&&l.value>0){
        total += l.sessions&&l.sessions.length>0 ? l.sessions.length : 1;
      }
    }
    return total;
  }

  const counts = {diamond:0,platinum:0,gold:0,ruby:0,sapphire:0,silver:0,pearl:0,emerald:0};
  // Gems that land inside a post-trade freeze are not earned (progress like streaks still carries on)
  const fzWins = gemFreezeWindows(logs, member.id);
  const bump = (g, ds) => { if(!fzWins.some(([a,b])=>ds>=a&&ds<=b)) counts[g]++; };

  // Track all-time bests per activity for PB detection
  const actBests = {};
  let streak=0, aboveStreak=0;
  let prevDone=false, missStart=null;

  // Month tracking for Diamond
  const monthsSeen = {};

  for(let i=0; i<sortedDates.length; i++){
    const ds = sortedDates[i];
    const done = dayDone(ds);
    const skipped = daySkipped(ds);

    // Track month for Diamond
    const monthKey = ds.slice(0,7);
    if(!monthsSeen[monthKey]) monthsSeen[monthKey] = {total:0, done:0, missed:0};
    monthsSeen[monthKey].total++;
    if(done) monthsSeen[monthKey].done++;
    else if(skipped) monthsSeen[monthKey].missed++;

    if(done){
      // Streak tracking
      streak++;
      // Gold: every time streak hits multiple of 7
      if(streak % 7 === 0) bump("gold", ds);
      // Platinum: every time streak hits 30
      if(streak === 30 || (streak > 30 && streak % 30 === 0)) bump("platinum", ds);

      // Pearl: comeback after 3+ day miss
      if(missStart !== null){
        const gap = Math.round((new Date(ds+"T00:00:00")-new Date(missStart+"T00:00:00"))/86400000);
        if(gap >= 3) bump("pearl", ds);
        missStart = null;
      }

      // Above target streak
      if(dayAboveTarget(ds)){
        aboveStreak++;
        if(aboveStreak === 7) bump("sapphire", ds);
        else if(aboveStreak > 7 && aboveStreak % 7 === 0) bump("sapphire", ds);
      } else {
        aboveStreak = 0;
      }

      // Silver + Ruby: PB detection per activity
      for(const a of acts){
        const l = getActivityLogs(logs,member.id,a.id)[ds];
        if(!l||l.status==="skipped"||l.status==="shielded"||!l.value) continue;
        const sessionVals = l.sessions&&l.sessions.length>0 ? l.sessions : [l.value];
        const maxVal = Math.max(...sessionVals);
        const prev = actBests[a.id] || 0;
        if(maxVal > prev && maxVal > (l.target||a.target)){
          // Silver: any PB
          bump("silver", ds);
          // Ruby: PB beats previous by 20%+
          if(prev > 0 && maxVal >= prev * 1.2) bump("ruby", ds);
          actBests[a.id] = maxVal;
        } else {
          if(prev === 0) actBests[a.id] = maxVal;
        }
      }

      // Emerald: 3+ sessions in a day
      if(sessionCount(ds) >= 3) bump("emerald", ds);

      prevDone = true;
    } else {
      if(skipped || (prevDone && ds < today)){
        if(skipped && missStart === null) missStart = ds;
        streak = 0;
        aboveStreak = 0;
      }
      prevDone = false;
    }
  }

  // Diamond: check completed past months (not current month) for perfection
  const currentMonth = today.slice(0,7);
  for(const [month, data] of Object.entries(monthsSeen)){
    if(month === currentMonth) continue; // current month not complete yet
    // A perfect month: every day in that month was logged (no skips, no misses)
    // We check: done === total days in that month and missed === 0
    const [y, m] = month.split('-').map(Number);
    const daysInThatMonth = new Date(y, m, 0).getDate();
    if(data.done === daysInThatMonth && data.missed === 0) bump("diamond", month+"-"+String(daysInThatMonth).padStart(2,"0"));
  }

  return counts;
}

// ── Golden Goal ───────────────────────────────────────────────────────────────
// One audacious activity PB goal per member, with a deadline up to a year out.
function getGoldenGoal(logs, memberId){
  return (logs[memberId]&&logs[memberId].goldenGoal) || null;
}

function computeGoldenGoalProgress(goal, member, logs){
  if(!goal) return null;
  const today = todayStr();
  const a = (member.activities||[]).find(x=>x.id===goal.activityId);
  if(!a) return null;
  const al = getActivityLogs(logs, member.id, a.id);
  // Best single session value since goal was set
  let bestSinceSet = 0;
  let bestAllTime = 0;
  for(const [ds,l] of Object.entries(al)){
    if(ds > today) continue;
    const vals = l.sessions&&l.sessions.length>0 ? l.sessions : [l.value||0];
    const max = Math.max(...vals);
    if(max > bestAllTime) bestAllTime = max;
    if(ds >= goal.createdAt.slice(0,10) && max > bestSinceSet) bestSinceSet = max;
  }
  const pct = Math.min(100, Math.round(bestAllTime / goal.targetValue * 100));
  const daysLeft = Math.max(0, Math.round((new Date(goal.deadline+"T00:00:00") - new Date(today+"T00:00:00")) / 86400000));
  const daysTotal = Math.max(1, Math.round((new Date(goal.deadline+"T00:00:00") - new Date(goal.createdAt.slice(0,10)+"T00:00:00")) / 86400000));
  const daysElapsed = daysTotal - daysLeft;
  const timeProgress = Math.round(daysElapsed / daysTotal * 100);
  const achieved = bestAllTime >= goal.targetValue;
  const expired = !achieved && today > goal.deadline;
  return {a, bestAllTime, bestSinceSet, pct, daysLeft, daysTotal, timeProgress, achieved, expired};
}

function GoldenGoalDrawerImpl({member, logs, onSave, onDelete, onClose}){
  const today = todayStr();
  const acts = member.activities||[];
  const goal = getGoldenGoal(logs, member.id);
  const prog = computeGoldenGoalProgress(goal, member, logs);
  const [editing, setEditing] = useState(!goal);
  const [actId, setActId] = useState(acts[0]?.id||"");
  const [targetVal, setTargetVal] = useState("");
  const [deadline, setDeadline] = useState("");

  const selAct = acts.find(a=>a.id===actId);
  const iStyle = {width:"100%",padding:"10px 12px",borderRadius:8,border:`1.5px solid #F9A825`,
    fontSize:13,outline:"none",background:"var(--t-yellow)",color:C.text,boxSizing:"border-box",marginBottom:10};

  function handleSave(){
    onSave(member.id, {
      activityId:actId, targetValue:parseFloat(targetVal),
      deadline, createdAt:new Date().toISOString(), status:"active",
    });
    setEditing(false);
  }

  return <>
    <div className="ff-scrim" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:400}}/>
    <div className="ff-drawer" style={{position:"fixed",top:0,right:0,height:"100%",width:"min(420px,94vw)",
      background:C.surface,zIndex:401,boxShadow:"-8px 0 40px rgba(0,0,0,0.2)",
      display:"flex",flexDirection:"column",animation:"slideInRight 0.28s cubic-bezier(0.4,0,0.2,1)"}}>
      <style>{`@keyframes slideInRight{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>

      {/* Header */}
      <div style={{background:"linear-gradient(135deg,#7B4F00,#C8860A)",padding:"20px 20px 18px",flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:28}}><Face m={member}/></span>
            <div>
              <div style={{fontWeight:800,fontSize:16,color:"#fff"}}>🥇 Golden Goal</div>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.6)"}}>{member.name} · One audacious target</div>
            </div>
          </div>
          <button onClick={onClose} style={{background:"rgba(255,255,255,0.15)",border:"none",
            borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:18,color:"#fff"}}>×</button>
        </div>
      </div>

      <div style={{flex:1,overflowY:"auto",padding:"20px"}}>
        {/* Current goal display */}
        {goal && prog && !editing && <>
          {prog.achieved
            ? <div style={{background:"linear-gradient(135deg,var(--t-yellow),var(--t-yellow))",border:"2px solid #F9A825",
                borderRadius:16,padding:"20px",textAlign:"center",marginBottom:16}}>
                <div style={{fontSize:40,marginBottom:6}}>🏆</div>
                <div style={{fontSize:18,fontWeight:900,color:"var(--ink-orange)"}}>GOLDEN GOAL ACHIEVED!</div>
                <div style={{fontSize:13,color:"var(--ink-orange)",marginTop:4}}>
                  {prog.a.name} — reached {goal.targetValue}{prog.a.unit}
                </div>
              </div>
            : prog.expired
              ? <div style={{background:"var(--t-red)",border:"1.5px solid #FFCDD2",borderRadius:12,
                  padding:"14px",textAlign:"center",marginBottom:16}}>
                  <div style={{fontSize:13,fontWeight:700,color:"var(--ink-red)"}}>⏰ Goal expired — best was {prog.bestAllTime}{prog.a.unit}</div>
                </div>
              : null
          }

          {/* Progress card */}
          <div style={{background:"linear-gradient(135deg,var(--t-yellow),var(--t-yellow))",border:"2px solid #F9A825",
            borderRadius:16,padding:"18px",marginBottom:14}}>
            <div style={{fontSize:11,fontWeight:700,color:"var(--ink-orange)",letterSpacing:0.5,marginBottom:4}}>🥇 THE GOLDEN GOAL</div>
            <div style={{fontSize:22,fontWeight:900,color:"var(--ink-brown)",marginBottom:2}}>
              {prog.a.name} → {goal.targetValue}{prog.a.unit}
            </div>
            <div style={{fontSize:12,color:"var(--ink-orange)",marginBottom:14}}>
              {prog.daysLeft > 0 ? `${prog.daysLeft} days remaining` : "Deadline passed"}
              {" · "}Deadline: {new Date(goal.deadline+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}
            </div>

            {/* PB progress bar */}
            <div style={{marginBottom:10}}>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                <span style={{fontSize:12,color:"var(--ink-brown)",fontWeight:600}}>Best: {prog.bestAllTime}{prog.a.unit}</span>
                <span style={{fontSize:12,fontWeight:800,color:"var(--ink-orange)"}}>{prog.pct}%</span>
              </div>
              <div style={{height:10,borderRadius:99,background:"rgba(0,0,0,0.1)",overflow:"hidden"}}>
                <div style={{height:"100%",width:`${prog.pct}%`,
                  background:prog.pct>=100?"#4CAF50":"linear-gradient(90deg,#F9A825,#E65100)",
                  borderRadius:99,transition:"width 0.6s"}}/>
              </div>
            </div>

            {/* Time progress bar */}
            <div>
              <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
                <span style={{fontSize:11,color:"var(--ink-orange)"}}>Time elapsed</span>
                <span style={{fontSize:11,color:"var(--ink-orange)"}}>{prog.timeProgress}% of deadline</span>
              </div>
              <div style={{height:5,borderRadius:99,background:"rgba(0,0,0,0.1)",overflow:"hidden"}}>
                <div style={{height:"100%",width:`${prog.timeProgress}%`,
                  background:"rgba(0,0,0,0.2)",borderRadius:99}}/>
              </div>
            </div>

            {/* Pace insight */}
            <div style={{marginTop:12,padding:"8px 12px",background:"rgba(0,0,0,0.05)",borderRadius:8,fontSize:11,color:"var(--ink-brown)"}}>
              {prog.pct >= prog.timeProgress
                ? `✅ On track — PB progress (${prog.pct}%) ahead of time elapsed (${prog.timeProgress}%)`
                : `⚠️ Behind pace — PB at ${prog.pct}% but ${prog.timeProgress}% of time used`
              }
            </div>
          </div>

          {/* Actions */}
          <div style={{display:"flex",gap:8}}>
            <button onClick={()=>{setActId(goal.activityId);setTargetVal(String(goal.targetValue));setDeadline(goal.deadline);setEditing(true);}}
              style={{flex:1,padding:"10px",borderRadius:10,border:`1.5px solid #F9A825`,
              background:"none",cursor:"pointer",fontWeight:700,fontSize:13,color:"var(--ink-orange)"}}>
              ✏️ Edit Goal
            </button>
            <button onClick={()=>{if(window.confirm("Delete this Golden Goal?")) onDelete(member.id);}}
              style={{padding:"10px 14px",borderRadius:10,border:"1px solid #FFCDD2",
              background:"none",cursor:"pointer",fontSize:12,color:"#E57373"}}>
              Delete
            </button>
          </div>
        </>}

        {/* Set / Edit form */}
        {(editing || !goal) && <div style={{background:"var(--t-yellow)",border:"1.5px solid #F9A825",
          borderRadius:14,padding:"16px"}}>
          <div style={{fontSize:11,fontWeight:700,color:"var(--ink-orange)",letterSpacing:0.5,marginBottom:14}}>
            {goal ? "EDIT GOLDEN GOAL" : "SET YOUR GOLDEN GOAL"}
          </div>
          <div style={{fontSize:12,color:"var(--ink-orange)",marginBottom:16,fontStyle:"italic"}}>
            Make it ambitious — something that takes months of real effort to achieve.
          </div>
          <label style={{fontSize:12,fontWeight:600,color:"var(--ink-brown)",display:"block",marginBottom:4}}>Activity</label>
          <select value={actId} onChange={e=>setActId(e.target.value)} style={iStyle}>
            {acts.map(a=><option key={a.id} value={a.id}>{a.name} (current best: {
              Math.max(0,...Object.values(getActivityLogs(logs,member.id,a.id)).map(l=>{
                const vals=l.sessions&&l.sessions.length>0?l.sessions:[l.value||0];
                return Math.max(...vals);
              }))
            }{a.unit})</option>)}
          </select>
          <label style={{fontSize:12,fontWeight:600,color:"var(--ink-brown)",display:"block",marginBottom:4}}>
            Target value ({selAct?.unit||""})
          </label>
          <input type="number" value={targetVal} onChange={e=>setTargetVal(e.target.value)}
            placeholder={`e.g. ${selAct?.target ? selAct.target*2 : 100}`}
            style={iStyle}/>
          <label style={{fontSize:12,fontWeight:600,color:"var(--ink-brown)",display:"block",marginBottom:4}}>Deadline</label>
          <input type="date" value={deadline} min={today}
            max={new Date(new Date().setFullYear(new Date().getFullYear()+1)).toISOString().slice(0,10)}
            onChange={e=>setDeadline(e.target.value)} style={{...iStyle,marginBottom:16}}/>
          <div style={{display:"flex",gap:8}}>
            {goal&&<button onClick={()=>setEditing(false)} style={{flex:1,padding:"10px",borderRadius:10,
              border:`1px solid ${C.border}`,background:"none",cursor:"pointer",fontSize:12,fontWeight:600,color:C.muted}}>
              Cancel
            </button>}
            <button disabled={!targetVal||!deadline||parseFloat(targetVal)<=0}
              onClick={handleSave} style={{flex:2,padding:"11px",borderRadius:10,border:"none",
              background:!targetVal||!deadline?"#ccc":"linear-gradient(135deg,#F9A825,#E65100)",
              color:"#fff",cursor:!targetVal||!deadline?"not-allowed":"pointer",fontWeight:800,fontSize:14}}>
              🥇 Set Golden Goal
            </button>
          </div>
        </div>}
      </div>
    </div>
  </>;
}

const GoldenGoalDrawer=withSlide(GoldenGoalDrawerImpl);
// ── Gem trade: sounds (played on the trade itself even when app sounds are off — it's a deliberate tap) ──
function sfxTrade(name,p,muted){
  try{
    if(muted||(typeof document!=="undefined"&&document.hidden)) return;
    const c=sfxCtx(); if(!c) return; const t=c.currentTime+0.01; const vc=SFX.voice; SFX.voice=null;
    try{
      if(name==="whoosh"){ sfxTone(180,t,0.55,{type:"sawtooth",vol:0.12,glideTo:900}); sfxTone(360,t+0.05,0.5,{vol:0.25,glideTo:1500}); }
      else if(name==="tick"){ const f=520*Math.pow(2,(p||0)*1.6); sfxTone(f,t,0.09,{type:"triangle",vol:0.32}); sfxTone(f*2,t+0.02,0.05,{vol:0.12}); }
      else if(name==="done"){
        [523.25,659.25,783.99,1046.5].forEach((f,i)=>sfxTone(f,t+i*0.08,0.22,{type:"triangle",vol:0.7}));
        [1046.5,1318.5,1568,2093].forEach(f=>sfxTone(f,t+0.36,1.1,{vol:0.22}));
        [2637,3136,3520,4186].forEach((f,i)=>sfxTone(f,t+0.5+i*0.06,0.12,{vol:0.12}));
        sfxTone(110,t+0.34,0.6,{type:"sine",vol:0.9,glideTo:55});
      }
      else if(name==="level"){ [783.99,987.77,1174.7,1567.98].forEach((f,i)=>sfxTone(f,t+i*0.1,0.3,{type:"triangle",vol:0.6})); }
    } finally { SFX.voice=vc; }
  }catch{}
}
const _fmtPP=n=>Math.round(n).toLocaleString("en-US");
const _niceDay=ds=>ds?new Date(ds+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short"}):"";

// Full-screen show: the traded gems pop in around the screen, fly into the PP orb one by one, the counter rolls up,
// then a burst. Tap anywhere after the burst to close.
function GemTradeShow({items,pp,member,before,after,freezeUntil,onDone,label,note}){
  const reduce=useMemo(()=>{ try{ return window.matchMedia("(prefers-reduced-motion: reduce)").matches; }catch{ return false; } },[]);
  const[shown,setShown]=useState(0); const target=useRef(0); const shownRef=useRef(0);
  const[phase,setPhase]=useState("gather"); // gather → fly → burst
  const[muted,setMuted]=useState(false); const mutedRef=useRef(false); mutedRef.current=muted;
  const orb=useRef(null); const spriteEls=useRef([]);
  const lvBefore=getLevel(before,member), lvAfter=getLevel(after,member), levelUp=lvAfter.level>lvBefore.level;
  const sprites=useMemo(()=>{
    const totalN=items.reduce((s,x)=>s+x.n,0), cap=reduce?12:Math.min(56,Math.max(totalN,1));
    const list=[];
    for(const it of items){ const k=Math.max(1,Math.round(it.n/totalN*cap)); for(let i=0;i<k;i++) list.push({icon:it.icon,color:it.color,val:it.pp/k}); }
    for(let i=list.length-1;i>0;i--){ const j=Math.floor(Math.random()*(i+1)); [list[i],list[j]]=[list[j],list[i]]; }
    const W=typeof window!=="undefined"?window.innerWidth:800, H=typeof window!=="undefined"?window.innerHeight:600;
    const rx=Math.min(W*0.42,520), ry=Math.min(H*0.38,360);
    return list.map((s,i)=>{ const a=(i/list.length)*Math.PI*2+Math.random()*0.5; const r=0.72+Math.random()*0.3;
      return {...s,x:Math.cos(a)*rx*r,y:Math.sin(a)*ry*r,rot:(Math.random()-.5)*50,size:22+Math.random()*16}; });
  },[]);
  const confetti=useMemo(()=>Array.from({length:reduce?0:70},(_,i)=>{ const a=Math.random()*Math.PI*2, d=160+Math.random()*320;
    return {x:Math.cos(a)*d,y:Math.sin(a)*d-60,c:["#F9A825","#00BCD4","#E53935","#43A047","#1E88E5","#fff","#C3A8FF"][i%7],w:5+Math.random()*7,r:Math.random()*720,del:Math.random()*120}; }),[]);
  // smooth counter
  useEffect(()=>{ let raf; const step=()=>{ const tg=target.current, cur=shownRef.current;
      if(cur!==tg){ const nx=Math.abs(tg-cur)<Math.max(1,Math.abs(tg)*0.002)?tg:cur+(tg-cur)*0.2; shownRef.current=nx; setShown(nx); }
      raf=requestAnimationFrame(step); }; raf=requestAnimationFrame(step); return ()=>cancelAnimationFrame(raf); },[]);
  useEffect(()=>{
    const timers=[]; const anims=[];
    sfxTrade("whoosh",0,mutedRef.current);
    const flyStart=reduce?250:900, spread=reduce?500:Math.min(2600,700+sprites.length*45);
    timers.push(setTimeout(()=>setPhase("fly"),flyStart));
    sprites.forEach((s,i)=>{
      const el=spriteEls.current[i]; if(!el) return;
      const delay=flyStart+(i/sprites.length)*spread;
      let a; try{
        a=el.animate([{transform:`translate(${s.x}px,${s.y}px) rotate(${s.rot}deg) scale(1)`,opacity:1},
          {transform:`translate(${s.x*0.55}px,${s.y*0.55-30}px) rotate(${s.rot*2}deg) scale(1.15)`,opacity:1,offset:0.35},
          {transform:"translate(0px,0px) rotate(0deg) scale(.25)",opacity:0.15}],
          {duration:reduce?300:720,delay,easing:"cubic-bezier(.55,0,.8,.3)",fill:"forwards"});
        anims.push(a);
      }catch{}
      timers.push(setTimeout(()=>{
        target.current+=s.val; sfxTrade("tick",i/Math.max(1,sprites.length-1),mutedRef.current);
        const o=orb.current; if(o){ try{ o.animate([{transform:"scale(1)"},{transform:"scale(1.12)"},{transform:"scale(1)"}],{duration:180}); }catch{} }
      },delay+(reduce?300:720)));
    });
    const end=flyStart+spread+(reduce?350:800);
    timers.push(setTimeout(()=>{ target.current=pp; setPhase("burst"); timers.push(setTimeout(()=>{ shownRef.current=pp; setShown(pp); },700)); sfxTrade("done",0,mutedRef.current);
      if(levelUp) timers.push(setTimeout(()=>sfxTrade("level",0,mutedRef.current),900)); },end));
    return ()=>{ timers.forEach(clearTimeout); anims.forEach(a=>{ try{a.cancel();}catch{} }); };
  },[]);
  const burst=phase==="burst";
  return createPortal(<div data-testid="trade-show" onClick={()=>{ if(burst) onDone(); }} style={{position:"fixed",inset:0,zIndex:900,display:"flex",alignItems:"center",justifyContent:"center",
      background:"radial-gradient(circle at 50% 50%, rgba(40,30,90,.92), rgba(5,6,14,.97) 70%)",cursor:burst?"pointer":"default",overflow:"hidden",userSelect:"none"}}>
    <style>{`
      @keyframes gtPopIn{from{transform:var(--from) scale(0);opacity:0}to{transform:var(--from) scale(1);opacity:1}}
      @keyframes gtSpin{to{transform:rotate(360deg)}}
      @keyframes gtRing{from{transform:scale(.3);opacity:.9}to{transform:scale(4.2);opacity:0}}
      @keyframes gtConf{from{transform:translate(0,0) rotate(0);opacity:1}to{transform:translate(var(--cx),var(--cy)) rotate(var(--cr));opacity:0}}
      @keyframes gtRise{from{transform:translateY(14px);opacity:0}to{transform:none;opacity:1}}
      @keyframes gtGlow{0%,100%{box-shadow:0 0 40px 6px rgba(249,168,37,.45),inset 0 0 30px rgba(255,255,255,.2)}50%{box-shadow:0 0 80px 18px rgba(249,168,37,.75),inset 0 0 30px rgba(255,255,255,.35)}}
    `}</style>
    <button onClick={e=>{e.stopPropagation();setMuted(m=>!m);}} aria-label={muted?"Sound on":"Mute"} style={{position:"absolute",top:14,right:14,background:"rgba(255,255,255,.12)",border:"none",color:"#fff",borderRadius:10,padding:"8px 11px",fontSize:16,cursor:"pointer"}}>{muted?"🔇":"🔊"}</button>
    {/* rotating rays */}
    <div style={{position:"absolute",width:"160vmax",height:"160vmax",opacity:burst?.55:.25,transition:"opacity .6s",animation:reduce?"none":"gtSpin 18s linear infinite",
      background:"repeating-conic-gradient(from 0deg, rgba(249,168,37,.10) 0 6deg, transparent 6deg 18deg)",pointerEvents:"none"}}/>
    {/* sprites */}
    {sprites.map((s,i)=><div key={i} ref={el=>spriteEls.current[i]=el} style={{position:"absolute",left:"50%",top:"50%",marginLeft:-s.size/2,marginTop:-s.size/2,fontSize:s.size,lineHeight:1,
      transform:`translate(${s.x}px,${s.y}px) rotate(${s.rot}deg)`,["--from"]:`translate(${s.x}px,${s.y}px) rotate(${s.rot}deg)`,
      animation:reduce?"none":`gtPopIn .45s cubic-bezier(.3,1.6,.5,1) ${Math.min(i*14,600)}ms both`,filter:`drop-shadow(0 0 10px ${s.color})`,pointerEvents:"none"}}>{s.icon}</div>)}
    {/* shock rings + confetti */}
    {burst&&!reduce&&<>{[0,180,360].map(d=><div key={d} style={{position:"absolute",width:180,height:180,borderRadius:"50%",border:"3px solid rgba(249,168,37,.8)",animation:`gtRing 1.1s ease-out ${d}ms both`,pointerEvents:"none"}}/>)}
      {confetti.map((c,i)=><div key={i} style={{position:"absolute",left:"50%",top:"50%",width:c.w,height:c.w*0.45,background:c.c,borderRadius:2,["--cx"]:c.x+"px",["--cy"]:c.y+"px",["--cr"]:c.r+"deg",animation:`gtConf 1.6s cubic-bezier(.15,.7,.3,1) ${c.del}ms both`,pointerEvents:"none"}}/>)}</>}
    {/* orb */}
    <div style={{position:"relative",display:"flex",flexDirection:"column",alignItems:"center",gap:14,padding:"0 16px",textAlign:"center"}}>
      <div ref={orb} style={{width:170,height:170,borderRadius:"50%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",
        background:"radial-gradient(circle at 35% 30%, #FFE08A, #F9A825 45%, #B26A00)",animation:reduce?"none":"gtGlow 1.4s ease-in-out infinite",color:"#2B1A00"}}>
        <div style={{fontSize:13,fontWeight:800,letterSpacing:".12em"}}>⚡ POWER</div>
        <div data-testid="trade-count" style={{fontSize:shown>=100000?28:32,fontWeight:900,fontVariantNumeric:"tabular-nums"}}>+{_fmtPP(shown)}</div>
        <div style={{fontSize:13,fontWeight:800,letterSpacing:".12em"}}>POINTS</div>
      </div>
      <div style={{minHeight:120,color:"#fff"}}>
        {!burst&&<div style={{fontSize:15,opacity:.75}}>{phase==="gather"?(label||"Melting down the gems…"):"Converting to Power Points…"}</div>}
        {burst&&<div style={{animation:reduce?"none":"gtRise .5s ease-out both"}}>
          <div style={{fontSize:"clamp(22px,5vw,30px)",fontWeight:900}}>Trade complete! 🎉</div>
          <div style={{fontSize:15,opacity:.85,marginTop:4}}>{member.name}: {_fmtPP(before)} → <b>{_fmtPP(after)} PP</b></div>
          {levelUp&&<div style={{fontSize:16,fontWeight:800,color:"#FFD54F",marginTop:8}}>{lvAfter.icon} Level up! Level {lvAfter.level}: {lvAfter.title}</div>}
          {note&&<div style={{fontSize:14,marginTop:8,color:"#FFD54F"}}>{note}</div>}
          {freezeUntil&&<div style={{fontSize:14,marginTop:8,color:"#8EC0FF"}}>❄️ Gem Vault frozen: no new gems until {_niceDay(_addDaysStr(freezeUntil,1))}</div>}
          <div style={{fontSize:12,opacity:.5,marginTop:14}}>Tap anywhere to close</div>
        </div>}
      </div>
    </div>
  </div>,document.body);
}

// Trade panel inside the Gem Vault drawer
function GemTradePanel({member,logs,allMembers,onGemTrade,onBack,onShow}){
  const today=todayStr();
  const held=computeGemHeld(member,logs);
  const tradeable=GEM_DEFS.filter(g=>GEM_TRADE_PP[g.id]);
  const[sel,setSel]=useState({});
  const {son,dad}=agreeParties(allMembers||[]);
  const freezes=!!(son&&son.id===member.id);
  const pick=(id,n)=>setSel(s=>({...s,[id]:Math.max(0,Math.min(held[id]||0,n))}));
  const total=tradeable.reduce((s,g)=>s+(sel[g.id]||0)*GEM_TRADE_PP[g.id],0);
  const count=tradeable.reduce((s,g)=>s+(sel[g.id]||0),0);
  const allPP=tradeable.reduce((s,g)=>s+(held[g.id]||0)*GEM_TRADE_PP[g.id],0);
  let before=0, pact=null;
  try{ before=computePowerPoints(member,logs).total||0;
    if(dad&&son&&dad.id===member.id&&total>0){ const sonPP=computePowerPoints(son,logs).total||0; if(before+total>sonPP) pact={ahead:before+total-sonPP}; } }catch{}
  const trades=getGemTrades(logs,member.id).slice().reverse();
  const fzUntil=gemFreezeUntil(logs,member.id,today);
  const doTrade=()=>{
    if(!total) return;
    const gems={}; for(const g of tradeable) if(sel[g.id]>0) gems[g.id]=sel[g.id];
    const tid="gt_"+Date.now().toString(36)+Math.random().toString(36).slice(2,6);
    const trade={day:today,at:new Date().toISOString(),gems,pp:total,freeze:freezes?GEM_FREEZE_DAYS:0};
    const items=tradeable.filter(g=>gems[g.id]).map(g=>({icon:g.icon,color:g.color,n:gems[g.id],pp:gems[g.id]*GEM_TRADE_PP[g.id]}));
    onGemTrade(member.id,tid,trade);
    setSel({});
    onShow({items,pp:total,before,after:before+total,freezeUntil:freezes?_addDaysStr(today,GEM_FREEZE_DAYS):null});
  };
  const stepBtn={width:30,height:30,borderRadius:8,border:`1.5px solid ${C.border}`,background:C.surface,color:C.text,fontSize:16,fontWeight:800,cursor:"pointer",lineHeight:1};
  return <div data-testid="trade-panel">
    <button onClick={onBack} style={{background:"none",border:"none",color:C.muted,cursor:"pointer",fontSize:13,padding:0,marginBottom:12}}>‹ Back to vault</button>
    <div style={{fontSize:16,fontWeight:800,color:C.text,marginBottom:4}}>💱 Trade gems for Power Points</div>
    <div style={{fontSize:12,color:C.muted,marginBottom:14}}>Traded gems leave the vault. "Gems collected" still counts them. Same-day undo.</div>
    {fzUntil&&<div style={{fontSize:12,padding:"8px 12px",borderRadius:10,background:"var(--t-blue)",color:"var(--ink-blue)",marginBottom:12}}>❄️ {gemFreezeInfo(logs,member.id,today).text}. Another trade restarts the {GEM_FREEZE_DAYS} days.</div>}
    <div style={{display:"flex",flexDirection:"column",gap:6}}>
      {tradeable.map(g=>{ const h=held[g.id]||0, n=sel[g.id]||0;
        return <div key={g.id} data-testid={"trade-row-"+g.id} style={{display:"flex",alignItems:"center",gap:10,padding:"9px 12px",borderRadius:12,border:`1.5px solid ${n?g.color:C.border}`,background:n?`${g.color}14`:C.bg,opacity:h?1:.45}}>
          <span style={{fontSize:22}}>{g.icon}</span>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:13,fontWeight:700,color:C.text}}>{g.name}</div>
            <div style={{fontSize:11,color:C.muted}}>{GEM_TRADE_PP[g.id]} PP each · {h} held{n?<b style={{color:C.text}}> · +{_fmtPP(n*GEM_TRADE_PP[g.id])}</b>:null}</div>
          </div>
          <button aria-label={"Less "+g.name} disabled={!n} onClick={()=>pick(g.id,n-1)} style={{...stepBtn,opacity:n?1:.4}}>−</button>
          <div data-testid={"trade-n-"+g.id} style={{minWidth:26,textAlign:"center",fontWeight:800,color:C.text,fontVariantNumeric:"tabular-nums"}}>{n}</div>
          <button aria-label={"More "+g.name} disabled={n>=h} onClick={()=>pick(g.id,n+1)} style={{...stepBtn,opacity:n<h?1:.4}}>+</button>
          <button disabled={!h} onClick={()=>pick(g.id,n===h?0:h)} style={{...stepBtn,width:"auto",padding:"0 8px",fontSize:11,opacity:h?1:.4}}>{n===h&&h?"None":"All"}</button>
        </div>; })}
    </div>
    <div style={{display:"flex",gap:8,marginTop:10}}>
      <button data-testid="trade-all" disabled={!allPP} onClick={()=>{ const o={}; for(const g of tradeable) o[g.id]=held[g.id]||0; setSel(o); }} style={{flex:1,padding:"8px 0",borderRadius:10,border:`1.5px solid ${C.border}`,background:C.surface,color:C.text,fontWeight:700,fontSize:12,cursor:"pointer"}}>Select everything ({_fmtPP(allPP)} PP)</button>
      <button disabled={!count} onClick={()=>setSel({})} style={{padding:"8px 14px",borderRadius:10,border:`1.5px solid ${C.border}`,background:C.surface,color:C.muted,fontWeight:700,fontSize:12,cursor:"pointer",opacity:count?1:.5}}>Clear</button>
    </div>
    {total>0&&freezes&&<div data-testid="trade-freeze-warn" style={{fontSize:12,padding:"10px 12px",borderRadius:10,background:"var(--t-blue)",color:"var(--ink-blue)",marginTop:12,lineHeight:1.5}}>
      ❄️ <b>This freezes {member.name}'s Gem Vault for {GEM_FREEZE_DAYS} days.</b> No new gems from {_niceDay(_addDaysStr(today,1))} to {_niceDay(_addDaysStr(today,GEM_FREEZE_DAYS))}. Gems that would land then are lost; PP keeps counting as normal.</div>}
    {pact&&<div data-testid="trade-pact-warn" style={{fontSize:12,padding:"10px 12px",borderRadius:10,background:"var(--t-red)",color:"var(--ink-red)",marginTop:12,lineHeight:1.5}}>
      🚨 <b>This breaks the Power Points Pact.</b> It puts you {_fmtPP(pact.ahead)} PP ahead of {son.name}.</div>}
    <button data-testid="trade-go" disabled={!total} onClick={doTrade} style={{width:"100%",marginTop:12,padding:"13px 0",borderRadius:12,border:"none",cursor:total?"pointer":"default",
      background:total?"linear-gradient(135deg,#F9A825,#FF7043)":C.border,color:total?"#2B1A00":C.muted,fontWeight:900,fontSize:15}}>
      {total?`Trade ${count} gem${count===1?"":"s"} for +${_fmtPP(total)} PP`:"Pick gems to trade"}</button>
    {trades.length>0&&<div style={{marginTop:20}}>
      <div style={{fontSize:10,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:8}}>TRADE HISTORY</div>
      {trades.map(t=><div key={t.id} data-testid="trade-hist" style={{display:"flex",alignItems:"center",gap:8,padding:"8px 0",borderBottom:`1px solid ${C.border}`,fontSize:12,color:C.text}}>
        <div style={{flex:1,minWidth:0}}>
          <div><b>+{_fmtPP(t.pp)} PP</b> <span style={{color:C.muted}}>· {_niceDay(t.day)}{t.freeze?` · ❄️ ${t.freeze}-day freeze`:""}</span></div>
          <div style={{color:C.muted,marginTop:2}}>{GEM_DEFS.filter(g=>t.gems[g.id]).map(g=>`${g.icon}×${t.gems[g.id]}`).join("  ")}</div>
        </div>
        {t.day===today&&<button data-testid="trade-undo" onClick={()=>onGemTrade(member.id,t.id,null)} style={{padding:"5px 10px",borderRadius:8,border:`1.5px solid ${C.border}`,background:"none",color:C.text,fontSize:11,fontWeight:700,cursor:"pointer"}}>Undo</button>}
      </div>)}
    </div>}
  </div>;
}

function GemVaultDrawerImpl({member, logs, allMembers, onGemTrade, onClose}){
  const earnedCounts = computeGemVault(member, logs);
  const counts = computeGemHeld(member, logs);
  const traded = computeGemTraded(member, logs);
  const total = Object.values(earnedCounts).reduce((s,v)=>s+v, 0);
  const heldTotal = Object.values(counts).reduce((s,v)=>s+v, 0);
  const [view, setView] = useState("vault");
  const [show, setShow] = useState(null);
  const fzUntil = gemFreezeUntil(logs, member.id, todayStr());
  const fz = gemFreezeInfo(logs, member.id, todayStr());
  const rarityOrder = ["Legendary","Epic","Rare","Uncommon","Common"];
  const rarityIcons = {Legendary:"🌟",Epic:"🔵",Rare:"🟡",Uncommon:"⚪",Common:"🟤"};
  const byRarity = {};
  for(const g of GEM_DEFS){
    if(!byRarity[g.rarity]) byRarity[g.rarity] = [];
    byRarity[g.rarity].push({...g, count: counts[g.id]||0});
  }

  return <>
    <div className="ff-scrim" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:400}}/>
    <div className="ff-drawer" style={{position:"fixed",top:0,right:0,height:"100%",width:"min(420px,94vw)",
      background:C.surface,zIndex:401,boxShadow:"-8px 0 40px rgba(0,0,0,0.2)",
      display:"flex",flexDirection:"column",animation:"slideInRight 0.28s cubic-bezier(0.4,0,0.2,1)"}}>
      <style>{`@keyframes slideInRight{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>

      {/* Drawer header */}
      <div style={{background:"var(--fx-grad,linear-gradient(135deg,#1a1a2e,#16213e))",padding:"20px 20px 16px",flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:12}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:26}}><Face m={member}/></span>
            <div>
              <div style={{fontSize:16,fontWeight:800,color:"#fff"}}>💎 Gem Vault</div>
              <div style={{fontSize:11,color:"rgba(255,255,255,0.5)"}}>{member.name}</div>
            </div>
          </div>
          <button onClick={onClose} style={{background:"rgba(255,255,255,0.1)",border:"none",
            borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:18,color:"rgba(255,255,255,0.6)"}}>×</button>
        </div>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div style={{fontSize:28,fontWeight:900,color:"#F9A825"}}>{total} <span style={{fontSize:13,color:"rgba(255,255,255,0.5)",fontWeight:400}}>gems collected</span></div>
          {heldTotal!==total&&<div data-testid="gems-held" style={{fontSize:12,color:"rgba(255,255,255,0.7)",fontWeight:700,textAlign:"right"}}>{heldTotal} in vault<br/><span style={{fontWeight:400,color:"rgba(255,255,255,0.45)"}}>{total-heldTotal} traded</span></div>}
        </div>
        {fz&&<div data-testid="vault-frozen" style={{marginTop:10,fontSize:12,fontWeight:700,color:"#BFE0FF",background:"rgba(80,160,255,0.18)",border:"1px solid rgba(140,200,255,0.35)",borderRadius:10,padding:"8px 10px"}}>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            {!fz.pending&&<span data-testid="freeze-days" style={{fontSize:22,fontWeight:900,color:"#fff",lineHeight:1}}>{fz.left}</span>}
            <span>❄️ {fz.text}</span>
          </div>
          <div style={{display:"flex",gap:3,marginTop:7}}>{Array.from({length:fz.total},(_,i)=>{ const done=!fz.pending&&i<fz.total-fz.left; const cur=!fz.pending&&i===fz.total-fz.left;
            return <div key={i} style={{flex:1,height:5,borderRadius:3,background:done?"rgba(255,255,255,0.15)":cur?"#fff":"#6FB8FF",boxShadow:cur?"0 0 6px #fff":"none"}}/>; })}</div>
        </div>}
        {onGemTrade&&view==="vault"&&<button data-testid="open-trade" onClick={()=>setView("trade")} style={{marginTop:12,width:"100%",padding:"10px 0",borderRadius:10,border:"none",cursor:"pointer",
          background:"linear-gradient(135deg,#F9A825,#FF7043)",color:"#2B1A00",fontWeight:900,fontSize:14}}>💱 Trade gems for PP</button>}
      </div>

      {/* Drawer content */}
      <div style={{flex:1,overflowY:"auto",padding:"16px 20px 24px"}}>
        {view==="trade"&&<GemTradePanel member={member} logs={logs} allMembers={allMembers} onGemTrade={onGemTrade} onBack={()=>setView("vault")} onShow={setShow}/>}
        {view==="vault"&&<>
        {/* Gems by rarity */}
        {rarityOrder.map(rarity=>{
          const gems = byRarity[rarity];
          if(!gems) return null;
          return <div key={rarity} style={{marginBottom:18}}>
            <div style={{fontSize:10,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:8}}>
              {rarityIcons[rarity]} {rarity.toUpperCase()}
            </div>
            <div style={{display:"flex",flexDirection:"column",gap:6}}>
              {gems.map(g=>{
                const isEarned = g.count > 0;
                return <div key={g.id} data-testid={"vault-row-"+g.id} style={{
                  display:"flex",alignItems:"center",justifyContent:"space-between",
                  padding:"12px 14px",borderRadius:12,
                  background:isEarned?`${g.color}12`:C.bg,
                  border:`1.5px solid ${isEarned?g.color:C.border}`,
                  opacity:isEarned?1:0.45,
                }}>
                  <div style={{display:"flex",alignItems:"center",gap:12}}>
                    <span style={{fontSize:24,filter:isEarned?"none":"grayscale(100%)"}}>{g.icon}</span>
                    <div>
                      <div style={{fontSize:13,fontWeight:700,color:isEarned?g.color:C.muted}}>{g.name}</div>
                      <div style={{fontSize:11,color:C.muted,marginTop:1}}>{g.desc}</div>
                    </div>
                  </div>
                  <div style={{fontSize:isEarned?22:14,fontWeight:900,
                    color:isEarned?g.color:C.muted,minWidth:44,textAlign:"right"}}>
                    {isEarned ? `×${g.count}` : "—"}
                    {traded[g.id]>0&&<div style={{fontSize:10,fontWeight:600,color:C.muted}}>{traded[g.id]} traded</div>}
                  </div>
                </div>;
              })}
            </div>
          </div>;
        })}

        {/* Legend */}
        <div style={{background:C.bg,borderRadius:12,padding:"14px 16px",
          border:`1px solid ${C.border}`,marginTop:4}}>
          <div style={{fontSize:10,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:10}}>HOW TO EARN</div>
          <div style={{display:"flex",flexDirection:"column",gap:6}}>
            {GEM_DEFS.map(g=>(
              <div key={g.id} style={{display:"flex",alignItems:"flex-start",gap:8}}>
                <span style={{fontSize:14,flexShrink:0}}>{g.icon}</span>
                <span style={{fontSize:11,color:C.muted,lineHeight:1.4}}>
                  <span style={{fontWeight:700,color:g.color}}>{g.name}:</span> {g.desc}
                </span>
              </div>
            ))}
          </div>
        </div>
        </>}
      </div>
    </div>
    {show&&<GemTradeShow {...show} member={member} onDone={()=>setShow(null)}/>}
  </>;
}

const GemVaultDrawer=withSlide(GemVaultDrawerImpl);
function GemVaultCard({member, logs, allMembers, onGemTrade}){
  const total = Object.values(computeGemVault(member, logs)).reduce((s,v)=>s+v, 0);
  const counts = computeGemHeld(member, logs);
  const frozen = gemFreezeInfo(logs, member.id, todayStr());
  const [showDrawer, setShowDrawer] = useState(false);
  const prevGems=useRef(null);
  useEffect(()=>{ if(prevGems.current!==null&&total>prevGems.current) sfx("gem",350); prevGems.current=total; },[total]);

  const rarityOrder = ["Legendary","Epic","Rare","Uncommon","Common"];
  const earned = GEM_DEFS.filter(g=>counts[g.id]>0).sort((a,b)=>
    rarityOrder.indexOf(a.rarity) - rarityOrder.indexOf(b.rarity)
  );

  return <>
    {/* Compact card — tap to open drawer */}
    <div onClick={()=>setShowDrawer(true)} style={{
      background:"var(--fx-grad,linear-gradient(135deg,#1a1a2e,#16213e))",
      border:"1.5px solid #2a2a4e",borderRadius:16,marginBottom:12,
      padding:"14px 16px",cursor:"pointer",
    }}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
        <div style={{flex:1}}>
          <div style={{fontSize:10,fontWeight:700,color:"rgba(255,255,255,0.5)",
            letterSpacing:0.5,marginBottom:6}}>💎 GEM VAULT{frozen&&<span data-testid="card-frozen" style={{marginLeft:6,color:"#9FD0FF"}}>❄️ FROZEN · {frozen.short.toUpperCase()}</span>}</div>
          <div style={{display:"flex",alignItems:"center",gap:4,flexWrap:"wrap"}}>
            {earned.length === 0
              ? <span style={{fontSize:12,color:"rgba(255,255,255,0.35)"}}>No gems yet — start earning!</span>
              : <>
                  {earned.slice(0,7).map(g=>(
                    <Pop key={g.id} v={counts[g.id]} cls="ff-spark" style={{fontSize:20,lineHeight:1}}>
                      {g.icon}
                      {counts[g.id]>1&&<sup style={{fontSize:9,color:"rgba(255,255,255,0.7)",
                        fontWeight:700,marginLeft:1}}>×{counts[g.id]}</sup>}
                    </Pop>
                  ))}
                  {earned.length>7&&<span style={{fontSize:11,color:"rgba(255,255,255,0.4)",marginLeft:4}}>
                    +{earned.length-7} more
                  </span>}
                </>
            }
          </div>
        </div>
        <div style={{textAlign:"right",marginLeft:12}}>
          <Pop v={total} style={{fontSize:22,fontWeight:900,color:"#F9A825"}}>{total}</Pop>
          <div style={{fontSize:10,color:"rgba(255,255,255,0.4)"}}>total gems</div>
          <div style={{fontSize:11,color:"rgba(255,255,255,0.35)",marginTop:2}}>Tap to view ›</div>
        </div>
      </div>
    </div>
    {showDrawer&&<GemVaultDrawer member={member} logs={logs} allMembers={allMembers} onGemTrade={onGemTrade} onClose={()=>setShowDrawer(false)}/>}
  </>;
}

function GapTrackerCard({member, target, logs}){
  const s = computeGapStats(member, target, logs);
  const [expanded, setExpanded] = useState(true);
  const [showAllMonths, setShowAllMonths] = useState(false);
  const [showNeeded, setShowNeeded] = useState(false);
  const fmt = n => Math.abs(Math.round(n)).toLocaleString();
  const sgn = n => (n<0?"−":"+")+fmt(n);
  const behind = s.gap > 0, ahead = s.gap < 0;
  const monthLabel = new Date(s.monthStart+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"});
  // From the member's point of view: did they out-earn the target this month?
  const gaining = s.monthChange < 0, losing = s.monthChange > 0;
  const good = "#4CAF50", bad = "#FF5252", neutral = "rgba(255,255,255,0.55)";
  const monthColor = gaining ? good : losing ? bad : neutral;
  const monthWord = gaining ? (behind ? "closed" : "lead up") : losing ? (behind ? "widened" : "lead down") : "no change";
  const row = {display:"flex",justifyContent:"space-between",alignItems:"baseline",padding:"7px 0",borderBottom:`1px solid ${C.border}`};
  const lab = {fontSize:11,color:C.muted};
  const val = {fontSize:13,fontWeight:800,color:C.text};
  const head = {fontSize:10,color:C.muted,fontWeight:700,letterSpacing:0.5};
  const arrow = d => d>0 ? {t:"▲",c:good} : d<0 ? {t:"▼",c:bad} : {t:"▬",c:C.muted};
  const cols = {display:"grid",gridTemplateColumns:"84px 1fr 1fr 1fr",gap:6,padding:"7px 0",borderBottom:`1px solid ${C.border}`,alignItems:"baseline"};
  const num = {fontSize:12,fontWeight:700,color:C.text,textAlign:"right"};
  const shownMonths = showAllMonths ? s.months : s.months.slice(0,4);
  const paceRow = (name, pace, mo) => <div style={{padding:"7px 0",borderBottom:`1px solid ${C.border}`}}>
    <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}>
      <span style={lab}>{name}</span>
      <span style={val}>{pace<0?"−":""}{fmt(pace)} /day{mo&&<span style={{color:arrow(mo.dir).c,marginLeft:6,fontSize:11}}>{arrow(mo.dir).t}</span>}</span>
    </div>
    {mo&&<div style={{fontSize:10,color:C.muted,textAlign:"right",marginTop:2}}>last 14 days {mo.recent<0?"−":""}{fmt(mo.recent)} · the 14 before {mo.prior<0?"−":""}{fmt(mo.prior)}{mo.dir>0?" · rising":mo.dir<0?" · slowing":" · steady"}</div>}
  </div>;

  return <div style={{background:C.surface,border:`1.5px solid ${C.border}`,borderRadius:16,marginBottom:12,overflow:"hidden"}}>
    <div onClick={()=>setExpanded(e=>!e)} style={{padding:"12px 16px",cursor:"pointer",background:"var(--fx-grad,linear-gradient(135deg,#1a1a2e,#16213e))",
      display:"flex",alignItems:"center",justifyContent:"space-between"}}>
      <div>
        <div style={{fontSize:11,fontWeight:700,color:"rgba(255,255,255,0.5)",letterSpacing:0.5,marginBottom:2}}>🏃 GAP TRACKER</div>
        <div style={{fontSize:13,fontWeight:700,color:"#fff"}}>
          {behind ? `${fmt(s.gap)} PP behind ${target.name}` : ahead ? `${fmt(s.gap)} PP ahead of ${target.name}` : `Level with ${target.name}`}
        </div>
      </div>
      <div style={{display:"flex",alignItems:"center",gap:8}}>
        <div style={{textAlign:"right"}}>
          <div style={{fontSize:11,color:monthColor,fontWeight:700}}>{s.monthChange===0?"":(gaining?"▼ ":"▲ ")}{fmt(s.monthChange)} PP</div>
          <div style={{fontSize:10,color:"rgba(255,255,255,0.4)"}}>{monthWord} since {monthLabel}</div>
        </div>
        <span style={{color:"rgba(255,255,255,0.4)",fontSize:14}}>{expanded?"▾":"▸"}</span>
      </div>
    </div>

    {expanded&&<div style={{padding:"6px 16px 14px"}}>
      {s.closedMonth&&<div style={{margin:"10px 0 2px",padding:"8px 10px",borderRadius:8,background:"rgba(120,120,160,0.10)",fontSize:11,color:C.text}}>
        <strong>{s.closedMonth.label} closed:</strong> {member.name} {sgn(s.closedMonth.my)} · {target.name} {sgn(s.closedMonth.tg)} → gap {s.closedMonth.change>0?"widened":s.closedMonth.change<0?"closed":"unchanged"} by {fmt(s.closedMonth.change)} PP
      </div>}

      <div style={{...head,marginTop:10}}>MONTH BY MONTH (net PP earned)</div>
      <div style={{...cols,paddingBottom:4}}>
        <span style={lab}></span><span style={{...lab,textAlign:"right"}}>{member.name}</span><span style={{...lab,textAlign:"right"}}>{target.name}</span><span style={{...lab,textAlign:"right"}}>Gap change</span>
      </div>
      {shownMonths.map(m=>(
        <div key={m.key} style={cols}>
          <span style={{...lab,fontWeight:m.partial?800:600,color:m.partial?C.text:C.muted}}>{m.label}{m.partial?" ·":""}{m.partial&&<span style={{fontWeight:600,fontSize:9}}> so far</span>}</span>
          <span style={num}>{sgn(m.my)}</span>
          <span style={num}>{sgn(m.tg)}</span>
          <span style={{...num,color:m.change<0?good:m.change>0?bad:C.text}}>{m.change===0?"0":sgn(m.change)}</span>
        </div>
      ))}
      {s.months.length>4&&<div onClick={()=>setShowAllMonths(v=>!v)} style={{fontSize:11,color:C.muted,cursor:"pointer",padding:"8px 0 0",fontWeight:600}}>
        {showAllMonths?"Show fewer months ▴":`Show all ${s.months.length} months ▾`}</div>}
      <div style={{fontSize:10,color:C.muted,marginTop:4}}>Green = {member.name} out-earned {target.name} that month; red = {target.name} out-earned {member.name}.</div>

      <div style={{...head,marginTop:14}}>PACE · last {s.paceDays} full day{s.paceDays===1?"":"s"} (net PP per day)</div>
      {paceRow(member.name, s.myPace, s.momentum&&s.momentum.my)}
      {paceRow(target.name, s.tgPace, s.momentum&&s.momentum.tg)}
      <div style={row}><span style={lab}>{behind?(s.closePerDay>0?"Gap shrinks by":s.closePerDay<0?"Gap grows by":"Gap steady"):(s.closePerDay>0?"Lead grows by":s.closePerDay<0?"Lead shrinks by":"Lead steady")}</span>
        <span style={{...val,color:s.closePerDay>0?good:s.closePerDay<0?bad:C.text}}>{fmt(s.closePerDay)} PP/day</span></div>

      {behind&&<>
        <div style={{...head,marginTop:14}}>CATCHING {target.name.toUpperCase()}</div>
        <div style={{fontSize:12,fontWeight:700,marginTop:6,color:s.daysToCatch?good:bad}}>
          {s.daysToCatch
            ? (s.daysToCatch>730 ? `More than 2 years away at current paces` : `At current paces: ${s.daysToCatch<14?`~${s.daysToCatch} day${s.daysToCatch===1?"":"s"}`:`~${Math.ceil(s.daysToCatch/7)} weeks`} (${new Date(s.catchDate+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})})`)
            : `Not closing at current paces`}
        </div>
        <div onClick={()=>setShowNeeded(v=>!v)} style={{fontSize:11,color:C.muted,cursor:"pointer",padding:"8px 0 2px",fontWeight:700}}>
          {showNeeded?"▾":"▸"} What would it take to catch up?</div>
        {showNeeded&&<>
          <div style={{fontSize:10,color:C.muted,margin:"2px 0 4px"}}>PP/day needed if {target.name} keeps their pace. For comparison, {member.name}'s best:</div>
          <div style={row}><span style={lab}>Best 28-day pace</span><span style={val}>{s.myBest28===null?"not enough history yet":fmt(s.myBest28)+" /day"}</span></div>
          <div style={row}><span style={lab}>Best single day</span><span style={val}>{s.myBestDay?fmt(s.myBestDay.v)+" PP":"–"}{s.myBestDay&&<span style={{fontWeight:600,color:C.muted,fontSize:11}}> ({new Date(s.myBestDay.date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"})})</span>}</span></div>
          {[{d:30,v:s.needed30},{d:90,v:s.needed90},{d:180,v:s.needed180}].map(({d,v})=>{
            const within = s.myBest28!==null && v<=s.myBest28;
            return <div key={d} style={{padding:"7px 0",borderBottom:`1px solid ${C.border}`}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"baseline"}}><span style={lab}>Close in {d} days</span>
                <span style={val}>{fmt(v)} /day <span style={{fontWeight:600,color:C.muted,fontSize:11}}>({v>s.myPace?"+"+fmt(v-s.myPace)+" vs now":"below current pace"})</span></span></div>
              {s.myBest28!==null&&<div style={{fontSize:10,textAlign:"right",marginTop:2,color:within?good:bad}}>{within?`✓ within your best 28-day pace`:`above your best 28-day pace by ${fmt(v-s.myBest28)}`}</div>}
            </div>;
          })}
        </>}
      </>}
    </div>}
  </div>;
}

// Replays a short animation on an element each time `v` changes (never on first paint).
// Lets a side drawer slide out before it unmounts (the CSS reacts to the .ff-closing wrapper).
function withSlide(Impl){
  return function SlideDrawer(props){
    const[closing,setClosing]=useState(false);
    const t=useRef(null);
    useEffect(()=>()=>clearTimeout(t.current),[]);
    const close=()=>{ if(closing) return; setClosing(true); t.current=setTimeout(()=>{ props.onClose&&props.onClose(); },200); };
    return <div className={closing?"ff-closing":undefined} style={{display:"contents"}}><Impl {...props} onClose={close}/></div>;
  };
}
// Member picture: a small uploaded photo when set, otherwise the emoji.
function Face({m,fill,fallback}){
  if(m&&m.photo) return <img src={m.photo} alt="" draggable={false} style={fill?{width:"100%",height:"100%",borderRadius:"50%",objectFit:"cover",display:"block"}:{width:"1.15em",height:"1.15em",borderRadius:"50%",objectFit:"cover",verticalAlign:"middle"}}/>;
  return <>{(m&&m.emoji)||fallback||""}</>;
}
function Pop({v,cls="ff-pop",style,children}){
  const ref=useRef(null); const first=useRef(true);
  useEffect(()=>{
    if(first.current){ first.current=false; return; }
    const el=ref.current; if(!el) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    const t=setTimeout(()=>{ try{ el.classList.remove(cls); }catch{} },900);
    return ()=>clearTimeout(t);
  },[v]);
  return <span ref={ref} style={{display:"inline-block",...style}}>{children}</span>;
}
// Floating "+N PP" that rises from the hero card when power points go up.
function PPFloat({total}){
  const prev=useRef(null);
  const[gain,setGain]=useState(null);
  useEffect(()=>{
    const p=prev.current; prev.current=total;
    if(p===null||total<=p) return;
    const d=total-p; if(d>20000) return; // ignore big jumps from data refreshes
    if(Date.now()-SFX.lastEgg>1500) sfx("log");
    setGain({d,k:Date.now()});
    const t=setTimeout(()=>setGain(null),1600);
    return ()=>clearTimeout(t);
  },[total]);
  if(!gain) return null;
  return <div key={gain.k} className="ff-floatup" aria-hidden="true" style={{position:"absolute",right:22,top:"38%",fontWeight:800,fontSize:18,color:"#FFD700",pointerEvents:"none",zIndex:3}}>+{gain.d.toLocaleString()} PP</div>;
}
function CountUp({value}){
  const[shown,setShown]=useState(value);
  const prev=useRef(null);
  useEffect(()=>{
    let reduce=false; try{ reduce=window.matchMedia("(prefers-reduced-motion: reduce)").matches; }catch{}
    const from=prev.current===null?Math.round(value*0.9):prev.current;
    prev.current=value;
    if(reduce||from===value){ setShown(value); return; }
    let raf, t0=null; const D=800;
    const step=(t)=>{ if(t0===null) t0=t; const k=Math.min(1,(t-t0)/D), e=1-Math.pow(1-k,3);
      setShown(Math.round(from+(value-from)*e)); if(k<1) raf=requestAnimationFrame(step); };
    raf=requestAnimationFrame(step);
    return ()=>{ cancelAnimationFrame(raf); setShown(value); };
  },[value]);
  return <>{shown.toLocaleString()}</>;
}
function MemberCard({member,logs,allMembers,onLogAll,onEggChange,onEdit,onNewBadge,year,month,theme,onOpenPP,onGrowthSave,onGkSave,onGkUpdate,onGkDelete,onBraverySave,onBraveryDelete,onBraveryUpdate,onIllnessSave,onIllnessDelete,onOlympiadSave,onOlympiadDelete,onOlympiadUpdate,onGoldenGoalSave,onGoldenGoalDelete,onGemTrade,onBadgeTrade,onDeleteEntry,onWrapped}){
  const today=todayStr();
  const[showCal,setShowCal]=useState(true);
  const[showBadges,setShowBadges]=useState(false);
  const[showGoldenGoal,setShowGoldenGoal]=useState(false);
  const[showStats,setShowStats]=useState(false);
  const[showGrowth,setShowGrowth]=useState(false);
  const[showGK,setShowGK]=useState(false);
  const[showBravery,setShowBravery]=useState(false);
  const[showIllness,setShowIllness]=useState(false);
  const[showOlympiad,setShowOlympiad]=useState(false);
  const[showHeatmap,setShowHeatmap]=useState(false);
  const[mysteryReveal,setMysteryReveal]=useState(null); // {normalPP, bonusPP}
  const[modal,setModal]=useState(null);
  const todayRef=useRef(null);
  const[todayVisible,setTodayVisible]=useState(true);
  useEffect(()=>{
    const el=todayRef.current; if(!el||typeof IntersectionObserver==="undefined") return;
    const io=new IntersectionObserver(([e])=>setTodayVisible(e.isIntersecting),{threshold:0.2,rootMargin:"-72px 0px 0px 0px"}); // 72px = sticky top bar
    io.observe(el); return ()=>io.disconnect();
  },[]);
  const ppData = computePowerPoints(member, logs);
  const ppLevel = getLevel(ppData.total, member);
  const ppNext = getNextLevel(ppData.total, member);

  const acts=member.activities||[];
  const avgPct=memberConsPct(member,logs,year,month);
  const bestStreak=memberStreakCount(member,logs);

  const todayStats=acts.map(a=>{const l=getActivityLogs(logs,member.id,a.id)[today];return{act:a,log:l};});
  const doneToday=todayStats.filter(x=>x.log&&x.log.status!=="skipped");
  const loggedCount=doneToday.length;

  const fs=computeFamStats(allMembers,logs);
  const memberOverride = (member.alternating && acts.length>1) ? computeMemberLevelStats(member,logs) : {};
  const allEarned=new Set(acts.flatMap(a=>earnedBadges(getActivityLogs(logs,member.id,a.id),a.target,a.unit,{...fs,...memberOverride})));
  const personalBadges=getMemberBadges(member);
  const {levelHistory:memberLevelHistory, total:memberPPTotal2} = computePowerPoints(member, logs);
  const levelCount = PP_LEVELS.filter(l => memberPPTotal2 >= l.pp).length;

  const dCount=daysInMonth(year,month);
  const firstDay=firstDayOfMonth(year,month);
  const calDays=[];
  for(let i=0;i<firstDay;i++) calDays.push(null);
  for(let d=1;d<=dCount;d++) calDays.push(`${year}-${String(month+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`);

  const themeAccent = (THEMES.find(t=>t.id===theme)||THEMES[0]).accent;
  const[hovered,setHovered]=useState(false);

  return <div className="mc">
    <div className="ff-card ff-in" style={{padding:20,borderTop:`3px solid ${themeAccent}`}}>
    {/* Header */}
    <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:10,flexWrap:"wrap"}}>
      <div style={{display:"flex",alignItems:"center",gap:10}}>
        <div style={{
          width:44,height:44,borderRadius:"50%",background:member.color+"22",
          border:`1.5px solid ${member.color}55`,display:"flex",alignItems:"center",justifyContent:"center",
          fontSize:22,flexShrink:0,
        }}><Face m={member}/></div>
        <div>
          <div style={{fontWeight:700,fontSize:16}}>{member.name}</div>
          <div style={{fontSize:11,color:C.muted}}>{acts.map(a=>`${a.name} (${a.target}${a.unit})`).join(" · ")}</div>
        </div>
      </div>
      <div style={{display:"flex",gap:6,alignItems:"center"}}>
        {bestStreak>0&&<div style={{display:"flex",alignItems:"center",gap:4,background:member.color+"18",border:`1px solid ${member.color}44`,borderRadius:99,padding:"3px 10px"}}>
          <span>🔥</span><span style={{fontSize:12,fontWeight:700,color:member.color}}>{bestStreak}d streak</span>
        </div>}
        {(()=>{const sl=4-shieldsUsed(logs,member.id,acts);return sl<4&&<div style={{display:"flex",alignItems:"center",gap:3,background:"var(--t-blue)",border:"1px solid var(--tb-blue)",borderRadius:99,padding:"3px 9px"}}>
          <span style={{fontSize:11}}>🛡️</span><span style={{fontSize:11,fontWeight:700,color:"var(--ink-blue)"}}>{sl} left</span>
        </div>;})()}
        <button onClick={()=>onEdit(member)} style={{background:"none",border:`1px solid ${C.border}`,borderRadius:8,padding:"4px 10px",cursor:"pointer",fontSize:12,color:C.muted}}>✏️ Edit</button>
      </div>
    </div>

    {/* Badges + Stats footer */}
    <div style={{marginTop:14,paddingTop:14,borderTop:`1px solid ${C.border}`,display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,flexWrap:"wrap"}}>
      <span style={{fontSize:12,color:C.muted}}><span style={{fontWeight:700,color:C.text}}>{allEarned.size + levelCount}</span> / {personalBadges.length + PP_LEVELS.length} badges earned</span>
      <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
        {onWrapped&&<button data-testid="wr-open" onClick={()=>onWrapped(member.id,year,month)} title={`${MONTHS_LONG[month]} ${year} Wrapped`} style={{background:"linear-gradient(120deg,#5B21B6,#BE185D)",border:"none",borderRadius:8,padding:"6px 12px",cursor:"pointer",fontWeight:700,fontSize:12,color:"#FFFFFF"}}>🎁 Wrapped</button>}
        <button onClick={()=>setShowStats(true)} style={{background:"none",border:`1px solid ${C.border}`,borderRadius:8,padding:"6px 12px",cursor:"pointer",fontWeight:600,fontSize:12,color:C.muted}}>📊 Stats</button>
        <button onClick={()=>setShowGrowth(true)} style={{background:"none",border:`1px solid ${C.border}`,borderRadius:8,padding:"6px 12px",cursor:"pointer",fontWeight:600,fontSize:12,color:C.muted}}>📏 Growth</button>
        {member.gkEnabled&&<button onClick={()=>setShowGK(true)} style={{background:"none",border:"1px solid #7E57C2",borderRadius:8,padding:"6px 12px",cursor:"pointer",fontWeight:600,fontSize:12,color:"#7E57C2"}}>🧠 GK</button>}
        {member.braveryEnabled&&<button onClick={()=>setShowBravery(true)} style={{background:"none",border:"1px solid #F57C00",borderRadius:8,padding:"6px 12px",cursor:"pointer",fontWeight:600,fontSize:12,color:"#F57C00"}}>🦁 Bravery</button>}
        {member.illnessEnabled&&<button onClick={()=>setShowIllness(true)} style={{background:"none",border:"1px solid #8E5FA8",borderRadius:8,padding:"6px 12px",cursor:"pointer",fontWeight:600,fontSize:12,color:"#8E5FA8"}}>🤒 Illness</button>}
        {member.id==="son"&&<button onClick={()=>setShowOlympiad(true)} style={{background:"none",border:"1px solid #F9A825",borderRadius:8,padding:"6px 12px",cursor:"pointer",fontWeight:600,fontSize:12,color:"var(--ink-orange)"}}>🏅 Olympiad</button>}
        <button onClick={()=>setShowGoldenGoal(true)} style={{background:"none",border:"1.5px solid #C8860A",borderRadius:8,padding:"6px 12px",cursor:"pointer",fontWeight:700,fontSize:12,color:"var(--ink-brown)"}}>🥇 Golden Goal</button>
        <button onClick={()=>setShowBadges(true)} style={{background:member.color,color:"#fff",border:"none",borderRadius:8,padding:"7px 14px",cursor:"pointer",fontWeight:700,fontSize:12}}>🏆 Badges</button>
      </div>
    </div>
    </div>
    <div ref={todayRef} className="mc-today ff-card ff-in" style={{padding:"14px 18px",borderLeft:`4px solid ${member.color}`}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:14,flexWrap:"wrap"}}>
        <div style={{flex:"1 1 280px",minWidth:0}}>
          <div style={{display:"flex",alignItems:"baseline",gap:10,flexWrap:"wrap",marginBottom:6}}>
            <span style={{fontSize:11,fontWeight:700,letterSpacing:0.9,color:C.muted}}>TODAY</span>
            <span style={{fontSize:12,color:C.muted}}>{new Date(today+"T00:00:00").toLocaleDateString("en-IN",{weekday:"short",day:"numeric",month:"short"})}</span>
            {bestStreak>0&&<span title="Current streak" style={{fontSize:12,fontWeight:700,color:"var(--ink-orange)"}}>🔥 {bestStreak}-day streak</span>}
          </div>
          {loggedCount===0
            ?<span style={{fontSize:14,color:C.muted}}>Nothing logged yet today</span>
            :<div style={{display:"flex",flexWrap:"wrap",gap:"6px 8px"}}>
              {doneToday.map(({act,log})=><Pop key={act.id} v={log.value} style={{fontSize:13,fontWeight:700,padding:"3px 10px",borderRadius:99,
                background:(log.value>=act.target?C.done:C.partial)+"22",color:log.value>=act.target?C.done:C.partial}}>
                {log.value>=act.target?"✓":"◐"} {act.name}: {log.value}{act.unit}
              </Pop>)}
              {!member.alternating&&todayStats.filter(x=>!(x.log&&x.log.status!=="skipped")).map(({act})=>
                <span key={act.id} style={{fontSize:13,padding:"3px 10px",borderRadius:99,border:`1px dashed ${C.border}`,color:C.muted}}>○ {act.name}</span>)}
            </div>}
        </div>
        <button onClick={()=>setModal(today)} style={{background:member.color,color:"#fff",border:"none",borderRadius:10,padding:"10px 20px",cursor:"pointer",fontWeight:700,fontSize:14,whiteSpace:"nowrap",flexShrink:0}}>
          {loggedCount>0?"Edit":"Log today"}
        </button>
      </div>
    </div>
    <div className="mc-hero mc-w ff-in" style={{display:"flex",flexDirection:"column"}}>
    {/* Power Points Banner */}
    <div className="ff-lift" onClick={()=>onOpenPP&&onOpenPP(member.id)} style={{flex:1,
      background:"var(--hero)",
      borderRadius:16,padding:"22px 26px",marginBottom:0,cursor:"pointer",
      display:"flex",alignItems:"center",justifyContent:"space-between",
      transition:"opacity 0.15s",position:"relative",overflow:"hidden",
    }}
    onMouseEnter={e=>e.currentTarget.style.opacity="0.9"}
    onMouseLeave={e=>e.currentTarget.style.opacity="1"}>
      <div>
        <div style={{fontSize:10,fontWeight:700,color:"rgba(255,255,255,0.4)",letterSpacing:1,marginBottom:2}}>⚡ POWER POINTS</div>
        <div style={{fontSize:40,fontWeight:800,letterSpacing:-1.2,color:"#FFD700",lineHeight:1.05,fontVariantNumeric:"tabular-nums"}}><Pop v={ppData.total}><CountUp value={ppData.total}/></Pop></div>
        {ppData.weekPP>0&&<div style={{fontSize:10,color:"rgba(255,255,255,0.4)",marginTop:2}}>+{ppData.weekPP.toLocaleString()} this week</div>}
      </div>
      <div title="See all levels" onClick={e=>{e.stopPropagation();onOpenPP&&onOpenPP(member.id,"levels");}}
        style={{textAlign:"right",cursor:"pointer",borderRadius:8,padding:"2px 4px",margin:"-2px -4px"}}
        onMouseEnter={e=>e.currentTarget.style.background="rgba(255,255,255,0.08)"}
        onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
        <div style={{fontSize:22}}>{ppLevel.icon}</div>
        <div style={{fontSize:12,fontWeight:700,color:"#FFD700"}}>{ppLevel.title}</div>
        <div style={{fontSize:10,color:"rgba(255,255,255,0.4)"}}>Level {ppLevel.level} · 📖 levels ›</div>
        {ppNext&&<div style={{fontSize:9,color:"rgba(255,255,255,0.35)",marginTop:2}}>{(ppNext.pp-ppData.total).toLocaleString()} to {ppNext.icon} {ppNext.title}</div>}
      </div>
      <PPFloat total={ppData.total}/>
      {ppNext&&<div style={{position:"absolute",bottom:0,left:0,right:0,height:3,background:"rgba(255,255,255,0.1)",borderRadius:"0 0 12px 12px",overflow:"hidden"}}>
        <div style={{height:"100%",width:`${Math.round(((ppData.total-ppLevel.pp)/(ppNext.pp-ppLevel.pp))*100)}%`,background:"linear-gradient(90deg,#FFD700,#FFA500)",transition:"width 0.9s cubic-bezier(.2,.8,.2,1)"}}/>
      </div>}
    </div>

    </div>
    <div className="mc-cons ff-card ff-in" style={{padding:"14px 20px"}}>
    {/* Consistency */}
    <div style={{marginBottom:12}}>
      <div style={{display:"flex",justifyContent:"space-between",marginBottom:4}}>
        <span style={{fontSize:11,color:C.muted}}>Month consistency</span>
        <span style={{fontSize:11,fontWeight:700,color:avgPct>=80?C.done:avgPct>=50?C.partial:C.missed}}>{avgPct}%</span>
      </div>
      <ConsistencyBar pct={avgPct}/>
    </div>

    {/* Month summary */}
    {(()=>{
      const {done, missed, remaining} = memberMonthSummary(member, logs, year, month);
      const used=shieldsUsed(logs,member.id,acts);
      const left=4-used;
      return <div style={{display:"flex",gap:12,marginBottom:0,marginTop:-6,flexWrap:"wrap"}}>
        <span style={{fontSize:12,color:C.done,fontWeight:600}}>✓ {done} done</span>
        <span style={{fontSize:12,color:C.missed,fontWeight:600}}>✗ {missed} missed</span>
        {used>0&&<span style={{fontSize:12,color:"var(--ink-blue)",fontWeight:600}}>🛡️ {used} used</span>}
        {used>0&&<span style={{fontSize:12,color:"#1976D2",fontWeight:600}}>🛡️ {left} left</span>}
        {remaining>0&&<span style={{fontSize:12,color:C.muted}}>{remaining} {remaining===1?'day':'days'} remaining</span>}
      </div>;
    })()}

    </div>
    <div className="mc-w ff-in">
    {/* Level path — current level and the next few */}
    <LevelPathStrip total={ppData.total} color={member.color} member={member} onOpen={()=>onOpenPP&&onOpenPP(member.id,"levels")}/>

    </div>
    <div className="mc-gem mc-w ff-in">
    {/* Gem Vault */}
    <GemVaultCard member={member} logs={logs} allMembers={allMembers} onGemTrade={onGemTrade}/>

    </div>
    {member.eggMeter&&<div className="mc-egg mc-w ff-in">
{/* Egg-O-Meter */}
    <EggMeter member={member} logs={logs} onEggChange={onEggChange} onNewBadge={onNewBadge}/>
    </div>}
    <div className="mc-w ff-in">
    {/* Gap Tracker — vs chosen target member; only shown on devices where it is switched on */}
    {member.chaseTarget&&gapVisibleOnDevice()&&(()=>{
      const target = (allMembers||[]).find(m=>m.id===member.chaseTarget);
      return target ? <GapTrackerCard member={member} target={target} logs={logs}/> : null;
    })()}

    </div>
    <div className="mc-pb mc-w ff-in">
    {/* PB Tile */}
    {(()=>{
      const pbs=acts.map(a=>{
        const al=getActivityLogs(logs,member.id,a.id);
        const today=todayStr();
        const entries=Object.entries(al).filter(([d])=>d<=today);
        let bestVal=0,bestDate=null;
        for(const[d,l]of entries){
          if(l.status!=="skipped"&&l.status!=="shielded"&&l.value>0){
            const sessionVals=l.sessions&&l.sessions.length>0?l.sessions:[l.value];
            const maxSession=Math.max(...sessionVals);
            if(maxSession>bestVal){bestVal=maxSession;bestDate=d;}
          }
        }
        return bestVal>0?{act:a,val:bestVal,date:bestDate}:null;
      }).filter(Boolean);
      if(!pbs.length) return null;
      return <div style={{
        background:"var(--t-yellow)",border:"1.5px solid #F9A825",
        borderRadius:10,padding:"10px 14px",marginBottom:12,
      }}>
        <div style={{fontSize:11,fontWeight:700,color:"var(--ink-orange)",letterSpacing:0.5,marginBottom:6}}>👑 PERSONAL BEST{pbs.length>1?"S":""}</div>
        {pbs.map(({act,val,date})=>(
          <div key={act.id} style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",marginBottom:pbs.length>1?4:0}}>
            <div style={{display:"flex",alignItems:"baseline",gap:8}}>
              {pbs.length>1&&<span style={{fontSize:12,color:"var(--ink-brown)"}}>{act.name}</span>}
              <span style={{fontSize:22,fontWeight:800,color:"var(--ink-orange)",lineHeight:1}}>{val}</span>
              <span style={{fontSize:13,fontWeight:600,color:"var(--ink-orange)"}}>{act.unit}</span>
            </div>
            <span style={{fontSize:11,color:"var(--ink-brown)"}}>
              {date?new Date(date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):""}
            </span>
          </div>
        ))}
      </div>;
    })()}

    </div>
    <div className="ff-card ff-in" style={{padding:"16px 20px"}}>
    {/* Calendar */}
    <button onClick={()=>setShowCal(s=>!s)} style={{background:"none",border:"none",cursor:"pointer",fontSize:11,color:member.color,fontWeight:600,padding:0,marginBottom:8}}>
      {showCal?"▾ Hide calendar":"▸ Show calendar"}
    </button>
    {showCal&&<div style={{marginBottom:8}}>
      <div style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:2,marginBottom:3}}>
        {DAYS.map(d=><div key={d} style={{textAlign:"center",fontSize:9,color:C.muted,fontWeight:600}}>{d}</div>)}
      </div>
      <div key={`${year}-${month}`} style={{display:"grid",gridTemplateColumns:"repeat(7,1fr)",gap:2}}>
        {calDays.map((ds,i)=>ds===null?<div key={`e${i}`}/>:
          <CalCell key={ds} idx={i} dateStr={ds} member={member} logs={logs} isToday={ds===today} onClick={d=>setModal(d)} ppByDate={ppData.dailyEarned}/>)}
      </div>
      <div aria-label="Calendar legend" style={{display:"flex",flexWrap:"wrap",gap:"6px 14px",marginTop:12,fontSize:11,color:C.muted}}>
        {[[C.done,"Done"],["#2E8B57","Above target ⭐"],[C.empty,"Not logged"],[C.missed,"Skipped"],["var(--tb-blue)","Shielded 🛡️"],["var(--t-purple)","Sick 🤒"]].map(([c,l])=>
          <span key={l} style={{display:"inline-flex",alignItems:"center",gap:5}}><span style={{width:12,height:12,borderRadius:4,background:c,border:`1px solid ${C.border}`}}/>{l}</span>)}
        <span>👑 Personal best</span>
        <span style={{marginLeft:"auto"}}>Hover a day for details · click to log or edit</span>
      </div>
    </div>}

    </div>
    {showBadges&&<BadgeDrawer member={member} allEarned={allEarned} acts={acts} logs={logs} allMembers={allMembers} onBadgeTrade={onBadgeTrade} onClose={()=>setShowBadges(false)}/>}
    {showGoldenGoal&&<GoldenGoalDrawer member={member} logs={logs}
      onSave={onGoldenGoalSave} onDelete={onGoldenGoalDelete} onClose={()=>setShowGoldenGoal(false)}/>}
    {showStats&&<AllTimeStats member={member} logs={logs} onClose={()=>setShowStats(false)}/>}
    {showGrowth&&<GrowthDrawer member={member} logs={logs} onSave={onGrowthSave} onClose={()=>setShowGrowth(false)}/>}
    {showGK&&<GKDrawer member={member} logs={logs} onGkSave={onGkSave} onGkUpdate={onGkUpdate} onGkDelete={onGkDelete} onClose={()=>setShowGK(false)}/>}
    {showBravery&&<BraveryDrawer member={member} logs={logs} onBraverySave={onBraverySave} onBraveryDelete={onBraveryDelete} onBraveryUpdate={onBraveryUpdate} onClose={()=>setShowBravery(false)}/>}
    {showIllness&&<IllnessDrawer member={member} logs={logs} onIllnessSave={onIllnessSave} onIllnessDelete={onIllnessDelete} onClose={()=>setShowIllness(false)}/>}
    {showOlympiad&&<OlympiadDrawer member={member} logs={logs} onOlympiadSave={onOlympiadSave} onOlympiadDelete={onOlympiadDelete} onOlympiadUpdate={onOlympiadUpdate} onClose={()=>setShowOlympiad(false)}/>}
    {mysteryReveal&&<MysteryBonusReveal normalPP={mysteryReveal.normalPP} bonusPP={mysteryReveal.bonusPP} onClose={()=>setMysteryReveal(null)}/>}

    {!modal&&!todayVisible&&<button className="ff-fab ff-slideup" aria-label="Quick log (today)" onClick={()=>setModal(today)}>＋ Log</button>}
    {modal&&(member.alternating&&acts.length>1
      ?<AlternatingLogModal dateStr={modal} member={member} logs={logs} shieldsLeft={4-shieldsUsed(logs,member.id,acts)}
      onDeleteEntry={onDeleteEntry}
      onSaveAll={(entries,opts)=>{
        // Preserve the correct historical target if this entry already existed (so editing/adding a
        // session on an old date never gets silently re-stamped with today's current target).
        // Only stamp today's current target for entries that never existed before.
        const stampedEntries=entries.map(e=>{
          const act=acts.find(a=>a.id===e.actId);
          if(!act) return e;
          const existing=getActivityLogs(logs,member.id,e.actId)[modal];
          const preservedTarget = existing
            ? getHistoricalTarget(existing, e.actId, act.target, logs, member.id, modal)
            : act.target;
          return{...e,target:preservedTarget};
        });
        const prev=new Set(acts.flatMap(a=>earnedBadges(getActivityLogs(logs,member.id,a.id),a.target,a.unit,computeMemberLevelStats(member,logs))));
        onLogAll(member.id,modal,stampedEntries);
        setTimeout(()=>{
          const nextLogs={...logs,[member.id]:{...logs[member.id]}};
          for(const en of stampedEntries) nextLogs[member.id][en.actId]={...nextLogs[member.id]?.[en.actId],[modal]:{value:en.value,status:en.status,target:en.target}};
          const memberOverride=computeMemberLevelStats(member,nextLogs);
          const next=acts.flatMap(a=>{
            const en=stampedEntries.find(e=>e.actId===a.id);if(!en)return[];
            const nl={...getActivityLogs(logs,member.id,a.id),[modal]:{value:en.value,status:en.status,target:en.target}};
            return earnedBadges(nl,a.target,a.unit,memberOverride);
          });
          next.filter(id=>!prev.has(id)).forEach(id=>{const b=BADGES.find(x=>x.id===id);if(b)onNewBadge(b,member.name);});
          // Mystery bonus day check
          if(isMysteryBonusDay(member.id, modal)){
            // Calculate what normal PP would have been (without mystery multiplier)
            const entryForDay = stampedEntries[0];
            if(entryForDay && entryForDay.status !== "skipped" && entryForDay.status !== "shielded" && entryForDay.value > 0){
              const act = acts.find(a=>a.actId===entryForDay.actId||a.id===entryForDay.actId);
              const effectiveTarget = entryForDay.target || act?.target || 0;
              const normalPP = entryForDay.value > effectiveTarget*1.5 ? 300 : entryForDay.value > effectiveTarget ? 200 : entryForDay.value >= effectiveTarget ? 100 : 100;
              setTimeout(()=>setMysteryReveal({normalPP, bonusPP: normalPP*2}), 300);
            }
          }
          // PP level-up check
          const prevLevel=getLevel(computePowerPoints(member,logs).total,member);
          setTimeout(()=>{
            const newLevel=getLevel(computePowerPoints(member,logs).total,member);
            if(newLevel.level>prevLevel.level){
              onNewBadge({id:`pp_level_${newLevel.level}`,e:newLevel.icon,
                label:`Level ${newLevel.level}: ${newLevel.title}!`,
                desc:`You reached ${newLevel.title}! Keep going!`,
                tier:newLevel.level>=49?'gold':newLevel.level>=29?'silver':'bronze'},member.name);
            }
          },200);
        },50);
        if(!(opts&&opts.keepOpen)) setModal(null); // quick-log taps keep the sheet open
      }}
      onClose={()=>setModal(null)}/>
      :<LogModal dateStr={modal} member={member} logs={logs} shieldsLeft={4-shieldsUsed(logs,member.id,acts)}
        onDeleteEntry={onDeleteEntry}
        onSaveAll={entries=>{
          const stampedEntries=entries.map(e=>{
            const act=acts.find(a=>a.id===e.actId);
            if(!act) return e;
            const existing=getActivityLogs(logs,member.id,e.actId)[modal];
            const preservedTarget = existing
              ? getHistoricalTarget(existing, e.actId, act.target, logs, member.id, modal)
              : act.target;
            return{...e,target:preservedTarget};
          });
          const prev=new Set(acts.flatMap(a=>earnedBadges(getActivityLogs(logs,member.id,a.id),a.target,a.unit)));
          onLogAll(member.id,modal,stampedEntries);
          setTimeout(()=>{
            const next=acts.flatMap(a=>{const en=stampedEntries.find(e=>e.actId===a.id);if(!en)return[];const nl={...getActivityLogs(logs,member.id,a.id),[modal]:{value:en.value,status:en.status,target:en.target}};return earnedBadges(nl,a.target,a.unit);});
            next.filter(id=>!prev.has(id)).forEach(id=>{const b=BADGES.find(x=>x.id===id);if(b)onNewBadge(b,member.name);});
            // Mystery bonus day reveal
            if(isMysteryBonusDay(member.id, modal)){
              const doneEntries=stampedEntries.filter(e=>e.status!=="skipped"&&e.status!=="shielded"&&e.value>0);
              if(doneEntries.length>0){
                let normalPP=0;
                for(const e of doneEntries){
                  const act=acts.find(a=>a.id===e.actId);
                  const effectiveTarget=e.target||act?.target||0;
                  normalPP+=e.value>effectiveTarget*1.5?250:e.value>effectiveTarget?200:e.value>=effectiveTarget?100:50;
                }
                setTimeout(()=>setMysteryReveal({normalPP:normalPP*getStreakMultiplier(bestStreak), bonusPP:normalPP*getStreakMultiplier(bestStreak)*2}),300);
              }
            }
          },50);
          setModal(null);
        }}
        onClose={()=>setModal(null)}/>
    )}
  </div>;
}

// ── Edit Member Modal ─────────────────────────────────────────────────────────
function EditModal({member,isNew,allMembers,onSave,onDelete,onClose}){
  const[name,setName]=useState(member?.name??"");
  const[emoji,setEmoji]=useState(member?.emoji??"🏃");
  const[photo,setPhoto]=useState(member?.photo||"");
  const[photoMsg,setPhotoMsg]=useState("");
  function pickPhoto(e){
    const f=e.target.files&&e.target.files[0]; e.target.value=""; if(!f) return; setPhotoMsg("");
    const bad=()=>setPhotoMsg("Could not read that image. Try a different photo.");
    const rd=new FileReader();
    rd.onerror=bad;
    rd.onload=()=>{
      const img=new Image(); img.onerror=bad;
      img.onload=()=>{
        try{
          const S=72, c=document.createElement("canvas"); c.width=c.height=S;
          const g=c.getContext("2d"); const m=Math.min(img.width,img.height);
          g.drawImage(img,(img.width-m)/2,(img.height-m)/2,m,m,0,0,S,S);
          let q=0.72, url=c.toDataURL("image/jpeg",q);
          while(url.length>7000&&q>0.35){ q-=0.1; url=c.toDataURL("image/jpeg",q); }
          if(url.length>7000){ setPhotoMsg("That photo is too detailed. Try a simpler one."); return; }
          setPhoto(url);
        }catch{ bad(); }
      };
      img.src=rd.result;
    };
    rd.readAsDataURL(f);
  }
  const cOpts=["#5B8FD4","#D47B9E","#3D9E6E","#E8A838","#9B6FD4","#E05C5C","#5BC4C4","#E8873A"];
  const defaultColor=()=>{
    const usedColors=new Set((allMembers||[]).map(m=>m.color));
    return cOpts.find(c=>!usedColors.has(c)) ?? cOpts[0]; // fall back to first if all taken
  };
  const[color,setColor]=useState(member?.color ?? defaultColor());
  const[acts,setActs]=useState(member?.activities??[{id:Date.now().toString(),name:"",unit:"min",target:30}]);
  const[alternating,setAlternating]=useState(member?.alternating??false);
  const[stackPoints,setStackPoints]=useState(member?.stackPoints??false);
  const[eggMeter,setEggMeter]=useState(member?.eggMeter??false);
  const[gkEnabled,setGkEnabled]=useState(member?.gkEnabled??false);
  const[braveryEnabled,setBraveryEnabled]=useState(member?.braveryEnabled??false);
  const[illnessEnabled,setIllnessEnabled]=useState(member?.illnessEnabled??false);
  const[chaseTarget,setChaseTarget]=useState(member?.chaseTarget??null);
  const[gapOnThisDevice,setGapOnThisDevice]=useState(gapVisibleOnDevice());
  const[startDate,setStartDate]=useState(member?.startDate??"");
  const[memberTheme,setMemberTheme]=useState(member?.memberTheme??"");
  const[memberPattern,setMemberPattern]=useState(member?.memberPattern??"");
  const[pin,setPin]=useState(member?.pin||null);
  const[pinCur,setPinCur]=useState("");const[pinNew,setPinNew]=useState("");
  const[pinMsg,setPinMsg]=useState("");const[pinBusy,setPinBusy]=useState(false);
  const doSetPin=async()=>{
    if(!/^\d{4,6}$/.test(pinNew)){setPinMsg("Use 4 to 6 digits.");return;}
    setPinBusy(true);
    try{
      if(hasPin({pin})&&!(await pinCheck({pin},pinCur))){setPinMsg("Current PIN is wrong.");return;}
      setPin(await pinMake(pinNew));setPinNew("");setPinCur("");
      setPinMsg("PIN ready — press Save below to apply it.");
    }finally{setPinBusy(false);}
  };
  const doRemovePin=async()=>{
    setPinBusy(true);
    try{
      if(!(await pinCheck({pin},pinCur))){setPinMsg("Current PIN is wrong.");return;}
      setPin(null);setPinCur("");setPinNew("");
      setPinMsg("PIN will be removed when you press Save below.");
    }finally{setPinBusy(false);}
  };
  const eOpts=["🧗","🚶","🏃","🚴","🏋️","🤸","🧘","🏊","⚽","🏓","🎯","💪","🧒","👩","👨"];
  const addAct=()=>setActs(a=>[...a,{id:Date.now().toString(),name:"",unit:"reps",target:10}]);
  const remAct=id=>setActs(a=>a.filter(x=>x.id!==id));
  const updAct=(id,f,v)=>setActs(a=>a.map(x=>x.id===id?{...x,[f]:v}:x));
  return <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:200,display:"flex",alignItems:"center",justifyContent:"center"}} onClick={onClose}>
    <div style={{background:C.surface,borderRadius:16,padding:28,width:380,boxShadow:"0 8px 40px rgba(0,0,0,0.2)",maxHeight:"90vh",overflowY:"auto"}} onClick={e=>e.stopPropagation()}>
      <div style={{fontWeight:700,fontSize:17,marginBottom:20}}>{isNew?"Add member":`Edit ${member?.name}`}</div>
      <div style={{marginBottom:14}}><label style={lStyle}>Name</label><input value={name} onChange={e=>setName(e.target.value)} style={iStyle} placeholder="e.g. Abilash"/></div>
      <div style={{marginBottom:14}}>
        <label style={lStyle}>Tracking start date</label>
        <input type="date" value={startDate} onChange={e=>setStartDate(e.target.value)} style={iStyle} max={todayStr()}/>
        <div style={{fontSize:10,color:C.muted,marginTop:3}}>Days before this date are ignored in all calculations</div>
      </div>
      <div style={{marginBottom:14}}>
        <label style={lStyle}>Photo (optional)</label>
        <div style={{display:"flex",alignItems:"center",gap:12,flexWrap:"wrap"}}>
          <span style={{width:56,height:56,borderRadius:"50%",overflow:"hidden",background:color+"22",display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,flexShrink:0}}>
            <Face m={{photo,emoji}} fill/>
          </span>
          <label style={{padding:"8px 14px",borderRadius:8,border:`1.5px solid ${C.border}`,cursor:"pointer",fontSize:13,fontWeight:600,color:C.text}}>
            {photo?"Change photo":"Choose photo"}
            <input type="file" accept="image/*" data-testid="photo-input" onChange={pickPhoto} style={{display:"none"}}/>
          </label>
          {photo&&<button type="button" onClick={()=>{setPhoto("");setPhotoMsg("");}} style={{padding:"8px 12px",borderRadius:8,border:"none",background:"none",cursor:"pointer",fontSize:12,color:"var(--ink-red)",fontWeight:600}}>Remove photo</button>}
        </div>
        <div style={{fontSize:10,color:C.muted,marginTop:4}}>Shrunk to a tiny square and stored with your tracker data like everything else.{photoMsg&&<span style={{color:"var(--ink-red)",fontWeight:700}}> {photoMsg}</span>}</div>
      </div>
      <div style={{marginBottom:14}}>
        <label style={lStyle}>Icon</label>
        <div style={{display:"flex",flexWrap:"wrap",gap:5}}>
          {eOpts.map(e=><button key={e} onClick={()=>setEmoji(e)} style={{fontSize:18,padding:"3px 7px",borderRadius:7,border:`2px solid ${emoji===e?color:C.border}`,background:emoji===e?color+"18":"none",cursor:"pointer"}}>{e}</button>)}
        </div>
      </div>
      <div style={{marginBottom:18}}>
        <label style={lStyle}>Colour</label>
        <div style={{display:"flex",gap:7}}>
          {cOpts.map(c=><div key={c} onClick={()=>setColor(c)} style={{width:26,height:26,borderRadius:"50%",background:c,cursor:"pointer",border:color===c?`3px solid ${C.text}`:"3px solid transparent",boxSizing:"border-box"}}/>)}
        </div>
      </div>

      {/* Per-member theme */}
      <div style={{marginBottom:14}}>
        <label style={lStyle}>Page theme (this member only)</label>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:6}}>
          <div onClick={()=>setMemberTheme("")} style={{
            width:26,height:26,borderRadius:"50%",cursor:"pointer",
            background:"linear-gradient(135deg,#ccc 50%,#fff 50%)",
            border:memberTheme===""?`3px solid ${C.text}`:"3px solid transparent",boxSizing:"border-box",
          }} title="Use global theme"/>
          {THEMES.map(t=><div key={t.id} onClick={()=>setMemberTheme(t.id)} style={{
            width:26,height:26,borderRadius:"50%",background:t.accent,cursor:"pointer",
            border:memberTheme===t.id?`3px solid ${C.text}`:"3px solid transparent",boxSizing:"border-box",
          }} title={t.name}/>)}
        </div>
        <div style={{fontSize:10,color:C.muted}}>{memberTheme?`Using: ${THEMES.find(t=>t.id===memberTheme)?.name}`:"Using global theme (half-circle = default)"}</div>
      </div>

      {/* Per-member pattern */}
      <div style={{marginBottom:18}}>
        <label style={lStyle}>Background pattern (this member only)</label>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          <div onClick={()=>setMemberPattern("")} style={{
            width:30,height:22,borderRadius:5,cursor:"pointer",
            background:"linear-gradient(135deg,#ccc 50%,#fff 50%)",
            border:memberPattern===""?`2px solid ${C.text}`:"2px solid transparent",boxSizing:"border-box",
          }} title="Use global pattern"/>
          {PATTERN_OPTIONS.map(p=><div key={p.id} onClick={()=>setMemberPattern(p.id)} style={{
            width:30,height:22,borderRadius:5,cursor:"pointer",fontSize:12,
            display:"flex",alignItems:"center",justifyContent:"center",
            background:C.bg,border:memberPattern===p.id?`2px solid ${C.text}`:"2px solid transparent",
            boxSizing:"border-box",
          }} title={p.name}>{p.emoji}</div>)}
        </div>
        <div style={{fontSize:10,color:C.muted,marginTop:3}}>{memberPattern?`Using: ${PATTERN_OPTIONS.find(p=>p.id===memberPattern)?.name}`:"Using global pattern"}</div>
      </div>
      <div style={{marginBottom:18}}>
        <div onClick={()=>setEggMeter(e=>!e)} style={{
          display:"flex",alignItems:"center",gap:10,padding:"10px 12px",
          background:eggMeter?"var(--t-yellow)":"var(--bg2)",border:`1.5px solid ${eggMeter?"#F9A825":C.border}`,
          borderRadius:10,cursor:"pointer",userSelect:"none",
        }}>
          <div style={{width:36,height:20,borderRadius:99,background:eggMeter?"#F9A825":C.border,position:"relative",transition:"background 0.2s",flexShrink:0}}>
            <div style={{position:"absolute",top:2,left:eggMeter?18:2,width:16,height:16,borderRadius:"50%",background:"var(--card)",transition:"left 0.2s",boxShadow:"0 1px 3px rgba(0,0,0,0.2)"}}/>
          </div>
          <div>
            <div style={{fontSize:13,fontWeight:600,color:eggMeter?"#F57F17":C.text}}>🥚 Egg-O-Meter</div>
            <div style={{fontSize:11,color:C.muted}}>Each egg logged adds +1000 Power Points (2× on your mystery bonus day)</div>
          </div>
        </div>
      </div>
      <div style={{marginBottom:18}}>
        <div onClick={()=>setGkEnabled(g=>!g)} style={{
          display:"flex",alignItems:"center",gap:10,padding:"10px 12px",
          background:gkEnabled?"var(--t-purple)":"var(--bg2)",border:`1.5px solid ${gkEnabled?"#7E57C2":C.border}`,
          borderRadius:10,cursor:"pointer",userSelect:"none",
        }}>
          <div style={{width:36,height:20,borderRadius:99,background:gkEnabled?"#7E57C2":C.border,position:"relative",transition:"background 0.2s",flexShrink:0}}>
            <div style={{position:"absolute",top:2,left:gkEnabled?18:2,width:16,height:16,borderRadius:"50%",background:"var(--card)",transition:"left 0.2s",boxShadow:"0 1px 3px rgba(0,0,0,0.2)"}}/>
          </div>
          <div>
            <div style={{fontSize:13,fontWeight:600,color:gkEnabled?"#5E35B1":C.text}}>🧠 General Knowledge</div>
            <div style={{fontSize:11,color:C.muted}}>Ask questions verbally — tap when aced, earns Power Points</div>
          </div>
        </div>
      </div>
      <div style={{marginBottom:18}}>
        <div onClick={()=>setBraveryEnabled(b=>!b)} style={{
          display:"flex",alignItems:"center",gap:10,padding:"10px 12px",
          background:braveryEnabled?"var(--t-orange)":"var(--bg2)",border:`1.5px solid ${braveryEnabled?"#F57C00":C.border}`,
          borderRadius:10,cursor:"pointer",userSelect:"none",
        }}>
          <div style={{width:36,height:20,borderRadius:99,background:braveryEnabled?"#F57C00":C.border,position:"relative",transition:"background 0.2s",flexShrink:0}}>
            <div style={{position:"absolute",top:2,left:braveryEnabled?18:2,width:16,height:16,borderRadius:"50%",background:"var(--card)",transition:"left 0.2s",boxShadow:"0 1px 3px rgba(0,0,0,0.2)"}}/>
          </div>
          <div>
            <div style={{fontSize:13,fontWeight:600,color:braveryEnabled?"#E65100":C.text}}>🦁 Bravery Points</div>
            <div style={{fontSize:11,color:C.muted}}>Award points for anything brave — you choose the reason & amount</div>
          </div>
        </div>
      </div>
      <div style={{marginBottom:18}}>
        <div onClick={()=>setIllnessEnabled(b=>!b)} style={{
          display:"flex",alignItems:"center",gap:10,padding:"10px 12px",
          background:illnessEnabled?"var(--t-purple)":"var(--bg2)",border:`1.5px solid ${illnessEnabled?"#8E5FA8":C.border}`,
          borderRadius:10,cursor:"pointer",userSelect:"none",
        }}>
          <div style={{width:36,height:20,borderRadius:99,background:illnessEnabled?"#8E5FA8":C.border,position:"relative",transition:"background 0.2s",flexShrink:0}}>
            <div style={{position:"absolute",top:2,left:illnessEnabled?18:2,width:16,height:16,borderRadius:"50%",background:"var(--card)",transition:"left 0.2s",boxShadow:"0 1px 3px rgba(0,0,0,0.2)"}}/>
          </div>
          <div>
            <div style={{fontSize:13,fontWeight:600,color:illnessEnabled?"#6A3E7C":C.text}}>🤒 Illness Log</div>
            <div style={{fontSize:11,color:C.muted}}>Note sick days for the record — no effect on Power Points or streaks</div>
          </div>
        </div>
      </div>
      <div style={{marginBottom:18}}>
        <label style={lStyle}>🏃 Chase Target <span style={{fontWeight:400,color:C.muted}}>(optional — shows a gap tracker on this card)</span></label>
        <select value={chaseTarget||""} onChange={e=>setChaseTarget(e.target.value||null)}
          style={{width:"100%",padding:"10px 12px",borderRadius:8,border:`1.5px solid ${C.border}`,
          fontSize:13,background:C.surface,color:C.text,outline:"none"}}>
          <option value="">None</option>
          {(allMembers||[]).filter(m=>m.id!==(member?.id??null)).map(m=>(
            <option key={m.id} value={m.id}>{m.name}</option>
          ))}
        </select>
        <label style={{display:"flex",alignItems:"flex-start",gap:8,marginTop:10,cursor:"pointer"}}>
          <input type="checkbox" checked={gapOnThisDevice} onChange={e=>setGapOnThisDevice(e.target.checked)} style={{marginTop:2}}/>
          <span style={{fontSize:12,color:C.text}}>Show the gap tracker on <strong>this device</strong>
            <span style={{display:"block",fontSize:11,color:C.muted}}>Off by default. Remembered only on this device, so it can stay hidden on others.</span></span>
        </label>
      </div>
      <div style={{marginBottom:18}}>
        <label style={lStyle}>🔑 Family door PIN <span style={{fontWeight:400,color:C.muted}}>(optional, just for fun — not security)</span></label>
        <div style={{fontSize:11,color:C.muted,marginBottom:8}}>{hasPin({pin})?"A PIN is set. The app asks for it when this person opens the tracker.":"No PIN. Set one and the tracker will ask for it at the door."}</div>
        {hasPin({pin})&&<input type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={pinCur} onChange={e=>{setPinCur(e.target.value.replace(/\D/g,"").slice(0,6));setPinMsg("");}} placeholder="Current PIN" aria-label="Current PIN" style={{...iStyle,marginBottom:6}}/>}
        <input type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={pinNew} onChange={e=>{setPinNew(e.target.value.replace(/\D/g,"").slice(0,6));setPinMsg("");}} placeholder={hasPin({pin})?"New PIN (4–6 digits)":"Choose a PIN (4–6 digits)"} aria-label="New PIN" style={iStyle}/>
        <div style={{display:"flex",gap:8,marginTop:6}}>
          <button disabled={pinBusy||!pinNew} onClick={doSetPin} style={{flex:1,padding:"7px 0",borderRadius:8,border:`1.5px solid ${color}`,background:"none",color:color,cursor:"pointer",fontWeight:700,fontSize:12,opacity:(pinBusy||!pinNew)?0.5:1}}>{hasPin({pin})?"Change PIN":"Set PIN"}</button>
          {hasPin({pin})&&<button disabled={pinBusy||!pinCur} onClick={doRemovePin} style={{flex:1,padding:"7px 0",borderRadius:8,border:`1.5px solid ${C.missed}`,background:"none",color:C.missed,cursor:"pointer",fontWeight:700,fontSize:12,opacity:(pinBusy||!pinCur)?0.5:1}}>Remove PIN</button>}
        </div>
        {pinMsg&&<div role="status" style={{fontSize:11,color:pinMsg.includes("wrong")||pinMsg.includes("Use")?C.missed:C.done,marginTop:6}}>{pinMsg}</div>}
      </div>
      <div style={{marginBottom:18}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10}}>
          <label style={{...lStyle,marginBottom:0}}>Activities</label>
          <button onClick={addAct} style={{background:color,color:"#fff",border:"none",borderRadius:7,padding:"4px 10px",cursor:"pointer",fontSize:12,fontWeight:700}}>+ Add</button>
        </div>
        {acts.length>1&&<div onClick={()=>setAlternating(a=>!a)} style={{
          display:"flex",alignItems:"center",gap:10,padding:"10px 12px",marginBottom:10,
          background:alternating?"var(--t-green)":"var(--bg2)",border:`1.5px solid ${alternating?C.done:C.border}`,
          borderRadius:10,cursor:"pointer",userSelect:"none",
        }}>
          <div style={{width:36,height:20,borderRadius:99,background:alternating?C.done:C.border,position:"relative",transition:"background 0.2s",flexShrink:0}}>
            <div style={{position:"absolute",top:2,left:alternating?18:2,width:16,height:16,borderRadius:"50%",background:"var(--card)",transition:"left 0.2s",boxShadow:"0 1px 3px rgba(0,0,0,0.2)"}}/>
          </div>
          <div>
            <div style={{fontSize:13,fontWeight:600,color:alternating?C.done:C.text}}>Alternating activities</div>
            <div style={{fontSize:11,color:C.muted}}>Do at least one per day — not all required</div>
          </div>
        </div>}
        {acts.length>1&&alternating&&<div onClick={()=>setStackPoints(s=>!s)} style={{
          display:"flex",alignItems:"center",gap:10,padding:"10px 12px",marginBottom:10,
          background:stackPoints?"var(--t-blue)":"var(--bg2)",border:`1.5px solid ${stackPoints?"#1976D2":C.border}`,
          borderRadius:10,cursor:"pointer",userSelect:"none",
        }}>
          <div style={{width:36,height:20,borderRadius:99,background:stackPoints?"#1976D2":C.border,position:"relative",transition:"background 0.2s",flexShrink:0}}>
            <div style={{position:"absolute",top:2,left:stackPoints?18:2,width:16,height:16,borderRadius:"50%",background:"var(--card)",transition:"left 0.2s",boxShadow:"0 1px 3px rgba(0,0,0,0.2)"}}/>
          </div>
          <div>
            <div style={{fontSize:13,fontWeight:600,color:stackPoints?"#1565C0":C.text}}>⚡ Stack Points</div>
            <div style={{fontSize:11,color:C.muted}}>Earn PP for every activity done that day, not just the best one</div>
          </div>
        </div>}
        {acts.map((a,i)=><div key={a.id} style={{background:C.bg,borderRadius:10,padding:12,marginBottom:8,border:`1px solid ${C.border}`}}>
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
            <span style={{fontSize:12,fontWeight:700,color:C.muted}}>Activity {i+1}</span>
            {acts.length>1&&<button onClick={()=>remAct(a.id)} style={{background:"none",border:"none",cursor:"pointer",fontSize:12,color:C.missed,padding:0}}>✕ Remove</button>}
          </div>
          <div style={{marginBottom:8}}><label style={lStyle}>Name</label><input value={a.name} onChange={e=>updAct(a.id,"name",e.target.value)} style={iStyle} placeholder="e.g. Squats"/></div>
          <div style={{display:"flex",gap:8}}>
            <div style={{flex:1}}><label style={lStyle}>Daily target</label><input type="number" value={a.target} onChange={e=>updAct(a.id,"target",parseFloat(e.target.value)||0)} style={iStyle}/></div>
            <div style={{flex:1}}>
              <label style={lStyle}>Unit</label>
              <select value={a.unit} onChange={e=>updAct(a.id,"unit",e.target.value)} style={iStyle}>
                {UNIT_OPTIONS.map(u=><option key={u.value} value={u.value}>{u.label}</option>)}
              </select>
            </div>
          </div>
          <div style={{marginTop:8}}>
            <label style={lStyle}>PP Multiplier <span style={{fontWeight:400,color:C.muted}}>(1.0 = normal, e.g. 1.5 = 50% more PP for this activity)</span></label>
            <input type="number" min={0.1} step={0.1} value={a.ppMultiplier??1}
              onChange={e=>updAct(a.id,"ppMultiplier",parseFloat(e.target.value)||1)} style={iStyle}/>
          </div>
          <div style={{marginTop:8}}>
            <label style={lStyle}>Bonus PP per extra {a.unit||"unit"} beyond target <span style={{fontWeight:400,color:C.muted}}>(0 = off, e.g. 50 = +50 PP for each {a.unit||"unit"} past target)</span></label>
            <input type="number" min={0} step={1} value={a.distanceBonusRate??0}
              onChange={e=>updAct(a.id,"distanceBonusRate",parseFloat(e.target.value)||0)} style={iStyle}/>
          </div>
        </div>)}
      </div>
      <div style={{display:"flex",gap:8}}>
        {!isNew&&<button onClick={()=>{if(window.confirm("Remove?"))onDelete(member.id);}} style={{padding:"10px 12px",borderRadius:8,border:`1.5px solid ${C.missed}`,background:"none",cursor:"pointer",color:C.missed,fontWeight:600}}>Delete</button>}
        <button onClick={onClose} style={{flex:1,padding:"10px 0",borderRadius:8,border:`1.5px solid ${C.border}`,background:"none",cursor:"pointer",fontWeight:600,color:C.muted}}>Cancel</button>
        <button onClick={()=>{setGapVisibleOnDevice(gapOnThisDevice);onSave({id:member?.id??Date.now().toString(),name,emoji,color,activities:acts,alternating,startDate,eggMeter,memberTheme,memberPattern,gkEnabled,braveryEnabled,illnessEnabled,stackPoints,chaseTarget,...(pin?{pin}:{}),...(photo?{photo}:{}),...(member?.memberLook?{memberLook:member.memberLook}:{}),...(member?.memberLookAcc?{memberLookAcc:member.memberLookAcc}:{}),...(member?.memberCustom?{memberCustom:member.memberCustom}:{}),...(member?.agreement?{agreement:member.agreement}:{}),...(member?.levelNames?{levelNames:member.levelNames}:{}),...(member?.levelTheme?{levelTheme:member.levelTheme}:{}),...(member?.levelSeen?{levelSeen:member.levelSeen}:{}),...(member?.levelIcons?{levelIcons:member.levelIcons}:{}),...(member?.iconSeen?{iconSeen:member.iconSeen}:{})});}} style={{flex:2,padding:"10px 0",borderRadius:8,border:"none",background:color,color:"#fff",cursor:"pointer",fontWeight:700,fontSize:14}}>Save</button>
      </div>
    </div>
  </div>;
}

// ── Family Feed ──────────────────────────────────────────────────────────────
function FamilyFeed({members,logs}){
  const [expanded,setExpanded]=useState(false);
  const today=todayStr();

  // Collect all log entries across members and activities
  const entries=[];
  for(const m of members){
    for(const a of(m.activities||[])){
      const al=getActivityLogs(logs,m.id,a.id);
      const best=allTimeBest(al);
      for(const[d,l]of Object.entries(al)){
        if(d>today) continue;
        if(l.status==="shielded") continue;
        const sessionVals=l.sessions&&l.sessions.length>0?l.sessions:[l.value];
        const maxSession=Math.max(...sessionVals);
        entries.push({date:d,member:m,activity:a,log:l,isPB:maxSession===best&&maxSession>a.target,isAbove:l.value>a.target});
      }
    }
  }
  entries.sort((a,b)=>b.date.localeCompare(a.date));
  const shown=expanded?entries.slice(0,30):entries.slice(0,6);

  if(!entries.length) return null;

  function relDate(ds){
    const diff=Math.round((new Date(today)-new Date(ds))/86400000);
    if(diff===0)return"Today";if(diff===1)return"Yesterday";
    if(diff<7)return`${diff} days ago`;
    return new Date(ds+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"});
  }

  return <div style={{background:C.surface,border:`1.5px solid ${C.border}`,borderRadius:16,padding:20,boxShadow:"0 2px 12px rgba(0,0,0,0.05)"}}>
    <div style={{fontWeight:700,fontSize:14,color:C.muted,marginBottom:14,letterSpacing:0.3}}>📣 FAMILY FEED</div>
    <div style={{display:"flex",flexDirection:"column",gap:8}}>
      {shown.map((en,i)=>{
        const isSkip=en.log.status==="skipped";
        return <div key={`${en.member.id}-${en.activity.id}-${en.date}-${i}`} style={{
          display:"flex",alignItems:"center",gap:10,
          padding:"9px 12px",borderRadius:10,
          background:isSkip?C.bg:en.isPB?"var(--t-yellow)":en.isAbove?C.done+"0F":C.bg,
          border:`1px solid ${isSkip?C.border:en.isPB?"#F9A825":en.isAbove?C.done+"33":C.border}`,
        }}>
          <span style={{fontSize:20,flexShrink:0}}><Face m={en.member}/></span>
          <div style={{flex:1,minWidth:0}}>
            <div style={{fontSize:13,fontWeight:600,color:C.text}}>
              <span style={{fontWeight:700}}>{en.member.name}</span>
              {isSkip
                ?<span style={{color:C.muted}}> skipped {en.activity.name}</span>
                :<span> · {en.activity.name}: <span style={{color:en.isPB?"#F9A825":en.isAbove?C.done:C.text,fontWeight:700}}>{en.log.value}{en.activity.unit}</span>
                  {en.isPB&&" 👑"}{!en.isPB&&en.isAbove&&" ⭐"}
                </span>}
            </div>
          </div>
          <div style={{fontSize:11,color:C.muted,flexShrink:0,whiteSpace:"nowrap"}}>{relDate(en.date)}</div>
        </div>;
      })}
    </div>
    {entries.length>6&&<button onClick={()=>setExpanded(s=>!s)} style={{
      marginTop:10,background:"none",border:"none",cursor:"pointer",
      fontSize:12,color:C.muted,fontWeight:600,padding:0,width:"100%",textAlign:"center"
    }}>{expanded?`▲ Show less`:`▾ Show ${Math.min(entries.length-6,24)} more`}</button>}
  </div>;
}

// ── All-time Stats Panel ──────────────────────────────────────────────────────
// ── Growth Tracker ────────────────────────────────────────────────────────────
function getGrowthLogs(logs, memberId){
  return (logs[memberId] && logs[memberId].growth) || [];
}

function GrowthLogModal({member, existing, onSave, onClose}){
  const now = new Date();
  const monthStr = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
  const [height, setHeight] = useState(existing?.height ?? "");
  const [weight, setWeight] = useState(existing?.weight ?? "");
  const monthLabel = now.toLocaleDateString("en-IN",{month:"long",year:"numeric"});

  return <div style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:500,
    display:"flex",alignItems:"center",justifyContent:"center",padding:16}} onClick={onClose}>
    <div style={{background:C.surface,borderRadius:18,padding:24,width:"100%",maxWidth:320,
      boxShadow:"0 8px 40px rgba(0,0,0,0.2)"}} onClick={e=>e.stopPropagation()}>
      <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:18}}>
        <span style={{fontSize:24}}><Face m={member}/></span>
        <div>
          <div style={{fontWeight:700,fontSize:15}}>Log Measurement</div>
          <div style={{fontSize:11,color:C.muted}}>{monthLabel}</div>
        </div>
      </div>
      <div style={{marginBottom:14}}>
        <label style={{fontSize:11,fontWeight:600,color:C.muted,display:"block",marginBottom:6}}>HEIGHT (cm)</label>
        <input type="number" min={50} max={250} step={0.1} value={height}
          onChange={e=>setHeight(e.target.value)} placeholder="e.g. 128.5"
          style={{width:"100%",padding:"10px 12px",borderRadius:8,border:`1.5px solid ${C.border}`,
          fontSize:18,fontWeight:700,outline:"none",boxSizing:"border-box"}}/>
      </div>
      <div style={{marginBottom:20}}>
        <label style={{fontSize:11,fontWeight:600,color:C.muted,display:"block",marginBottom:6}}>WEIGHT (kg)</label>
        <input type="number" min={5} max={300} step={0.1} value={weight}
          onChange={e=>setWeight(e.target.value)} placeholder="e.g. 26.5"
          style={{width:"100%",padding:"10px 12px",borderRadius:8,border:`1.5px solid ${C.border}`,
          fontSize:18,fontWeight:700,outline:"none",boxSizing:"border-box"}}/>
      </div>
      <div style={{display:"flex",gap:8}}>
        <button onClick={onClose} style={{flex:1,padding:"10px 0",borderRadius:8,
          border:`1.5px solid ${C.border}`,background:"none",cursor:"pointer",
          fontWeight:600,color:C.muted}}>Cancel</button>
        <button onClick={()=>{
          if(!height&&!weight) return;
          onSave({month:monthStr,
            height:height?parseFloat(height):null,
            weight:weight?parseFloat(weight):null});
          onClose();
        }} disabled={!height&&!weight} style={{flex:2,padding:"10px 0",borderRadius:8,
          border:"none",background:(!height&&!weight)?C.border:member.color,
          color:"#fff",cursor:(!height&&!weight)?"not-allowed":"pointer",
          fontWeight:700,fontSize:14}}>Save</button>
      </div>
    </div>
  </div>;
}

function GrowthDrawerImpl({member, logs, onSave, onClose}){
  const growthLogs = getGrowthLogs(logs, member.id)
    .slice().sort((a,b)=>a.month.localeCompare(b.month));
  const [showLogModal, setShowLogModal] = useState(false);

  const now = new Date();
  const thisMonth = `${now.getFullYear()}-${String(now.getMonth()+1).padStart(2,"0")}`;
  const thisMonthEntry = growthLogs.find(g=>g.month===thisMonth);
  const latest = growthLogs[growthLogs.length-1];
  const prev = growthLogs[growthLogs.length-2];

  const heightDelta = latest?.height&&prev?.height ? (latest.height-prev.height).toFixed(1) : null;
  const weightDelta = latest?.weight&&prev?.weight ? (latest.weight-prev.weight).toFixed(1) : null;

  // SVG chart dimensions
  const W=320, H=140, padL=36, padR=16, padT=16, padB=28;
  const cW=W-padL-padR, cH=H-padT-padB;
  const hasChart = growthLogs.filter(g=>g.height||g.weight).length >= 1;

  function chartPath(key){
    const pts = growthLogs.filter(g=>g[key]!=null);
    if(pts.length===0) return null;
    const vals = pts.map(g=>g[key]);
    const minV=Math.min(...vals), maxV=Math.max(...vals);
    const range = maxV-minV || 10; // avoid divide by zero with single point
    const totalSlots = Math.max(growthLogs.length-1, 1);
    const xStep = cW/totalSlots;
    return pts.map((g)=>{
      const xi = growthLogs.indexOf(g);
      const x = padL + (growthLogs.length===1 ? cW/2 : xi*xStep); // center single point
      const y = padT+cH-(((g[key]-minV)/range)*cH*0.8)-cH*0.1; // add 10% padding top/bottom
      return {x,y,val:g[key],month:g.month};
    });
  }

  const hPts = chartPath("height","#5B8FD4");
  const wPts = chartPath("weight","#E8873A");

  function buildD(pts){
    if(!pts||pts.length<2) return "";
    return pts.map((p,i)=>i===0?`M${p.x},${p.y}`:`L${p.x},${p.y}`).join(" ");
  }

  function monthLabel(m){
    const d=new Date(m+"-01");
    return d.toLocaleDateString("en-IN",{month:"short",year:"2-digit"});
  }

  return <>
    <div className="ff-scrim" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:400}}/>
    <div className="ff-drawer" style={{position:"fixed",top:0,right:0,height:"100%",width:"min(400px,92vw)",
      background:C.surface,zIndex:401,boxShadow:"-8px 0 40px rgba(0,0,0,0.15)",
      display:"flex",flexDirection:"column",animation:"slideInRight 0.28s cubic-bezier(0.4,0,0.2,1)"}}>
      <style>{`@keyframes slideInRight{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>

      {/* Header */}
      <div style={{padding:"20px 24px 16px",borderBottom:`1px solid ${C.border}`,flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:26}}><Face m={member}/></span>
            <div>
              <div style={{fontWeight:800,fontSize:16}}>📏 Growth</div>
              <div style={{fontSize:11,color:C.muted}}>{member.name}</div>
            </div>
          </div>
          <button onClick={onClose} style={{background:"none",border:`1px solid ${C.border}`,
            borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:18,color:C.muted}}>×</button>
        </div>
      </div>

      <div style={{flex:1,overflowY:"auto",padding:"16px 20px 24px"}}>

        {/* Latest + delta */}
        {latest ? <div style={{background:C.bg,borderRadius:12,padding:"14px 16px",marginBottom:16}}>
          <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:10}}>
            LATEST — {monthLabel(latest.month)}
          </div>
          <div style={{display:"flex",gap:16}}>
            {latest.height&&<div>
              <div style={{fontSize:28,fontWeight:900,color:member.color}}>{latest.height}</div>
              <div style={{fontSize:11,color:C.muted}}>cm height</div>
              {heightDelta&&<div style={{fontSize:11,fontWeight:600,
                color:parseFloat(heightDelta)>=0?C.done:C.missed,marginTop:2}}>
                {parseFloat(heightDelta)>=0?"↑":"↓"} {Math.abs(heightDelta)}cm
              </div>}
            </div>}
            {latest.height&&latest.weight&&<div style={{width:1,background:C.border}}/>}
            {latest.weight&&<div>
              <div style={{fontSize:28,fontWeight:900,color:"#E8873A"}}>{latest.weight}</div>
              <div style={{fontSize:11,color:C.muted}}>kg weight</div>
              {weightDelta&&<div style={{fontSize:11,fontWeight:600,
                color:C.muted,marginTop:2}}>
                {parseFloat(weightDelta)>=0?"↑":"↓"} {Math.abs(weightDelta)}kg
              </div>}
            </div>}
          </div>
        </div> : <div style={{background:C.bg,borderRadius:12,padding:20,textAlign:"center",
          marginBottom:16,color:C.muted,fontSize:13}}>
          No measurements yet. Log the first one!
        </div>}

        {/* Chart */}
        {hasChart&&<div style={{marginBottom:16}}>
          <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:8}}>GROWTH CHART</div>
          <div style={{display:"flex",gap:12,marginBottom:8}}>
            <span style={{fontSize:10,color:"#5B8FD4",fontWeight:600}}>— Height (cm)</span>
            <span style={{fontSize:10,color:"#E8873A",fontWeight:600}}>— Weight (kg)</span>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} style={{width:"100%",height:"auto"}}>
            {/* Grid */}
            {[0,0.5,1].map(t=><line key={t}
              x1={padL} y1={padT+cH*(1-t)} x2={W-padR} y2={padT+cH*(1-t)}
              stroke={C.border} strokeWidth={1} strokeDasharray={t===0?"":"4,4"}/>)}
            {/* Height line or dot */}
            {hPts&&<>
              {hPts.length>=2&&<path d={buildD(hPts)} fill="none" stroke="#5B8FD4" strokeWidth={2.5}
                strokeLinecap="round" strokeLinejoin="round"/>}
              {hPts.map((p,i)=><g key={i}>
                <circle cx={p.x} cy={p.y} r={4} fill="#5B8FD4" stroke="#fff" strokeWidth={2}/>
                <text x={p.x} y={p.y-8} textAnchor="middle" fontSize={8} fill="#5B8FD4">{p.val}</text>
              </g>)}
            </>}
            {/* Weight line or dot */}
            {wPts&&<>
              {wPts.length>=2&&<path d={buildD(wPts)} fill="none" stroke="#E8873A" strokeWidth={2.5}
                strokeLinecap="round" strokeLinejoin="round"/>}
              {wPts.map((p,i)=><g key={i}>
                <circle cx={p.x} cy={p.y} r={4} fill="#E8873A" stroke="#fff" strokeWidth={2}/>
                <text x={p.x} y={p.y-8} textAnchor="middle" fontSize={8} fill="#E8873A">{p.val}</text>
              </g>)}
            </>}
            {/* X axis labels */}
            {growthLogs.map((g,i)=>{
              const totalSlots = Math.max(growthLogs.length-1,1);
              const xStep=cW/totalSlots;
              const x = growthLogs.length===1 ? padL+cW/2 : padL+i*xStep;
              return <text key={g.month} x={x} y={H-6}
                textAnchor="middle" fontSize={8} fill={C.muted}>{monthLabel(g.month)}</text>;
            })}
          </svg>
        </div>}

        {/* History list */}
        {growthLogs.length>0&&<div style={{marginBottom:16}}>
          <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:8}}>HISTORY</div>
          <div style={{display:"flex",flexDirection:"column",gap:6}}>
            {[...growthLogs].reverse().map(g=><div key={g.month} style={{
              display:"flex",alignItems:"center",justifyContent:"space-between",
              padding:"8px 12px",background:C.bg,borderRadius:8}}>
              <span style={{fontSize:12,fontWeight:600,color:C.text}}>{monthLabel(g.month)}</span>
              <div style={{display:"flex",gap:12}}>
                {g.height&&<span style={{fontSize:12,color:"#5B8FD4",fontWeight:700}}>{g.height}cm</span>}
                {g.weight&&<span style={{fontSize:12,color:"#E8873A",fontWeight:700}}>{g.weight}kg</span>}
              </div>
            </div>)}
          </div>
        </div>}

        {/* Log button */}
        <button onClick={()=>setShowLogModal(true)} style={{
          width:"100%",padding:"12px 0",borderRadius:10,border:"none",
          background:thisMonthEntry?C.bg:member.color,
          color:thisMonthEntry?C.muted:"#fff",
          cursor:"pointer",fontWeight:700,fontSize:14,
          border:thisMonthEntry?`1.5px solid ${C.border}`:"none",
        }}>
          {thisMonthEntry?"✏️ Edit this month's measurement":"📏 Log this month's measurement"}
        </button>
      </div>
    </div>

    {showLogModal&&<GrowthLogModal member={member} existing={thisMonthEntry}
      onSave={entry=>onSave(member.id,entry)} onClose={()=>setShowLogModal(false)}/>}
  </>;
}

// ── General Knowledge (GK) View ────────────────────────────────────────────────
// ── General Knowledge (GK) View — simple verbal-quiz tracker ────────────────────
// ── GK Drawer (wraps GKView in a slide-in panel) ─────────────────────────────
const GrowthDrawer=withSlide(GrowthDrawerImpl);
function GKDrawerImpl({member, logs, onGkSave, onGkUpdate, onGkDelete, onClose}){
  return <>
    <div className="ff-scrim" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:400}}/>
    <div className="ff-drawer" style={{position:"fixed",top:0,right:0,height:"100%",width:"min(400px,92vw)",
      background:C.surface,zIndex:401,boxShadow:"-8px 0 40px rgba(0,0,0,0.15)",
      display:"flex",flexDirection:"column",animation:"slideInRight 0.28s cubic-bezier(0.4,0,0.2,1)"}}>
      <style>{`@keyframes slideInRight{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>
      <div style={{padding:"20px 24px 16px",borderBottom:`1px solid ${C.border}`,flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:26}}><Face m={member}/></span>
            <div>
              <div style={{fontWeight:800,fontSize:16}}>🧠 GK</div>
              <div style={{fontSize:11,color:C.muted}}>{member.name}</div>
            </div>
          </div>
          <button onClick={onClose} style={{background:"none",border:`1px solid ${C.border}`,
            borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:18,color:C.muted}}>×</button>
        </div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px 20px 24px"}}>
        {(()=>{
          const gkBonus = computeGkBonus(logs, member.id);
          return <>
            <div style={{background:C.bg,borderRadius:12,padding:"12px 16px",marginBottom:14,
              display:"flex",alignItems:"center",justifyContent:"space-between"}}>
              <div>
                <div style={{fontSize:10,fontWeight:700,color:C.muted,letterSpacing:0.5}}>🧠 GK CONTRIBUTED</div>
                <div style={{fontSize:18,fontWeight:900,color:"#7E57C2"}}>{gkBonus.total.toLocaleString()} ⚡</div>
              </div>
              <div style={{fontSize:11,color:C.muted,textAlign:"right"}}>
                {gkBonus.dailyCount>0&&<div>{gkBonus.dailyCount} {gkBonus.dailyCount===1?"day":"days"} done</div>}
                {gkBonus.weekendCount>0&&<div>{gkBonus.weekendCount} {gkBonus.weekendCount===1?"week":"weeks"} done</div>}
              </div>
            </div>
            <GKView member={member} logs={logs} onGkSave={onGkSave}/>

            <GkAddEntry member={member} logs={logs} onGkSave={onGkSave}/>
            <GkHistory member={member} logs={logs} onGkUpdate={onGkUpdate} onGkDelete={onGkDelete}/>
          </>;
        })()}
      </div>
    </div>
  </>;
}

// ── GK Add entry — record an award for any past date (or today), daily quiz or weekly review ──
// Top-level so inputs never remount while typing. Any number of awards can share a day or week.
const GKDrawer=withSlide(GKDrawerImpl);
function GkAddEntry({member, logs, onGkSave}){
  const today = todayStr();
  const [open, setOpen] = useState(false);
  const [kind, setKind] = useState("daily");
  const [date, setDate] = useState(today);
  const [reason, setReason] = useState("");
  const [points, setPoints] = useState("");

  const weekKey = date ? getWeekKey(date) : "";
  const pts = parseInt(points)||0;
  const dateOk = !!date && date<=today && (!member.startDate || date>=member.startDate);
  const valid = dateOk && pts>0 && reason.trim().length>0;
  const sameSlot = getGkEntries(logs, member.id).filter(e=>
    kind==="weekend" ? (e.type==="weekend" && (e.weekKey||"")===weekKey) : (e.type==="daily" && e.date===date)).length;

  // Real PP effect, from the real scoring function. A past date with no activity logged is
  // scored as a missed day, so the net can be lower than the points entered — show that.
  const impact = useMemo(()=>{
    if(!open || !dateOk || pts<=0) return null;
    const probe = kind==="weekend"
      ? {type:"weekend", weekKey, date, points:pts, reason:"x", id:"__preview__"}
      : {type:"daily", date, points:pts, reason:"x", id:"__preview__"};
    const before = computePowerPoints(member, logs).total;
    const after = computePowerPoints(member, applyGkEntry(logs, member.id, probe)).total;
    return after - before;
  }, [open, dateOk, pts, kind, date, weekKey, logs, member]);

  const iStyle = {width:"100%",padding:"10px 12px",borderRadius:8,border:"1.5px solid #7E57C2",
    fontSize:13,outline:"none",boxSizing:"border-box",marginBottom:10,background:"var(--card)"};

  function reset(){ setKind("daily"); setDate(today); setReason(""); setPoints(""); setOpen(false); }
  function submit(){
    if(!valid) return;
    onGkSave(member.id, kind==="weekend"
      ? {type:"weekend", weekKey, date, points:pts, reason:reason.trim()}
      : {type:"daily", date, points:pts, reason:reason.trim()});
    reset();
  }

  if(!open){
    return <button onClick={()=>setOpen(true)} style={{width:"100%",marginTop:14,padding:"11px",borderRadius:10,
      border:"2px dashed #B39DDB",background:"none",cursor:"pointer",fontSize:13,fontWeight:700,color:"#7E57C2"}}>
      + Add GK entry
    </button>;
  }

  return <div style={{marginTop:14,background:C.surface,border:"1.5px solid #7E57C2",borderRadius:14,padding:"14px 16px"}}>
    <div style={{fontSize:11,fontWeight:700,color:"#7E57C2",letterSpacing:0.5,marginBottom:12}}>NEW GK ENTRY</div>

    <div style={{display:"flex",gap:8,marginBottom:12}}>
      {[{id:"daily",label:"🧠 Daily quiz"},{id:"weekend",label:"🏆 Weekly review"}].map(o=>(
        <button key={o.id} onClick={()=>setKind(o.id)} style={{flex:1,padding:"8px 0",borderRadius:8,cursor:"pointer",
          fontSize:12,fontWeight:700,border:`1.5px solid ${kind===o.id?"#7E57C2":C.border}`,
          background:kind===o.id?"var(--t-purple)":"none",color:kind===o.id?"#4A148C":C.muted}}>{o.label}</button>
      ))}
    </div>

    <label style={{fontSize:11,fontWeight:700,color:C.muted,display:"block",marginBottom:4}}>
      {kind==="weekend"?"DATE THE REVIEW WAS DONE":"DATE"}
    </label>
    <input type="date" value={date} max={today} min={member.startDate||undefined}
      onChange={e=>setDate(e.target.value)} style={iStyle}/>

    <label style={{fontSize:11,fontWeight:700,color:C.muted,display:"block",marginBottom:4}}>TOPIC</label>
    <input value={reason} onChange={e=>setReason(e.target.value)}
      placeholder="What was quizzed? (e.g. Indian state capitals)" style={iStyle}/>

    <label style={{fontSize:11,fontWeight:700,color:C.muted,display:"block",marginBottom:4}}>POINTS</label>
    <input type="number" min={1} value={points} onChange={e=>setPoints(e.target.value)}
      placeholder="e.g. 1500" style={{...iStyle,fontWeight:700,textAlign:"center"}}/>

    {sameSlot>0 && <div style={{fontSize:12,color:C.muted,marginBottom:10}}>
      {sameSlot} other {sameSlot===1?"entry is":"entries are"} already on {kind==="weekend"?"that week":"this date"} — this one is added alongside {sameSlot===1?"it":"them"}.
    </div>}

    {impact!==null && (impact===pts
      ? <div style={{fontSize:12,color:"var(--ink-purple)",marginBottom:10}}>
          Adds <strong>+{impact.toLocaleString()} ⚡</strong> to {member.name}'s PP.
        </div>
      : <div style={{background:"var(--t-orange)",border:"1px solid var(--tb-orange)",borderRadius:8,padding:"8px 10px",
          fontSize:12,color:"#BF5B00",marginBottom:10}}>
          Net PP change: <strong>{impact>=0?"+":""}{impact.toLocaleString()} ⚡</strong> (not +{pts.toLocaleString()}).
          No activity was logged on this date, so it also counts as a missed day. Pick a date with activity to avoid that.
        </div>)}

    <div style={{display:"flex",gap:8}}>
      <button onClick={reset} style={{flex:1,padding:"10px",borderRadius:10,border:`1px solid ${C.border}`,
        background:"none",cursor:"pointer",fontSize:13,fontWeight:600,color:C.muted}}>Cancel</button>
      <button disabled={!valid} onClick={submit} style={{flex:2,padding:"10px",borderRadius:10,border:"none",
        background:valid?"#7E57C2":"var(--t-purple)",color:"#fff",cursor:valid?"pointer":"not-allowed",
        fontSize:13,fontWeight:700}}>Add entry</button>
    </div>
  </div>;
}

// ── GK History — every award with date, topic and points; edit topic/points or delete ──
// Top-level (not inline) so the edit inputs never remount and lose focus while typing.
function GkHistory({member, logs, onGkUpdate, onGkDelete}){
  const [editing, setEditing] = useState(null); // id of the row being edited
  const [editReason, setEditReason] = useState("");
  const [editPoints, setEditPoints] = useState("");

  // Newest date first; within the same date, most recently added first (sort is stable).
  const rows = [...getGkEntries(logs, member.id)].reverse()
    .map(e=>({id:e.id, kind:e.type, date:e.date||"", points:e.points, reason:e.reason||""}))
    .sort((a,b)=>b.date.localeCompare(a.date));

  if(rows.length===0) return null;

  const iStyle = {width:"100%",padding:"9px 11px",borderRadius:8,border:"1.5px solid #7E57C2",
    fontSize:13,outline:"none",boxSizing:"border-box",marginBottom:8,background:"var(--card)"};

  function startEdit(r){
    setEditing(r.id);
    setEditReason(r.reason);
    setEditPoints(String(r.points));
  }
  function saveEdit(r){
    const pts = parseInt(editPoints);
    if(!pts || pts<=0) return;
    onGkUpdate(member.id, r.id, {points:pts, reason:editReason.trim()});
    setEditing(null);
  }
  function remove(r){
    if(!window.confirm(`Delete this GK award (+${r.points.toLocaleString()} ⚡${r.reason?` · "${r.reason}"`:""})? Its points will be removed from the total.`)) return;
    onGkDelete(member.id, r.id);
    if(editing===r.id) setEditing(null);
  }

  return <div style={{marginTop:20}}>
    <div style={{fontSize:10,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:10}}>
      📜 HISTORY ({rows.length} {rows.length===1?"entry":"entries"})
    </div>
    <div style={{display:"flex",flexDirection:"column",gap:8}}>
      {rows.map(r=>{
        const isEditing = editing===r.id;
        const dateLabel = r.date ? new Date(r.date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}) : "";
        return <div key={r.id} style={{background:C.bg,border:`1.5px solid ${isEditing?"#7E57C2":C.border}`,
          borderRadius:12,padding:"10px 14px"}}>
          {isEditing ? <>
            <div style={{fontSize:11,fontWeight:700,color:C.muted,marginBottom:8}}>
              {r.kind==="weekend"?"🏆 Weekly review":"🧠 Daily quiz"}{dateLabel&&` · ${dateLabel}`}
            </div>
            <input value={editReason} onChange={e=>setEditReason(e.target.value)}
              placeholder="Topic" style={iStyle}/>
            <input type="number" min={1} value={editPoints} onChange={e=>setEditPoints(e.target.value)}
              placeholder="Points" style={{...iStyle,fontWeight:700}}/>
            <div style={{display:"flex",gap:8}}>
              <button onClick={()=>setEditing(null)} style={{flex:1,padding:"8px",borderRadius:8,
                border:`1px solid ${C.border}`,background:"none",cursor:"pointer",fontSize:12,fontWeight:600,color:C.muted}}>Cancel</button>
              <button disabled={!parseInt(editPoints)||parseInt(editPoints)<=0} onClick={()=>saveEdit(r)}
                style={{flex:2,padding:"8px",borderRadius:8,border:"none",
                background:(!parseInt(editPoints)||parseInt(editPoints)<=0)?"var(--t-purple)":"#7E57C2",
                color:"#fff",cursor:"pointer",fontSize:12,fontWeight:700}}>Save changes</button>
            </div>
          </> : <div style={{display:"flex",alignItems:"center",gap:12}}>
            <span style={{fontSize:22,flexShrink:0}}>{r.kind==="weekend"?"🏆":"🧠"}</span>
            <div style={{flex:1,minWidth:0}}>
              <div style={{fontSize:13,fontWeight:700,color:C.text,lineHeight:1.3,wordBreak:"break-word"}}>
                {r.reason||"No topic recorded"}
              </div>
              <div style={{fontSize:11,color:C.muted,marginTop:2}}>
                {r.kind==="weekend"?"Weekly review":"Daily quiz"}{dateLabel&&` · ${dateLabel}`}
              </div>
            </div>
            <div style={{textAlign:"right",flexShrink:0}}>
              <div style={{fontSize:14,fontWeight:800,color:"#7E57C2",whiteSpace:"nowrap"}}>+{r.points.toLocaleString()} ⚡</div>
              <div style={{display:"flex",gap:4,marginTop:4,justifyContent:"flex-end"}}>
                <button onClick={()=>startEdit(r)} style={{background:"none",border:`1px solid ${C.border}`,
                  borderRadius:6,padding:"3px 8px",cursor:"pointer",fontSize:11,color:C.muted,fontWeight:600}}>Edit</button>
                <button onClick={()=>remove(r)} style={{background:"none",border:"1px solid #E57373",
                  borderRadius:6,padding:"3px 8px",cursor:"pointer",fontSize:11,color:"#E57373",fontWeight:600}}>Delete</button>
              </div>
            </div>
          </div>}
        </div>;
      })}
    </div>
  </div>;
}

// ── General Knowledge (GK) View — verbal quiz tracker with tiered credit ────────
// ── Points Form (used by GKView) — top-level so it never remounts on keystroke ──
function GkPointsForm({points, setPoints, reason, setReason, onGive, placeholder, reasonPlaceholder}){
  return <div>
    <input value={reason} onChange={e=>setReason(e.target.value)}
      placeholder={reasonPlaceholder} style={{width:"100%",padding:"10px 12px",borderRadius:8,
      border:"1.5px solid #7E57C2",fontSize:13,outline:"none",
      boxSizing:"border-box",marginBottom:10,background:"var(--card)"}}/>
    <input type="number" min={1} value={points} onChange={e=>setPoints(e.target.value)}
      placeholder={placeholder} style={{width:"100%",padding:"11px 12px",borderRadius:8,
      border:"1.5px solid #7E57C2",fontSize:16,fontWeight:700,outline:"none",
      boxSizing:"border-box",marginBottom:10,background:"var(--card)",textAlign:"center"}}/>
    <button disabled={!points||parseInt(points)<=0||!reason.trim()} onClick={()=>{
      onGive(parseInt(points), reason.trim());
      setPoints(""); setReason("");
    }} style={{width:"100%",padding:"11px 0",borderRadius:10,border:"none",
      background:(!points||parseInt(points)<=0||!reason.trim())?"var(--t-purple)":"#7E57C2",
      color:"#fff",cursor:(!points||parseInt(points)<=0||!reason.trim())?"not-allowed":"pointer",
      fontWeight:700,fontSize:14}}>Give Points</button>
  </div>;
}

function GKView({member, logs, onGkSave}){
  const today = todayStr();
  const now = new Date();
  const isWeekend = now.getDay()===0 || now.getDay()===6;
  const entries = getGkEntries(logs, member.id);
  const[points, setPoints] = useState("");
  const[reason, setReason] = useState("");

  // Done-state card: total across every award in the period, each topic listed.
  const doneCard = (icon, title, list, periodLabel) => {
    const sum = list.reduce((s,e)=>s+e.points,0);
    return <div style={{background:"linear-gradient(135deg,var(--t-purple),var(--t-purple))",border:"1.5px solid #7E57C2",
      borderRadius:16,padding:24,textAlign:"center"}}>
      <div style={{fontSize:icon==="🏆"?40:36,marginBottom:8}}>{icon}</div>
      <div style={{fontWeight:800,fontSize:16,color:"var(--ink-purple)"}}>{title}</div>
      <div style={{fontSize:13,color:"var(--ink-purple)",marginTop:4}}>
        +{sum.toLocaleString()} ⚡ earned {periodLabel}{list.length>1?` (${list.length} entries)`:""}.
      </div>
      {list.filter(e=>e.reason).map(e=>(
        <div key={e.id} style={{fontSize:12,color:"#7E57C2",marginTop:6,fontStyle:"italic"}}>"{e.reason}"</div>
      ))}
      <div style={{fontSize:11,color:"#9575CD",marginTop:12}}>Quizzed more? Use “+ Add GK entry” below.</div>
    </div>;
  };

  if(isWeekend){
    const weekKey = getWeekKey(today);
    const thisWeek = entries.filter(e=>e.type==="weekend" &&
      (e.weekKey || (e.date?getWeekKey(e.date):""))===weekKey);

    if(thisWeek.length>0) return doneCard("🏆","Weekly Review Done!",thisWeek,"this week");

    return <div style={{background:C.surface,border:"1.5px solid #7E57C2",borderRadius:16,padding:24,textAlign:"center"}}>
      <div style={{fontSize:36,marginBottom:8}}>🏆</div>
      <div style={{fontWeight:800,fontSize:16,marginBottom:6}}>Weekly Review Time!</div>
      <div style={{fontSize:13,color:C.muted,marginBottom:18}}>
        Quiz {member.name} on everything learned this week — how did it go? Enter what you quizzed and the points to award.
      </div>
      <GkPointsForm points={points} setPoints={setPoints} reason={reason} setReason={setReason}
        placeholder="e.g. 2000" reasonPlaceholder="What topic? (e.g. Indian state capitals)"
        onGive={(pts,rsn)=>onGkSave(member.id,{type:"weekend", weekKey, date:today, points:pts, reason:rsn})}/>
    </div>;
  }

  // Weekday mode
  const todays = entries.filter(e=>e.type==="daily" && e.date===today);
  if(todays.length>0) return doneCard("🧠","Today's quiz done!",todays,"today");

  return <div style={{background:C.surface,border:"1.5px solid #7E57C2",borderRadius:16,padding:24,textAlign:"center"}}>
    <div style={{fontSize:36,marginBottom:8}}>🧠</div>
    <div style={{fontWeight:800,fontSize:16,marginBottom:6}}>Today's GK Quiz</div>
    <div style={{fontSize:13,color:C.muted,marginBottom:18}}>
      Ask {member.name} a few general knowledge questions — how did it go? Enter what you quizzed and the points to award.
    </div>
    <GkPointsForm points={points} setPoints={setPoints} reason={reason} setReason={setReason}
      placeholder="e.g. 1000" reasonPlaceholder="What topic? (e.g. Indian state capitals)"
      onGive={(pts,rsn)=>onGkSave(member.id,{type:"daily", date:today, points:pts, reason:rsn})}/>
  </div>;
}

// ── Bravery Drawer (wraps BraveryView in a slide-in panel) ───────────────────
function BraveryDrawerImpl({member, logs, onBraverySave, onBraveryDelete, onBraveryUpdate, onClose}){
  return <>
    <div className="ff-scrim" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:400}}/>
    <div className="ff-drawer" style={{position:"fixed",top:0,right:0,height:"100%",width:"min(400px,92vw)",
      background:C.surface,zIndex:401,boxShadow:"-8px 0 40px rgba(0,0,0,0.15)",
      display:"flex",flexDirection:"column",animation:"slideInRight 0.28s cubic-bezier(0.4,0,0.2,1)"}}>
      <style>{`@keyframes slideInRight{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>
      <div style={{padding:"20px 24px 16px",borderBottom:`1px solid ${C.border}`,flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:26}}><Face m={member}/></span>
            <div>
              <div style={{fontWeight:800,fontSize:16}}>🦁 Bravery</div>
              <div style={{fontSize:11,color:C.muted}}>{member.name}</div>
            </div>
          </div>
          <button onClick={onClose} style={{background:"none",border:`1px solid ${C.border}`,
            borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:18,color:C.muted}}>×</button>
        </div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px 20px 24px"}}>
        <BraveryView member={member} logs={logs} onBraverySave={onBraverySave}
          onBraveryDelete={onBraveryDelete} onBraveryUpdate={onBraveryUpdate}/>
      </div>
    </div>
  </>;
}

const BraveryDrawer=withSlide(BraveryDrawerImpl);
function OlympiadDrawerImpl({member, logs, onOlympiadSave, onOlympiadDelete, onOlympiadUpdate, onClose}){
  return <>
    <div className="ff-scrim" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:400}}/>
    <div className="ff-drawer" style={{position:"fixed",top:0,right:0,height:"100%",width:"min(400px,92vw)",
      background:C.surface,zIndex:401,boxShadow:"-8px 0 40px rgba(0,0,0,0.15)",
      display:"flex",flexDirection:"column",animation:"slideInRight 0.28s cubic-bezier(0.4,0,0.2,1)"}}>
      <style>{`@keyframes slideInRight{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>
      <div style={{padding:"20px 24px 16px",borderBottom:`1px solid ${C.border}`,flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:26}}><Face m={member}/></span>
            <div>
              <div style={{fontWeight:800,fontSize:16}}>🏅 Olympiad</div>
              <div style={{fontSize:11,color:C.muted}}>{member.name}</div>
            </div>
          </div>
          <button onClick={onClose} style={{background:"none",border:`1px solid ${C.border}`,
            borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:18,color:C.muted}}>×</button>
        </div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px 20px 24px"}}>
        <OlympiadView member={member} logs={logs} onOlympiadSave={onOlympiadSave}
          onOlympiadDelete={onOlympiadDelete} onOlympiadUpdate={onOlympiadUpdate}/>
      </div>
    </div>
  </>;
}

const OlympiadDrawer=withSlide(OlympiadDrawerImpl);
function OlympiadView({member, logs, onOlympiadSave, onOlympiadDelete, onOlympiadUpdate}){
  const today = todayStr();
  const entries = getOlympiadLog(logs, member.id);
  const total = computeOlympiadBonus(logs, member.id);
  const[date, setDate] = useState(today);
  const[subject, setSubject] = useState("");
  const[points, setPoints] = useState("");
  const[editingIndex, setEditingIndex] = useState(null);
  const[editDate, setEditDate] = useState("");
  const[editSubject, setEditSubject] = useState("");
  const[editPoints, setEditPoints] = useState("");

  const iStyle = {width:"100%",padding:"10px 12px",borderRadius:8,
    border:`1.5px solid ${C.border}`,fontSize:13,outline:"none",
    background:C.surface,color:C.text,boxSizing:"border-box",marginBottom:10};

  const sorted = entries.map((e,i)=>({...e,_origIndex:i}))
    .sort((a,b)=>b.date.localeCompare(a.date));

  function startEdit(entry, origIndex){
    setEditingIndex(origIndex);
    setEditDate(entry.date);
    setEditSubject(entry.subject);
    setEditPoints(String(entry.points));
  }
  function cancelEdit(){ setEditingIndex(null); }
  function saveEdit(origIndex){
    onOlympiadUpdate(member.id, origIndex, {
      date:editDate, subject:editSubject.trim(), points:parseInt(editPoints)
    });
    setEditingIndex(null);
  }

  return <div style={{display:"flex",flexDirection:"column",gap:14}}>
    {/* Total summary */}
    <div style={{background:"linear-gradient(135deg,var(--t-yellow),var(--t-yellow))",border:"1.5px solid #F9A825",
      borderRadius:16,padding:20,textAlign:"center"}}>
      <div style={{fontSize:36,marginBottom:4}}>🏅</div>
      <div style={{fontWeight:800,fontSize:22,color:"var(--ink-orange)"}}>{total.total.toLocaleString()} PP</div>
      <div style={{fontSize:12,color:"var(--ink-orange)",marginTop:2}}>{total.count} session{total.count!==1?"s":""} logged</div>
    </div>

    {/* Log new session */}
    <div style={{background:C.surface,border:`1.5px solid ${C.border}`,borderRadius:14,padding:"14px 16px"}}>
      <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:12}}>LOG SESSION</div>
      <label style={{fontSize:12,fontWeight:600,color:C.muted,display:"block",marginBottom:4}}>Date</label>
      <input type="date" value={date} max={today} onChange={e=>setDate(e.target.value)} style={iStyle}/>
      <label style={{fontSize:12,fontWeight:600,color:C.muted,display:"block",marginBottom:4}}>Subject / Topic</label>
      <input value={subject} onChange={e=>setSubject(e.target.value)}
        placeholder="e.g. Maths - Geometry, Science - Light" style={iStyle}/>
      <label style={{fontSize:12,fontWeight:600,color:C.muted,display:"block",marginBottom:4}}>Points earned</label>
      <input type="number" value={points} onChange={e=>setPoints(e.target.value)}
        placeholder="e.g. 500" min="1" style={{...iStyle,marginBottom:14}}/>
      <button disabled={!subject.trim()||!points||parseInt(points)<=0}
        onClick={()=>{
          onOlympiadSave(member.id,{date,subject:subject.trim(),points:parseInt(points)});
          setSubject(""); setPoints(""); setDate(today);
        }} style={{
          width:"100%",padding:"11px 0",borderRadius:10,border:"none",
          background:(!subject.trim()||!points||parseInt(points)<=0)?"#ccc":"#F9A825",
          color:(!subject.trim()||!points||parseInt(points)<=0)?"#999":"#fff",
          cursor:(!subject.trim()||!points||parseInt(points)<=0)?"not-allowed":"pointer",
          fontWeight:700,fontSize:14,
        }}>🏅 Log Olympiad Session</button>
    </div>

    {/* History with edit/delete */}
    {sorted.length>0&&<div style={{background:C.surface,border:`1.5px solid ${C.border}`,borderRadius:14,padding:"14px 16px"}}>
      <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:10}}>HISTORY</div>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {sorted.map((e)=>{
          const origIndex = e._origIndex;
          const isEditing = editingIndex === origIndex;
          return <div key={origIndex} style={{
            padding:"10px 12px",background:"var(--t-yellow)",borderRadius:8,
            border:`1px solid ${isEditing?"#F9A825":"#FFE082"}`,
          }}>
            {isEditing ? (
              <div>
                <label style={{fontSize:11,fontWeight:600,color:C.muted,display:"block",marginBottom:3}}>Date</label>
                <input type="date" value={editDate} max={today} onChange={ev=>setEditDate(ev.target.value)}
                  style={{...iStyle,marginBottom:8}}/>
                <label style={{fontSize:11,fontWeight:600,color:C.muted,display:"block",marginBottom:3}}>Subject / Topic</label>
                <input value={editSubject} onChange={ev=>setEditSubject(ev.target.value)}
                  style={{...iStyle,marginBottom:8}}/>
                <label style={{fontSize:11,fontWeight:600,color:C.muted,display:"block",marginBottom:3}}>Points</label>
                <input type="number" value={editPoints} onChange={ev=>setEditPoints(ev.target.value)}
                  min="1" style={{...iStyle,marginBottom:10}}/>
                <div style={{display:"flex",gap:8}}>
                  <button onClick={cancelEdit} style={{flex:1,padding:"8px 0",borderRadius:8,
                    border:`1px solid ${C.border}`,background:"none",cursor:"pointer",
                    fontSize:12,fontWeight:600,color:C.muted}}>Cancel</button>
                  <button disabled={!editSubject.trim()||!editPoints||parseInt(editPoints)<=0}
                    onClick={()=>saveEdit(origIndex)} style={{flex:2,padding:"8px 0",borderRadius:8,
                    border:"none",background:"#F9A825",color:"#fff",cursor:"pointer",
                    fontSize:12,fontWeight:700}}>Save changes</button>
                </div>
              </div>
            ) : (
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center"}}>
                <div>
                  <div style={{fontSize:13,fontWeight:700,color:C.text}}>🏅 {e.subject}</div>
                  <div style={{fontSize:10,color:C.muted,marginTop:2}}>
                    {new Date(e.date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}
                  </div>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <div style={{fontSize:16,fontWeight:900,color:"var(--ink-orange)"}}>+{(e.points||0).toLocaleString()}</div>
                  <button onClick={()=>startEdit(e,origIndex)} style={{background:"none",border:`1px solid ${C.border}`,
                    borderRadius:6,padding:"4px 8px",cursor:"pointer",fontSize:11,color:C.muted,fontWeight:600}}>Edit</button>
                  <button onClick={()=>{
                    if(window.confirm("Delete this entry?")) onOlympiadDelete(member.id, origIndex);
                  }} style={{background:"none",border:"1px solid #E57373",
                    borderRadius:6,padding:"4px 8px",cursor:"pointer",fontSize:11,color:"#E57373",fontWeight:600}}>✕</button>
                </div>
              </div>
            )}
          </div>;
        })}
      </div>
    </div>}
  </div>;
}

function IllnessDrawerImpl({member, logs, onIllnessSave, onIllnessDelete, onClose}){
  return <>
    <div className="ff-scrim" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:400}}/>
    <div className="ff-drawer" style={{position:"fixed",top:0,right:0,height:"100%",width:"min(400px,92vw)",
      background:C.surface,zIndex:401,boxShadow:"-8px 0 40px rgba(0,0,0,0.15)",
      display:"flex",flexDirection:"column",animation:"slideInRight 0.28s cubic-bezier(0.4,0,0.2,1)"}}>
      <style>{`@keyframes slideInRight{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>
      <div style={{padding:"20px 24px 16px",borderBottom:`1px solid ${C.border}`,flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div style={{display:"flex",alignItems:"center",gap:10}}>
            <span style={{fontSize:26}}><Face m={member}/></span>
            <div>
              <div style={{fontWeight:800,fontSize:16}}>🤒 Illness</div>
              <div style={{fontSize:11,color:C.muted}}>{member.name}</div>
            </div>
          </div>
          <button onClick={onClose} style={{background:"none",border:`1px solid ${C.border}`,
            borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:18,color:C.muted}}>×</button>
        </div>
      </div>
      <div style={{flex:1,overflowY:"auto",padding:"16px 20px 24px"}}>
        <IllnessView member={member} logs={logs} onIllnessSave={onIllnessSave} onIllnessDelete={onIllnessDelete}/>
      </div>
    </div>
  </>;
}

// ── Bravery Points View — parent picks reason + points, feeds same PP pool ──────
const IllnessDrawer=withSlide(IllnessDrawerImpl);
function BraveryView({member, logs, onBraverySave, onBraveryDelete, onBraveryUpdate}){
  const today = todayStr();
  const entries = getBraveryLog(logs, member.id);
  const[reason, setReason] = useState("");
  const[points, setPoints] = useState("");
  const bonus = computeBraveryBonus(logs, member.id);
  const[editingIndex, setEditingIndex] = useState(null);
  const[editDate, setEditDate] = useState("");
  const[editReason, setEditReason] = useState("");
  const[editPoints, setEditPoints] = useState("");

  const iStyle = {width:"100%",padding:"10px 12px",borderRadius:8,
    border:"1.5px solid #F57C00",fontSize:13,outline:"none",
    boxSizing:"border-box",marginBottom:8,background:"var(--card)"};

  const sorted = entries.map((e,i)=>({...e,_origIndex:i}))
    .sort((a,b)=>b.date.localeCompare(a.date));

  function startEdit(e, origIndex){
    setEditingIndex(origIndex);
    setEditDate(e.date);
    setEditReason(e.reason);
    setEditPoints(String(e.points));
  }
  function cancelEdit(){ setEditingIndex(null); }
  function saveEdit(origIndex){
    onBraveryUpdate(member.id, origIndex, {
      date:editDate, reason:editReason.trim(), points:parseInt(editPoints)
    });
    setEditingIndex(null);
  }

  return <div style={{display:"flex",flexDirection:"column",gap:14}}>
    <div style={{background:"linear-gradient(135deg,var(--t-orange),var(--t-orange))",border:"1.5px solid #F57C00",
      borderRadius:16,padding:20,textAlign:"center"}}>
      <div style={{fontSize:36,marginBottom:6}}>🦁</div>
      <div style={{fontWeight:800,fontSize:16,color:"var(--ink-orange)",marginBottom:2}}>Give Bravery Points</div>
      <div style={{fontSize:12,color:"#F57C00",marginBottom:16}}>
        Award {member.name} points for anything brave — you choose why and how much
      </div>
      <input value={reason} onChange={e=>setReason(e.target.value)} placeholder="What did they do? (e.g. Tried a new food)"
        style={{...iStyle,marginBottom:10}}/>
      <input type="number" min={1} value={points} onChange={e=>setPoints(e.target.value)} placeholder="Points (e.g. 500)"
        style={{...iStyle,fontSize:16,fontWeight:700,marginBottom:12}}/>
      <button disabled={!reason.trim()||!points||parseInt(points)<=0} onClick={()=>{
        onBraverySave(member.id, {date:today, reason:reason.trim(), points:parseInt(points)});
        setReason(""); setPoints("");
      }} style={{
        width:"100%",padding:"11px 0",borderRadius:10,border:"none",
        background:(!reason.trim()||!points||parseInt(points)<=0)?"#E0B080":"#F57C00",
        color:"#fff",cursor:(!reason.trim()||!points||parseInt(points)<=0)?"not-allowed":"pointer",
        fontWeight:700,fontSize:14,
      }}>🦁 Give Bravery Points</button>
    </div>

    {bonus.total>0&&<div style={{background:C.surface,border:`1.5px solid ${C.border}`,borderRadius:14,padding:"14px 18px",
      display:"flex",alignItems:"center",justifyContent:"space-between"}}>
      <div>
        <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5}}>🦁 BRAVERY CONTRIBUTED</div>
        <div style={{fontSize:20,fontWeight:900,color:"#F57C00"}}>{bonus.total.toLocaleString()} ⚡</div>
      </div>
      <div style={{fontSize:11,color:C.muted}}>{bonus.count} {bonus.count===1?"award":"awards"}</div>
    </div>}

    {sorted.length>0&&<div style={{background:C.surface,border:`1.5px solid ${C.border}`,borderRadius:14,padding:"14px 18px"}}>
      <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:10}}>HISTORY</div>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {sorted.map((e)=>{
          const origIndex = e._origIndex;
          const isEditing = editingIndex === origIndex;
          return <div key={origIndex} style={{
            padding:"10px 12px",background:"var(--t-yellow)",borderRadius:8,
            border:`1px solid ${isEditing?"#F57C00":"#FFD0A0"}`,
          }}>
            {isEditing ? (
              <div>
                <label style={{fontSize:11,fontWeight:600,color:C.muted,display:"block",marginBottom:3}}>Date</label>
                <input type="date" value={editDate} max={today} onChange={ev=>setEditDate(ev.target.value)}
                  style={iStyle}/>
                <label style={{fontSize:11,fontWeight:600,color:C.muted,display:"block",marginBottom:3}}>Reason</label>
                <input value={editReason} onChange={ev=>setEditReason(ev.target.value)}
                  style={iStyle}/>
                <label style={{fontSize:11,fontWeight:600,color:C.muted,display:"block",marginBottom:3}}>Points</label>
                <input type="number" value={editPoints} onChange={ev=>setEditPoints(ev.target.value)}
                  min="1" style={{...iStyle,marginBottom:10}}/>
                <div style={{display:"flex",gap:8}}>
                  <button onClick={cancelEdit} style={{flex:1,padding:"8px 0",borderRadius:8,
                    border:`1px solid ${C.border}`,background:"none",cursor:"pointer",
                    fontSize:12,fontWeight:600,color:C.muted}}>Cancel</button>
                  <button disabled={!editReason.trim()||!editPoints||parseInt(editPoints)<=0}
                    onClick={()=>saveEdit(origIndex)} style={{flex:2,padding:"8px 0",borderRadius:8,
                    border:"none",background:"#F57C00",color:"#fff",cursor:"pointer",
                    fontSize:12,fontWeight:700}}>Save changes</button>
                </div>
              </div>
            ) : (
              <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
                <div>
                  <div style={{fontSize:12,fontWeight:600,color:C.text}}>{e.reason}</div>
                  <div style={{fontSize:10,color:C.muted}}>{new Date(e.date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"})}</div>
                </div>
                <div style={{display:"flex",alignItems:"center",gap:8}}>
                  <span style={{fontSize:13,fontWeight:800,color:"#F57C00"}}>+{e.points.toLocaleString()} ⚡</span>
                  <button onClick={()=>startEdit(e, origIndex)} style={{background:"none",
                    border:`1px solid ${C.border}`,borderRadius:6,padding:"4px 8px",
                    cursor:"pointer",fontSize:11,color:C.muted,fontWeight:600}}>Edit</button>
                  <button onClick={()=>{
                    if(window.confirm("Delete this bravery entry?")) onBraveryDelete(member.id, origIndex);
                  }} style={{background:"none",border:"1px solid #E57373",
                    borderRadius:6,padding:"4px 8px",cursor:"pointer",fontSize:11,
                    color:"#E57373",fontWeight:600}}>✕</button>
                </div>
              </div>
            )}
          </div>;
        })}
      </div>
    </div>}
  </div>;
}

// ── Illness Log — informational only, no PP/streak impact — a reason a day looked the way it did ──
function IllnessView({member, logs, onIllnessSave, onIllnessDelete}){
  const today = todayStr();
  const illness = getIllnessLog(logs, member.id);
  const[reason, setReason] = useState("");
  const todayEntry = illness[today];

  const sorted = Object.entries(illness).sort((a,b)=>b[0].localeCompare(a[0]));

  return <div style={{display:"flex",flexDirection:"column",gap:14}}>
    {todayEntry ? (
      <div style={{background:"linear-gradient(135deg,var(--t-purple),var(--t-purple))",border:"1.5px solid #8E5FA8",
        borderRadius:16,padding:20,textAlign:"center"}}>
        <div style={{fontSize:36,marginBottom:6}}>🤒</div>
        <div style={{fontWeight:800,fontSize:16,color:"var(--ink-purple)",marginBottom:2}}>Marked sick today</div>
        <div style={{fontSize:12,color:"#8E5FA8",marginBottom:14,fontStyle:"italic"}}>"{todayEntry.reason}"</div>
        <button onClick={()=>onIllnessDelete(member.id, today)} style={{
          background:"none",border:"1.5px solid #8E5FA8",borderRadius:8,padding:"7px 14px",
          color:"#8E5FA8",cursor:"pointer",fontWeight:600,fontSize:12,
        }}>Remove today's entry</button>
      </div>
    ) : (
      <div style={{background:"linear-gradient(135deg,var(--t-purple),var(--t-purple))",border:"1.5px solid #8E5FA8",
        borderRadius:16,padding:20,textAlign:"center"}}>
        <div style={{fontSize:36,marginBottom:6}}>🤒</div>
        <div style={{fontWeight:800,fontSize:16,color:"var(--ink-purple)",marginBottom:2}}>Mark {member.name} as sick today</div>
        <div style={{fontSize:12,color:"#8E5FA8",marginBottom:16}}>
          A note for the record — doesn't affect Power Points or streaks
        </div>
        <input value={reason} onChange={e=>setReason(e.target.value)} placeholder="What's going on? (e.g. Fever, stomach bug)"
          style={{width:"100%",padding:"10px 12px",borderRadius:8,border:"1.5px solid #8E5FA8",
          fontSize:13,outline:"none",boxSizing:"border-box",marginBottom:12,background:"var(--card)"}}/>
        <button disabled={!reason.trim()} onClick={()=>{
          onIllnessSave(member.id, today, reason.trim());
          setReason("");
        }} style={{
          width:"100%",padding:"11px 0",borderRadius:10,border:"none",
          background:!reason.trim()?"#D0B0DC":"#8E5FA8",
          color:"#fff",cursor:!reason.trim()?"not-allowed":"pointer",
          fontWeight:700,fontSize:14,
        }}>🤒 Mark as Sick</button>
      </div>
    )}

    {sorted.length>0&&<div style={{background:C.surface,border:`1.5px solid ${C.border}`,borderRadius:14,padding:"14px 18px"}}>
      <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:10}}>HISTORY</div>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {sorted.map(([date,e],i)=>(
          <div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",
            padding:"8px 10px",background:"#FAF3FB",borderRadius:8}}>
            <div>
              <div style={{fontSize:12,fontWeight:600,color:C.text}}>{e.reason}</div>
              <div style={{fontSize:10,color:C.muted}}>{new Date(date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"})}</div>
            </div>
            {date!==today&&<button onClick={()=>onIllnessDelete(member.id, date)} style={{
              background:"none",border:"none",color:"#B04A4A",cursor:"pointer",fontSize:11,fontWeight:600,
            }}>Remove</button>}
          </div>
        ))}
      </div>
    </div>}
  </div>;
}

function AllTimeStatsImpl({member,logs,onClose}){
  const today=todayStr();
  const acts=member.activities||[];

  const stats=acts.map(a=>{
    const al=getActivityLogs(logs,member.id,a.id);
    const entries=Object.entries(al).filter(([d])=>d<=today).sort(([x],[y])=>x.localeCompare(y));
    const done=entries.filter(([,l])=>l.status!=="skipped"&&l.status!=="shielded"&&l.value>0);
    const totalVol=done.reduce((s,[,l])=>s+l.value,0);
    const best=done.reduce((b,[,l])=>{
      const sessionVals=l.sessions&&l.sessions.length>0?l.sessions:[l.value];
      return Math.max(b,...sessionVals);
    },0);
    const bestDay=done.find(([,l])=>{
      const sessionVals=l.sessions&&l.sessions.length>0?l.sessions:[l.value];
      return Math.max(...sessionVals)===best;
    })?.[0];
    const bestStrk=()=>{let b=0,r=0;for(const[,l]of entries){if(l.status!=="skipped"&&l.status!=="shielded"&&l.value>0){r++;b=Math.max(b,r);}else r=0;}return b;};
    // Best month
    const mons=[...new Set(done.map(([d])=>d.slice(0,7)))];
    let bestMon={ym:"",count:0};
    for(const ym of mons){const c=done.filter(([d])=>d.startsWith(ym)).length;if(c>bestMon.count)bestMon={ym,count:c};}
    // Format vol
    let volStr=`${totalVol}${a.unit}`;
    if(a.unit==="sec"&&totalVol>=3600) volStr=`${(totalVol/3600).toFixed(1)}hrs (${totalVol}sec)`;
    else if(a.unit==="sec"&&totalVol>=60) volStr=`${Math.floor(totalVol/60)}min ${totalVol%60}sec`;
    // PB timeline — walk chronologically, record every time a new all-time single-session record was set
    const pbTimeline=[];
    let runningBest=0;
    for(const[d,l]of done){
      const effectiveTarget=getHistoricalTarget(l, a.id, a.target, logs, member.id, d);
      const sessionVals=l.sessions&&l.sessions.length>0?l.sessions:[l.value];
      for(const v of sessionVals){
        if(v>runningBest&&v>effectiveTarget){
          runningBest=v;
          pbTimeline.push({date:d,value:v});
        }
      }
    }
    return{a,totalDays:done.length,totalVol,volStr,best,bestDay,bestStreak:bestStrk(),bestMon,pbTimeline};
  });

  const overallStreak=memberStreakCount(member,logs);
  const trackStart=acts.flatMap(a=>Object.keys(getActivityLogs(logs,member.id,a.id))).sort()[0];
  const trackDays=trackStart?Math.round((new Date(today)-new Date(trackStart))/86400000)+1:0;

  return <>
    <div className="ff-scrim" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:400}}/>
    <div className="ff-drawer" style={{position:"fixed",top:0,right:0,height:"100%",width:"min(480px,92vw)",
      background:C.surface,zIndex:401,boxShadow:"-8px 0 40px rgba(0,0,0,0.15)",
      display:"flex",flexDirection:"column",animation:"slideInRight 0.28s cubic-bezier(0.4,0,0.2,1)"}}>
      <style>{`@keyframes slideInRight{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>

      <div style={{padding:"20px 24px 16px",borderBottom:`1px solid ${C.border}`,flexShrink:0,display:"flex",alignItems:"center",justifyContent:"space-between"}}>
        <div style={{display:"flex",alignItems:"center",gap:10}}>
          <span style={{fontSize:28}}><Face m={member}/></span>
          <div>
            <div style={{fontWeight:800,fontSize:18}}>{member.name}</div>
            <div style={{fontSize:12,color:C.muted}}>All-time stats · {trackDays} days tracking</div>
          </div>
        </div>
        <button onClick={onClose} style={{background:"none",border:`1px solid ${C.border}`,borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:18,color:C.muted}}>×</button>
      </div>

      <div style={{flex:1,overflowY:"auto",padding:"20px 24px"}}>
        <div style={{marginBottom:24}}><PPTrendChart members={[member]} logs={logs} title="Power points"/></div>
        {stats.map(s=><div key={s.a.id} style={{marginBottom:24}}>
          <div style={{fontWeight:700,fontSize:14,color:C.text,marginBottom:12,paddingBottom:8,borderBottom:`1px solid ${C.border}`}}>{s.a.name}</div>
          <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10}}>
            {[
              {label:"Total days logged",val:s.totalDays,icon:"📅"},
              {label:"Total volume",val:s.volStr,icon:"📦"},
              {label:"Personal best",val:`${s.best}${s.a.unit}`,icon:"👑",sub:s.bestDay?new Date(s.bestDay+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):""},
              {label:"Best streak ever",val:`${s.bestStreak} days`,icon:"🔥"},
              {label:"Best month",val:s.bestMon.ym?`${s.bestMon.count} days`:"—",icon:"🗓️",sub:s.bestMon.ym?new Date(s.bestMon.ym+"-01").toLocaleDateString("en-IN",{month:"long",year:"numeric"}):""},
            ].map(stat=><div key={stat.label} style={{background:C.bg,borderRadius:12,padding:"12px 14px"}}>
              <div style={{fontSize:18,marginBottom:4}}>{stat.icon}</div>
              <div style={{fontWeight:800,fontSize:16,color:C.text,lineHeight:1.2}}>{stat.val}</div>
              {stat.sub&&<div style={{fontSize:10,color:C.muted,marginTop:2}}>{stat.sub}</div>}
              <div style={{fontSize:11,color:C.muted,marginTop:3}}>{stat.label}</div>
            </div>)}
          </div>
          {(()=>{
            const history = (logs[member.id]?.targetHistory?.[s.a.id])||[];
            if(history.length===0) return null;
            const sorted = [...history].sort((a,b)=>b.date.localeCompare(a.date));
            return <div style={{marginTop:10,background:C.bg,borderRadius:12,padding:"10px 14px"}}>
              <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:8}}>🎯 TARGET HISTORY</div>
              <div style={{display:"flex",flexDirection:"column",gap:5}}>
                {sorted.map((h,i)=>(
                  <div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",fontSize:12}}>
                    <span style={{fontWeight:700,color:C.text}}>{h.target} {s.a.unit}</span>
                    <span style={{color:C.muted,fontSize:11}}>
                      {i===0?"since":"from"} {new Date(h.date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}
                    </span>
                  </div>
                ))}
              </div>
            </div>;
          })()}
          {s.pbTimeline.length>0&&<div style={{marginTop:10,background:"var(--t-yellow)",border:"1px solid #F9A825",borderRadius:12,padding:"10px 14px"}}>
            <div style={{fontSize:11,fontWeight:700,color:"var(--ink-orange)",letterSpacing:0.5,marginBottom:8}}>👑 PB TIMELINE</div>
            <div style={{display:"flex",flexDirection:"column",gap:5}}>
              {[...s.pbTimeline].reverse().map((p,i)=>(
                <div key={i} style={{display:"flex",alignItems:"center",justifyContent:"space-between",fontSize:12}}>
                  <span style={{fontWeight:700,color:i===0?"#F57F17":C.text}}>
                    {i===0&&"🏆 "}{p.value} {s.a.unit}
                  </span>
                  <span style={{color:C.muted,fontSize:11}}>
                    {new Date(p.date+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"})}
                  </span>
                </div>
              ))}
            </div>
          </div>}
        </div>)}
      </div>
    </div>
  </>;
}

// ── Heatmap View ─────────────────────────────────────────────────────────────
const AllTimeStats=withSlide(AllTimeStatsImpl);
function HeatmapView({member,logs}){
  const today=todayStr();
  const todayDate=new Date(today);
  // Show last 52 weeks (364 days) + padding to start on Sunday
  const endDate=new Date(todayDate);
  const startDate=new Date(todayDate);
  startDate.setDate(startDate.getDate()-363);
  // Go back to nearest Sunday
  startDate.setDate(startDate.getDate()-startDate.getDay());

  const acts=member.activities||[];
  // Build a map of date -> status
  const dayMap={};
  const d=new Date(startDate);
  while(d<=endDate){
    const k=`${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
    let status="empty";
    if(k<=today){
      let anyDone=false,anyAbove=false,isPB=false;
      for(const a of acts){
        const al=getActivityLogs(logs,member.id,a.id);
        const l=al[k];
        if(l&&l.status==="shielded"){status="shielded";break;}
        if(l&&l.status!=="skipped"&&l.value>0){
          anyDone=true;
          if(l.value>a.target) anyAbove=true;
          if(l.value===allTimeBest(al)&&l.value>a.target) isPB=true;
        } else if(l&&l.status==="skipped") status="skipped";
      }
      if(anyDone) status=isPB?"pb":anyAbove?"above":"done";
    }
    dayMap[k]=status;
    d.setDate(d.getDate()+1);
  }

  // Build weeks array
  const weeks=[];
  const cur=new Date(startDate);
  while(cur<=endDate){
    const week=[];
    for(let i=0;i<7;i++){
      const k=`${cur.getFullYear()}-${String(cur.getMonth()+1).padStart(2,"0")}-${String(cur.getDate()).padStart(2,"0")}`;
      week.push({k,status:dayMap[k]||"future",day:cur.getDate(),month:cur.getMonth()});
      cur.setDate(cur.getDate()+1);
    }
    weeks.push(week);
  }

  const heatBg={
    empty:"var(--line)",skipped:"#E05C5C",
    done:"#3D9E6E",above:"#2E8B57",pb:"#1B5E20",
    shielded:"#B0BEC5",future:"transparent"
  };
  // Month labels
  const monthLabels=[];
  weeks.forEach((wk,wi)=>{
    const first=wk.find(d=>d.status!=="future");
    if(first&&first.day<=7) monthLabels.push({wi,label:MONTHS[first.month]});
  });

  return <div style={{overflowX:"auto",paddingBottom:4}}>
    <div style={{minWidth:Math.max(weeks.length*13,300)}}>
      {/* Month labels */}
      <div style={{display:"flex",marginBottom:2,marginLeft:0}}>
        {weeks.map((wk,wi)=>{
          const ml=monthLabels.find(l=>l.wi===wi);
          return <div key={wi} style={{width:12,marginRight:1,fontSize:8,color:C.muted,flexShrink:0}}>{ml?ml.label:""}</div>;
        })}
      </div>
      {/* Grid: 7 rows (days) × N cols (weeks) */}
      {[0,1,2,3,4,5,6].map(dow=><div key={dow} style={{display:"flex",gap:1,marginBottom:1}}>
        {weeks.map((wk,wi)=>{
          const cell=wk[dow];
          return <div key={wi} title={cell.k} style={{
            width:11,height:11,borderRadius:2,flexShrink:0,
            background:heatBg[cell.status]||"transparent",
          }}/>;
        })}
      </div>)}
      {/* Legend */}
      <div style={{display:"flex",gap:10,marginTop:6,flexWrap:"wrap"}}>
        {[{c:heatBg.done,l:"Done"},{c:heatBg.above,l:"Above target"},{c:heatBg.pb,l:"Personal best"},{c:heatBg.skipped,l:"Skipped"},{c:heatBg.shielded,l:"Shielded"},{c:heatBg.empty,l:"No log"}].map(x=>
          <div key={x.l} style={{display:"flex",alignItems:"center",gap:3}}>
            <div style={{width:9,height:9,borderRadius:2,background:x.c,border:`1px solid ${C.border}`}}/>
            <span style={{fontSize:9,color:C.muted}}>{x.l}</span>
          </div>
        )}
      </div>
    </div>
  </div>;
}

// ── Family Dashboard (Family Tab) ────────────────────────────────────────────
// ── Family Pulse — PP-based insights: level proximity and gaps between members ──
function computeFamilyPulse(members, logs){
  if(members.length<2) return [];
  const today = todayStr();
  // Trend window: 4 weeks (same steady basis as the Gap Tracker), not a rolling 7 days
  const windowAgo = _addDaysStr(today, -28);

  const stats = members.map(m=>{
    const {total, dailyEarned} = computePowerPoints(m, logs);
    const nextLevel = getNextLevel(total, m);
    const ppToNext = nextLevel ? nextLevel.pp - total : null;
    let recentEarned = 0;
    for(const [date, pp] of Object.entries(dailyEarned)){
      if(date > windowAgo && date <= today) recentEarned += (pp||0);
    }
    const firstDate = Object.keys(dailyEarned).sort()[0] || today;
    return {member:m, total, ppToNext, nextLevelTitle:nextLevel?.title, totalWeekAgo: total-recentEarned, hasWindow: firstDate <= windowAgo};
  });

  const insights=[];

  // 1. Level proximity — anyone within striking distance of their next level
  for(const s of stats){
    if(s.ppToNext!==null && s.ppToNext>0 && s.ppToNext<=500){
      insights.push({priority:1, text:`🎯 ${s.member.name} is just ${s.ppToNext.toLocaleString()} PP from ${s.nextLevelTitle}!`});
    }
  }

  // 2. Pairwise gaps — catching up, pulling ahead, or neck-and-neck
  for(let i=0;i<stats.length;i++){
    for(let j=i+1;j<stats.length;j++){
      const a=stats[i], b=stats[j];
      const gapNow = Math.abs(a.total-b.total);
      const gapBefore = Math.abs(a.totalWeekAgo-b.totalWeekAgo);
      const leader = a.total>=b.total ? a : b;
      const trailer = a.total>=b.total ? b : a;

      if(gapNow<1000 && gapNow>0){
        insights.push({priority:1, text:`⚡ ${a.member.name} and ${b.member.name} are neck-and-neck — just ${gapNow.toLocaleString()} PP apart!`});
      } else if(a.hasWindow && b.hasWindow && gapBefore-gapNow>=2000){
        insights.push({priority:2, text:`🏃 ${trailer.member.name} is catching up to ${leader.member.name} — now ${gapNow.toLocaleString()} PP behind (was ${gapBefore.toLocaleString()} 4 weeks ago)`});
      } else if(a.hasWindow && b.hasWindow && gapNow-gapBefore>=2000){
        insights.push({priority:3, text:`🚀 ${leader.member.name} is pulling ahead of ${trailer.member.name} — gap now ${gapNow.toLocaleString()} PP`});
      }
    }
  }

  insights.sort((x,y)=>x.priority-y.priority);
  return insights.slice(0,2);
}

function FamilyDashboard({members, logs, yr, mo, MONTHS}){
  const now = new Date();
  const[scoreYr, setScoreYr] = useState(yr);
  const[scoreMo, setScoreMo] = useState(mo);
  const prevScoreMo=()=>{ if(scoreMo===0){setScoreYr(y=>y-1);setScoreMo(11);}else setScoreMo(m=>m-1); };
  const nextScoreMo=()=>{ if(scoreMo===11){setScoreYr(y=>y+1);setScoreMo(0);}else setScoreMo(m=>m+1); };
  const isCurrentScoreMo = scoreYr===now.getFullYear()&&scoreMo===now.getMonth();
  const today = todayStr();

  // Per-member stats
  const memberStats = members.map(m=>{
    const acts = m.activities||[];
    const sd = m.startDate||null;
    const avgPct = memberConsPct(m, logs, scoreYr, scoreMo);
    const {done, missed} = memberMonthSummary(m, logs, scoreYr, scoreMo);
    const curStreak = memberStreakCount(m, logs);
    let bestEver=0;
    for(const a of acts){
      const al=getActivityLogs(logs,m.id,a.id);
      const entries=Object.entries(al).filter(([d])=>d<=today).sort(([x],[y])=>x.localeCompare(y));
      let run=0;
      for(const[,l]of entries){if(l.status!=="skipped"&&l.status!=="shielded"&&l.value>0){run++;if(run>bestEver)bestEver=run;}else run=0;}
    }
    const shields = shieldsUsed(logs,m.id,acts);
    const familyOverride = (m.alternating && acts.length>1) ? computeMemberLevelStats(m,logs) : {};
    const allEarned = new Set(acts.flatMap(a=>earnedBadges(getActivityLogs(logs,m.id,a.id),a.target,a.unit,familyOverride)));
    const personalBadges = getMemberBadges(m);
    const {levelHistory:mLevelHistory, total:mPPTotal} = computePowerPoints(m, logs);
    const mLevelCount = PP_LEVELS.filter(l => mPPTotal >= l.pp).length;
    const volumes = acts.map(a=>{
      const al=getActivityLogs(logs,m.id,a.id);
      let total=0;
      for(const[d,l]of Object.entries(al)) if(d<=today&&l.status!=="skipped"&&l.status!=="shielded"&&l.value>0) total+=l.value;
      return{act:a,total,formatted:formatVol(total,a.unit)};
    }).filter(v=>v.total>0);
    return{m,avgPct,done,missed,curStreak,bestEver,shields,badgeCount:allEarned.size+mLevelCount,totalBadges:personalBadges.length+PP_LEVELS.length,volumes};
  });

  const ranked = [...memberStats].sort((a,b)=>b.avgPct-a.avgPct);
  const rankLabels = ["🥇","🥈","🥉"];
  const leader = ranked[0];

  // All activities for volume table
  const allActivities=[];const seenActs=new Set();
  for(const m of members) for(const a of(m.activities||[])) if(!seenActs.has(a.name)){seenActs.add(a.name);allActivities.push(a);}

  const fb = earnedFamBadges(members,logs);
  const famBadgeDefs = BADGES.filter(b=>FAM_IDS.has(b.id));
  const fbIds = new Set(fb.map(b=>b.id));
  const pulse = computeFamilyPulse(members, logs);


  return <div style={{display:"flex",flexDirection:"column",gap:16}}>

    {/* ── Family Pulse — level proximity & PP gaps ── */}
    {pulse.length>0&&<div style={{background:C.surface,border:`1.5px solid ${C.border}`,borderRadius:16,padding:"14px 20px",boxShadow:"0 2px 12px rgba(0,0,0,0.05)"}}>
      <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:10}}>💫 FAMILY PULSE</div>
      <div style={{display:"flex",flexDirection:"column",gap:8}}>
        {pulse.map((p,i)=>(
          <div key={i} style={{fontSize:13,fontWeight:600,color:C.text}}>{p.text}</div>
        ))}
      </div>
    </div>}
    {/* ── Catch-up Planner ── */}
    <CatchUpPlanner members={members} logs={logs}/>

    {/* ── Month selector + rank chips ── */}
    <div style={{background:C.surface,border:`1.5px solid ${C.border}`,borderRadius:16,padding:"16px 20px",boxShadow:"0 2px 12px rgba(0,0,0,0.05)"}}>
      <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:14}}>
        <div>
          <div style={{fontWeight:800,fontSize:16}}>🏆 {MONTHS[scoreMo]} {scoreYr} Leaderboard</div>
          {leader&&<div style={{fontSize:12,color:C.muted,marginTop:2}}>{leader.m.name} leads with {leader.avgPct}% consistency</div>}
        </div>
        <div style={{display:"flex",gap:6,alignItems:"center"}}>
          <button onClick={prevScoreMo} style={{background:"none",border:`1px solid ${C.border}`,borderRadius:7,padding:"3px 10px",cursor:"pointer",fontSize:14,color:C.text}}>‹</button>
          <button onClick={nextScoreMo} disabled={isCurrentScoreMo} style={{background:"none",border:`1px solid ${C.border}`,borderRadius:7,padding:"3px 10px",cursor:"pointer",fontSize:14,color:C.text,opacity:isCurrentScoreMo?0.3:1}}>›</button>
        </div>
      </div>
      {/* Rank chips — Consistency */}
      <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:8}}>📊 CONSISTENCY</div>
      <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:16}}>
        {ranked.map((s,i)=>(
          <div key={s.m.id} style={{
            flex:1,minWidth:140,padding:"12px 16px",borderRadius:12,
            background:i===0?s.m.color+"18":C.bg,
            border:`2px solid ${i===0?s.m.color:C.border}`,
          }}>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:6}}>
              <div style={{display:"flex",alignItems:"center",gap:6}}>
                <span style={{fontSize:18}}>{rankLabels[i]}</span>
                <span style={{fontWeight:700,fontSize:15,color:i===0?s.m.color:C.text}}>{s.m.name}</span>
              </div>
              <span style={{fontWeight:800,fontSize:18,color:i===0?s.m.color:C.text}}>{s.avgPct}%</span>
            </div>
            <div style={{background:C.border,borderRadius:99,height:5,overflow:"hidden",marginBottom:6}}>
              <div style={{height:"100%",width:`${s.avgPct}%`,background:s.m.color,borderRadius:99,transition:"width 0.5s"}}/>
            </div>
            <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
              {s.curStreak>0&&<span style={{fontSize:11,color:C.muted}}>🔥 {s.curStreak}d streak</span>}
              <span style={{fontSize:11,color:C.muted}}>✓ {s.done} done</span>
              {s.missed>0&&<span style={{fontSize:11,color:C.muted}}>✗ {s.missed} missed</span>}
            </div>
          </div>
        ))}
      </div>

      {/* PP Leaderboard */}
      {(()=>{
        const ppRanked=[...members].map(m=>({m,pp:computePowerPoints(m,logs)})).sort((a,b)=>b.pp.total-a.pp.total);
        return <>
          <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:8}}>⚡ POWER POINTS</div>
          <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
            {ppRanked.map((s,i)=>{
              const lv=getLevel(s.pp.total, s.m);
              return <div key={s.m.id} style={{
                flex:1,minWidth:140,padding:"12px 16px",borderRadius:12,
                background:i===0?"var(--fx-grad,linear-gradient(135deg,#1a1a2e,#16213e))":C.bg,
                border:`2px solid ${i===0?"#FFD700":C.border}`,
              }}>
                <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:4}}>
                  <div style={{display:"flex",alignItems:"center",gap:6}}>
                    <span style={{fontSize:16}}>{rankLabels[i]}</span>
                    <span style={{fontWeight:700,fontSize:14,color:i===0?"#FFD700":C.text}}>{s.m.name}</span>
                  </div>
                  <span style={{fontSize:20}}>{lv.icon}</span>
                </div>
                <div style={{fontWeight:900,fontSize:20,color:i===0?"#FFD700":C.text}}>{s.pp.total.toLocaleString()} <span style={{fontSize:12}}>⚡</span></div>
                <div style={{fontSize:11,color:i===0?"rgba(255,255,255,0.5)":C.muted}}>{lv.title} · Level {lv.level}</div>
                {(()=>{
                  const proj=projectNextLevel(s.m,logs);
                  if(!proj||proj.daysAway===null) return null;
                  const label = proj.daysAway===1?"~1d":proj.daysAway<7?`~${proj.daysAway}d`:proj.weeksAway===1?"~1wk":`~${proj.weeksAway}wks`;
                  return <div style={{fontSize:10,color:i===0?"rgba(255,255,255,0.35)":C.muted,marginTop:4}}>
                    🔮 {proj.nextLevel.title} in {label}
                  </div>;
                })()}
              </div>;
            })}
          </div>
        </>;
      })()}
    </div>

    {/* ── Family Level Ladder ── */}
    <FamilyLevelLadder members={members} logs={logs}/>

    {/* ── PP trend (week / month / year / all) ── */}
    <div className="ff-card" style={{padding:"18px 20px"}}><PPTrendChart members={members} logs={logs} title="Family power points"/></div>

    {/* ── Per-member stat cards + volume side by side ── */}
    <div style={{display:"flex",gap:16,flexWrap:"wrap",alignItems:"start"}}>

      {/* Per-member cards */}
      <div style={{flex:"2 1 340px",display:"flex",flexDirection:"column",gap:12}}>
        {memberStats.map(s=>(
          <div key={s.m.id} style={{background:C.surface,border:`1.5px solid ${C.border}`,borderRadius:14,
            padding:"14px 18px",paddingLeft:16,boxShadow:"0 2px 8px rgba(0,0,0,0.04)",
            position:"relative",overflow:"hidden"}}>
            {/* Member-colour left accent strip */}
            <div style={{position:"absolute",top:0,left:0,bottom:0,width:4,background:s.m.color}}/>
            <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:10,marginLeft:4}}>
              <div style={{display:"flex",alignItems:"center",gap:10}}>
                <div style={{
                  width:38,height:38,borderRadius:"50%",background:s.m.color+"22",
                  border:`1.5px solid ${s.m.color}55`,display:"flex",alignItems:"center",justifyContent:"center",
                  fontSize:18,flexShrink:0,
                }}><Face m={s.m}/></div>
                <div>
                  <div style={{fontWeight:700,fontSize:14,color:C.text}}>{s.m.name}</div>
                  <div style={{fontSize:11,color:C.muted}}>{(s.m.activities||[]).map(a=>a.name).join(" · ")}</div>
                </div>
              </div>
              <div style={{textAlign:"right"}}>
                <div style={{fontWeight:800,fontSize:22,color:s.m.color,lineHeight:1}}>{s.avgPct}%</div>
                <div style={{fontSize:9,color:C.muted,marginTop:2}}>this month</div>
              </div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:8,marginLeft:4}}>
              {[
                {icon:"✅",label:"Done",val:s.done},
                {icon:"❌",label:"Missed",val:s.missed},
                {icon:"🔥",label:"Streak",val:s.curStreak?`${s.curStreak}d`:"—",sub:s.bestEver>0?`best ${s.bestEver}d`:null},
                {icon:"🏆",label:"Badges",val:`${s.badgeCount}/${s.totalBadges}`},
              ].map(stat=>(
                <div key={stat.label} style={{background:C.bg,borderRadius:8,padding:"8px 6px",textAlign:"center"}}>
                  <div style={{fontSize:14}}>{stat.icon}</div>
                  <div style={{fontWeight:700,fontSize:13,color:C.text,marginTop:2}}>{stat.val}</div>
                  <div style={{fontSize:10,color:C.muted}}>{stat.label}</div>
                  {stat.sub&&<div style={{fontSize:8,color:C.muted,marginTop:1}}>{stat.sub}</div>}
                  {stat.label==="Badges"&&<div style={{background:C.border,borderRadius:99,height:3,overflow:"hidden",marginTop:5}}>
                    <div style={{height:"100%",width:`${Math.round((s.badgeCount/s.totalBadges)*100)}%`,background:s.m.color,borderRadius:99}}/>
                  </div>}
                </div>
              ))}
            </div>
            {s.shields>0&&<div style={{fontSize:11,color:C.muted,marginTop:8,marginLeft:4}}>
              🛡️ {s.shields} shields used this month
            </div>}
          </div>
        ))}
      </div>

      {/* All-time volume */}
      <div style={{flex:"1 1 220px",background:C.surface,border:`1.5px solid ${C.border}`,borderRadius:14,padding:"14px 18px",boxShadow:"0 2px 8px rgba(0,0,0,0.04)"}}>
        <div style={{fontWeight:700,fontSize:13,color:C.muted,letterSpacing:0.5,marginBottom:12}}>📦 ALL-TIME VOLUME</div>
        {allActivities.map((act,ri)=>(
          <div key={act.id} style={{marginBottom:ri<allActivities.length-1?14:0}}>
            <div style={{fontSize:11,fontWeight:700,color:C.text,marginBottom:6,paddingBottom:4,borderBottom:`1px solid ${C.border}`}}>{act.name}</div>
            {memberStats.map(s=>{
              const vol=s.volumes.find(v=>v.act.name===act.name);
              if(!vol) return null;
              return <div key={s.m.id} style={{display:"flex",alignItems:"center",gap:6,marginBottom:5}}>
                <span style={{width:6,height:6,borderRadius:"50%",background:s.m.color,flexShrink:0}}/>
                <span style={{fontSize:11,color:C.muted,flex:1}}>{s.m.name}</span>
                <span style={{fontSize:12,fontWeight:700,color:C.text}}>{vol.formatted}</span>
              </div>;
            })}
          </div>
        ))}
        {allActivities.length===0&&<div style={{fontSize:12,color:C.muted}}>No activity logged yet</div>}
      </div>
    </div>

    {/* ── Family badges ── */}
    <div style={{background:C.surface,border:`1.5px solid ${C.border}`,borderRadius:14,padding:"14px 18px",boxShadow:"0 2px 8px rgba(0,0,0,0.04)"}}>
      <div style={{fontWeight:700,fontSize:13,color:C.muted,letterSpacing:0.5,marginBottom:10}}>👨‍👩‍👦 FAMILY BADGES · {fb.length}/{famBadgeDefs.length} earned</div>
      <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
        {famBadgeDefs.map(b=>{
          const earned=fbIds.has(b.id);const tc=TC[b.tier];
          return <div key={b.id} title={b.desc} style={{display:"flex",alignItems:"center",gap:6,background:earned?tc.bg:C.bg,border:`1.5px solid ${earned?tc.bd:C.border}`,borderRadius:10,padding:"6px 10px",opacity:earned?1:0.4,filter:earned?"none":"grayscale(1)"}}>
            <span style={{fontSize:18}}>{b.e}</span>
            <div>
              <div style={{fontSize:11,fontWeight:700,color:earned?tc.tx:C.muted}}>{b.label}</div>
              <div style={{fontSize:10,color:C.muted}}>{b.desc}</div>
            </div>
          </div>;
        })}
      </div>
    </div>

  </div>;
}

// ── Smart Daily Greeting ──────────────────────────────────────────────────────
function getSmartGreeting(members, logs){
  const today = todayStr();
  const now = new Date();
  const hour = now.getHours();
  if(members.length===0) return "Keep showing up, together.";
  const activeMembers = members.filter(m=>!m.startDate||m.startDate<=today);
  if(activeMembers.length===0) return "Keep showing up, together.";
  const loggedStatus = activeMembers.map(m=>{
    const acts=m.activities||[];
    return acts.some(a=>{const l=getActivityLogs(logs,m.id,a.id)[today];return l&&(l.status==="done"||l.status==="shielded");});
  });
  const loggedCount = loggedStatus.filter(Boolean).length;
  const total = activeMembers.length;
  if(loggedCount===total){
    const msgs=["Perfect day, family! 🎉","Everyone's in! Great job today 🌟","Full house today — well done! 💪"];
    return msgs[now.getDate()%msgs.length];
  }
  if(loggedCount===0){
    if(hour<11) return "Good morning! Who's up first today? ☀️";
    if(hour<17) return "Afternoon check-in — anyone logged yet?";
    return "Evening's here — don't forget to log today 🌙";
  }
  const remaining = total - loggedCount;
  if(remaining===1){
    const pending = activeMembers.find((m,i)=>!loggedStatus[i]);
    return `Almost there — just ${pending?.name||"one more"} to go!`;
  }
  return `${loggedCount}/${total} logged so far — ${remaining} more to go`;
}

// ── Pattern Picker ─────────────────────────────────────────────────────────────
function PatternPicker({pattern, setPattern, accent}){
  const[open,setOpen]=useState(false);
  const current = PATTERN_OPTIONS.find(p=>p.id===pattern) || PATTERN_OPTIONS[0];

  return <div style={{position:"relative"}}>
    <button onClick={()=>setOpen(o=>!o)} title="Change pattern" style={{
      background:"none",border:`1px solid ${C.border}`,borderRadius:8,
      width:36,height:36,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",
      fontSize:14,
    }}>{current.emoji}</button>
    {open&&<>
      <div onClick={()=>setOpen(false)} style={{position:"fixed",inset:0,zIndex:90}}/>
      <div style={{position:"absolute",top:"110%",right:0,background:C.surface,
        border:`1px solid ${C.border}`,borderRadius:14,padding:16,zIndex:91,
        boxShadow:"0 8px 30px rgba(0,0,0,0.15)",width:280}}>
        <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:12}}>🖼️ BACKGROUND PATTERN</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:8}}>
          {PATTERN_OPTIONS.map(p=>{
            const isSelected = pattern===p.id;
            const previewSvg = getPatternSvg(p.id, accent);
            const previewUrl = `url("data:image/svg+xml,${encodeURIComponent(previewSvg)}")`;
            return <button key={p.id} onClick={()=>{setPattern(p.id);setOpen(false);}} style={{
              background:"none",border:"none",cursor:"pointer",padding:0,
              display:"flex",flexDirection:"column",alignItems:"center",gap:4,
            }}>
              <div style={{
                width:72,height:52,borderRadius:8,
                background:`${p.id==="none"?"var(--bg2)":`${previewUrl}, var(--bg2)`}`,
                backgroundRepeat:"repeat",
                border:`2px solid ${isSelected?accent:C.border}`,
                display:"flex",alignItems:"center",justifyContent:"center",
                position:"relative",overflow:"hidden",
                boxShadow:isSelected?`0 0 0 1px ${accent}`:"none",
              }}>
                {isSelected&&<div style={{
                  position:"absolute",top:3,right:3,width:16,height:16,borderRadius:"50%",
                  background:accent,display:"flex",alignItems:"center",justifyContent:"center",
                }}>
                  <span style={{color:"#fff",fontSize:9,fontWeight:900}}>✓</span>
                </div>}
                {p.id==="none"&&<span style={{fontSize:18,opacity:0.3}}>○</span>}
              </div>
              <span style={{fontSize:10,color:isSelected?accent:C.muted,fontWeight:isSelected?700:400}}>{p.name}</span>
            </button>;
          })}
        </div>
      </div>
    </>}
  </div>;
}

// ── Theme Picker ──────────────────────────────────────────────────────────────
function BackupDrawerImpl({logs, members, theme, pattern, onRestore, onClose}){
  const backups = getLocalBackups();
  const [confirmRestore, setConfirmRestore] = useState(null);
  const [cmp, setCmp] = useState(null); // {busy} | {err} | {res}
  async function runCompare(){ setCmp({busy:true}); try{ setCmp({res:await compareStores()}); }catch(e){ setCmp({err:String(e&&e.message||e).slice(0,160)}); } }
  const today = todayStr();
  const [fileData, setFileData] = useState(null);   // parsed backup chosen from a file
  const [fileName, setFileName] = useState("");
  const [fileErr, setFileErr] = useState("");
  function onPickFile(e){
    const f=e.target.files&&e.target.files[0]; setFileErr(""); setFileData(null);
    if(!f) return;
    setFileName(f.name);
    const r=new FileReader();
    r.onload=()=>{
      try{
        const d=JSON.parse(r.result);
        if(!Array.isArray(d.members)||!d.members.length||!d.logs||typeof d.logs!=="object") throw new Error("not a tracker backup");
        setFileData(migrateData(d));
      }catch(err){ setFileErr("This file isn't a valid tracker backup."); }
    };
    r.onerror=()=>setFileErr("Couldn't read that file.");
    r.readAsText(f);
  }
  function restoreFromFile(){
    if(!fileData) return;
    if(window.confirm(`Restore from ${fileName}?\n\nIts entries will be MERGED into your data: nothing already in the cloud is deleted, and days only in this file are added back. Download a current backup first if you haven't.`)){
      onRestore(fileData);
      onClose();
    }
  }

  function handleRestore(backup){
    const data = getLocalBackup(backup.key);
    if(!data){ alert("Backup data not found."); return; }
    if(window.confirm(`Restore backup from ${backup.date}? This will overwrite your current data. Make sure to download the current backup first.`)){
      onRestore(data);
      onClose();
    }
  }

  const currentData = {members, logs, theme, pattern};

  return <>
    <div className="ff-scrim" onClick={onClose} style={{position:"fixed",inset:0,background:"rgba(0,0,0,0.45)",zIndex:400}}/>
    <div className="ff-drawer" style={{position:"fixed",top:0,right:0,height:"100%",width:"min(400px,94vw)",
      background:C.surface,zIndex:401,boxShadow:"-8px 0 40px rgba(0,0,0,0.15)",
      display:"flex",flexDirection:"column",animation:"slideInRight 0.28s cubic-bezier(0.4,0,0.2,1)"}}>
      <style>{`@keyframes slideInRight{from{transform:translateX(100%)}to{transform:translateX(0)}}`}</style>
      <div style={{padding:"20px 20px 16px",borderBottom:`1px solid ${C.border}`,flexShrink:0}}>
        <div style={{display:"flex",alignItems:"center",justifyContent:"space-between"}}>
          <div>
            <div style={{fontWeight:800,fontSize:16}}>💾 Backup & Restore</div>
            <div style={{fontSize:11,color:C.muted,marginTop:2}}>Last 7 days · device-local</div>
          </div>
          <button onClick={onClose} style={{background:"none",border:`1px solid ${C.border}`,
            borderRadius:8,padding:"6px 10px",cursor:"pointer",fontSize:18,color:C.muted}}>×</button>
        </div>
      </div>

      <div style={{flex:1,overflowY:"auto",padding:"16px 20px 24px"}}>

        {CF_ON&&(()=>{const cf=_cloud.cf||{};const bad=cf.state==="error";
          const t=cf.at?new Date(cf.at).toLocaleTimeString("en-IN",{hour:"2-digit",minute:"2-digit"}):null;
          return <div style={{fontSize:11,color:bad?"#B71C1C":C.muted,background:bad?"var(--t-red)":C.bg,border:`1px solid ${bad?"var(--tb-red)":C.border}`,borderRadius:10,padding:"8px 12px",marginBottom:14,lineHeight:1.5}}>
            ☁️ <b>Cloudflare copy:</b> {bad?`problem — ${cf.message||"unknown"}`:cf.state==="ok"?`in sync (version ${cf.v}, ${t})`:"not checked yet in this session"}
            <div style={{opacity:0.8}}>{STORE_MODE==="dual"?"JSONBin is the main store; every save is also copied here.":"Cloudflare is the main store."}</div>
          </div>;})()}
        {CF_ON&&(()=>{const short=k=>{const p=k.split(" › ");return p.length>4?"… › "+p.slice(-4).join(" › "):k;};
          const list=(t,arr)=>arr.length?<div style={{marginTop:6}}><b>{t}: {arr.length}</b>{arr.slice(0,6).map(k=><div key={k} style={{fontFamily:"monospace",fontSize:10,wordBreak:"break-all"}}>{short(k)}</div>)}{arr.length>6&&<div>…and {arr.length-6} more</div>}</div>:null;
          return <div style={{marginBottom:14}}>
            <button onClick={runCompare} disabled={!!(cmp&&cmp.busy)} style={{width:"100%",padding:"9px",borderRadius:10,border:`1.5px solid ${C.border}`,background:C.surface,color:C.text,cursor:"pointer",fontWeight:700,fontSize:12}}>
              {cmp&&cmp.busy?"Comparing…":"🔍 Compare JSONBin and Cloudflare"}
            </button>
            <div style={{fontSize:10,color:C.muted,marginTop:4}}>Read-only. Uses 1 JSONBin request. Changes nothing.</div>
            {cmp&&cmp.err&&<div style={{marginTop:8,fontSize:11,color:"var(--ink-red)",background:"var(--t-red)",border:"1px solid var(--tb-red)",borderRadius:10,padding:"8px 12px"}}>Couldn't compare: {cmp.err}</div>}
            {cmp&&cmp.res&&(cmp.res.same
              ? <div style={{marginTop:8,fontSize:11,color:"var(--ink-green)",background:"var(--t-green)",border:"1px solid #81C784",borderRadius:10,padding:"8px 12px",lineHeight:1.5}}>✅ <b>Identical.</b> {cmp.res.nJ.toLocaleString()} values checked in each store (Cloudflare version {cmp.res.v}).</div>
              : <div style={{marginTop:8,fontSize:11,color:"var(--ink-orange)",background:"var(--t-yellow)",border:"1px solid var(--tb-orange)",borderRadius:10,padding:"8px 12px",lineHeight:1.5}}>
                  ⚠️ <b>The stores differ.</b> JSONBin {cmp.res.nJ.toLocaleString()} values · Cloudflare {cmp.res.nC.toLocaleString()} values.
                  {list("Only in JSONBin",cmp.res.onlyJ)}{list("Only in Cloudflare",cmp.res.onlyC)}{list("Different values",cmp.res.diff)}
                  <div style={{marginTop:6,opacity:0.85}}>A save made while this ran can cause a brief difference. Wait a few seconds and compare again. If it persists, send this to Claude.</div>
                </div>)}
          </div>;})()}

        {/* Download current */}
        <div style={{background:"linear-gradient(135deg,var(--t-green),var(--t-green))",border:"1.5px solid #81C784",
          borderRadius:14,padding:"14px 16px",marginBottom:20}}>
          <div style={{fontSize:11,fontWeight:700,color:"var(--ink-green)",letterSpacing:0.5,marginBottom:6}}>📥 DOWNLOAD CURRENT BACKUP</div>
          <div style={{fontSize:12,color:"#388E3C",marginBottom:12}}>
            Save today's full data as a JSON file — store in Google Drive or iCloud for safekeeping.
          </div>
          <button onClick={()=>downloadBackup(currentData, today)} style={{
            width:"100%",padding:"10px",borderRadius:10,border:"none",
            background:"#4CAF50",color:"#fff",cursor:"pointer",fontWeight:700,fontSize:13,
          }}>⬇️ Download fitness_backup_{today}.json</button>
          <div style={{marginTop:10,fontSize:11,color:"var(--ink-green)"}}>
            {summariseBackup(currentData).map(r=>(
              <div key={r.name} style={{display:"flex",justifyContent:"space-between",padding:"1px 0"}}>
                <span style={{fontWeight:600}}>{r.name}</span>
                <span>{r.days} days · latest {r.latest?new Date(r.latest+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short"}):"—"}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Restore from a backup file */}
        <div style={{background:"var(--t-blue)",border:"1.5px solid var(--tb-blue)",borderRadius:14,padding:"14px 16px",marginBottom:20}}>
          <div style={{fontSize:11,fontWeight:700,color:"var(--ink-blue)",letterSpacing:0.5,marginBottom:6}}>📤 RESTORE FROM A BACKUP FILE</div>
          <div style={{fontSize:12,color:"var(--ink-blue)",marginBottom:10}}>
            Pick a fitness_backup_….json file. You'll see what's inside before anything changes.
          </div>
          <input type="file" accept=".json,application/json" onChange={onPickFile} style={{fontSize:12,width:"100%"}}/>
          {fileErr&&<div style={{fontSize:12,color:"var(--ink-red)",marginTop:8,fontWeight:600}}>{fileErr}</div>}
          {fileData&&<div style={{marginTop:10,background:"var(--card)",borderRadius:10,padding:"10px 12px",border:"1px solid var(--tb-blue)"}}>
            <div style={{fontSize:11,fontWeight:700,color:C.muted,marginBottom:6}}>INSIDE THIS FILE</div>
            {summariseBackup(fileData).map(r=>(
              <div key={r.name} style={{display:"flex",justifyContent:"space-between",fontSize:12,padding:"2px 0"}}>
                <span style={{fontWeight:600}}>{r.name}</span>
                <span style={{color:C.muted}}>{r.days} days · latest {r.latest?new Date(r.latest+"T00:00:00").toLocaleDateString("en-IN",{day:"numeric",month:"short",year:"numeric"}):"—"}</span>
              </div>
            ))}
            <button onClick={restoreFromFile} style={{width:"100%",marginTop:10,padding:"9px",borderRadius:10,border:"none",
              background:"#1976D2",color:"#fff",cursor:"pointer",fontWeight:700,fontSize:13}}>Restore this file</button>
          </div>}
        </div>

        {/* Local snapshots */}
        <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:10}}>
          📅 LOCAL SNAPSHOTS ({backups.length}/7)
        </div>
        {backups.length===0
          ? <div style={{textAlign:"center",padding:"30px 20px",color:C.muted,fontSize:12}}>
              No snapshots yet — one will be created automatically next time you load the app.
            </div>
          : <div style={{display:"flex",flexDirection:"column",gap:8}}>
              {backups.map(b=>{
                const isToday = b.date===today;
                const data = getLocalBackup(b.key);
                const memberCount = data?.members?.length||0;
                const logCount = data ? Object.values(data.logs||{}).reduce((s,ml)=>s+Object.keys(ml).length,0) : 0;
                return <div key={b.key} style={{
                  background:C.bg,borderRadius:12,padding:"12px 14px",
                  border:`1.5px solid ${isToday?"#4CAF50":C.border}`,
                }}>
                  <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",marginBottom:8}}>
                    <div>
                      <div style={{fontSize:13,fontWeight:700,color:C.text}}>
                        {isToday?"📍 Today":"📅"} {b.date}
                      </div>
                      <div style={{fontSize:11,color:C.muted,marginTop:1}}>
                        {memberCount} members · {logCount} activity keys
                      </div>
                    </div>
                    <div style={{display:"flex",gap:6}}>
                      <button onClick={()=>downloadBackup(data, b.date)} style={{
                        background:"none",border:`1px solid ${C.border}`,borderRadius:7,
                        padding:"5px 10px",cursor:"pointer",fontSize:11,color:C.muted,fontWeight:600,
                      }}>⬇️</button>
                      {!isToday&&<button onClick={()=>handleRestore(b)} style={{
                        background:"none",border:"1px solid #E57373",borderRadius:7,
                        padding:"5px 10px",cursor:"pointer",fontSize:11,color:"#E57373",fontWeight:600,
                      }}>Restore</button>}
                    </div>
                  </div>
                </div>;
              })}
            </div>
        }

        {/* How it works */}
        <div style={{marginTop:20,padding:"12px 14px",background:C.bg,borderRadius:10,
          border:`1px solid ${C.border}`}}>
          <div style={{fontSize:10,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:8}}>HOW IT WORKS</div>
          <div style={{display:"flex",flexDirection:"column",gap:4}}>
            {[
              "A snapshot is saved automatically every day on first load",
              "Up to 7 daily snapshots kept — oldest removed automatically",
              "Snapshots are stored on this device only — not in JSONBin",
              "To recover: tap Restore on any snapshot — it overwrites current data",
              "For cross-device safety: download a JSON file and store in Drive/iCloud",
            ].map((t,i)=><div key={i} style={{fontSize:11,color:C.muted}}>• {t}</div>)}
          </div>
        </div>
      </div>
    </div>
  </>;
}

const BackupDrawer=withSlide(BackupDrawerImpl);
// ── Daily NASA space picture (Astronomy Picture of the Day) for the Cosmos look ──
const SPACE_KEY="ff_space2";
function validNasaUrl(u){ return typeof u==="string"&&/^https:\/\/[a-z0-9.-]+\.nasa\.gov\/[^"'()\s\\]+$/i.test(u); }
const APOD_BAD_TITLE=/nasa science|logo|banner|announce|notice|survey|coming soon|test image|placeholder|infographic|poster/i;
// Candidates, newest first: image only, no copyright holder, on a nasa.gov host, and not an obvious non-photo entry.
// `url` is NASA's normal-size image (often ~1000px wide); `hd` is the optional full-size one.
function apodCandidates(arr){
  if(!Array.isArray(arr)) arr=arr?[arr]:[];
  return arr.filter(x=>x&&x.media_type==="image"&&!x.copyright&&validNasaUrl(x.url)&&/^\d{4}-\d{2}-\d{2}$/.test(String(x.date||""))&&!APOD_BAD_TITLE.test(String(x.title||"")))
    .sort((a,b)=>String(b.date).localeCompare(String(a.date))).slice(0,14)
    .map(x=>({url:x.url,hd:validNasaUrl(x.hdurl)?x.hdurl:null,title:String(x.title||"Astronomy Picture of the Day").slice(0,120),date:x.date}));
}
function probeImage(url){ return new Promise(res=>{ const im=new Image(); im.onload=()=>res({ok:true,w:im.naturalWidth,h:im.naturalHeight}); im.onerror=()=>res({ok:false}); im.src=url; }); }
// banner-grade: not tiny, not an extreme strip or tall poster
const dimsOk=d=>d.ok&&d.w>=900&&d.h>=450&&d.w/d.h>=0.6&&d.w/d.h<=3.2;
const SPACE_RETRY_MS=60*60*1000; // after a failed NASA request, wait an hour before asking again
function useSpacePicture(enabled){
  const readCache=()=>{ try{ localStorage.removeItem("ff_space"); const c=JSON.parse(localStorage.getItem(SPACE_KEY)||"null");
    return c&&Array.isArray(c.list)?{...c,list:c.list.filter(x=>x&&validNasaUrl(x.url)).map(x=>({...x,hd:validNasaUrl(x.hd)?x.hd:null})),skip:Array.isArray(c.skip)?c.skip:[]}:null; }catch{ return null; } };
  const writeCache=(c)=>{ try{ localStorage.setItem(SPACE_KEY,JSON.stringify(c)); }catch{} };
  const[item,setItem]=useState(null);
  const[status,setStatus]=useState("idle");
  const[reason,setReason]=useState("");
  const dead=useRef(false); const listRef=useRef({list:[],i:0,skip:[],on:""});
  const fallback=(r)=>{ if(!dead.current){ setItem(null); setReason(r); setStatus("fallback"); } };
  // try candidates from `start`, skipping hidden ones, until one passes the quality check.
  // Uses the normal image when it is already sharp (>=1200px wide), else the full-size one, else the normal one if it passes.
  const choose=async(start)=>{
    const L=listRef.current;
    if(!L.list.length) return false;
    for(let k=0;k<L.list.length;k++){
      const i=(start+k)%L.list.length, it=L.list[i];
      if(L.skip.includes(it.date)) continue;
      const d=await probeImage(it.url); if(dead.current) return true;
      let use=null;
      if(dimsOk(d)&&d.w>=1200) use=it.url;
      else if(it.hd&&it.hd!==it.url){ const h=await probeImage(it.hd); if(dead.current) return true; if(dimsOk(h)) use=it.hd; }
      if(!use&&dimsOk(d)) use=it.url;
      if(use){ L.i=i; writeCache(L); setItem({...it,url:use}); setReason(""); setStatus("ok"); return true; }
    }
    fallback(L.list.every(x=>L.skip.includes(x.date))?"hidden":"quality"); return true;
  };
  useEffect(()=>{
    if(!enabled) return;
    dead.current=false; const ctl=new AbortController(); let to=null;
    const today=new Date().toLocaleDateString("en-CA");
    const cache=readCache();
    const hasList=!!(cache&&cache.list.length);
    if(hasList){ listRef.current=cache; choose(cache.i||0); }
    else if(cache&&cache.reason) fallback(cache.reason);
    else setStatus("loading");
    const recentFail=cache&&cache.failAt&&Date.now()-cache.failAt<SPACE_RETRY_MS;
    if(!(cache&&cache.on===today)&&!recentFail){
      const d0=new Date(); d0.setDate(d0.getDate()-30);
      to=setTimeout(()=>ctl.abort(),9000);
      const fail=(r)=>{ if(dead.current) return; const c={...(cache||{list:[],i:0,skip:[],on:""}),failAt:Date.now(),reason:r}; writeCache(c); if(!hasList) fallback(r); };
      fetch("https://api.nasa.gov/planetary/apod?api_key=DEMO_KEY&start_date="+d0.toISOString().slice(0,10),{signal:ctl.signal})
        .then(r=>{ if(r.status===429) return fail("limit"); if(!r.ok) return fail("nasa"); return r.json().then(arr=>{
          if(dead.current) return;
          const list=apodCandidates(arr);
          if(!list.length){ const c={on:today,list:[],i:0,skip:cache?cache.skip:[],reason:"none"}; writeCache(c); if(!hasList) fallback("none"); return; }
          listRef.current={on:today,list,i:0,skip:cache?cache.skip:[]}; writeCache(listRef.current); choose(0); }); })
        .catch(()=>fail("offline"))
        .finally(()=>clearTimeout(to));
    }
    return ()=>{ dead.current=true; ctl.abort(); clearTimeout(to); };
  },[enabled]); // eslint-disable-line
  const another=()=>{ if(listRef.current.list.length>1){ setStatus("loading"); choose(listRef.current.i+1); } };
  const never=()=>{ const L=listRef.current; const it=L.list[L.i]; if(it&&!L.skip.includes(it.date)) L.skip=[...L.skip,it.date]; setStatus("loading"); choose(L.i+1); };
  return {item:enabled?item:null,status,reason,another,never};
}
const SPACE_FALLBACK_TEXT={
  limit:"NASA's free daily limit is used up · stars for now",
  offline:"Couldn't reach NASA · showing the stars",
  nasa:"NASA's picture service didn't answer · showing the stars",
  none:"No free-to-use NASA picture this month · showing the stars",
  quality:"No recent picture passed the quality check · showing the stars",
  hidden:"You've hidden all recent pictures · showing the stars",
};
function SpaceBanner({item,status,reason,onAnother,onNever}){
  const link=item?`https://apod.nasa.gov/apod/ap${item.date.slice(2,4)}${item.date.slice(5,7)}${item.date.slice(8,10)}.html`:null;
  const pretty=item?new Date(item.date+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}):"";
  const chip={background:"rgba(0,0,0,.6)",border:"1px solid rgba(255,255,255,.45)",color:"#FFFFFF",borderRadius:8,padding:"5px 10px",fontSize:12,fontWeight:700,cursor:"pointer"};
  return <section className="ff-card ff-in" data-testid="space-banner" aria-label={item?`Space picture of the day: ${item.title}`:"Space banner"}
    style={{position:"relative",height:"clamp(140px,16vw,164px)",padding:0,overflow:"hidden",backgroundColor:"#050814",backgroundImage:item?`url("${item.url}")`:STAR_URL,backgroundSize:item?"cover":"auto",backgroundPosition:"center 40%"}}>
    {/* dark gradient under the caption: white text stays readable on any photo */}
    <div aria-hidden="true" style={{position:"absolute",inset:0,background:"linear-gradient(180deg,rgba(0,0,0,0) 0%,rgba(0,0,0,.55) 30%,rgba(0,0,0,.8) 55%,rgba(0,0,0,.9) 100%)"}}/>
    {item&&<div style={{position:"absolute",top:10,right:10,display:"flex",gap:6}}>
      <button style={chip} data-testid="space-another" onClick={onAnother} aria-label="Show another space picture">↻ Another</button>
      <button style={chip} data-testid="space-never" onClick={onNever} aria-label="Never show this picture again">🚫 Hide this</button>
    </div>}
    <div style={{position:"absolute",left:16,right:16,bottom:10,color:"#FFFFFF",display:"flex",alignItems:"flex-end",justifyContent:"space-between",gap:12,flexWrap:"wrap"}}>
      <div style={{minWidth:0}}>
        <div data-testid="space-title" style={{fontWeight:800,fontSize:15,lineHeight:1.25,textShadow:"0 1px 3px rgba(0,0,0,.9)"}}>🌌 {item?item.title:(status==="loading"?"Finding a good picture…":"Deep space")}</div>
        <div data-testid="space-sub" style={{fontSize:12,textShadow:"0 1px 2px rgba(0,0,0,.9)"}}>{item?`NASA Astronomy Picture of the Day · ${pretty}`:status==="loading"?"Checking NASA…":(SPACE_FALLBACK_TEXT[reason]||"Showing the stars")}</div>
      </div>
      {link&&<a href={link} target="_blank" rel="noopener noreferrer" style={{color:"#FFFFFF",fontSize:12,fontWeight:700,textDecoration:"underline",textShadow:"0 1px 2px rgba(0,0,0,.9)",whiteSpace:"nowrap"}}>View on NASA ↗</a>}
    </div>
  </section>;
}
// ── Look gallery: bottom tray with a swipeable carousel. Browsing previews live; Apply keeps it. ──
const LOOK_TRAY_CSS=`
.ff-tray{position:fixed;left:0;right:0;bottom:0;z-index:300;background:var(--card);color:var(--text);border-top:1px solid var(--line);
  box-shadow:0 -12px 40px rgba(0,0,0,.22);border-radius:18px 18px 0 0;padding:12px 0 14px;max-height:80vh;overflow-y:auto;animation:ffSlideUp .3s cubic-bezier(.2,.8,.2,1) both;}
.ff-tray-closing{animation:ffSlideDown .2s ease both;}
.ff-lk-track{display:flex;gap:14px;overflow-x:auto;scroll-snap-type:x mandatory;padding:6px max(24px,calc(50% - 110px)) 10px;scrollbar-width:none;-webkit-overflow-scrolling:touch;}
.ff-lk-track::-webkit-scrollbar{display:none;}
.ff-lk{flex:0 0 220px;scroll-snap-align:center;border:2px solid transparent;border-radius:16px;padding:0;background:none;cursor:pointer;text-align:left;color:inherit;transition:transform .2s ease,border-color .2s ease,opacity .2s ease;opacity:.72;transform:scale(.94);}
.ff-lk[aria-pressed="true"]{border-color:var(--accent);opacity:1;transform:scale(1);}
.ff-lk-arrow{position:absolute;top:84px;width:36px;height:36px;border-radius:50%;border:1px solid var(--line);background:var(--card);color:var(--text);font-size:18px;cursor:pointer;z-index:2;box-shadow:0 2px 8px rgba(0,0,0,.2);}
.ff-tab{height:32px;padding:0 14px;border-radius:99px;border:1px solid var(--line);background:transparent;color:var(--text);font-weight:700;font-size:13px;cursor:pointer;}
.ff-tab[aria-selected="true"]{background:var(--accent);border-color:var(--accent);color:var(--on-accent);}
.ff-sw{width:28px;height:28px;border-radius:50%;border:2px solid var(--line);cursor:pointer;padding:0;transition:transform .15s ease;}
.ff-sw[aria-pressed="true"]{border-color:var(--text);transform:scale(1.18);box-shadow:0 0 0 2px var(--card),0 0 0 4px var(--text);}
.ff-opt{display:flex;align-items:center;justify-content:space-between;gap:14px;padding:10px 0;border-bottom:1px solid var(--line);}
.ff-opt:last-child{border-bottom:none;}
.ff-switch{width:44px;height:26px;border-radius:99px;border:none;background:var(--empty);position:relative;cursor:pointer;flex-shrink:0;transition:background .2s;}
.ff-switch::after{content:"";position:absolute;top:3px;left:3px;width:20px;height:20px;border-radius:50%;background:#fff;box-shadow:0 1px 3px rgba(0,0,0,.35);transition:transform .2s;}
.ff-switch[aria-checked="true"]{background:var(--accent);}
.ff-switch[aria-checked="true"]::after{transform:translateX(18px);}
.ff-seg{display:inline-flex;border:1px solid var(--line);border-radius:var(--r-chip,10px);overflow:hidden;}
.ff-seg button{height:32px;padding:0 12px;border:none;background:transparent;color:var(--text);font-size:12px;font-weight:700;cursor:pointer;}
.ff-seg button[aria-pressed="true"]{background:var(--accent);color:var(--on-accent);}
@media (max-width:700px){.ff-lk-arrow{display:none;}}
@media (prefers-reduced-motion:reduce){.ff-tray,.ff-lk,.ff-switch::after{animation:none !important;transition:none !important;}}
`;
const ALL_LOOKS=[...LOOKS,{id:"custom",name:"Custom",tag:"Your own colours"}];
function LookMock({id,acc,custom,mode}){
  const L=findLook(id,custom), isStudio=L.id==="studio", m=mode==="dark"?"dark":"light";
  const t=isStudio?{bg:m==="dark"?"#0D0F14":"#F5F6F8",card:m==="dark"?"#151922":"#FFFFFF",line:m==="dark"?"#262C38":"#E4E7EC",text:m==="dark"?"#EDEFF4":"#12141A",muted:m==="dark"?"#98A1B2":"#5B6370",hero:m==="dark"?"#1B2132":"#12141A",shadow:m==="dark"?"0 1px 2px rgba(0,0,0,.4)":"0 1px 2px rgba(16,24,40,.05)",img:"none"}:L[m];
  const accHex=isStudio?"#3D9E6E":(L.accents[acc|0]||L.accents[0])[m];
  const av=accentVarsLook(accHex,mode,t.card), bw=L.bw||"1px", sd=!isStudio&&L.side?L.side[m]:null;
  return <div aria-hidden="true" style={{display:"flex",background:t.bg,backgroundImage:t.img==="none"?"none":t.img,borderRadius:14,height:150,boxSizing:"border-box",fontFamily:L.font||"Inter,system-ui,sans-serif",color:t.text,overflow:"hidden"}}>
    <div style={{width:26,background:sd?sd.bg:t.card,borderRight:`1px solid ${sd?sd.line:t.line}`,padding:"10px 5px",display:"flex",flexDirection:"column",gap:6}}>
      <div style={{width:16,height:16,borderRadius:5,background:av["--accent"]}}/>
      <div style={{height:6,borderRadius:3,background:sd?sd.soft:t.line}}/><div style={{height:6,borderRadius:3,background:sd?sd.muted:t.muted,opacity:.6}}/><div style={{height:6,borderRadius:3,background:sd?sd.muted:t.muted,opacity:.6}}/>
    </div>
    <div style={{flex:1,padding:12,minWidth:0}}>
      <div style={{background:t.card,border:`${bw} solid ${t.line}`,borderRadius:L.rCard*0.6,boxShadow:t.shadow,padding:"8px 10px",marginBottom:8}}>
        <div style={{fontSize:9,color:t.muted,fontWeight:700,letterSpacing:.6}}>POWER POINTS</div>
        <div style={{fontSize:19,fontWeight:800,lineHeight:1.15}}>724,900</div>
        <div style={{height:5,borderRadius:9,background:t.line,marginTop:5,overflow:"hidden"}}><div style={{width:"62%",height:"100%",background:av["--accent"]}}/></div>
      </div>
      <div style={{display:"flex",gap:6,alignItems:"center"}}>
        <div style={{flex:1,background:t.hero,borderRadius:L.rChip*0.7,height:26,boxShadow:t.shadow}}/>
        <div style={{background:av["--accent"],color:av["--on-accent"],borderRadius:L.rChip,padding:"6px 10px",fontSize:11,fontWeight:800,border:L.id==="arcade"?`${bw} solid ${t.line}`:"none"}}>＋ Log</div>
      </div>
    </div>
  </div>;
}
function LookTray({initial,mode,personName,deviceActive,lopts,onOpt,onPreview,onApplyPerson,onApplyDevice,onApplyAll,onClearDevice,onClose}){
  const startIdx=Math.max(0,ALL_LOOKS.findIndex(l=>l.id===initial.id));
  const[tab,setTab]=useState("looks");
  const[idx,setIdx]=useState(startIdx);
  const[acc,setAcc]=useState(initial.acc|0);
  const[custom,setCustom]=useState(()=>({...DEFAULT_CUSTOM,...(initial.custom||{})}));
  const[confirmAll,setConfirmAll]=useState(false);
  const[closing,setClosing]=useState(false);
  const trackRef=useRef(null), settle=useRef(null);
  const cur=ALL_LOOKS[idx], curFull=findLook(cur.id,custom);
  const selOf=(i,a,c)=>({id:ALL_LOOKS[i].id,acc:a,custom:ALL_LOOKS[i].id==="custom"?c:null});
  const choose=(i,scroll)=>{
    const n=Math.max(0,Math.min(ALL_LOOKS.length-1,i));
    const a=ALL_LOOKS[n].id===initial.id?(initial.acc|0):0;
    setIdx(n); setAcc(a); setConfirmAll(false); onPreview(selOf(n,a,custom));
    if(scroll&&trackRef.current){ const el=trackRef.current.children[n]; el&&el.scrollIntoView({inline:"center",block:"nearest",behavior:"smooth"}); }
  };
  const pickAcc=(k)=>{ setAcc(k); onPreview(selOf(idx,k,custom)); };
  const setCol=(f,v)=>{ const nx={...custom,[f]:v}; setCustom(nx); onPreview(selOf(idx,0,nx)); };
  useEffect(()=>{ const el=trackRef.current&&trackRef.current.children[startIdx]; if(el) el.scrollIntoView({inline:"center",block:"nearest"}); },[tab]); // eslint-disable-line
  const close=()=>{ setClosing(true); setTimeout(onClose,200); };
  useEffect(()=>{
    const k=e=>{ if(e.key==="Escape") close(); else if(tab==="looks"&&e.target.tagName!=="INPUT"){ if(e.key==="ArrowRight") choose(idx+1,true); else if(e.key==="ArrowLeft") choose(idx-1,true); } };
    window.addEventListener("keydown",k); return ()=>window.removeEventListener("keydown",k);
  },[idx,tab,acc,custom]); // eslint-disable-line
  const onScroll=()=>{
    clearTimeout(settle.current);
    settle.current=setTimeout(()=>{
      const tr=trackRef.current; if(!tr) return;
      const mid=tr.getBoundingClientRect().left+tr.clientWidth/2; let best=0,bd=1e9;
      [...tr.children].forEach((c,i)=>{ const r=c.getBoundingClientRect(); const d=Math.abs(r.left+r.width/2-mid); if(d<bd){bd=d;best=i;} });
      if(best!==idx) choose(best,false);
    },120);
  };
  useEffect(()=>()=>clearTimeout(settle.current),[]);
  const sel=selOf(idx,acc,custom);
  const Sw=({k,label,checked})=><div className="ff-opt"><span style={{fontSize:14,fontWeight:600}}>{label}</span>
    <button role="switch" aria-checked={checked} aria-label={label} data-testid={"opt-"+k} className="ff-switch" onClick={()=>onOpt(k,!checked)}/></div>;
  const Seg=({k,label,val,opts})=><div className="ff-opt"><span style={{fontSize:14,fontWeight:600}}>{label}</span>
    <div className="ff-seg" role="group" aria-label={label}>{opts.map(([v,t])=><button key={String(v)} aria-pressed={val===v} data-testid={"opt-"+k+"-"+v} onClick={()=>onOpt(k,v)}>{t}</button>)}</div></div>;
  return <div className={"ff-tray"+(closing?" ff-tray-closing":"")} role="dialog" aria-label="Choose a look" data-testid="look-tray">
    <style>{LOOK_TRAY_CSS}</style>
    <div style={{display:"flex",alignItems:"center",gap:8,padding:"0 20px 6px",flexWrap:"wrap"}}>
      <div style={{fontWeight:800,fontSize:15}}>🎨</div>
      <div role="tablist" style={{display:"flex",gap:6}}>
        <button role="tab" className="ff-tab" aria-selected={tab==="looks"} data-testid="tab-looks" onClick={()=>setTab("looks")}>Looks</button>
        <button role="tab" className="ff-tab" aria-selected={tab==="options"} data-testid="tab-options" onClick={()=>setTab("options")}>Options</button>
      </div>
      <div style={{fontSize:12,color:"var(--muted)",flex:"1 1 160px"}}>{tab==="looks"?"Swipe or use ← → to preview · nothing is saved until you apply":"These apply to this device straight away"}</div>
      <button className="ff-chip" onClick={close} aria-label="Close looks" data-testid="look-cancel">{tab==="looks"?"✕ Cancel":"✓ Done"}</button>
    </div>
    {tab==="looks"&&<>
    <div style={{position:"relative"}}>
      <button className="ff-lk-arrow" style={{left:10}} onClick={()=>choose(idx-1,true)} aria-label="Previous look" disabled={idx===0}>‹</button>
      <button className="ff-lk-arrow" style={{right:10}} onClick={()=>choose(idx+1,true)} aria-label="Next look" disabled={idx===ALL_LOOKS.length-1}>›</button>
      <div className="ff-lk-track" ref={trackRef} onScroll={onScroll}>
        {ALL_LOOKS.map((l,i)=>(
          <button key={l.id} className="ff-lk" aria-pressed={i===idx} aria-label={l.name} data-look={l.id} onClick={()=>choose(i,true)}>
            <LookMock id={l.id} acc={i===idx?acc:(l.id===initial.id?initial.acc|0:0)} custom={l.id==="custom"?custom:null} mode={mode}/>
            <div style={{padding:"8px 4px 2px",textAlign:"center"}}>
              <div style={{fontWeight:800,fontSize:14}}>{l.name}{l.seasonal&&<span title="Seasonal" style={{fontSize:11,marginLeft:4}}>🎉</span>}{deviceActive&&l.id===initial.id&&<span title="Device override"> 📱</span>}</div>
              <div style={{fontSize:11,color:"var(--muted)"}}>{l.tag}</div>
            </div>
          </button>
        ))}
      </div>
    </div>
    <div style={{display:"flex",gap:8,justifyContent:"center",marginBottom:8}}>
      {ALL_LOOKS.map((l,i)=><span key={l.id} style={{width:i===idx?18:7,height:7,borderRadius:9,background:i===idx?"var(--accent)":"var(--line)",transition:"all .2s"}}/>)}
    </div>
    <div style={{display:"flex",gap:10,justifyContent:"center",alignItems:"center",flexWrap:"wrap",padding:"0 20px",minHeight:34,marginBottom:8}} data-testid="accent-row">
      {cur.id==="studio"&&<div style={{fontSize:12,color:"var(--muted)"}}>Studio uses the colour from the round colour button at the top.</div>}
      {cur.id!=="studio"&&cur.id!=="custom"&&<><span style={{fontSize:12,color:"var(--muted)",fontWeight:700}}>Accent</span>
        {curFull.accents.map((a,k)=><button key={a.n} className="ff-sw" aria-pressed={k===acc} aria-label={"Accent "+a.n} data-testid={"swatch-"+k} title={a.n} onClick={()=>pickAcc(k)} style={{background:a[mode==="dark"?"dark":"light"]}}/>)}</>}
      {cur.id==="custom"&&<>{[["base","Page"],["accent","Accent"],["side","Sidebar"]].map(([f,lab])=>
        <label key={f} style={{display:"flex",alignItems:"center",gap:6,fontSize:12,fontWeight:700,color:"var(--muted)"}}>{lab}
          <input type="color" aria-label={lab+" colour"} data-testid={"custom-"+f} value={okHex(custom[f],DEFAULT_CUSTOM[f])} onChange={e=>setCol(f,e.target.value)} style={{width:36,height:28,padding:0,border:"1px solid var(--line)",borderRadius:6,background:"none",cursor:"pointer"}}/></label>)}
        <span style={{fontSize:11,color:"var(--muted)"}}>Text colours adjust automatically so it stays readable.</span></>}
    </div>
    <div style={{display:"flex",gap:10,justifyContent:"center",flexWrap:"wrap",padding:"0 20px"}}>
      {personName&&<button onClick={()=>{onApplyPerson(sel);close();}} data-testid="look-apply-person"
        style={{height:42,padding:"0 20px",borderRadius:"var(--r-chip,10px)",border:"none",background:"var(--accent)",color:"var(--on-accent)",fontWeight:800,fontSize:14,cursor:"pointer"}}>
        Use {cur.name} for {personName}</button>}
      <button onClick={()=>{onApplyDevice(sel);close();}} data-testid="look-apply-device" className="ff-chip" style={{height:42,padding:"0 16px",fontSize:13,color:"var(--text)"}}>
        📱 {personName?"Override on this device only":`Use ${cur.name} on this device`}</button>
      <button data-testid="look-apply-all" className="ff-chip" style={{height:42,padding:"0 16px",fontSize:13,color:"var(--text)"}}
        onClick={()=>{ if(!confirmAll){ setConfirmAll(true); setTimeout(()=>setConfirmAll(false),4000); } else { onApplyAll(sel); close(); } }}>
        {confirmAll?"Tap again: set for everyone":"👨‍👩‍👧 Use for everyone"}</button>
      {deviceActive&&<button onClick={()=>{onClearDevice();close();}} data-testid="look-clear-device" className="ff-chip" style={{height:42,padding:"0 16px",fontSize:13}}>Clear device override</button>}
    </div>
    {personName&&<div style={{textAlign:"center",fontSize:11,color:"var(--muted)",marginTop:8,padding:"0 20px"}}>
      "Use for {personName}" follows {personName} on every device. "Override" is just this phone or browser.</div>}
    </>}
    {tab==="options"&&<div style={{padding:"0 24px",maxWidth:560,margin:"0 auto"}} data-testid="options-panel">
      <Sw k="side" label="Coloured sidebar" checked={lopts.side}/>
      <Sw k="auto" label="Auto looks: Diwali, Christmas, and Sunset in the evening" checked={lopts.auto}/>
      <Sw k="lsound" label="Sounds match the look" checked={lopts.lsound}/>
      <Sw k="tint" label="Match member colours to the look" checked={lopts.tint}/>
      <Seg k="ts" label="Text size" val={lopts.ts} opts={[[100,"Normal"],[112,"Large"],[125,"Extra large"]]}/>
      <Seg k="gap" label="Spacing" val={lopts.gap} opts={[["comfy","Comfortable"],["compact","Compact"]]}/>
    </div>}
  </div>;
}

function ThemePicker({theme, setTheme}){
  const[open,setOpen]=useState(false);
  const[customColor,setCustomColor]=useState("#5B8FD4");
  const current = THEMES.find(t=>t.id===theme) || {accent:theme,light:"var(--line)",name:"Custom"};

  // Seasonal suggestion based on current month
  const month = new Date().getMonth();
  const seasonal = month>=2&&month<=4?"forest":month>=5&&month<=7?"sunset":month>=8&&month<=10?"amber":"midnight";
  const seasonalName = THEMES.find(t=>t.id===seasonal)?.name;

  const groups = [
    {label:"🌿 NATURE",    ids:["forest","mint","teal","ocean"]},
    {label:"🌅 WARM",      ids:["sunset","peach","amber","rose","cherry"]},
    {label:"🌌 COOL",      ids:["lavender","slate","storm","midnight"]},
  ];

  return <div style={{position:"relative"}}>
    <button onClick={()=>setOpen(o=>!o)} title="Change theme" style={{
      background:"none",border:`1px solid ${C.border}`,borderRadius:8,
      width:36,height:36,cursor:"pointer",
      display:"flex",alignItems:"center",justifyContent:"center",
    }}>
      <span style={{width:16,height:16,borderRadius:"50%",background:current.accent,display:"inline-block",
        boxShadow:`0 0 0 2px ${current.accent}40`}}/>
    </button>
    {open&&<>
      <div onClick={()=>setOpen(false)} style={{position:"fixed",inset:0,zIndex:90}}/>
      <div style={{position:"absolute",top:"110%",right:0,background:C.surface,
        border:`1px solid ${C.border}`,borderRadius:14,padding:16,zIndex:91,
        boxShadow:"0 8px 30px rgba(0,0,0,0.15)",width:260}}>
        <div style={{fontSize:11,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:10}}>🎨 CHOOSE A THEME</div>

        {/* Seasonal suggestion */}
        {theme!==seasonal&&<div onClick={()=>{setTheme(seasonal);setOpen(false);}} style={{
          display:"flex",alignItems:"center",gap:8,background:THEMES.find(t=>t.id===seasonal)?.light,
          border:`1px solid ${THEMES.find(t=>t.id===seasonal)?.accent}`,borderRadius:8,
          padding:"6px 10px",marginBottom:12,cursor:"pointer",
        }}>
          <span style={{width:14,height:14,borderRadius:"50%",background:THEMES.find(t=>t.id===seasonal)?.accent,flexShrink:0}}/>
          <span style={{fontSize:11,color:THEMES.find(t=>t.id===seasonal)?.accent,fontWeight:600}}>
            ✨ Suggested for {MONTHS[month]}: {seasonalName}
          </span>
        </div>}

        {/* Grouped swatches */}
        {groups.map(g=>(
          <div key={g.label} style={{marginBottom:12}}>
            <div style={{fontSize:9,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:6}}>{g.label}</div>
            <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
              {g.ids.map(id=>{
                const t = THEMES.find(x=>x.id===id);
                if(!t) return null;
                const isSelected = theme===id;
                return <button key={id} onClick={()=>{setTheme(id);setOpen(false);}} title={t.name} style={{
                  background:"none",border:"none",cursor:"pointer",padding:2,
                  display:"flex",flexDirection:"column",alignItems:"center",gap:3,
                }}>
                  <span style={{
                    width:30,height:30,borderRadius:"50%",background:t.accent,
                    display:"flex",alignItems:"center",justifyContent:"center",
                    border:isSelected?`3px solid ${C.text}`:"3px solid transparent",
                    boxSizing:"border-box",boxShadow:isSelected?`0 0 0 1px ${C.text}`:"none",
                  }}>
                    {isSelected&&<span style={{color:"#fff",fontSize:12,fontWeight:900,lineHeight:1}}>✓</span>}
                  </span>
                  <span style={{fontSize:9,color:isSelected?C.text:C.muted,fontWeight:isSelected?700:400}}>{t.name}</span>
                </button>;
              })}
            </div>
          </div>
        ))}

        {/* Custom colour */}
        <div style={{borderTop:`1px solid ${C.border}`,paddingTop:10,marginTop:4}}>
          <div style={{fontSize:9,fontWeight:700,color:C.muted,letterSpacing:0.5,marginBottom:6}}>🖌️ CUSTOM</div>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            <input type="color" value={customColor}
              onChange={e=>setCustomColor(e.target.value)}
              style={{width:30,height:30,border:"none",borderRadius:"50%",cursor:"pointer",padding:0,background:"none"}}/>
            <span style={{fontSize:11,color:C.muted,flex:1}}>{customColor}</span>
            <button onClick={()=>{
              // Generate a light version of the custom colour
              const hex = customColor.replace("#","");
              const r=parseInt(hex.slice(0,2),16), g=parseInt(hex.slice(2,4),16), b=parseInt(hex.slice(4,6),16);
              const lightHex = `#${Math.round(r+(255-r)*0.75).toString(16).padStart(2,"0")}${Math.round(g+(255-g)*0.75).toString(16).padStart(2,"0")}${Math.round(b+(255-b)*0.75).toString(16).padStart(2,"0")}`;
              // Store custom theme by adding it temporarily
              setTheme(customColor);
              setOpen(false);
            }} style={{background:customColor,color:"#fff",border:"none",borderRadius:7,padding:"4px 10px",cursor:"pointer",fontSize:11,fontWeight:700}}>Apply</button>
          </div>
        </div>
      </div>
    </>}
  </div>;
}

// ── Main App ──────────────────────────────────────────────────────────────────
// ── Family door (optional per-person PIN) ────────────────────────────────────
// A friendly "who's using this?" screen, NOT security: the data is still on every device.
async function pinHash(pin,salt){
  const str=String(salt)+":"+String(pin);
  try{
    if(globalThis.crypto&&globalThis.crypto.subtle){
      const buf=await globalThis.crypto.subtle.digest("SHA-256",new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map(b=>b.toString(16).padStart(2,"0")).join("");
    }
  }catch{}
  let h=2166136261; for(let i=0;i<str.length;i++){h^=str.charCodeAt(i);h=Math.imul(h,16777619)>>>0;}
  return "f"+h.toString(16);
}
async function pinMake(pin){
  let s=""; try{ s=Array.from(globalThis.crypto.getRandomValues(new Uint8Array(8))).map(b=>b.toString(16).padStart(2,"0")).join(""); }catch{ s=Math.random().toString(16).slice(2,12); }
  return {s,h:await pinHash(pin,s)};
}
async function pinCheck(m,pin){ return !!(m&&m.pin&&m.pin.h&&(await pinHash(pin,m.pin.s))===m.pin.h); }
const hasPin=m=>!!(m&&m.pin&&m.pin.h);

function FamilyDoor({members,theme,onEnter,onClearPin}){
  const[sel,setSel]=useState(null);
  const[mode,setMode]=useState("pin"); // "pin" | "reset"
  const[pin,setPin]=useState("");
  const[err,setErr]=useState("");
  const[info,setInfo]=useState("");
  const[remember,setRemember]=useState(false);
  const[fails,setFails]=useState(0);
  const[lockUntil,setLockUntil]=useState(0);
  const[busy,setBusy]=useState(false);
  const[,setTick]=useState(0);
  const th=THEMES.find(t=>t.id===theme)||(typeof theme==="string"&&theme.startsWith("#")?{accent:theme,light:"var(--bg2)"}:THEMES[0]);
  const locked=Date.now()<lockUntil;
  const admin=members.find(m=>m.id==="1785579180664"||/^abrg$/i.test(m.name||""));
  const resetters=sel?(admin&&admin.id!==sel.id?(hasPin(admin)?[admin]:[]):members.filter(m=>m.id!==sel.id&&hasPin(m))):[];
  const back=()=>{setSel(null);setPin("");setErr("");setMode("pin");};
  const pick=m=>{
    setInfo("");setErr("");setPin("");setMode("pin");
    if(!hasPin(m)){ onEnter(m.id,remember); return; }
    setSel(m);
  };
  const wrong=()=>{
    const f=fails+1; setFails(f);
    if(f>=3){ setLockUntil(Date.now()+5000); setTimeout(()=>setTick(t=>t+1),5100); setErr("Too many tries — wait a few seconds."); }
    else setErr("That PIN isn't right.");
    setPin("");
  };
  const submit=async()=>{
    if(busy||locked||!sel) return;
    if(!/^\d{4,6}$/.test(pin)){ setErr("Enter 4 to 6 digits."); return; }
    setBusy(true);
    try{
      if(mode==="pin"){
        if(await pinCheck(sel,pin)){ setFails(0); onEnter(sel.id,remember); }
        else wrong();
      }else{
        let ok=false; for(const r of resetters){ if(await pinCheck(r,pin)){ ok=true; break; } }
        if(ok){ onClearPin(sel.id); setInfo(`${sel.name}'s PIN was cleared. Tap ${sel.name} to enter, then set a new PIN from Edit.`); back(); }
        else wrong();
      }
    }finally{ setBusy(false); }
  };
  const tile={background:"var(--card)",border:`2px solid ${C.border}`,borderRadius:16,padding:"18px 10px",cursor:"pointer",display:"flex",flexDirection:"column",alignItems:"center",gap:6,fontFamily:"inherit",minWidth:0};
  return <div style={{minHeight:"100vh",background:th.light,display:"flex",alignItems:"center",justifyContent:"center",padding:16,fontFamily:"'Inter','Helvetica Neue',sans-serif",color:C.text}}>
    <div style={{background:C.surface,borderRadius:20,padding:"28px 22px",width:"100%",maxWidth:420,boxShadow:"0 8px 40px rgba(0,0,0,0.12)",borderTop:`5px solid ${th.accent}`}}>
      <div style={{fontWeight:800,fontSize:20,letterSpacing:-0.5,textAlign:"center"}}>⚡ Family Fitness</div>
      {!sel&&<>
        <div style={{textAlign:"center",color:C.muted,fontSize:14,margin:"6px 0 18px"}}>Who's using this?</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(110px,1fr))",gap:10}}>
          {members.map(m=><button key={m.id} onClick={()=>pick(m)} style={{...tile,borderColor:m.color}}>
            <span style={{fontSize:30}}><Face m={m} fallback="🏃"/></span>
            <span style={{fontWeight:700,fontSize:14,color:m.color,wordBreak:"break-word"}}>{m.name}</span>
            <span style={{fontSize:11,color:C.muted}}>{hasPin(m)?"🔒 PIN":"tap to enter"}</span>
          </button>)}
          <button onClick={()=>onEnter(null,remember)} style={{...tile,borderColor:th.accent}}>
            <span style={{fontSize:30}}>👨‍👩‍👦</span>
            <span style={{fontWeight:700,fontSize:14,color:th.accent}}>Family</span>
            <span style={{fontSize:11,color:C.muted}}>everyone</span>
          </button>
        </div>
        <label style={{display:"flex",alignItems:"center",gap:8,marginTop:18,cursor:"pointer",fontSize:12,color:C.muted}}>
          <input type="checkbox" checked={remember} onChange={e=>setRemember(e.target.checked)}/>
          Remember me on this device (skips the PIN next time)
        </label>
        {info&&<div role="status" style={{marginTop:12,fontSize:12,color:C.done,fontWeight:600}}>{info}</div>}
      </>}
      {sel&&<>
        <div style={{textAlign:"center",margin:"14px 0 4px"}}>
          <div style={{fontSize:36}}>{sel.emoji||"🏃"}</div>
          <div style={{fontWeight:700,fontSize:16,color:sel.color}}>{sel.name}</div>
          <div style={{color:C.muted,fontSize:13,marginTop:2}}>{mode==="pin"?"Enter your PIN":(resetters.length?`Enter ${resetters.length===1?resetters[0].name+"'s":"another member's"} PIN to clear ${sel.name}'s PIN`:`Clear ${sel.name}'s PIN?`)}</div>
        </div>
        {(mode==="pin"||resetters.length>0)&&<input autoFocus type="password" inputMode="numeric" autoComplete="off" maxLength={6} value={pin}
          onChange={e=>{setPin(e.target.value.replace(/\D/g,"").slice(0,6));setErr("");}}
          onKeyDown={e=>{if(e.key==="Enter")submit();}} aria-label="PIN"
          style={{display:"block",margin:"12px auto 0",width:"70%",textAlign:"center",fontSize:24,letterSpacing:8,padding:"10px 12px",borderRadius:10,border:`2px solid ${C.border}`,outline:"none",boxSizing:"border-box"}}/>}
        {err&&<div role="alert" style={{textAlign:"center",color:C.missed,fontSize:12,marginTop:8}}>{err}</div>}
        <div style={{display:"flex",gap:8,marginTop:16}}>
          <button onClick={back} style={{flex:1,padding:"10px 0",borderRadius:10,border:`1.5px solid ${C.border}`,background:"none",cursor:"pointer",fontWeight:600,color:C.muted}}>Back</button>
          {(mode==="pin"||resetters.length>0)
            ?<button onClick={submit} disabled={busy||locked} style={{flex:2,padding:"10px 0",borderRadius:10,border:"none",background:sel.color,color:"#fff",cursor:"pointer",fontWeight:700,opacity:(busy||locked)?0.5:1}}>{mode==="pin"?"Unlock":"Clear PIN"}</button>
            :<button onClick={()=>{onClearPin(sel.id);setInfo(`${sel.name}'s PIN was cleared. Tap ${sel.name} to enter, then set a new PIN from Edit.`);back();}} style={{flex:2,padding:"10px 0",borderRadius:10,border:"none",background:sel.color,color:"#fff",cursor:"pointer",fontWeight:700}}>Yes, clear it</button>}
        </div>
        {mode==="pin"&&<button onClick={()=>{setMode("reset");setPin("");setErr("");}} style={{display:"block",margin:"14px auto 0",background:"none",border:"none",color:C.muted,fontSize:12,cursor:"pointer",textDecoration:"underline"}}>Forgot PIN?</button>}
      </>}
    </div>
  </div>;
}

// ── Month Wrapped: a Spotify-style story review of one month. Read-only — it only reads logs, never saves. ──
const MONTHS_LONG=["January","February","March","April","May","June","July","August","September","October","November","December"];
const WR_SEEN_KEY="ff_wrapped_seen";
function withAsOf(ds,fn){ const prev=_asOf; _asOf=ds; try{ return fn(); } finally{ _asOf=prev; } }
function _wrYmd(y,m,d){ return `${y}-${String(m+1).padStart(2,"0")}-${String(d).padStart(2,"0")}`; }
function _wrN(n){ return Math.round(n||0).toLocaleString("en-US"); }
function _wrVol(v,unit){ return formatVol((unit==="km"||unit==="miles")?(+v||0):Math.round(+v||0),unit); }
function _wrDate(ds,opt){ return new Date(ds+"T12:00:00").toLocaleDateString("en-GB",opt||{day:"numeric",month:"short"}); }
const _WR_DATE_RE=/^\d{4}-\d{2}-\d{2}$/;
function _wrFirstLog(member,logs){
  let f=null;
  for(const a of member.activities||[]) for(const [d,l] of Object.entries(getActivityLogs(logs,member.id,a.id))) if(l&&_WR_DATE_RE.test(d)&&(!f||d<f)) f=d;
  if(f&&member.startDate&&member.startDate>f) f=member.startDate;
  return f;
}
// month window: start, end (today for the current month), or null for a future month
function _wrWindow(y,m){
  const real=todayStr(), S=_wrYmd(y,m,1), last=_wrYmd(y,m,daysInMonth(y,m));
  if(S>real) return null;
  return {S,E:last<real?last:real,last,partial:last>real};
}
function wrActiveDays(member,logs,y,m){
  const w=_wrWindow(y,m); if(!w) return 0;
  const first=_wrFirstLog(member,logs); if(!first) return 0;
  let n=0;
  for(let d=1;d<=daysInMonth(y,m);d++){ const ds=_wrYmd(y,m,d); if(ds>w.E) break; if(ds>=first&&dayStatus(member,logs,ds)==="done") n++; }
  return n;
}
function _wrBadgeSet(member,allMembers,logs){
  const acts=member.activities||[];
  const fs=computeFamStats(allMembers,logs);
  const ov=(member.alternating&&acts.length>1)?computeMemberLevelStats(member,logs):{};
  return new Set(acts.flatMap(a=>earnedBadges(getActivityLogs(logs,member.id,a.id),a.target,a.unit,{...fs,...ov})));
}
function wrPersona(st){
  const pct=st.denom?st.active/st.denom:0;
  const busyActs=st.acts.filter(a=>a.days>=4).length;
  if(st.active===0) return {e:"🌱",title:"Fresh Start",line:"A new month is a clean page."};
  if(pct>=0.95&&st.elapsed>=20) return {e:"⚡",title:"The Unstoppable",line:"Showed up nearly every single day."};
  if(st.pbs.length>=3) return {e:"🏆",title:"Record Breaker",line:`${st.pbs.length} personal bests in one month.`};
  if(st.streak.len>=14) return {e:"🔥",title:"Streak Machine",line:`${st.streak.len} days in a row.`};
  if(busyActs>=3) return {e:"🎯",title:"All-Rounder",line:`Mixed it up across ${busyActs} activities.`};
  if(st.weekendShare>=0.5&&st.active>=4) return {e:"⚔️",title:"Weekend Warrior",line:"Saturdays and Sundays were your thing."};
  if(pct>=0.7) return {e:"🧗",title:"Steady Climber",line:"Consistent, week after week."};
  if(st.prevActive!=null&&st.active-st.prevActive>=3) return {e:"🌟",title:"Comeback Star",line:"Far more active than last month."};
  if(st.pbs.length>=1) return {e:"🚀",title:"Rising Star",line:"Set a new personal best."};
  return {e:"🌱",title:"Getting Going",line:"Every journey starts with a few steps."};
}
function wrappedMember(member,allMembers,logs,y,m){
  const w=_wrWindow(y,m); if(!w) return null;
  const {S,E,partial}=w;
  const acts=member.activities||[];
  const first=_wrFirstLog(member,logs);
  const dim=daysInMonth(y,m);
  const days=[];
  for(let d=1;d<=dim;d++){
    const ds=_wrYmd(y,m,d);
    const s=ds>E?"future":(!first||ds<first)?"before":dayStatus(member,logs,ds);
    days.push({ds,d,s});
  }
  const live=days.filter(x=>x.s!=="future"&&x.s!=="before");
  const active=live.filter(x=>x.s==="done").length;
  const elapsed=live.length;
  const ill=getIllnessLog(logs,member.id);
  const illness=live.filter(x=>ill[x.ds]&&x.s!=="done").length;
  const denom=Math.max(active,elapsed-illness);
  // per activity
  const actStats=acts.map(a=>{
    const al=getActivityLogs(logs,member.id,a.id);
    let daysDone=0,vol=0,best=0,prior=0;
    for(const [d,l] of Object.entries(al)){
      if(!l||!_WR_DATE_RE.test(d)||l.status==="skipped") continue;
      const top=Math.max(0,...(l.sessions&&l.sessions.length>0?l.sessions:[l.value||0]).map(v=>+v||0));
      if(d<S){ if(top>prior) prior=top; continue; }
      if(d>E) continue;
      if(l.status==="shielded"||!((+l.value||0)>0)) continue;
      daysDone++; vol+=(+l.value||0); if(top>best) best=top;
    }
    return {id:a.id,name:a.name,unit:a.unit,days:daysDone,vol,best,prior};
  });
  const ranked=[...actStats].filter(a=>a.days>0).sort((a,b)=>b.days-a.days||b.vol-a.vol);
  const pbs=actStats.filter(a=>a.prior>0&&a.best>a.prior).map(a=>({name:a.name,unit:a.unit,value:a.best,prev:a.prior}));
  let close=null;
  if(!pbs.length){
    for(const a of actStats) if(a.prior>0&&a.best>0){ const r=a.best/a.prior; if(r>=0.8&&(!close||r>close.r)) close={name:a.name,unit:a.unit,value:a.best,record:a.prior,r}; }
  }
  // longest run (shield days keep a run going, like the app's streaks)
  let streak={len:0,from:null,to:null,shields:0},run=0,runFrom=null,runSh=0;
  for(const x of days){
    if(x.s==="done"||x.s==="shielded"){ if(!run){ runFrom=x.ds; runSh=0; } run++; if(x.s==="shielded") runSh++; if(run>streak.len) streak={len:run,from:runFrom,to:x.ds,shields:runSh}; }
    else run=0;
  }
  // power day: the weekday with the best hit rate (only when one clearly stands out)
  const wd=[0,0,0,0,0,0,0], wn=[0,0,0,0,0,0,0];
  for(const x of live){ const k=new Date(x.ds+"T12:00:00").getDay(); wn[k]++; if(x.s==="done") wd[k]++; }
  const rate=wd.map((v,k)=>wn[k]?v/wn[k]:0);
  const order=[0,1,2,3,4,5,6].sort((a,b)=>rate[b]-rate[a]||wd[b]-wd[a]);
  const favIdx=(rate[order[0]]>rate[order[1]]&&wd[order[0]]>=2)?order[0]:-1;
  const weekendShare=active?(wd[0]+wd[6])/active:0;
  // Power Points as they stood at the end of the window
  const pp=withAsOf(E,()=>computePowerPoints(member,logs));
  let earned=0,bestDay=null;
  for(const [d,v0] of Object.entries(pp.dailyEarned||{})) if(d>=S&&d<=E){ const v=(v0||0)-((pp.tradeByDate||{})[d]||0); earned+=v; if(v>0&&(!bestDay||v>bestDay.pp)) bestDay={ds:d,pp:v}; }
  const levels=(pp.levelHistory||[]).filter(l=>l.date>=S&&l.date<=E);
  // badges and gems: what was earned by the end of the month that wasn't earned the day before it began
  const dayBefore=_addDaysStr(S,-1);
  const bEnd=withAsOf(E,()=>_wrBadgeSet(member,allMembers,logs));
  const bStart=withAsOf(dayBefore,()=>_wrBadgeSet(member,allMembers,logs));
  const badges=BADGES.filter(b=>bEnd.has(b.id)&&!bStart.has(b.id));
  const gEnd=withAsOf(E,()=>computeGemVault(member,logs))||{};
  const gStart=withAsOf(dayBefore,()=>computeGemVault(member,logs))||{};
  const gems=GEM_DEFS.map(g=>({id:g.id,icon:g.icon,name:g.name,n:(gEnd[g.id]||0)-(gStart[g.id]||0)})).filter(g=>g.n>0);
  let eggs=0;
  if(member.eggMeter) for(const [d,c] of Object.entries(getEggLogs(logs,member.id))) if(d>=S&&d<=E) eggs+=(c||0);
  const inWin=e=>e&&e.date&&e.date>=S&&e.date<=E;
  const gkE=member.gkEnabled?getGkEntries(logs,member.id).filter(inWin):[];
  const brE=member.braveryEnabled?getBraveryLog(logs,member.id).filter(e=>inWin(e)&&e.points>0):[];
  const pm=m===0?11:m-1, py=m===0?y-1:y;
  const prevActive=(first&&_wrYmd(py,pm,daysInMonth(py,pm))>=first)?wrActiveDays(member,logs,py,pm):null;
  const st={member,y,m,label:`${MONTHS_LONG[m]} ${y}`,monthName:MONTHS_LONG[m],partial,S,E,days,active,elapsed,illness,denom,
    acts:actStats,ranked,top:ranked[0]||null,pbs,close,streak,favDay:favIdx>=0?DAYS[favIdx]:null,favCount:favIdx>=0?wd[favIdx]:0,favOf:favIdx>=0?wn[favIdx]:0,weekendShare,
    pp:{earned:Math.round(earned),bestDay,levels,total:pp.total},badges,gems,eggs,
    gk:{n:gkE.length,pts:gkE.reduce((s,e)=>s+(e.points||0),0)},brave:{n:brE.length,pts:brE.reduce((s,e)=>s+(e.points||0),0)},
    prevActive,prevName:MONTHS_LONG[pm]};
  st.persona=wrPersona(st);
  return st;
}
function wrappedFamily(members,logs,y,m){
  const w=_wrWindow(y,m); if(!w) return null;
  const sts=members.filter(x=>(x.activities||[]).length).map(x=>wrappedMember(x,members,logs,y,m)).filter(Boolean);
  const tracking=sts.filter(s=>s.elapsed>0);
  let allIn=0,longest=0,run=0;
  if(tracking.length>=2){
    for(let i=0;i<daysInMonth(y,m);i++){
      const ds=_wrYmd(y,m,i+1); if(ds>w.E) break;
      const all=tracking.every(s=>s.days[i].s==="done");
      if(all){ allIn++; run++; if(run>longest) longest=run; } else run=0;
    }
  }
  return {kind:"family",y,m,label:`${MONTHS_LONG[m]} ${y}`,monthName:MONTHS_LONG[m],partial:w.partial,members:sts,
    combined:sts.reduce((s,x)=>s+x.active,0),allIn,longest,many:tracking.length>=2,
    pp:sts.reduce((s,x)=>s+x.pp.earned,0),pbs:sts.reduce((s,x)=>s+x.pbs.length,0),eggs:sts.reduce((s,x)=>s+x.eggs,0)};
}

// ── Wrapped player (story cards) ──
const WR_BG={
  intro:"linear-gradient(160deg,#3B0764 0%,#831843 100%)",
  days:"linear-gradient(160deg,#064E3B 0%,#164E63 100%)",
  top:"linear-gradient(160deg,#1E3A8A 0%,#5B21B6 100%)",
  streak:"linear-gradient(160deg,#7C2D12 0%,#991B1B 100%)",
  pb:"linear-gradient(160deg,#422006 0%,#713F12 100%)",
  pp:"linear-gradient(160deg,#312E81 0%,#1E40AF 100%)",
  loot:"linear-gradient(160deg,#4A044E 0%,#6B21A8 100%)",
  fav:"linear-gradient(160deg,#134E4A 0%,#365314 100%)",
  vs:"linear-gradient(160deg,#0C4A6E 0%,#134E4A 100%)",
  persona:"linear-gradient(160deg,#701A75 0%,#9F1239 100%)",
  summary:"linear-gradient(160deg,#0F172A 0%,#312E81 100%)",
};
const WR_CSS=`
.wr-ov{position:fixed;inset:0;z-index:400;background:rgba(3,6,20,.86);display:flex;align-items:center;justify-content:center;
  font-family:'Space Grotesk',ui-sans-serif,system-ui,-apple-system,'Segoe UI',Roboto,sans-serif;animation:wrFade .25s ease both;}
.wr-frame{position:relative;width:min(430px,100vw);height:min(880px,100dvh);overflow:hidden;color:#fff;border-radius:22px;
  box-shadow:0 30px 80px rgba(0,0,0,.5);user-select:none;-webkit-user-select:none;touch-action:manipulation;}
@media (max-width:520px){.wr-frame{width:100vw;height:100dvh;border-radius:0;}}
.wr-card{position:absolute;inset:0;overflow:hidden;}
.wr-blob{position:absolute;border-radius:50%;filter:blur(40px);opacity:.22;animation:wrFloat 9s ease-in-out infinite alternate;pointer-events:none;}
.wr-body{position:absolute;inset:0;padding:78px 26px 30px;display:flex;flex-direction:column;justify-content:center;gap:10px;}
.wr-k{font-size:13px;font-weight:700;letter-spacing:.14em;text-transform:uppercase;color:rgba(255,255,255,.9);}
.wr-big{font-size:clamp(64px,22vw,104px);font-weight:800;line-height:.95;letter-spacing:-.03em;}
.wr-h{font-size:clamp(28px,8.4vw,40px);font-weight:800;line-height:1.08;letter-spacing:-.015em;}
.wr-p{font-size:17px;line-height:1.45;color:rgba(255,255,255,.92);font-weight:500;}
.wr-s{font-size:14px;line-height:1.4;color:rgba(255,255,255,.9);}
.wr-row{display:flex;align-items:center;justify-content:space-between;gap:12px;padding:10px 14px;border-radius:14px;background:rgba(0,0,0,.28);}
.wr-up{opacity:0;animation:wrUp .55s cubic-bezier(.2,.8,.2,1) forwards;}
.wr-pop{opacity:0;animation:wrPop .6s cubic-bezier(.2,1.4,.4,1) forwards;}
.wr-bars{position:absolute;top:12px;left:12px;right:12px;display:flex;gap:4px;z-index:3;}
.wr-bar{flex:1;height:3px;border-radius:3px;background:rgba(255,255,255,.32);overflow:hidden;}
.wr-bar>i{display:block;height:100%;background:#fff;width:0;}
.wr-bar.done>i{width:100%;}
.wr-bar.on>i{animation:wrFill var(--wr-dur,6500ms) linear forwards;}
.wr-paused .wr-bar.on>i,.wr-paused .wr-blob{animation-play-state:paused;}
.wr-head{position:absolute;top:24px;left:16px;right:10px;display:flex;align-items:center;justify-content:space-between;z-index:3;gap:8px;}
.wr-who{font-size:13px;font-weight:700;color:#fff;text-shadow:0 1px 3px rgba(0,0,0,.6);display:flex;align-items:center;gap:6px;min-width:0;}
.wr-x{background:rgba(0,0,0,.35);border:1px solid rgba(255,255,255,.35);color:#fff;width:36px;height:36px;border-radius:50%;font-size:18px;cursor:pointer;line-height:1;}
.wr-tap{position:absolute;inset:0;z-index:2;}
.wr-btn{background:#fff;color:#111827;border:none;border-radius:999px;padding:12px 18px;font-weight:800;font-size:15px;cursor:pointer;font-family:inherit;}
.wr-btn2{background:rgba(0,0,0,.3);color:#fff;border:1.5px solid rgba(255,255,255,.7);border-radius:999px;padding:11px 16px;font-weight:700;font-size:14px;cursor:pointer;font-family:inherit;}
.wr-cal{display:grid;grid-template-columns:repeat(7,1fr);gap:6px;max-width:300px;}
.wr-cal>span{aspect-ratio:1;border-radius:7px;}
.wr-tiles{display:grid;grid-template-columns:1fr 1fr;gap:10px;}
.wr-tile{background:rgba(255,255,255,.1);border:1px solid rgba(255,255,255,.18);border-radius:16px;padding:12px 13px;min-width:0;}
.wr-tile b{display:block;font-size:24px;font-weight:800;line-height:1.15;overflow-wrap:break-word;}
.wr-tile span{display:block;font-size:12px;color:rgba(255,255,255,.92);font-weight:600;margin-top:3px;}
.wr-nav{position:absolute;top:50%;transform:translateY(-50%);z-index:4;background:rgba(255,255,255,.14);border:1px solid rgba(255,255,255,.3);color:#fff;width:44px;height:44px;border-radius:50%;font-size:20px;cursor:pointer;}
@media (max-width:900px){.wr-nav{display:none;}}
@keyframes wrFade{from{opacity:0}to{opacity:1}}
@keyframes wrUp{from{opacity:0;transform:translateY(18px)}to{opacity:1;transform:none}}
@keyframes wrPop{from{opacity:0;transform:scale(.6)}to{opacity:1;transform:none}}
@keyframes wrFill{from{width:0}to{width:100%}}
@keyframes wrFloat{from{transform:translate(0,0) scale(1)}to{transform:translate(24px,-30px) scale(1.15)}}
@media (prefers-reduced-motion:reduce){.wr-up,.wr-pop{animation:none;opacity:1;}.wr-blob{animation:none;}.wr-ov{animation:none;}}
`;
function _wrReduce(){ try{ return matchMedia("(prefers-reduced-motion: reduce)").matches; }catch{ return false; } }
function WrCount({to,fmt=_wrN,dur=1000}){
  const reduce=_wrReduce();
  const[v,setV]=useState(reduce?to:0);
  useEffect(()=>{
    if(reduce){ setV(to); return; }
    let raf=0,t0=0;
    const step=t=>{ if(!t0) t0=t; const p=Math.min(1,(t-t0)/dur); setV(p>=1?to:to*(1-Math.pow(1-p,3))); if(p<1) raf=requestAnimationFrame(step); };
    raf=requestAnimationFrame(step);
    return ()=>cancelAnimationFrame(raf);
  },[to]); // eslint-disable-line
  return <>{fmt(v)}</>;
}
const _d=(n)=>({animationDelay:`${n*0.14}s`});
function WrCard({bg,blobs,children}){
  const B=blobs||["#F472B6","#60A5FA"];
  return <div className="wr-card" style={{background:bg}}>
    <div className="wr-blob" style={{width:260,height:260,background:B[0],top:-60,right:-70}}/>
    <div className="wr-blob" style={{width:220,height:220,background:B[1],bottom:-50,left:-60,animationDelay:"-4s"}}/>
    <div className="wr-body">{children}</div>
  </div>;
}
function _wrDaysLine(st){
  const p=st.denom?st.active/st.denom:0;
  if(p>=0.9) return "Almost every single day. Wow.";
  if(p>=0.7) return "More days on than off. That's a habit.";
  if(p>=0.4) return "Showing up again and again.";
  return "Every day counts. Here's to more of them.";
}
function wrMemberCards(st){
  const M=st.member, so=st.partial?" so far":"";
  const cards=[];
  cards.push({id:"intro",dur:5000,el:<WrCard bg={WR_BG.intro} blobs={["#F0ABFC","#FB7185"]}>
    <div className="wr-pop" style={{fontSize:76,lineHeight:1}}>{M.emoji||"⭐"}</div>
    <div className="wr-k wr-up" style={_d(1)}>{M.name}'s</div>
    <div className="wr-big wr-up" style={{..._d(2),fontSize:"clamp(52px,17vw,84px)"}}>{st.monthName}</div>
    <div className="wr-h wr-up" style={_d(3)}>Wrapped{st.partial?" (so far)":""}</div>
    <div className="wr-p wr-up" style={_d(5)}>{st.active?"Let's look back at your month.":"Nothing logged yet this month."}</div>
    <div className="wr-s wr-up" style={{..._d(7),marginTop:18}}>Tap the right side to go on →</div>
  </WrCard>});
  if(!st.active){
    cards.push({id:"empty",dur:6000,el:<WrCard bg={WR_BG.fav} blobs={["#86EFAC","#5EEAD4"]}>
      <div className="wr-pop" style={{fontSize:70}}>🌱</div>
      <div className="wr-h wr-up" style={_d(1)}>A quiet {st.monthName}{so}.</div>
      <div className="wr-p wr-up" style={_d(2)}>No activity was logged. A new day is a fresh start.</div>
    </WrCard>});
    return cards;
  }
  const dot=s=>s==="done"?{background:"#FFFFFF"}:s==="shielded"?{background:"#93C5FD"}:(s==="future"||s==="before")?{border:"1.5px dashed rgba(255,255,255,.28)"}:{background:"rgba(255,255,255,.2)"};
  const lead=new Date(st.S+"T12:00:00").getDay();
  cards.push({id:"days",el:<WrCard bg={WR_BG.days} blobs={["#6EE7B7","#67E8F9"]}>
    <div className="wr-k wr-up">You moved on</div>
    <div className="wr-big wr-up" data-testid="wr-active" style={_d(1)}><WrCount to={st.active}/></div>
    <div className="wr-h wr-up" style={_d(2)}>{st.active===1?"day":"days"}{so}</div>
    <div className="wr-p wr-up" style={_d(3)}>out of {st.denom}{st.illness?` (plus ${st.illness} sick ${st.illness===1?"day":"days"} off)`:""}. {_wrDaysLine(st)}</div>
    <div className="wr-cal wr-up" style={{..._d(4),marginTop:10}} role="img" aria-label={`${st.active} active days in ${st.monthName}`}>
      {Array.from({length:lead}).map((_,i)=><span key={"b"+i}/>)}
      {st.days.map(x=><span key={x.ds} style={dot(x.s)}/>)}
    </div>
  </WrCard>});
  if(st.top){
    const others=st.ranked.slice(1,4);
    cards.push({id:"top",el:<WrCard bg={WR_BG.top} blobs={["#93C5FD","#C4B5FD"]}>
      <div className="wr-k wr-up">Your number one</div>
      <div className="wr-h wr-up" data-testid="wr-top" style={{..._d(1),fontSize:"clamp(36px,11vw,54px)"}}>{st.top.name}</div>
      <div className="wr-p wr-up" style={_d(2)}>Done on <b>{st.top.days}</b> {st.top.days===1?"day":"days"}, <b>{_wrVol(st.top.vol,st.top.unit)}</b> in total.</div>
      {others.length>0&&<div className="wr-up" style={{..._d(3),display:"flex",flexDirection:"column",gap:8,marginTop:12}}>
        {others.map((a,i)=><div className="wr-row" key={a.id}><span style={{fontWeight:700}}>#{i+2} {a.name}</span><span className="wr-s">{a.days} {a.days===1?"day":"days"}</span></div>)}
      </div>}
    </WrCard>});
  }
  if(st.streak.len>=2){
    cards.push({id:"streak",el:<WrCard bg={WR_BG.streak} blobs={["#FDBA74","#FCA5A5"]}>
      <div className="wr-pop" style={{fontSize:64}}>🔥</div>
      <div className="wr-k wr-up" style={_d(1)}>Longest run</div>
      <div className="wr-big wr-up" data-testid="wr-streak" style={_d(2)}><WrCount to={st.streak.len}/></div>
      <div className="wr-h wr-up" style={_d(3)}>days in a row</div>
      <div className="wr-p wr-up" style={_d(4)}>{_wrDate(st.streak.from)} to {_wrDate(st.streak.to)}{st.streak.shields?`, with ${st.streak.shields} shield ${st.streak.shields===1?"day":"days"} keeping it alive`:""}.</div>
    </WrCard>});
  }
  if(st.pbs.length){
    cards.push({id:"pb",el:<WrCard bg={WR_BG.pb} blobs={["#FDE68A","#FCD34D"]}>
      <div className="wr-pop" style={{fontSize:64}}>🏆</div>
      <div className="wr-h wr-up" data-testid="wr-pbs" style={_d(1)}>{st.pbs.length} new personal {st.pbs.length===1?"best":"bests"}</div>
      <div className="wr-up" style={{..._d(2),display:"flex",flexDirection:"column",gap:8,marginTop:8}}>
        {st.pbs.slice(0,4).map(p=><div className="wr-row" key={p.name}><span style={{fontWeight:800}}>{p.name}</span><span style={{textAlign:"right"}}><b>{_wrVol(p.value,p.unit)}</b><span className="wr-s" style={{display:"block"}}>was {_wrVol(p.prev,p.unit)}</span></span></div>)}
      </div>
    </WrCard>});
  } else if(st.close){
    const gap=st.close.record-st.close.value;
    cards.push({id:"pb",el:<WrCard bg={WR_BG.pb} blobs={["#FDE68A","#FCD34D"]}>
      <div className="wr-pop" style={{fontSize:64}}>🎯</div>
      <div className="wr-k wr-up" style={_d(1)}>{gap<=0?"Matched your record":"So close"}</div>
      <div className="wr-h wr-up" style={_d(2)}>{st.close.name}: {_wrVol(st.close.value,st.close.unit)}</div>
      <div className="wr-p wr-up" style={_d(3)}>{gap<=0?"You equalled your all-time best.":`Just ${_wrVol(gap,st.close.unit)} short of your record of ${_wrVol(st.close.record,st.close.unit)}.`}</div>
    </WrCard>});
  }
  if(st.pp.earned>0){
    const lv=st.pp.levels;
    cards.push({id:"pp",el:<WrCard bg={WR_BG.pp} blobs={["#A5B4FC","#7DD3FC"]}>
      <div className="wr-k wr-up">⚡ Power Points earned</div>
      <div className="wr-big wr-up" data-testid="wr-pp" style={{..._d(1),fontSize:"clamp(48px,15vw,80px)"}}><WrCount to={st.pp.earned} dur={1300}/></div>
      {st.pp.bestDay&&<div className="wr-p wr-up" style={_d(2)}>Best day: <b>{_wrDate(st.pp.bestDay.ds,{weekday:"short",day:"numeric",month:"short"})}</b> with {_wrN(st.pp.bestDay.pp)} PP.</div>}
      {lv.length>0&&<div className="wr-up" style={{..._d(3),display:"flex",flexDirection:"column",gap:8,marginTop:10}}>
        <div className="wr-s">{lv.length===1?"Level reached":`${lv.length} levels reached`}</div>
        {lv.slice(-3).map(l=><div className="wr-row" key={l.level}><span style={{fontWeight:800}}>{l.icon} {l.title}</span><span className="wr-s">Level {l.level}</span></div>)}
      </div>}
    </WrCard>});
  }
  const loot=[];
  if(st.badges.length) loot.push(["🏅",`${st.badges.length} new ${st.badges.length===1?"badge":"badges"}`,st.badges.slice(0,6).map(b=>b.e).join(" ")]);
  if(st.gems.length) loot.push(["💎",`${st.gems.reduce((s,g)=>s+g.n,0)} new gems`,st.gems.map(g=>`${g.icon}×${g.n}`).join("  ")]);
  if(st.eggs) loot.push(["🥚",`${_wrN(st.eggs)} ${st.eggs===1?"egg":"eggs"}`,"in the Egg-O-Meter"]);
  if(st.gk.n) loot.push(["🧠",`${st.gk.n} GK ${st.gk.n===1?"win":"wins"}`,`${_wrN(st.gk.pts)} PP`]);
  if(st.brave.n) loot.push(["🦁",`${st.brave.n} brave ${st.brave.n===1?"moment":"moments"}`,`${_wrN(st.brave.pts)} PP`]);
  if(loot.length){
    cards.push({id:"loot",el:<WrCard bg={WR_BG.loot} blobs={["#F5D0FE","#D8B4FE"]}>
      <div className="wr-k wr-up">Your haul{so}</div>
      <div className="wr-up" data-testid="wr-loot" style={{..._d(1),display:"flex",flexDirection:"column",gap:10,marginTop:6}}>
        {loot.map(([e,h,s],i)=><div className="wr-row wr-up" key={h} style={{..._d(i+1),padding:"12px 14px"}}>
          <span style={{fontSize:30}}>{e}</span><span style={{flex:1,minWidth:0}}><b style={{fontSize:18,display:"block"}}>{h}</b><span className="wr-s" style={{overflowWrap:"anywhere"}}>{s}</span></span></div>)}
      </div>
    </WrCard>});
  }
  if(st.active>=4&&st.favDay){
    const full={Sun:"Sunday",Mon:"Monday",Tue:"Tuesday",Wed:"Wednesday",Thu:"Thursday",Fri:"Friday",Sat:"Saturday"}[st.favDay];
    cards.push({id:"fav",el:<WrCard bg={WR_BG.fav} blobs={["#BEF264","#5EEAD4"]}>
      <div className="wr-k wr-up">Your power day</div>
      <div className="wr-big wr-up" data-testid="wr-fav" style={{..._d(1),fontSize:"clamp(48px,15vw,78px)"}}>{full}</div>
      <div className="wr-p wr-up" style={_d(2)}>Active on {st.favCount} of {st.favOf} {full}s{so}, more than any other day.</div>
    </WrCard>});
  }
  if(!st.partial&&st.prevActive!=null&&st.active>st.prevActive){
    const diff=st.active-st.prevActive;
    cards.push({id:"vs",el:<WrCard bg={WR_BG.vs} blobs={["#7DD3FC","#5EEAD4"]}>
      <div className="wr-pop" style={{fontSize:60}}>📈</div>
      <div className="wr-big wr-up" style={_d(1)}>+<WrCount to={diff}/></div>
      <div className="wr-h wr-up" style={_d(2)}>more active {diff===1?"day":"days"}</div>
      <div className="wr-p wr-up" style={_d(3)}>than {st.prevName} ({st.prevActive} → {st.active}).</div>
    </WrCard>});
  }
  cards.push({id:"persona",el:<WrCard bg={WR_BG.persona} blobs={["#F9A8D4","#FDA4AF"]}>
    <div className="wr-k wr-up">Your {st.monthName} title</div>
    <div className="wr-pop" style={{..._d(2),fontSize:84,lineHeight:1}}>{st.persona.e}</div>
    <div className="wr-h wr-up" data-testid="wr-persona" style={{..._d(3),fontSize:"clamp(36px,11vw,54px)"}}>{st.persona.title}</div>
    <div className="wr-p wr-up" style={_d(4)}>{st.persona.line}</div>
  </WrCard>});
  return cards;
}
function wrSummaryTiles(st){
  if(st.kind==="family") return [
    [_wrN(st.combined),"active days together"],
    [st.many?String(st.allIn):"–",st.many?"days you all moved":"all-in days"],
    [_wrN(st.pp),"Power Points"],
    [String(st.pbs),st.pbs===1?"personal best":"personal bests"],
  ];
  return [
    [`${st.active}/${st.denom}`,"active days"],
    [st.streak.len?`${st.streak.len}d`:"–","longest run"],
    [st.top?st.top.name:"–","top activity"],
    [String(st.pbs.length),st.pbs.length===1?"personal best":"personal bests"],
    [_wrN(st.pp.earned),"Power Points"],
    [`${st.persona.e} ${st.persona.title}`,"title"],
  ];
}
function wrFamilyCards(st){
  const so=st.partial?" so far":"";
  const cards=[];
  cards.push({id:"intro",dur:5000,el:<WrCard bg={WR_BG.intro} blobs={["#F0ABFC","#FB7185"]}>
    <div className="wr-pop" style={{fontSize:64,lineHeight:1}}>{st.members.map(s=>s.member.emoji||"⭐").join(" ")}</div>
    <div className="wr-k wr-up" style={_d(1)}>The family's</div>
    <div className="wr-big wr-up" style={{..._d(2),fontSize:"clamp(52px,17vw,84px)"}}>{st.monthName}</div>
    <div className="wr-h wr-up" style={_d(3)}>Wrapped{st.partial?" (so far)":""}</div>
    <div className="wr-s wr-up" style={{..._d(6),marginTop:18}}>Tap the right side to go on →</div>
  </WrCard>});
  cards.push({id:"together",el:<WrCard bg={WR_BG.days} blobs={["#6EE7B7","#67E8F9"]}>
    <div className="wr-k wr-up">Between all of you</div>
    <div className="wr-big wr-up" data-testid="wr-combined" style={_d(1)}><WrCount to={st.combined}/></div>
    <div className="wr-h wr-up" style={_d(2)}>active days{so}</div>
    <div className="wr-p wr-up" style={_d(3)}>Every one of them added up.</div>
  </WrCard>});
  if(st.many&&st.allIn>0) cards.push({id:"allin",el:<WrCard bg={WR_BG.streak} blobs={["#FDBA74","#FCA5A5"]}>
    <div className="wr-pop" style={{fontSize:60}}>🤝</div>
    <div className="wr-big wr-up" data-testid="wr-allin" style={_d(1)}><WrCount to={st.allIn}/></div>
    <div className="wr-h wr-up" style={_d(2)}>{st.allIn===1?"day":"days"} everyone moved</div>
    {st.longest>=2&&<div className="wr-p wr-up" style={_d(3)}>Including {st.longest} in a row, all together.</div>}
  </WrCard>});
  if(st.pp>0) cards.push({id:"pp",el:<WrCard bg={WR_BG.pp} blobs={["#A5B4FC","#7DD3FC"]}>
    <div className="wr-k wr-up">⚡ Family Power Points</div>
    <div className="wr-big wr-up" style={{..._d(1),fontSize:"clamp(48px,15vw,80px)"}}><WrCount to={st.pp} dur={1300}/></div>
    <div className="wr-p wr-up" style={_d(2)}>{st.pbs?`${st.pbs} personal ${st.pbs===1?"best":"bests"}`:"No new records this time"}{st.eggs?` · ${_wrN(st.eggs)} eggs`:""}.</div>
  </WrCard>});
  cards.push({id:"each",el:<WrCard bg={WR_BG.persona} blobs={["#F9A8D4","#FDA4AF"]}>
    <div className="wr-k wr-up">Everyone's title</div>
    <div style={{display:"flex",flexDirection:"column",gap:10,marginTop:8}} data-testid="wr-each">
      {st.members.map((s,i)=><div className="wr-row wr-up" key={s.member.id} style={{..._d(i+1),padding:"12px 14px"}}>
        <span style={{fontSize:30}}>{s.member.emoji||"⭐"}</span>
        <span style={{flex:1,minWidth:0}}><b style={{fontSize:17,display:"block"}}>{s.member.name}</b><span className="wr-s">{s.persona.e} {s.persona.title}{s.top?` · ${s.top.name}`:""}</span></span>
      </div>)}
    </div>
  </WrCard>});
  return cards;
}
// Share image: drawn on a canvas so it needs no extra library
function wrDrawImage(st,who){
  const W=1080,H=1350,c=document.createElement("canvas"); c.width=W; c.height=H;
  const g=c.getContext("2d");
  const gr=g.createLinearGradient(0,0,W*0.4,H); gr.addColorStop(0,"#0F172A"); gr.addColorStop(1,"#312E81"); g.fillStyle=gr; g.fillRect(0,0,W,H);
  const blob=(x,y,r,col)=>{ const rg=g.createRadialGradient(x,y,0,x,y,r); rg.addColorStop(0,col); rg.addColorStop(1,"rgba(0,0,0,0)"); g.fillStyle=rg; g.fillRect(x-r,y-r,r*2,r*2); };
  blob(W-80,120,420,"rgba(236,72,153,.45)"); blob(80,H-80,420,"rgba(59,130,246,.4)");
  const F="'Space Grotesk',system-ui,-apple-system,'Segoe UI',Roboto,sans-serif";
  g.fillStyle="#fff"; g.textBaseline="alphabetic";
  g.font=`700 34px ${F}`; g.fillStyle="rgba(255,255,255,.88)"; g.fillText(`${who.toUpperCase()}'S`,80,150);
  g.fillStyle="#fff"; g.font=`800 120px ${F}`; g.fillText(st.monthName,80,270);
  g.font=`800 64px ${F}`; g.fillText(`Wrapped${st.partial?" (so far)":""} · ${st.y}`,80,350);
  const tiles=wrSummaryTiles(st), cols=2, tw=(W-160-30)/2, th=200;
  tiles.forEach(([v,l],i)=>{
    const x=80+(i%cols)*(tw+30), y=420+Math.floor(i/cols)*(th+30);
    g.fillStyle="rgba(255,255,255,.1)"; g.strokeStyle="rgba(255,255,255,.22)"; g.lineWidth=2;
    g.beginPath(); if(g.roundRect) g.roundRect(x,y,tw,th,28); else g.rect(x,y,tw,th); g.fill(); g.stroke();
    let fs=64; g.font=`800 ${fs}px ${F}`; while(g.measureText(v).width>tw-60&&fs>30){ fs-=4; g.font=`800 ${fs}px ${F}`; }
    g.fillStyle="#fff"; g.fillText(v,x+30,y+100);
    g.font=`600 30px ${F}`; g.fillStyle="rgba(255,255,255,.88)"; g.fillText(l,x+30,y+155);
  });
  g.font=`700 30px ${F}`; g.fillStyle="rgba(255,255,255,.8)"; g.fillText("⚡ Family Fitness",80,H-70);
  return c;
}
function WrSummary({st,who,onReplay}){
  const[msg,setMsg]=useState("");
  const tiles=wrSummaryTiles(st);
  const fname=`${who.replace(/[^A-Za-z0-9]+/g,"-")}-${st.monthName}-${st.y}-wrapped.png`;
  const getBlob=()=>new Promise(res=>{ try{ wrDrawImage(st,who).toBlob(b=>res(b),"image/png"); }catch{ res(null); } });
  const save=async e=>{ e.stopPropagation(); const b=await getBlob(); if(!b){ setMsg("Couldn't make the image on this device."); return; }
    const u=URL.createObjectURL(b); const a=document.createElement("a"); a.href=u; a.download=fname; document.body.appendChild(a); a.click(); a.remove(); setTimeout(()=>URL.revokeObjectURL(u),4000); setMsg("Image saved."); };
  const canShare=typeof navigator!=="undefined"&&!!navigator.share&&!!navigator.canShare;
  const share=async e=>{ e.stopPropagation(); const b=await getBlob(); if(!b) return;
    const f=new File([b],fname,{type:"image/png"});
    try{ if(navigator.canShare({files:[f]})) await navigator.share({files:[f],title:`${who}'s ${st.monthName} Wrapped`}); else setMsg("Sharing images isn't supported here. Use Save instead."); }catch{} };
  return <WrCard bg={WR_BG.summary} blobs={["#F472B6","#60A5FA"]}>
    <div className="wr-k wr-up">{who}'s {st.monthName}{st.partial?" so far":""}</div>
    <div className="wr-h wr-up" style={_d(1)}>That's a wrap.</div>
    <div className="wr-tiles wr-up" data-testid="wr-summary" style={{..._d(2),marginTop:6}}>
      {tiles.map(([v,l])=><div className="wr-tile" key={l}><b style={v.length>11?{fontSize:v.length>16?16:19}:undefined}>{v}</b><span>{l}</span></div>)}
    </div>
    <div className="wr-up" style={{..._d(3),display:"flex",gap:8,flexWrap:"wrap",marginTop:12,position:"relative",zIndex:5}}>
      <button className="wr-btn" data-testid="wr-save" onClick={save}>⬇ Save image</button>
      {canShare&&<button className="wr-btn2" data-testid="wr-share" onClick={share}>↗ Share</button>}
      <button className="wr-btn2" data-testid="wr-replay" onClick={e=>{e.stopPropagation();onReplay();}}>↺ Replay</button>
    </div>
    {msg&&<div className="wr-s" role="status">{msg}</div>}
  </WrCard>;
}
function WrappedPlayer({spec,members,logs,onClose}){
  const [data]=useState(()=>{
    try{
      if(spec.kind==="family"){ const st=wrappedFamily(members,logs,spec.y,spec.m); return st?{st,who:"Family",cards:wrFamilyCards(st)}:null; }
      const mem=members.find(x=>x.id===spec.id); if(!mem) return null;
      const st=wrappedMember(mem,members,logs,spec.y,spec.m); return st?{st,who:mem.name,cards:wrMemberCards(st)}:null;
    }catch(e){ console.warn("Wrapped failed",e); return null; }
  });
  const cards=data?[...data.cards,{id:"summary",dur:0,el:null}]:[];
  const[i,setI]=useState(0);
  const[paused,setPaused]=useState(false);
  const[run,setRun]=useState(0); // bumps on replay so animations restart
  const hold=useRef({t:0,held:false});
  const closeRef=useRef(null);
  const last=cards.length-1;
  const go=useCallback(d=>setI(x=>Math.max(0,Math.min(last,x+d))),[last]);
  // auto-advance with a JS timer (pausable); the bar fill is only a visual
  const tm=useRef({key:"",left:0});
  useEffect(()=>{
    if(!data) return;
    const c=cards[i]; const key=i+":"+run;
    if(tm.current.key!==key) tm.current={key,left:c&&c.dur!==0?(c.dur||6500):0};
    if(paused||!tm.current.left) return;
    const start=Date.now(); const id=setTimeout(()=>{ tm.current.left=0; go(1); },tm.current.left);
    return ()=>{ clearTimeout(id); tm.current.left=Math.max(0,tm.current.left-(Date.now()-start)); };
  },[i,run,paused,go]); // eslint-disable-line
  useEffect(()=>{
    const prevFocus=document.activeElement; const prevOv=document.body.style.overflow;
    document.body.style.overflow="hidden"; closeRef.current&&closeRef.current.focus();
    const onKey=e=>{
      if(e.key==="Escape"){ e.preventDefault(); onClose(); }
      else if(e.key==="ArrowRight"){ e.preventDefault(); go(1); }
      else if(e.key==="ArrowLeft"){ e.preventDefault(); go(-1); }
      else if(e.key===" "&&!(e.target&&e.target.tagName==="BUTTON")){ e.preventDefault(); setPaused(p=>!p); }
    };
    window.addEventListener("keydown",onKey);
    return ()=>{ window.removeEventListener("keydown",onKey); document.body.style.overflow=prevOv; try{ prevFocus&&prevFocus.focus&&prevFocus.focus(); }catch{} };
  },[go,onClose]);
  if(!data) return <div className="wr-ov" role="dialog" aria-modal="true" aria-label="Month Wrapped" onClick={onClose}>
    <style>{WR_CSS}</style>
    <div className="wr-frame" style={{background:WR_BG.summary,display:"flex",alignItems:"center",justifyContent:"center",padding:30,textAlign:"center"}}>
      <div><div style={{fontSize:48}}>🌌</div><div className="wr-h" style={{fontSize:26}}>Nothing to wrap for that month.</div><div className="wr-s" style={{marginTop:8}}>Tap to close</div></div>
    </div></div>;
  const cur=cards[i];
  const onDown=()=>{ hold.current={t:setTimeout(()=>{ hold.current.held=true; setPaused(true); },220),held:false}; };
  const onUp=()=>{ clearTimeout(hold.current.t); if(hold.current.held) setPaused(false); };
  const onTap=e=>{
    if(hold.current.held){ hold.current.held=false; return; }
    const r=e.currentTarget.getBoundingClientRect();
    if(e.clientX-r.left<r.width*0.3) go(-1); else if(i<last) go(1);
  };
  const who=data.who;
  return <div className="wr-ov" role="dialog" aria-modal="true" aria-label={`${who} ${data.st.label} Wrapped`} data-testid="wrapped"
    onClick={e=>{ if(e.target===e.currentTarget) onClose(); }}>
    <style>{WR_CSS}</style>
    <button className="wr-nav" style={{left:"calc(50% - 215px - 64px)"}} aria-label="Previous card" onClick={()=>go(-1)} disabled={i===0}>‹</button>
    <div className={"wr-frame"+(paused?" wr-paused":"")}>
      <div key={cur.id+":"+run} style={{position:"absolute",inset:0}} aria-live="polite">
        {cur.id==="summary"?<WrSummary st={data.st} who={who} onReplay={()=>{ setI(0); setRun(r=>r+1); setPaused(false); }}/>:cur.el}
      </div>
      <div className="wr-tap" data-testid="wr-tap" tabIndex={-1} onClick={onTap} onPointerDown={onDown} onPointerUp={onUp} onPointerLeave={onUp} onPointerCancel={onUp}
        style={cur.id==="summary"?{bottom:"42%"}:undefined}/>
      <div className="wr-bars" aria-hidden="true">
        {cards.map((c,k)=><div key={c.id+":"+run} className={"wr-bar"+(k<i?" done":k===i?(c.dur===0?" done":" on"):"")}>
          <i style={k===i?{"--wr-dur":`${c.dur||6500}ms`}:undefined}/>
        </div>)}
      </div>
      <div className="wr-head">
        <div className="wr-who"><span>{who}</span><span style={{opacity:.85,fontWeight:600}}>· {data.st.label}</span>{paused&&<span aria-label="paused">⏸</span>}</div>
        <button ref={closeRef} className="wr-x" data-testid="wr-close" aria-label="Close" onClick={e=>{e.stopPropagation();onClose();}}>✕</button>
      </div>
      <div className="wr-s" style={{position:"absolute",bottom:6,left:0,right:0,textAlign:"center",zIndex:3,fontSize:11,opacity:.75,pointerEvents:"none"}} data-testid="wr-count">{i+1} / {cards.length}</div>
    </div>
    <button className="wr-nav" style={{right:"calc(50% - 215px - 64px)"}} aria-label="Next card" onClick={()=>go(1)} disabled={i===last}>›</button>
  </div>;
}
class WrappedBoundary extends Component{
  constructor(p){ super(p); this.state={err:false}; }
  static getDerivedStateFromError(){ return {err:true}; }
  componentDidCatch(e){ console.warn("Wrapped crashed",e); }
  render(){
    if(this.state.err) return <div className="wr-ov" role="dialog" aria-modal="true" onClick={this.props.onClose}><style>{WR_CSS}</style>
      <div className="wr-frame" style={{background:WR_BG.summary,display:"flex",alignItems:"center",justifyContent:"center",padding:30,textAlign:"center"}}>
        <div><div className="wr-h" style={{fontSize:24}}>Couldn't show this Wrapped.</div><div className="wr-s" style={{marginTop:8}}>Your data is untouched. Tap to close.</div></div></div></div>;
    return this.props.children;
  }
}
function wrSeenRead(){ try{ const a=JSON.parse(localStorage.getItem(WR_SEEN_KEY)||"[]"); return Array.isArray(a)?a:[]; }catch{ return []; } }
function wrSeenWrite(a){ try{ localStorage.setItem(WR_SEEN_KEY,JSON.stringify(a.slice(-60))); }catch{} }
function WrappedReady({title,onPlay,onDismiss}){
  return <div className="ff-card ff-in" data-testid="wr-ready" style={{display:"flex",alignItems:"center",gap:14,padding:"14px 16px",marginBottom:16,
    background:"linear-gradient(120deg,#3B0764,#831843)",color:"#fff",border:"none"}}>
    <div style={{fontSize:30}} aria-hidden="true">🎁</div>
    <div style={{flex:1,minWidth:0}}>
      <div style={{fontWeight:800,fontSize:15}}>{title}</div>
      <div style={{fontSize:12,color:"rgba(255,255,255,.88)"}}>A quick look back at last month</div>
    </div>
    <button onClick={onPlay} data-testid="wr-ready-play" style={{background:"#fff",color:"#3B0764",border:"none",borderRadius:999,padding:"8px 16px",fontWeight:800,fontSize:13,cursor:"pointer"}}>▶ Play</button>
    <button onClick={onDismiss} data-testid="wr-ready-x" aria-label="Dismiss" style={{background:"none",border:"none",color:"#fff",fontSize:18,cursor:"pointer",padding:4}}>✕</button>
  </div>;
}

// ── GK Facts: a fact to read each day + top-10 revision flashcards. Read-only: no PP, no cloud saves. ──
// Facts: append new ones at the END of a list so ids (topic + position) stay stable.
const GK_TAB="__gk";
const GK_TOPICS=[{id:"geo",name:"Geography",icon:"🌍"}];
const GEO_FACTS=[
["The Pacific is the largest and deepest ocean. It covers about a third of Earth's surface, more than all the land put together.","Pacific Ocean","noaa"],
["The deepest known point in the ocean is the Challenger Deep in the Mariana Trench, almost 11 kilometres down. Mount Everest would fit inside it with room to spare.","Mariana Trench","noaa"],
["Earth has five oceans: the Pacific, Atlantic, Indian, Southern and Arctic.","ocean","noaa"],
["The Arctic is the smallest and shallowest of the five oceans.","Arctic Ocean","noaa"],
["The Southern Ocean flows all the way around Antarctica.","Southern Ocean","noaa"],
["About 71% of Earth's surface is covered by water.","hydrosphere"],
["About 97% of Earth's water is salty sea water. Only about 3% is fresh water, and most of that is frozen in ice.","freshwater","noaa"],
["The shore of the Dead Sea is the lowest place on land, more than 400 metres below sea level. Its water is so salty that people float easily.","Dead Sea"],
["The Indian Ocean is the only ocean named after a country.","Indian Ocean"],
["The Caspian Sea is really the world's largest lake by area. It is called a sea because its water is slightly salty.","Caspian Sea"],
["Lake Baikal in Russia is the deepest lake in the world, more than 1,600 metres deep. It holds about a fifth of all the unfrozen fresh water on Earth's surface.","Lake Baikal"],
["Lake Superior in North America is the largest freshwater lake by surface area.","Lake Superior"],
["The Atlantic Ocean gets a few centimetres wider every year because the plates under it are slowly pulling apart.","Mid-Atlantic Ridge","usgs-p"],
["The Mediterranean Sea is almost surrounded by land. It joins the Atlantic Ocean through the narrow Strait of Gibraltar, only about 13 kilometres wide.","Strait of Gibraltar"],
["The Great Barrier Reef off Australia is the largest coral reef system in the world, stretching for more than 2,000 kilometres.","Great Barrier Reef","noaa"],
["The Sargasso Sea in the Atlantic is the only sea with no coastline. Its edges are made by ocean currents, not land.","Sargasso Sea","noaa"],
["The Bay of Bengal is the largest bay in the world.","Bay of Bengal"],
["Ocean tides are caused mainly by the Moon's gravity pulling on the water.","tide","noaa"],
["The Bay of Fundy in Canada has the highest tides in the world. The water can rise and fall by about 16 metres.","Bay of Fundy","noaa"],
["Mount Everest, on the border of Nepal and China, is the highest mountain above sea level at 8,849 metres.","Mount Everest"],
["Everest is called Sagarmatha in Nepal and Chomolungma in Tibet.","Mount Everest"],
["Mauna Kea in Hawaii is taller than Everest if you measure from its base on the ocean floor, more than 10,000 metres. Most of it is underwater.","Mauna Kea"],
["The Himalayas are still rising by a few millimetres every year, because the Indian plate keeps pushing into Asia.","Himalayas","usgs-p"],
["K2, on the border of Pakistan and China, is the second-highest mountain in the world at 8,611 metres.","K2"],
["The Andes in South America are the longest mountain range on land, about 7,000 kilometres long.","Andes"],
["The longest mountain range of all is underwater. The mid-ocean ridge winds about 65,000 kilometres around the globe.","oceanic ridge","usgs-p"],
["Mount Kilimanjaro in Tanzania is Africa's highest mountain at 5,895 metres. It stands on its own, not as part of a range.","Kilimanjaro"],
["Aconcagua in Argentina is the highest mountain outside Asia, at about 6,960 metres.","Aconcagua"],
["Denali in Alaska is the highest mountain in North America, at 6,190 metres.","Denali"],
["The top of Chimborazo in Ecuador is the point on Earth's surface farthest from the centre of the Earth, because Earth bulges at the equator.","Chimborazo"],
["Kangchenjunga, on the border of India and Nepal, is the third-highest mountain in the world and the highest in India.","Kanchenjunga"],
["All 14 mountains taller than 8,000 metres are in Asia, in the Himalaya and Karakoram ranges.","Himalayas"],
["Mont Blanc is the highest mountain in the Alps, at about 4,800 metres.","Mont Blanc"],
["The Ural Mountains in Russia are often used as the dividing line between Europe and Asia.","Ural Mountains"],
["Mount Elbrus in Russia is usually counted as Europe's highest mountain, at 5,642 metres.","Mount Elbrus"],
["Mount Vinson is the highest mountain in Antarctica, at about 4,890 metres.","Vinson Massif"],
["Mount Kosciuszko is the highest mountain on mainland Australia, at 2,228 metres.","Mount Kosciuszko"],
["The Nile and the Amazon are the two longest rivers. The Nile is usually listed as the longest, at about 6,650 kilometres, but some measurements make the Amazon longer.","Nile River"],
["The Amazon carries more water than any other river in the world, more than the next several biggest rivers put together.","Amazon River"],
["The Ganga begins at the Gangotri Glacier in the Himalayas and flows into the Bay of Bengal.","Ganges River"],
["The Ganga and the Brahmaputra together build the largest river delta in the world, in India and Bangladesh.","Ganges-Brahmaputra delta"],
["The Sundarbans is the largest mangrove forest in the world, and home to the Bengal tiger.","Sundarbans"],
["The Yangtze in China is the longest river in Asia and the third-longest in the world.","Yangtze River"],
["The Danube flows through or along the borders of 10 countries, more than any other river.","Danube River"],
["The Congo River is the deepest river in the world, more than 220 metres deep in places.","Congo River"],
["The Brahmaputra is called the Yarlung Tsangpo in Tibet and the Jamuna in Bangladesh.","Brahmaputra River"],
["The Godavari is the longest river that flows only through peninsular India. It is sometimes called the Dakshin Ganga.","Godavari River"],
["The name \"India\" comes from the Indus River, which was called Sindhu in Sanskrit.","Indus River"],
["Angel Falls in Venezuela is the highest uninterrupted waterfall in the world, about 979 metres tall.","Angel Falls"],
["Victoria Falls, on the border of Zambia and Zimbabwe, is called Mosi-oa-Tunya by local people. It means \"the smoke that thunders\".","Victoria Falls"],
["Niagara Falls sits on the border between Canada and the United States.","Niagara Falls"],
["Jog Falls in Karnataka is one of India's highest waterfalls. The water drops about 253 metres.","Jog Falls"],
["The Kaveri River rises in Karnataka and flows through Tamil Nadu into the Bay of Bengal.","Kaveri River"],
["Antarctica is the largest desert in the world. A desert is a place with very little rain or snow. It does not have to be hot.","Antarctica"],
["The Sahara is the largest hot desert in the world. It is roughly as big as the whole United States.","Sahara"],
["The Atacama Desert in Chile is one of the driest places on Earth. Some weather stations there have hardly ever recorded rain.","Atacama Desert"],
["The coldest temperature ever measured by a weather station was −89.2 °C, at Vostok Station in Antarctica in 1983.","Vostok Station","wmo"],
["The hottest air temperature on record is 56.7 °C, measured in Death Valley, California, in 1913.","Death Valley","wmo"],
["Cherrapunji (Sohra) in Meghalaya once got more than 26 metres of rain in a single year, from 1860 to 1861.","Cherrapunji","wmo"],
["Mawsynram in Meghalaya is one of the wettest places on Earth.","Mawsynram"],
["The Thar Desert in Rajasthan is India's largest desert.","Thar Desert"],
["The Gobi Desert in Mongolia and China is a cold desert. In winter it can fall below −40 °C.","Gobi"],
["Most of the world's fresh water is frozen in the giant ice sheet that covers Antarctica.","Antarctic ice sheet","nasa"],
["The Rann of Kutch in Gujarat is one of the largest salt deserts in the world. In winter it becomes a huge white plain.","Rann of Kachchh"],
["India gets most of its yearly rain from the monsoon, between June and September.","monsoon"],
["There are seven continents: Asia, Africa, North America, South America, Antarctica, Europe and Australia.","continent"],
["Asia is the largest continent, both by area and by number of people.","Asia"],
["Australia is the smallest continent, and it is also a single country.","Australia"],
["Russia is the largest country in the world by area. It stretches across 11 time zones.","Russia"],
["Vatican City is the smallest country in the world. It sits inside the city of Rome.","Vatican City"],
["Canada has the longest coastline of any country.","Canada"],
["Africa has 54 countries, more than any other continent.","Africa"],
["Indonesia is made up of more than 17,000 islands.","Indonesia"],
["Greenland is the largest island in the world. Australia is bigger, but it counts as a continent.","Greenland"],
["Nobody lives in Antarctica all the time. Scientists stay at research stations there for months at a time.","Antarctica"],
["Monaco is the most crowded country in the world, with more people per square kilometre than anywhere else.","Monaco"],
["China and Russia share borders with 14 countries each, more than any other country.","China"],
["Brazil is the largest country in South America, and the only one where Portuguese is the main language.","Brazil"],
["Ecuador is named after the equator, which passes right through it.","Ecuador"],
["Nepal's flag is the only national flag that is not a rectangle. It is made of two triangles.","flag of Nepal"],
["Bhutan measures how well it is doing with \"Gross National Happiness\".","Bhutan"],
["The Maldives is the lowest country in the world. Its highest natural point is only about 2.4 metres above sea level.","Maldives"],
["Istanbul in Turkey is spread over two continents, Europe and Asia, divided by a strait called the Bosporus.","Istanbul"],
["Mongolia has fewer people per square kilometre than any other country.","Mongolia"],
["Iceland sits on top of the Mid-Atlantic Ridge, where two of Earth's plates are pulling apart.","Iceland","usgs-p"],
["Lesotho is completely surrounded by South Africa. San Marino and Vatican City are completely surrounded by Italy.","Lesotho"],
["Chile is about 4,300 kilometres long but on average only about 175 kilometres wide.","Chile"],
["About a quarter of the Netherlands lies below sea level, protected by dikes and dunes.","Netherlands"],
["Liechtenstein and Uzbekistan are \"doubly landlocked\": they are surrounded only by other landlocked countries.","landlocked country"],
["Kazakhstan is the largest country in the world with no coastline.","Kazakhstan"],
["Papua New Guinea has more than 800 languages, more than any other country.","Papua New Guinea"],
["Canada has more lakes than any other country, more than half of all the lakes in the world.","Canada"],
["Finland is called the land of a thousand lakes, but it actually has about 188,000.","Finland"],
["Canberra, not Sydney, is the capital of Australia.","Canberra"],
["Ottawa, not Toronto, is the capital of Canada.","Ottawa"],
["La Paz in Bolivia, about 3,600 metres up, is the highest seat of government in the world.","La Paz"],
["South Africa has three capital cities: Pretoria, Cape Town and Bloemfontein.","South Africa"],
["Reykjavík in Iceland is the northernmost capital city of an independent country.","Reykjavik"],
["Wellington in New Zealand is the southernmost capital city of an independent country.","Wellington"],
["Brasília was built from scratch to become Brazil's capital, and opened in 1960.","Brasilia"],
["Washington, D.C., the capital of the United States, is not part of any state.","Washington, D.C."],
["Tokyo used to be called Edo.","Tokyo"],
["Ulaanbaatar in Mongolia is often called the coldest capital city in the world.","Ulaanbaatar"],
["India's capital moved from Calcutta (Kolkata) to Delhi in 1911. New Delhi was officially opened in 1931.","New Delhi"],
["Nigeria moved its capital from Lagos to Abuja in 1991.","Abuja"],
["India has 28 states and 8 union territories.","India","india"],
["Rajasthan is India's largest state by area. Goa is the smallest.","Rajasthan","india"],
["Uttar Pradesh has more people than any other Indian state.","Uttar Pradesh","india"],
["The Tropic of Cancer passes through 8 Indian states.","Tropic of Cancer","india"],
["Kanyakumari is the southern tip of mainland India. India's southernmost point of all is Indira Point on Great Nicobar Island.","Kanyakumari"],
["At Kanyakumari, three seas meet: the Arabian Sea, the Bay of Bengal and the Indian Ocean.","Kanyakumari"],
["Bangladesh shares India's longest land border, about 4,100 kilometres.","Bangladesh"],
["Lakshadweep, India's smallest union territory, is a group of coral islands in the Arabian Sea.","Lakshadweep","india"],
["Barren Island in the Andaman Sea is India's only active volcano.","Barren Island","usgs-v"],
["Chilika Lake in Odisha is India's largest lagoon, where sea water mixes with river water.","Chilika Lake"],
["The Western Ghats are older than the Himalayas, and are a UNESCO World Heritage Site.","Western Ghats"],
["Anamudi in Kerala is the highest peak in South India, at 2,695 metres.","Anai Peak"],
["Majuli, in the Brahmaputra River in Assam, is one of the largest river islands in the world.","Majuli"],
["Ladakh is a cold desert, high up in the Himalayas.","Ladakh"],
["The Deccan Plateau covers most of southern India.","Deccan"],
["Bengaluru sits about 900 metres above sea level. That is one reason it is cooler than many other Indian cities.","Bengaluru"],
["Indian Standard Time is set by the 82.5° East line of longitude, which passes near Mirzapur in Uttar Pradesh.","Indian Standard Time","india"],
["Arunachal Pradesh is the first part of India to see the sunrise each morning.","Arunachal Pradesh"],
["Gujarat has the longest coastline of any Indian state.","Gujarat"],
["Kerala's backwaters are a long chain of lagoons, lakes and canals near the Arabian Sea.","Kerala"],
["Meghalaya means \"abode of the clouds\".","Meghalaya"],
["In Meghalaya, people grow living bridges from the roots of rubber fig trees.","Meghalaya"],
["Loktak Lake in Manipur has floating islands called phumdis. One of them holds Keibul Lamjao, the only floating national park in the world.","Loktak Lake"],
["The Narmada flows west into the Arabian Sea, while most of the big rivers of peninsular India flow east.","Narmada River"],
["The Palk Strait separates India from Sri Lanka.","Palk Strait"],
["Adam's Bridge, also called Ram Setu, is a chain of shallow sandbanks between India and Sri Lanka.","Adams Bridge"],
["The Western Ghats are also called the Sahyadri.","Western Ghats"],
["Earth is not a perfect ball. It bulges a little at the equator.","Earth","nasa"],
["Lines of latitude run east to west. They tell you how far north or south of the equator a place is.","latitude"],
["The Prime Meridian, 0° longitude, runs through Greenwich in London.","prime meridian"],
["The International Date Line roughly follows 180° longitude. Cross it and the date changes by a whole day.","International Date Line"],
["Earth's outer shell is broken into huge tectonic plates that move about as fast as your fingernails grow.","plate tectonics","usgs-p"],
["About 250 million years ago, all the continents were joined in one supercontinent called Pangaea.","Pangea","usgs-p"],
["The Ring of Fire around the Pacific Ocean has about three-quarters of the world's active volcanoes.","Ring of Fire","usgs-v"],
["Mount Etna on the island of Sicily in Italy is one of the most active volcanoes in the world.","Mount Etna","usgs-v"],
["A compass points to magnetic north, which is not the same place as the North Pole, and it slowly moves.","magnetic pole"],
["Around the equator, Earth is about 40,075 kilometres around.","Earth","nasa"],
["The South Pole sits on a sheet of ice about 2.7 kilometres thick.","South Pole","nasa"],
["There is no land at the North Pole. It sits on floating sea ice.","North Pole","nasa"],
["Between the Tropic of Cancer and the Tropic of Capricorn, the Sun can be directly overhead at noon on some days of the year.","tropics"],
["On many flat world maps, Greenland looks as big as Africa. In fact Africa is about 14 times larger.","Mercator projection"],
["China uses a single time zone for the whole country, even though it is wide enough for about five.","China"],
["France has more time zones than any other country, 12, because of its islands and territories around the world.","France"],
["There are 195 countries in the world: 193 members of the United Nations plus Vatican City and Palestine.","country"],
["Surtsey, an island near Iceland, was born from an underwater volcano in 1963.","Surtsey","usgs-v"],
["The Hawaiian Islands were made by a hot spot under the Pacific plate that keeps building new volcanoes.","Hawaii","usgs-v"],
["The Grand Canyon in the USA was carved by the Colorado River and is up to about 1.8 kilometres deep.","Grand Canyon"],
["The Amazon is the largest tropical rainforest in the world. Most of it is in Brazil.","Amazon Rainforest"],
["Lake Titicaca, between Peru and Bolivia, is the highest large lake that boats can sail on, about 3,800 metres up.","Lake Titicaca"],
["Salar de Uyuni in Bolivia is the largest salt flat in the world. After rain it becomes a giant mirror.","Salar de Uyuni"],
["Uluru is a giant sandstone rock in the middle of Australia, sacred to the Aboriginal people of the area.","Uluru"],
["Iguazú Falls, on the border of Argentina and Brazil, is made up of about 275 separate waterfalls.","Iguacu Falls"],
["Mount Fuji, Japan's highest mountain, is a volcano. It last erupted in 1707.","Mount Fuji","usgs-v"],
["Ha Long Bay in Vietnam has close to 2,000 limestone islands rising out of the sea.","Ha Long Bay"],
["The Suez Canal in Egypt joins the Mediterranean Sea to the Red Sea. It opened in 1869.","Suez Canal"],
["The Panama Canal joins the Atlantic and Pacific oceans. It opened in 1914.","Panama Canal"],
["Russia and the USA are only about 4 kilometres apart, at two small islands in the Bering Strait called the Diomedes.","Diomede Islands"],
["Yellowstone in the USA became the world's first national park in 1872.","Yellowstone National Park"],
["The Galápagos Islands of Ecuador helped Charles Darwin form his ideas about how living things change over time.","Galapagos Islands"],
["Most of the animals and plants on Madagascar live nowhere else on Earth.","Madagascar"],
["The Danakil Depression in Ethiopia is one of the hottest places on Earth, with bubbling yellow and green hot springs.","Denakil Plain"],
["The Nile flows north, from East Africa all the way to the Mediterranean Sea.","Nile River"],
["Thousands of years ago, the Sahara was green, with lakes, grasslands and animals like hippos.","Sahara"],
["Point Nemo, in the South Pacific, is the spot in the ocean farthest from any land, about 2,700 kilometres from the nearest coast.","Point Nemo","noaa"],
["Lake Victoria is Africa's largest lake. The White Nile flows out of it.","Lake Victoria"],
["Lake Hillier in Western Australia is bright pink.","Lake Hillier"],
["Antarctica is bigger than Europe.","Antarctica"],
["Australia is wider than the Moon. It is about 4,000 kilometres across, while the Moon is about 3,475 kilometres wide.","Australia"],
["About 9 out of every 10 people on Earth live in the Northern Hemisphere.","Northern Hemisphere","un"],
["The world's population passed 8 billion people in November 2022.","world population","un"],
["Together, India and China are home to more than a third of all the people on Earth.","world population","un"],
];
const GK_SOURCES={
  brit:{name:"Britannica",url:q=>"https://www.britannica.com/search?query="+encodeURIComponent(q)},
  noaa:{name:"NOAA Ocean Facts",url:()=>"https://oceanservice.noaa.gov/facts/"},
  "usgs-v":{name:"USGS Volcano Hazards",url:()=>"https://www.usgs.gov/natural-hazards/volcano-hazards"},
  "usgs-p":{name:"USGS: This Dynamic Earth",url:()=>"https://pubs.usgs.gov/gip/dynamic/dynamic.html"},
  wmo:{name:"WMO Weather & Climate Extremes",url:()=>"https://wmo.int/site/world-weather-and-climate-extremes-archive"},
  nasa:{name:"NASA Earth Observatory",url:()=>"https://earthobservatory.nasa.gov/"},
  un:{name:"UN World Population Prospects",url:()=>"https://population.un.org/wpp/"},
  india:{name:"Know India (Govt of India)",url:()=>"https://knowindia.india.gov.in/states-uts/"},
};
const GK_FACTS={geo:GEO_FACTS};
// Top-10 revision lists (rank order). Numbers rounded.
const GK_LISTS=[
  {id:"countries",match:/countr/i,title:"Most populous countries",icon:"🌏",
   source:"Vik's study list (UN population figures)",
   rows:[["India","1.48B","South Asia"],["China","1.41B","East Asia"],["United States","349M","North America"],["Indonesia","288M","Southeast Asia"],["Pakistan","259M","South Asia"],["Nigeria","242M","West Africa"],["Brazil","214M","South America"],["Bangladesh","178M","South Asia"],["Russia","143M","Europe/Asia"],["Ethiopia","139M","East Africa"]]},
  {id:"cities",match:/cit/i,title:"Most populous cities",icon:"🏙️",
   source:"Vik's study list (UN figures, whole metro area)",
   rows:[["Jakarta","42M","Indonesia"],["Dhaka","37M","Bangladesh"],["Tokyo","33M","Japan"],["Delhi","30M","India"],["Shanghai","30M","China"],["Guangzhou","28M","China"],["Cairo","25M","Egypt"],["Manila","25M","Philippines"],["Kolkata","23M","India"],["Seoul","23M","South Korea"]]},
  {id:"languages",match:/lang/i,title:"Most spoken languages",icon:"🗣️",
   source:"Vik's study list (total speakers, first and second language)",
   rows:[["English","1.50B","Global lingua franca"],["Mandarin Chinese","1.18B","China, Taiwan"],["Hindi","609M","India"],["Spanish","559M","Latin America, Spain"],["Standard Arabic","335M","Middle East and North Africa"],["French","312M","Europe, West and Central Africa"],["Bengali","284M","Bangladesh, India"],["Portuguese","267M","Brazil, Portugal"],["Russian","255M","Russia and nearby countries"],["Indonesian","252M","Indonesia"]]},
];
function gkRng(seed){ let a=2166136261; for(const ch of String(seed)) a=Math.imul(a^ch.charCodeAt(0),16777619)>>>0; return ()=>{ a=a+0x6D2B79F5|0; let t=Math.imul(a^a>>>15,1|a); t=t+Math.imul(t^t>>>7,61|t)^t; return ((t^t>>>14)>>>0)/4294967296; }; }
function gkOrder(memberId,topic){ const n=(GK_FACTS[topic]||[]).length, r=gkRng(memberId+"|"+topic), a=Array.from({length:n},(_,i)=>i); for(let i=n-1;i>0;i--){ const j=Math.floor(r()*(i+1)); [a[i],a[j]]=[a[j],a[i]]; } return a; }
// per device, per person: which facts were seen and which one is "today's"
function gkStateRead(memberId,topic){ try{ const s=JSON.parse(localStorage.getItem(`ff_gkf_${memberId}_${topic}`)||"null"); if(s&&Array.isArray(s.seen)) return s; }catch{} return {seen:[],day:"",cur:-1}; }
function gkStateWrite(memberId,topic,s){ try{ localStorage.setItem(`ff_gkf_${memberId}_${topic}`,JSON.stringify(s)); }catch{} }
function gkNextUnseen(memberId,topic,seen){
  const order=gkOrder(memberId,topic), set=new Set(seen);
  const i=order.find(k=>!set.has(k));
  return i===undefined?null:i;
}
function GkFactsPage({members,logs,initialId}){
  const eligible=members.filter(m=>m.gkEnabled);
  const pool=eligible.length?eligible:members;
  const[mid,setMid]=useState(()=>(pool.find(m=>m.id===initialId)||pool[0]||{}).id);
  const[topic,setTopic]=useState("geo");
  const facts=GK_FACTS[topic]||[];
  const today=todayStr();
  const[st,setSt]=useState(()=>gkStateRead(mid,topic));
  const[anim,setAnim]=useState(0);
  // settle today's fact for this person
  useEffect(()=>{
    if(!mid) return;
    let s=gkStateRead(mid,topic);
    if(s.day!==today||!(s.cur>=0&&s.cur<facts.length)){
      let seen=s.seen.filter(i=>i>=0&&i<facts.length);
      let nx=gkNextUnseen(mid,topic,seen);
      if(nx===null){ seen=[]; nx=gkNextUnseen(mid,topic,seen); }
      s={seen:nx===null?seen:[...seen,nx],day:today,cur:nx===null?-1:nx};
      gkStateWrite(mid,topic,s);
    }
    setSt(s);
  },[mid,topic,today]); // eslint-disable-line
  const another=()=>{
    let seen=st.seen.filter(i=>i>=0&&i<facts.length);
    let nx=gkNextUnseen(mid,topic,seen);
    let restarted=false;
    if(nx===null){ seen=[]; nx=gkNextUnseen(mid,topic,seen); restarted=true; }
    if(nx===null) return;
    const s={seen:[...seen,nx],day:today,cur:nx,restarted};
    gkStateWrite(mid,topic,s); setSt(s); setAnim(a=>a+1);
  };
  const m=members.find(x=>x.id===mid);
  const fact=st.cur>=0?facts[st.cur]:null;
  const seenCount=Math.min(st.seen.length,facts.length);
  const gk=m?getGkEntries(logs||{},m.id):[];
  return <div className="ff-in" data-testid="gkfacts">
    {pool.length>1&&<div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:14}} role="group" aria-label="Whose facts">
      {pool.map(x=><button key={x.id} data-testid={"gk-who-"+x.name} aria-pressed={x.id===mid} onClick={()=>setMid(x.id)}
        style={{display:"flex",alignItems:"center",gap:6,padding:"7px 14px",borderRadius:999,cursor:"pointer",fontWeight:700,fontSize:13,
          border:`1.5px solid ${x.id===mid?"var(--accent)":"var(--line)"}`,background:x.id===mid?"var(--accent-soft)":"var(--card)",color:x.id===mid?"var(--accent-ink)":"var(--text)"}}>
        <span>{x.emoji||"⭐"}</span>{x.name}</button>)}
    </div>}
    <div style={{display:"flex",gap:8,flexWrap:"wrap",alignItems:"center",marginBottom:14}} role="group" aria-label="Topic">
      {GK_TOPICS.map(t=><button key={t.id} aria-pressed={t.id===topic} onClick={()=>setTopic(t.id)}
        style={{padding:"7px 14px",borderRadius:999,fontWeight:700,fontSize:13,cursor:"pointer",border:"1.5px solid var(--accent)",background:t.id===topic?"var(--accent)":"var(--card)",color:t.id===topic?"var(--on-accent,#fff)":"var(--accent-ink)"}}>{t.icon} {t.name}</button>)}
      <span style={{fontSize:12,color:"var(--muted)"}}>More topics coming</span>
    </div>
    <div className="ff-card" style={{padding:"22px 22px 18px",marginBottom:20,position:"relative",overflow:"hidden"}}>
      <div style={{fontSize:12,fontWeight:800,letterSpacing:".1em",textTransform:"uppercase",color:"var(--muted)"}}>💡 {anim===0?"Today's fact":"Did you know?"}</div>
      {fact?<div key={anim} className="ff-in" style={{marginTop:10}}>
        <div data-testid="gk-fact" style={{fontSize:"clamp(18px,2.4vw,22px)",lineHeight:1.45,fontWeight:600,color:"var(--text)",maxWidth:"60ch"}}>{fact[0]}</div>
        {(()=>{ const S=GK_SOURCES[fact[2]]||GK_SOURCES.brit; return <a data-testid="gk-source" href={S.url(fact[1])} target="_blank" rel="noopener noreferrer"
          style={{display:"inline-block",marginTop:10,fontSize:13,fontWeight:700,color:"var(--accent-ink)"}}>Read more on {S.name} ↗</a>; })()}
      </div>:<div style={{marginTop:10,color:"var(--muted)"}}>No facts for this topic yet.</div>}
      <div style={{display:"flex",alignItems:"center",gap:12,marginTop:16,flexWrap:"wrap"}}>
        <button data-testid="gk-new" onClick={another} style={{background:"var(--accent)",color:"var(--on-accent,#fff)",border:"none",borderRadius:12,padding:"10px 18px",fontWeight:800,fontSize:14,cursor:"pointer"}}>🔄 New fact</button>
        <span data-testid="gk-count" style={{fontSize:12,color:"var(--muted)"}}>{st.restarted?"You've read them all! Starting again. ":""}{seenCount} of {facts.length} {GK_TOPICS.find(t=>t.id===topic)?.name.toLowerCase()} facts read</span>
      </div>
    </div>
    <div style={{fontWeight:800,fontSize:16,margin:"4px 0 4px"}}>📚 Top 10 lists to revise</div>
    <div style={{fontSize:13,color:"var(--muted)",marginBottom:12}}>Tap a row to see the answer.</div>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(260px,1fr))",gap:14}}>
      {GK_LISTS.map(L=><GkList key={L.id+mid} L={L} learned={gk.some(e=>L.match.test(String(e.reason||"")))}/>)}
    </div>
  </div>;
}
function GkList({L,learned}){
  const[open,setOpen]=useState(()=>new Set());
  const all=open.size===L.rows.length;
  const toggle=i=>setOpen(s=>{ const n=new Set(s); n.has(i)?n.delete(i):n.add(i); return n; });
  return <div className="ff-card" data-testid={"gk-list-"+L.id} style={{padding:16,display:"flex",flexDirection:"column",gap:8}}>
    <div style={{display:"flex",alignItems:"center",gap:8}}>
      <span style={{fontSize:22}}>{L.icon}</span>
      <div style={{flex:1,minWidth:0}}><div style={{fontWeight:800,fontSize:15}}>{L.title}</div>
        {learned&&<div style={{fontSize:11,fontWeight:700,color:"var(--accent-ink)"}}>✓ Learned, GK points earned</div>}</div>
      <button data-testid={"gk-all-"+L.id} onClick={()=>setOpen(all?new Set():new Set(L.rows.map((_,i)=>i)))}
        style={{background:"none",border:"1px solid var(--line)",borderRadius:8,padding:"4px 10px",fontSize:12,fontWeight:700,color:"var(--muted)",cursor:"pointer"}}>{all?"Hide all":"Show all"}</button>
    </div>
    <ol style={{listStyle:"none",margin:0,padding:0,display:"flex",flexDirection:"column",gap:5}}>
      {L.rows.map(([name,num,sub],i)=>{ const shown=open.has(i);
        return <li key={i}><button onClick={()=>toggle(i)} aria-expanded={shown} data-testid={`gk-row-${L.id}-${i+1}`}
          style={{width:"100%",display:"flex",alignItems:"center",gap:10,padding:"7px 10px",borderRadius:10,cursor:"pointer",textAlign:"left",
            border:"1px solid var(--line)",background:shown?"var(--accent-soft)":"var(--bg2,var(--card))",color:"var(--text)"}}>
          <span style={{width:24,fontWeight:800,color:"var(--accent-ink)",fontVariantNumeric:"tabular-nums"}}>{i+1}</span>
          {shown?<><span style={{flex:1,minWidth:0}}><span style={{fontWeight:700,display:"block"}}>{name}</span>{sub&&<span style={{fontSize:11,color:"var(--muted)",display:"block"}}>{sub}</span>}</span><span style={{fontSize:12,color:"var(--muted)",fontVariantNumeric:"tabular-nums",whiteSpace:"nowrap"}}>{num}</span></>
            :<span style={{flex:1,color:"var(--muted)",fontSize:13}}>Tap to reveal</span>}
        </button></li>; })}
    </ol>
    <div style={{fontSize:11,color:"var(--muted)",lineHeight:1.4}}>Source: {L.source}.</div>
  </div>;
}

// ── Agreement: a just-for-fun Power Points pact, signed on screen ──
const AGREE_PENALTY=[
  "Buy Vishruth an ice cream of his choice, any flavour, any size.",
  "Do 100 squats while Vishruth counts out loud.",
  "Hand over the TV remote for one whole weekend.",
  "Announce at dinner: \"Vishruth is the Power Points champion of this house.\"",
];
function agreeParties(members){
  const son=members.find(m=>m.id==="son")||members.find(m=>/vik|vishruth/i.test(m.name));
  const dad=members.find(m=>/abrg|abilash/i.test(m.name));
  return {son,dad};
}
// signature pad -> compact SVG path (rounded points, small enough to sync)
function SignPad({label,onDone,testid}){
  const ref=useRef(null); const strokes=useRef([]); const drawing=useRef(false);
  const[has,setHas]=useState(false);
  const pt=e=>{ const r=ref.current.getBoundingClientRect(); return [Math.round((e.clientX-r.left)/r.width*300),Math.round((e.clientY-r.top)/r.height*100)]; };
  const redraw=()=>{ const c=ref.current, g=c.getContext("2d"); g.clearRect(0,0,c.width,c.height); g.lineWidth=2.6; g.lineCap="round"; g.lineJoin="round"; g.strokeStyle="#1E3A8A";
    for(const s of strokes.current){ g.beginPath(); s.forEach(([x,y],i)=>i?g.lineTo(x*c.width/300,y*c.height/100):g.moveTo(x*c.width/300,y*c.height/100)); g.stroke(); } };
  useEffect(()=>{ const c=ref.current; const r=c.getBoundingClientRect(); const d=Math.min(2,window.devicePixelRatio||1); c.width=Math.round(r.width*d); c.height=Math.round(r.height*d); },[]);
  const down=e=>{ e.preventDefault(); ref.current.setPointerCapture?.(e.pointerId); drawing.current=true; strokes.current.push([pt(e)]); };
  const move=e=>{ if(!drawing.current) return; const s=strokes.current[strokes.current.length-1], p=pt(e), q=s[s.length-1];
    if(Math.abs(p[0]-q[0])+Math.abs(p[1]-q[1])>=2&&strokes.current.reduce((n,x)=>n+x.length,0)<900){ s.push(p); redraw(); } };
  const up=()=>{ if(!drawing.current) return; drawing.current=false; const ok=strokes.current.some(s=>s.length>3); setHas(ok); };
  const clear=()=>{ strokes.current=[]; setHas(false); redraw(); };
  const done=()=>{ const d=strokes.current.filter(s=>s.length>1).map(s=>"M"+s.map(p=>p.join(" ")).join("L")).join(""); onDone(d); };
  return <div style={{display:"flex",flexDirection:"column",gap:6}}>
    <canvas ref={ref} data-testid={testid} aria-label={label} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerLeave={up} onPointerCancel={up}
      style={{width:"100%",height:110,touchAction:"none",background:"#FFFDF7",border:"1.5px dashed #B9A77E",borderRadius:10,cursor:"crosshair"}}/>
    <div style={{display:"flex",gap:8}}>
      <button onClick={clear} style={{background:"none",border:"1px solid #B9A77E",borderRadius:8,padding:"6px 12px",fontSize:12,fontWeight:700,color:"#5B4A26",cursor:"pointer"}}>Clear</button>
      <button onClick={done} disabled={!has} data-testid={testid+"-ok"} style={{background:has?"#1E3A8A":"#CBD5E1",color:"#fff",border:"none",borderRadius:8,padding:"6px 14px",fontSize:12,fontWeight:800,cursor:has?"pointer":"default"}}>✍️ Sign</button>
    </div>
  </div>;
}
const SigShow=({d,testid})=>/^[ML0-9 ]+$/.test(d||"")?<svg data-testid={testid} viewBox="0 0 300 100" style={{width:"100%",height:90,display:"block"}}><path d={d} fill="none" stroke="#1E3A8A" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round"/></svg>:null;
function AgreementPage({members,logs,onSave}){
  const {son,dad}=agreeParties(members);
  const[redo,setRedo]=useState(false);
  if(!son||!dad) return <div className="ff-card" style={{padding:20}}>The agreement needs Vik and ABRG in the family list.</div>;
  const A=dad.agreement||{};
  let ppDad=0,ppSon=0; try{ ppDad=computePowerPoints(dad,logs).total||0; ppSon=computePowerPoints(son,logs).total||0; }catch{}
  const broken=ppDad>ppSon, gap=Math.abs(ppSon-ppDad);
  const signedBoth=A.dadSig&&A.sonSig;
  const save=patch=>onSave(dad.id,{...A,...patch});
  const ink="#2B2414", paper="#FBF6E9", rule="#D8CBA8";
  const fmt=n=>Math.round(n).toLocaleString("en-US");
  const dateStr=ds=>ds?new Date(ds+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"}):"";
  return <div className="ff-in" data-testid="agreement">
    <div data-testid="agree-status" style={{display:"flex",alignItems:"center",gap:12,padding:"12px 16px",borderRadius:14,marginBottom:16,
      background:broken?"#FEE2E2":"#DCFCE7",border:`1.5px solid ${broken?"#DC2626":"#16A34A"}`,color:broken?"#7F1D1D":"#14532D"}}>
      <span style={{fontSize:26}}>{broken?"🚨":"✅"}</span>
      <div style={{flex:1,minWidth:0}}>
        <div style={{fontWeight:800,fontSize:15}}>{broken?"Agreement broken! Penalty is due.":"Agreement honoured"}</div>
        <div style={{fontSize:13}}>Vishruth {fmt(ppSon)} PP · Abilash {fmt(ppDad)} PP · {broken?`Abilash is ${fmt(gap)} PP ahead`:`Vishruth leads by ${fmt(gap)} PP`}</div>
      </div>
    </div>
    <div style={{background:paper,color:ink,borderRadius:16,padding:"clamp(20px,4vw,40px)",boxShadow:"0 10px 30px rgba(60,40,10,.18)",border:`1px solid ${rule}`,maxWidth:760,margin:"0 auto",fontFamily:"Georgia,'Times New Roman',serif",position:"relative"}}>
      <div style={{textAlign:"center",borderBottom:`2px double ${rule}`,paddingBottom:14,marginBottom:18}}>
        <div style={{fontSize:12,letterSpacing:".25em",textTransform:"uppercase",color:"#7A6A45"}}>Official family document</div>
        <div style={{fontSize:"clamp(24px,4.5vw,34px)",fontWeight:700,margin:"6px 0 2px"}}>The Power Points Pact</div>
        <div style={{fontSize:14,fontStyle:"italic",color:"#6B5B37"}}>An agreement between father and son, binding forever (or until bedtime)</div>
      </div>
      <p style={{fontSize:16,lineHeight:1.7,margin:"0 0 14px"}}>I, <b>Abilash Rengasamy</b>, of sound mind and slightly tired legs, solemnly agree to the following, in front of my son <b>Vishruth</b>:</p>
      <ol style={{fontSize:16,lineHeight:1.7,margin:"0 0 14px",paddingLeft:22}}>
        <li>I will <b>never overtake Vishruth in Power Points</b>, not by a single point, on any day, in any month.</li>
        <li>If I ever do, I accept that this Pact is broken and a <b>massive penalty</b> is due, as listed below.</li>
        <li>The scoreboard in this app is the final judge. No arguing, no excuses, no "the app is wrong".</li>
        <li>This Pact cannot be cancelled without Vishruth's written permission (and a good snack).</li>
      </ol>
      <div style={{background:"#F3EAD3",border:`1px solid ${rule}`,borderRadius:12,padding:"12px 16px",margin:"0 0 20px"}}>
        <div style={{fontWeight:700,fontSize:15,marginBottom:6}}>⚖️ The massive penalty</div>
        <ul style={{margin:0,paddingLeft:20,fontSize:15,lineHeight:1.65}}>{AGREE_PENALTY.map(p=><li key={p}>{p}</li>)}</ul>
      </div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(240px,1fr))",gap:20,marginTop:8}}>
        {[["dadSig","Signed","Abilash Rengasamy","agree-sign-dad"],["sonSig","Witnessed and accepted","Vishruth","agree-sign-son"]].map(([k,cap,who,tid])=><div key={k}>
          <div style={{fontSize:12,letterSpacing:".12em",textTransform:"uppercase",color:"#7A6A45",marginBottom:6}}>{cap}</div>
          {A[k]?<SigShow d={A[k]} testid={tid+"-done"}/>:<SignPad label={`${who} signature`} testid={tid} onDone={d=>save({[k]:d,[k+"At"]:todayStr()})}/>}
          <div style={{borderTop:`1.5px solid ${ink}`,marginTop:6,paddingTop:4,display:"flex",justifyContent:"space-between",fontSize:14}}>
            <span style={{fontWeight:700}}>{who}</span><span style={{color:"#6B5B37"}}>{A[k+"At"]?dateStr(A[k+"At"]):"Date: ________"}</span>
          </div>
        </div>)}
      </div>
      {signedBoth&&<div style={{textAlign:"center",marginTop:22}}><span data-testid="agree-seal" style={{display:"inline-block",transform:"rotate(-8deg)",border:"3px solid #B91C1C",color:"#B91C1C",borderRadius:10,padding:"5px 14px",fontWeight:800,letterSpacing:".14em",fontFamily:"system-ui,sans-serif",fontSize:15,opacity:.85}}>SIGNED & SEALED</span></div>}
      {signedBoth&&<div style={{textAlign:"center",marginTop:18,fontSize:13,color:"#6B5B37"}}>
        {redo?<button data-testid="agree-redo-yes" onClick={()=>{ onSave(dad.id,{}); setRedo(false); }} style={{background:"#B91C1C",color:"#fff",border:"none",borderRadius:8,padding:"6px 12px",fontWeight:700,cursor:"pointer",fontFamily:"system-ui,sans-serif"}}>Tap again to erase both signatures</button>
          :<button data-testid="agree-redo" onClick={()=>setRedo(true)} style={{background:"none",border:"none",color:"#7A6A45",textDecoration:"underline",cursor:"pointer",fontFamily:"inherit",fontSize:13}}>Redo signatures</button>}
      </div>}
    </div>
  </div>;
}

// ── Head to Head: compare two people. Read-only. "Fair" compares each person with their own usual. ──
const H2H_TAB="__h2h";
const H2H_PERIODS=[["week","Last 7 days"],["month","This month"],["all","All time"]];
const _h2hKey=a=>String(a.name||"").trim().toLowerCase()+"|"+String(a.unit||"").trim().toLowerCase();
const _h2hMins=(v,unit)=>unit==="sec"?v/60:unit==="min"?v:(unit==="hr"||unit==="hrs"||unit==="hours")?v*60:0;
function h2hWindow(period){
  const t=todayStr();
  if(period==="week") return {from:_addDaysStr(t,-6),to:t};
  if(period==="month") return {from:t.slice(0,8)+"01",to:t};
  return {from:"0000-00-00",to:t};
}
const _h2hDaysBetween=(a,b)=>Math.round((new Date(b+"T12:00:00")-new Date(a+"T12:00:00"))/86400000)+1;
function h2hMember(member,logs,period,pp){
  const {from,to}=h2hWindow(period);
  const acts={};
  let first=null;
  for(const a of member.activities||[]){
    const al=getActivityLogs(logs,member.id,a.id);
    let total=0,best=0,days=0,aFirst=null,baseTot=0;
    const entries=Object.entries(al).filter(([d,l])=>l&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&l.status!=="skipped"&&l.status!=="shielded"&&(+l.value||0)>0);
    for(const [d,l] of entries){ if(!aFirst||d<aFirst) aFirst=d; }
    const start=period==="all"?aFirst:from;
    const baseFrom=start?_addDaysStr(start,-90):null;
    for(const [d,l] of entries){
      const v=+l.value||0, top=Math.max(0,...(l.sessions&&l.sessions.length?l.sessions:[v]).map(x=>+x||0));
      if(d>=from&&d<=to){ total+=v; days++; if(top>best) best=top; }
      else if(baseFrom&&d<start&&d>=baseFrom) baseTot+=v;
    }
    if(aFirst&&(!first||aFirst<first)) first=aFirst;
    // fair: this period's daily rate vs their own daily rate over the 90 days before it (all time: share of days done)
    let fair=null;
    if(period==="all"){ if(aFirst) fair=days/_h2hDaysBetween(aFirst,to); }
    else if(aFirst&&aFirst<from){
      const bStart=aFirst>baseFrom?aFirst:baseFrom, bDays=_h2hDaysBetween(bStart,_addDaysStr(from,-1));
      const pDays=_h2hDaysBetween(from,to), baseRate=bDays>0?baseTot/bDays:0;
      if(baseRate>0) fair=(total/pDays)/baseRate;
    }
    acts[_h2hKey(a)]={name:a.name,unit:a.unit,total,best,days,fair,isNew:!!aFirst&&aFirst>=from&&period!=="all"};
  }
  // common ground
  const start=period==="all"?(first||to):(first&&first>from?first:from);
  const span=first?Math.max(1,_h2hDaysBetween(start,to)):0;
  let active=0,run=0,streak=0,mins=0;
  for(let i=0;i<span;i++){
    const d=_addDaysStr(start,i), s=dayStatus(member,logs,d);
    if(s==="done"){ active++; run++; } else if(s==="shielded"){ run++; } else run=0;
    if(run>streak) streak=run;
  }
  for(const k in acts) mins+=_h2hMins(acts[k].total,acts[k].unit);
  let ppSum=0,ppBase=0;
  const de=(pp&&pp.dailyEarned)||{};
  const bFrom=_addDaysStr(start,-90);
  const dx=(pp&&pp.tradeByDate)||{};
  for(const [d,v0] of Object.entries(de)){ const v=(v0||0)-(dx[d]||0); if(d>=start&&d<=to) ppSum+=v; else if(d<start&&d>=bFrom) ppBase+=v; }
  const bDays=first&&first<start?_h2hDaysBetween(first>bFrom?first:bFrom,_addDaysStr(start,-1)):0;
  const ppFair=period!=="all"&&bDays>0&&ppBase>0?(ppSum/span)/(ppBase/bDays):null;
  return {acts,active,span,streak,mins,pp:ppSum,ppFair,activeFair:span?active/span:null};
}
const _h2hPct=x=>x==null?"–":Math.round(x*100)+"%";
const _h2hN=n=>Math.round(n||0).toLocaleString("en-US");
function H2HBar({l,r,lv,rv,lc,rc,lab,sub,testid,winner}){
  const a=Math.max(0,l||0), b=Math.max(0,r||0), sum=a+b, lp=sum?a/sum*100:50;
  return <div data-testid={testid} style={{padding:"12px 14px",borderRadius:14,border:"1px solid var(--line)",background:"var(--card)"}}>
    <div style={{display:"flex",alignItems:"baseline",justifyContent:"space-between",gap:8,marginBottom:8}}>
      <span style={{fontWeight:800,fontSize:15,fontVariantNumeric:"tabular-nums",color:"var(--text)"}}>{winner===-1&&"👑 "}{lv}</span>
      <span style={{fontWeight:700,fontSize:13,color:"var(--muted)",textAlign:"center",minWidth:0}}>{lab}</span>
      <span style={{fontWeight:800,fontSize:15,fontVariantNumeric:"tabular-nums",color:"var(--text)"}}>{rv}{winner===1&&" 👑"}</span>
    </div>
    <div style={{position:"relative",height:12,borderRadius:999,background:"var(--empty,var(--line))",overflow:"hidden",display:"flex"}} role="img" aria-label={`${lab}: ${lv} versus ${rv}`}>
      <div style={{width:`${sum?lp:0}%`,background:lc,transition:"width .5s ease"}}/>
      <div style={{flex:1}}/>
      <div style={{width:`${sum?100-lp:0}%`,background:rc,transition:"width .5s ease"}}/>
      <div style={{position:"absolute",left:"50%",top:-2,bottom:-2,width:2,background:"var(--text)",opacity:.35}}/>
    </div>
    {sub&&<div style={{display:"flex",justifyContent:"space-between",marginTop:6,fontSize:11,color:"var(--muted)",gap:8}}><span>{sub[0]}</span><span style={{textAlign:"right"}}>{sub[1]}</span></div>}
  </div>;
}
function HeadToHeadPage({members,logs}){
  const ms=members.filter(m=>(m.activities||[]).length);
  const defL=(ms.find(m=>m.id==="son")||ms[0]||{}).id;
  const defR=(ms.find(m=>m.id!==defL&&/abrg|abilash/i.test(m.name))||ms.find(m=>m.id!==defL)||{}).id;
  const[lid,setLid]=useState(defL);
  const[rid,setRid]=useState(defR);
  const[period,setPeriod]=useState("month");
  const[fair,setFair]=useState(true);
  const L=ms.find(m=>m.id===lid), R=ms.find(m=>m.id===rid);
  const data=useMemo(()=>{
    if(!L||!R) return null;
    let ppL=null,ppR=null; try{ ppL=computePowerPoints(L,logs); ppR=computePowerPoints(R,logs); }catch{}
    return {l:h2hMember(L,logs,period,ppL),r:h2hMember(R,logs,period,ppR)};
  },[L,R,logs,period]);
  if(ms.length<2) return <div className="ff-card" style={{padding:20}}>Head to Head needs at least two people with activities.</div>;
  const lc=L?.color||"#6366F1", rc=R?.color||"#F97316";
  const pick=(cur,set,other)=><select value={cur} onChange={e=>set(e.target.value)} aria-label="Choose person"
    style={{padding:"6px 10px",borderRadius:10,border:"1px solid var(--line)",background:"var(--card)",color:"var(--text)",fontWeight:700,fontSize:14,maxWidth:"100%"}}>
    {ms.map(m=><option key={m.id} value={m.id} disabled={m.id===other}>{m.emoji||"⭐"} {m.name}</option>)}</select>;
  const rows=[];
  let sL=0,sR=0;
  const win=(a,b)=>{ if(a==null&&b==null) return 0; if(b==null||(a!=null&&a>b)) return -1; if(a==null||b>a) return 1; return 0; };
  const shared=data?Object.keys(data.l.acts).filter(k=>data.r.acts[k]):[];
  const fmtAct=(s,unit)=>fair?(s.isNew?"New":(s.fair==null?"–":_h2hPct(s.fair))):formatVol(unit==="km"||unit==="miles"?Math.round(s.total*10)/10:Math.round(s.total),unit);
  for(const k of shared){
    const a=data.l.acts[k], b=data.r.acts[k];
    const av=fair?(a.isNew?null:a.fair):a.total, bv=fair?(b.isNew?null:b.fair):b.total;
    const w=(av||0)===0&&(bv||0)===0?0:win(av,bv); if(w<0) sL++; else if(w>0) sR++;
    rows.push(<H2HBar key={k} testid={"h2h-row-"+k.split("|")[0].replace(/\s+/g,"-")} l={av} r={bv} lc={lc} rc={rc} winner={w}
      lv={fmtAct(a,a.unit)} rv={fmtAct(b,b.unit)} lab={a.name+(fair?(period==="all"?" · days done":" · vs usual"):"")}
      sub={[`Best ${_h2hN(a.best)} ${a.unit} · ${a.days} day${a.days===1?"":"s"}`,`Best ${_h2hN(b.best)} ${b.unit} · ${b.days} day${b.days===1?"":"s"}`]}/>);
  }
  const common=[];
  if(data){
    const c=(key,lab,a,b,fa,fb)=>{ const w=(a||0)===0&&(b||0)===0?0:win(a,b); if(w<0) sL++; else if(w>0) sR++;
      common.push(<H2HBar key={key} testid={"h2h-common-"+key} l={a} r={b} lc={lc} rc={rc} winner={w} lv={fa} rv={fb} lab={lab}/>); };
    const l=data.l, r=data.r;
    if(fair){
      c("active","Active days · share of days",l.activeFair,r.activeFair,_h2hPct(l.activeFair),_h2hPct(r.activeFair));
      c("streak","Longest streak",l.streak,r.streak,`${l.streak}d`,`${r.streak}d`);
      if(period!=="all") c("pp","Power Points · vs usual",l.ppFair,r.ppFair,_h2hPct(l.ppFair),_h2hPct(r.ppFair));
    } else {
      c("active","Active days",l.active,r.active,String(l.active),String(r.active));
      c("streak","Longest streak",l.streak,r.streak,`${l.streak}d`,`${r.streak}d`);
      c("time","Total active time",l.mins,r.mins,formatVol(Math.round(l.mins),"min"),formatVol(Math.round(r.mins),"min"));
      c("pp","Power Points",l.pp,r.pp,_h2hN(l.pp),_h2hN(r.pp));
    }
  }
  const own=side=>{ const me=data[side], other=data[side==="l"?"r":"l"];
    const ks=Object.keys(me.acts).filter(k=>!other.acts[k]&&(me.acts[k].total>0||!fair));
    return ks.length?ks.map(k=>{ const s=me.acts[k]; return <div key={k} style={{display:"flex",justifyContent:"space-between",gap:8,padding:"8px 0",borderTop:"1px solid var(--line)",fontSize:13}}>
      <span style={{fontWeight:700,minWidth:0}}>{s.name}</span>
      <span style={{color:"var(--muted)",fontVariantNumeric:"tabular-nums",textAlign:"right"}}>{s.total>0?formatVol(s.unit==="km"||s.unit==="miles"?Math.round(s.total*10)/10:Math.round(s.total),s.unit):"–"}{fair&&s.fair!=null&&!s.isNew?` · ${_h2hPct(s.fair)}`:""}{s.isNew&&s.total>0?" · new":""}</span></div>; })
      :<div style={{fontSize:13,color:"var(--muted)",padding:"8px 0",borderTop:"1px solid var(--line)"}}>Nothing else this period.</div>; };
  const seg=(val,set,opts,tid)=><div role="group" style={{display:"inline-flex",gap:3,padding:3,borderRadius:11,background:"var(--card)",border:"1px solid var(--line)"}}>
    {opts.map(([k,lab])=><button key={String(k)} data-testid={tid+"-"+k} aria-pressed={val===k} onClick={()=>set(k)}
      style={{border:"none",borderRadius:8,padding:"6px 11px",fontWeight:700,fontSize:12,cursor:"pointer",background:val===k?"var(--accent)":"transparent",color:val===k?"var(--on-accent,#fff)":"var(--text)"}}>{lab}</button>)}</div>;
  return <div className="ff-in" data-testid="h2h">
    <div className="ff-card" style={{padding:"16px 18px",marginBottom:14,display:"grid",gridTemplateColumns:"1fr auto 1fr",alignItems:"center",gap:10}}>
      <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:6,minWidth:0}}>
        <div style={{width:56,height:56,borderRadius:"50%",display:"grid",placeItems:"center",fontSize:28,background:lc+"33",border:`3px solid ${lc}`}}>{L?.emoji||"⭐"}</div>
        {pick(lid,setLid,rid)}
      </div>
      <div style={{textAlign:"center"}}>
        <div style={{fontWeight:900,fontSize:22,letterSpacing:".04em",color:"var(--muted)"}}>VS</div>
        <div data-testid="h2h-score" style={{fontWeight:900,fontSize:26,fontVariantNumeric:"tabular-nums",color:"var(--text)"}}>{sL} – {sR}</div>
      </div>
      <div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:6,minWidth:0}}>
        <div style={{width:56,height:56,borderRadius:"50%",display:"grid",placeItems:"center",fontSize:28,background:rc+"33",border:`3px solid ${rc}`}}>{R?.emoji||"⭐"}</div>
        {pick(rid,setRid,lid)}
      </div>
    </div>
    <div style={{display:"flex",gap:10,flexWrap:"wrap",alignItems:"center",marginBottom:6}}>
      {seg(period,setPeriod,H2H_PERIODS,"h2h-period")}
      {seg(fair,setFair,[[true,"⚖️ Fair"],[false,"🔢 Raw"]],"h2h-mode")}
    </div>
    <div style={{fontSize:12,color:"var(--muted)",marginBottom:14,lineHeight:1.45}}>
      {fair?(period==="all"?"Fair: how often each person did it, as a share of days since they started.":"Fair: each person against their own usual (their daily average over the 90 days before). 100% means a normal stretch; anyone can win."):"Raw: actual totals."}
    </div>
    {!data?null:<>
      <div style={{fontWeight:800,fontSize:15,margin:"4px 0 8px"}}>🤝 Same activity</div>
      {rows.length?<div style={{display:"flex",flexDirection:"column",gap:10,marginBottom:18}}>{rows}</div>
        :<div className="ff-card" style={{padding:14,fontSize:13,color:"var(--muted)",marginBottom:18}}>No activities in common. Common ground below still compares them.</div>}
      <div style={{fontWeight:800,fontSize:15,margin:"4px 0 8px"}}>🌍 Common ground</div>
      <div style={{display:"flex",flexDirection:"column",gap:10,marginBottom:18}}>{common}</div>
      <div style={{fontWeight:800,fontSize:15,margin:"4px 0 8px"}}>🎯 Their own thing</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(220px,1fr))",gap:12}}>
        {[["l",L,lc],["r",R,rc]].map(([side,m,col])=><div key={side} className="ff-card" data-testid={"h2h-own-"+side} style={{padding:"12px 14px",borderTop:`4px solid ${col}`}}>
          <div style={{fontWeight:800,fontSize:14,marginBottom:4}}>{m?.emoji} {m?.name}</div>{own(side)}</div>)}
      </div>
    </>}
  </div>;
}

// ── Activity guides: animated how-to, muscles worked (with names) and benefits. Read-only. ──
// Activity guide animations: a jointed mannequin drawn on canvas. Angles: 0 = up, + = toward the front (right), PI = down.
const GD_W=500,GD_H=400,GD_FLOOR=330;
const GD_LEN={shin:84,thigh:88,torso:110,neck:12,head:20,upper:62,fore:58,foot:34};
const gdLerp=(a,b,t)=>a+(b-a)*t, gdEase=t=>t<.5?2*t*t:1-Math.pow(-2*t+2,2)/2;
const gdAdd=(p,th,l)=>[p[0]+Math.sin(th)*l,p[1]-Math.cos(th)*l];
const GD_NEAR=["#F3D9B8","#E2BC92","#B98A5E"], GD_FAR=["#D2B38E","#BD966D","#8F6942"];
function gdIK(a,c,l1,l2,bendSign){ // two-link: from a to c, returns middle joint
  const dx=c[0]-a[0], dy=c[1]-a[1]; let d=Math.hypot(dx,dy); d=Math.min(d,l1+l2-0.01);
  const ang=Math.atan2(dy,dx), cosA=(l1*l1+d*d-l2*l2)/(2*l1*d), A=Math.acos(Math.max(-1,Math.min(1,cosA)));
  const t=ang+bendSign*A; return [a[0]+Math.cos(t)*l1,a[1]+Math.sin(t)*l1];
}
function gdDraw(g,P,opt){
  const limb=(a,b,w0,w1,base,glow)=>{
    const dx=b[0]-a[0], dy=b[1]-a[1], L=Math.hypot(dx,dy)||1, nx=-dy/L, ny=dx/L;
    const gr=g.createLinearGradient(a[0]+nx*w0,a[1]+ny*w0,a[0]-nx*w0,a[1]-ny*w0);
    gr.addColorStop(0,base[0]); gr.addColorStop(.45,base[1]); gr.addColorStop(1,base[2]);
    g.fillStyle=gr; g.beginPath();
    g.moveTo(a[0]+nx*w0,a[1]+ny*w0); g.lineTo(b[0]+nx*w1,b[1]+ny*w1);
    g.arc(b[0],b[1],w1,Math.atan2(ny,nx),Math.atan2(-ny,-nx),false);
    g.lineTo(a[0]-nx*w0,a[1]-ny*w0); g.arc(a[0],a[1],w0,Math.atan2(-ny,-nx),Math.atan2(ny,nx),false); g.fill();
    if(glow>0.02){ g.save(); g.globalAlpha=Math.min(1,glow); g.shadowColor="#F97316"; g.shadowBlur=18; g.fillStyle="rgba(249,115,22,.55)"; g.beginPath();
      g.moveTo(a[0]+nx*w0*.8,a[1]+ny*w0*.8); g.lineTo(b[0]+nx*w1*.8,b[1]+ny*w1*.8); g.lineTo(b[0]-nx*w1*.8,b[1]-ny*w1*.8); g.lineTo(a[0]-nx*w0*.8,a[1]-ny*w0*.8); g.fill(); g.restore(); }
  };
  const ball=(p,r,col,glow)=>{ const gr=g.createRadialGradient(p[0]-r*.35,p[1]-r*.35,r*.1,p[0],p[1],r); gr.addColorStop(0,col[0]); gr.addColorStop(1,col[2]); g.fillStyle=gr; g.beginPath(); g.arc(p[0],p[1],r,0,7); g.fill();
    if(glow>0.02){ g.save(); g.globalAlpha=Math.min(1,glow); g.shadowColor="#F97316"; g.shadowBlur=18; g.fillStyle="rgba(249,115,22,.5)"; g.beginPath(); g.arc(p[0],p[1],r*.85,0,7); g.fill(); g.restore(); } };
  const G=P.glow||{};
  const hip=P.hip, sh=gdAdd(hip,P.torso,GD_LEN.torso), neck=gdAdd(sh,P.torso,GD_LEN.neck), head=gdAdd(neck,P.head??P.torso,GD_LEN.head);
  const leg=(th,sh2)=>{ const k=gdAdd(hip,th,GD_LEN.thigh), a=gdAdd(k,sh2,GD_LEN.shin); return [k,a]; };
  const [nk,na]=P.nKnee?[P.nKnee,P.nAnkle]:leg(P.nThigh,P.nShin), [fk,fa]=P.fKnee?[P.fKnee,P.fAnkle]:leg(P.fThigh??P.nThigh,P.fShin??P.nShin);
  const arm=(u,f)=>{ const e=gdAdd(sh,u,GD_LEN.upper), w=gdAdd(e,f,GD_LEN.fore); return [e,w]; };
  const [ne,nw]=P.nElbow?[P.nElbow,P.nWrist]:arm(P.nUp,P.nFore), [fe,fw]=P.fElbow?[P.fElbow,P.fWrist]:arm(P.fUp??P.nUp,P.fFore??P.nFore);
  const toe=a=>P.toeFn?P.toeFn(a):(a[1]<GD_FLOOR-14?[a[0]+12,GD_FLOOR-3]:[a[0]+GD_LEN.foot*.85,a[1]+5]);
  const off=P.farOff||[-6,-3], F=p=>[p[0]+off[0],p[1]+off[1]];
  if(!opt||!opt.noShadow){
    const xs=[na[0],fa[0],hip[0],sh[0],nw[0]], minx=Math.min(...xs), maxx=Math.max(...xs), sx=(minx+maxx)/2, sw=Math.max(50,(maxx-minx)/2+24);
    const sg=g.createRadialGradient(sx,GD_FLOOR+2,4,sx,GD_FLOOR+2,sw); sg.addColorStop(0,"rgba(0,0,0,.22)"); sg.addColorStop(1,"rgba(0,0,0,0)");
    g.save(); g.translate(sx,GD_FLOOR+2); g.scale(1,.16); g.translate(-sx,-(GD_FLOOR+2)); g.fillStyle=sg; g.beginPath(); g.arc(sx,GD_FLOOR+2,sw,0,7); g.fill(); g.restore();
  }
  // far side
  limb(F(sh),F(fe),8,7,GD_FAR,(G.arms||0)*.6); limb(F(fe),F(fw),7,5,GD_FAR,(G.fore||0)*.6);
  limb(F(fa),F(toe(fa)),7,5,GD_FAR,0); limb(F(fa),F(fk),9,10,GD_FAR,(G.calves||0)*.6); limb(F(fk),F(hip),11,14,GD_FAR,(G.legs||0)*.7);
  // body
  limb(hip,sh,16,19,GD_NEAR,G.core||0); ball(hip,16,GD_NEAR,G.glutes||0);
  limb(sh,neck,6,6,GD_NEAR,0); ball(head,GD_LEN.head,GD_NEAR,0);
  // near side
  limb(na,toe(na),7,5,GD_NEAR,0); limb(na,nk,9,10,GD_NEAR,G.calves||0); ball(nk,10,GD_NEAR,0); limb(nk,hip,11,14,GD_NEAR,G.legs||0);
  ball(sh,11,GD_NEAR,G.shoulders||0);
  limb(sh,ne,8,7,GD_NEAR,G.arms||0); ball(ne,7,GD_NEAR,0); limb(ne,nw,7,5,GD_NEAR,G.fore||0); ball(nw,5.5,GD_NEAR,0);
  return {sh,hip,nw,na};
}
// hip position that puts a foot (ankle) at a given point
const gdHipFromAnkle=(ankle,thigh,shin)=>{ const k=gdAdd(ankle,shin+Math.PI,GD_LEN.shin); return gdAdd(k,thigh+Math.PI,GD_LEN.thigh); };
const GD_ANIMS={
  squat:{cyc:2600,cue(t){ return t<550?0:t<1100?1:t<1400?2:t<2300?4:3; },rep:true,
    pose(t){ const k=t<1100?gdEase(t/1100):t<1400?1:t<2300?1-gdEase((t-1400)/900):0;
      const thigh=gdLerp(Math.PI,1.6,k), shin=gdLerp(Math.PI,Math.PI+0.62,k);
      return {hip:gdHipFromAnkle([235,GD_FLOOR-8],thigh,shin),torso:gdLerp(0.06,0.62,k),nThigh:thigh,nShin:shin,nUp:gdLerp(Math.PI-0.12,1.42,k),nFore:gdLerp(Math.PI-0.05,1.52,k),glow:{legs:k,glutes:k,core:k*.3},k}; }},
  lunge:{cyc:2800,cue(t){ return t<600?0:t<1200?1:t<1500?2:t<2400?3:4; },rep:true,
    pose(t){ const k=t<1200?gdEase(t/1200):t<1500?1:t<2400?1-gdEase((t-1500)/900):0;
      const nT=gdLerp(2.7,1.62,k), nS=gdLerp(Math.PI-0.05,Math.PI,k), fT=gdLerp(3.62,3.42,k), fS=gdLerp(3.95,4.75,k);
      const hip=gdHipFromAnkle([300,GD_FLOOR-8],nT,nS);
      return {hip,torso:0.04,nThigh:nT,nShin:nS,fThigh:fT,fShin:fS,nUp:Math.PI-0.15,nFore:Math.PI-0.6,farOff:[-4,-2],glow:{legs:k,glutes:k,core:.2},k}; }},
  wallsit:{cyc:1000,hold:60,cue(t,el){ return Math.floor(el/2600)%5; },
    wall:true, pose(t,el){ const br=Math.sin(el/650)*0.5; const thigh=1.57, shin=Math.PI;
      const hip=gdHipFromAnkle([265,GD_FLOOR-8],thigh,shin); hip[1]+=br;
      return {hip,torso:0,nThigh:thigh,nShin:shin,nUp:Math.PI-0.25,nFore:1.75,glow:{legs:.6+.3*Math.sin(el/500),glutes:.35,calves:.2},k:1}; }},
  plank:{cyc:1000,hold:30,cue(t,el){ return Math.floor(el/2600)%5; },
    pose(t,el){ const br=Math.sin(el/700)*1.0; const th=1.42+br*0.004; const ankle=[130,GD_FLOOR-25];
      const hip=gdHipFromAnkle(ankle,th+Math.PI,th+Math.PI); return {hip,torso:th+0.01,head:1.5,nThigh:th+Math.PI,nShin:th+Math.PI,nUp:Math.PI,nFore:Math.PI/2,farOff:[-5,-4],toeFn:a=>[a[0]-4,GD_FLOOR-2],
        glow:{core:.55+.35*Math.sin(el/500),glutes:.35,legs:.25,shoulders:.3},k:1}; }},
  pushup:{cyc:2400,cue(t){ return t<500?0:t<1100?1:t<1300?2:t<2000?3:4; },rep:true,
    pose(t){ const k=t<1100?gdEase(t/1100):t<1300?1:t<2000?1-gdEase((t-1300)/700):0;
      const toe=[115,GD_FLOOR-3], a=gdLerp(0.42,0.13,k), th=Math.PI/2-a;
      const ankle=[toe[0]+4,toe[1]-12], hip=gdAdd(gdAdd(ankle,th,GD_LEN.shin),th,GD_LEN.thigh), sh=gdAdd(hip,th,GD_LEN.torso);
      const upSh=gdAdd(gdAdd(gdAdd(ankle,Math.PI/2-0.42,GD_LEN.shin),Math.PI/2-0.42,GD_LEN.thigh),Math.PI/2-0.42,GD_LEN.torso);
      const hand=[upSh[0]+4,GD_FLOOR-6], elbow=gdIK(sh,hand,GD_LEN.upper,GD_LEN.fore,1);
      return {hip,torso:th,head:th+0.15,nThigh:th+Math.PI,nShin:th+Math.PI,nKnee:gdAdd(ankle,th,GD_LEN.shin),nAnkle:ankle,fKnee:gdAdd(ankle,th,GD_LEN.shin),fAnkle:ankle,nElbow:elbow,nWrist:hand,fElbow:elbow,fWrist:hand,
        toeFn:a2=>[a2[0]-4,GD_FLOOR-2],farOff:[-5,-4],glow:{arms:.4+.6*k,shoulders:.4+.5*k,core:.5,fore:.2},chest:k,k}; }},
  hang:{cyc:4000,hold:20,bar:true,scale:.7,cue(t,el){ return Math.floor(el/2600)%4; },
    pose(t,el){ return {hip:[250,0],torso:0,nThigh:Math.PI-0.12,nShin:Math.PI+0.75,fThigh:Math.PI-0.05,fShin:Math.PI+0.65,nUp:0.05,nFore:0.02,fUp:0.05,fFore:0.02,glow:{fore:.6+.3*Math.sin(el/500),arms:.25,shoulders:.4,core:.25},sway:Math.sin(el/900)*0.035,k:1}; }},
  walking:{cyc:1100,gait:{amp:0.42,knee:0.75,lean:0.06,arm:0.45,elbow:0.25,bob:3},cue(t,el){ return Math.floor(el/2600)%4; }},
  running:{cyc:700,gait:{amp:0.7,knee:1.5,lean:0.2,arm:0.8,elbow:1.45,bob:7},cue(t,el){ return Math.floor(el/2600)%4; }},
};
GD_ANIMS.steps=GD_ANIMS.walking;
function gdGaitPose(G,t,cyc){
  const ph=t/cyc*Math.PI*2, legA=ph, legB=ph+Math.PI;
  const thigh=p=>Math.PI-G.amp*Math.sin(p);
  const shin=p=>thigh(p)+0.05+G.knee*Math.max(0,Math.sin(p-1.1))*1.0+ (G.knee>1?0.3:0.1)*Math.max(0,-Math.cos(p));
  const hip0=[245,0];
  const ank=p=>gdAdd(gdAdd(hip0,thigh(p),GD_LEN.thigh),shin(p),GD_LEN.shin);
  const low=Math.max(ank(legA)[1],ank(legB)[1]);
  const hip=[245,GD_FLOOR-8-low];
  return {hip,torso:G.lean,head:G.lean*0.5,nThigh:thigh(legA),nShin:shin(legA),fThigh:thigh(legB),fShin:shin(legB),
    nUp:Math.PI+G.arm*Math.sin(legA)*-1+0.0,nFore:Math.PI+G.arm*Math.sin(legA)*-1-G.elbow,fUp:Math.PI-G.arm*Math.sin(legA)*-1,fFore:Math.PI-G.arm*Math.sin(legA)*-1-G.elbow,
    farOff:[-5,-3],glow:{legs:.45+.3*Math.abs(Math.sin(ph)),calves:.5,glutes:.4},k:1};
}
// renders one frame; returns {cue, count} for the caption
function gdFrame(g,key,el,css){
  const A=GD_ANIMS[key]; if(!A) return null;
  g.clearRect(0,0,GD_W,GD_H);
  g.fillStyle=css.floor; g.fillRect(0,GD_FLOOR,GD_W,GD_H-GD_FLOOR); g.fillStyle=css.line; g.fillRect(0,GD_FLOOR,GD_W,2);
  const t=el%A.cyc;
  let P;
  if(A.gait){ P=gdGaitPose(A.gait,t,A.cyc);
    const sp=key==="running"?0.36:0.15; g.fillStyle=css.line; for(let i=0;i<8;i++){ const x=((i*80-el*sp)%640+640)%640-70; g.fillRect(x,GD_FLOOR+18,34,3); }
  } else P=A.pose(t,el);
  if(A.wall){ g.fillStyle=css.wall; g.fillRect(0,40,P.hip[0]-18,GD_FLOOR-40); g.fillStyle=css.line; g.fillRect(P.hip[0]-20,40,3,GD_FLOOR-40); }
  if(A.bar){
    g.fillStyle=css.bar; g.fillRect(150,26,200,8); g.fillRect(150,26,6,GD_FLOOR-26); g.fillRect(344,26,6,GD_FLOOR-26);
    const s=A.scale, hand=[250,32];
    g.save(); g.translate(hand[0],hand[1]); g.rotate(P.sway||0); g.scale(s,s);
    // build figure hanging below the hand at origin
    const shY=GD_LEN.upper+GD_LEN.fore, hip=[0,shY+GD_LEN.torso];
    gdDraw(g,{...P,hip},{noShadow:true});
    g.restore();
  } else { const sc=A.fit||0.86; g.save(); g.translate(GD_W/2,GD_FLOOR); g.scale(sc,sc); g.translate(-GD_W/2,-GD_FLOOR); gdDraw(g,P); g.restore(); }
  // timer ring for holds
  if(A.hold){ const secs=Math.floor(el/1000)%(A.hold+1), cx=GD_W-56, cy=118, R=30;
    g.lineWidth=7; g.strokeStyle=css.line; g.beginPath(); g.arc(cx,cy,R,0,7); g.stroke();
    g.strokeStyle=css.accent; g.lineCap="round"; g.beginPath(); g.arc(cx,cy,R,-Math.PI/2,-Math.PI/2+Math.PI*2*(secs/A.hold)); g.stroke();
    g.fillStyle=css.fg; g.font="700 18px system-ui,sans-serif"; g.textAlign="center"; g.textBaseline="middle"; g.fillText(secs+"s",cx,cy); }
  return {cue:A.cue(t,el),count:A.rep?Math.floor(el/A.cyc):null,hold:!!A.hold};
}


const GD_MUSCLES={
  quads:["Quadriceps","front of thigh","Straighten your knee. Used to stand up, climb stairs, kick and jump."],
  glutes:["Glutes","bottom","Your biggest muscles. Power standing up, climbing and running, and keep your hips steady."],
  hams:["Hamstrings","back of thigh","Bend your knee and help push you forward when you run."],
  adductors:["Adductors","inner thigh","Pull your legs together and stop your knees wobbling."],
  calves:["Calves","back of lower leg","Push you up onto your toes. Busy in every step and jump."],
  shins:["Tibialis","shin","Lifts your toes and helps you balance."],
  abs:["Abs (rectus abdominis)","front of tummy","Hold your trunk steady and bend you forward."],
  obliques:["Obliques","sides of tummy","Twist and bend you sideways, and brace your middle."],
  lowback:["Erector spinae","lower back","Keep your spine straight and tall."],
  delts:["Deltoids","shoulders","Lift and steady your arms in every direction."],
  chest:["Pectorals","chest","Push things away from you, like in a push-up."],
  biceps:["Biceps","front of upper arm","Bend your elbow, like lifting a bag."],
  triceps:["Triceps","back of upper arm","Straighten your elbow and help you push."],
  forearms:["Forearm flexors","forearms","Grip and hold things."],
  traps:["Trapezius","upper back","Lift and steady your shoulders and neck."],
  lats:["Latissimus dorsi (lats)","sides of back","Pull your arms down and back, like climbing or hanging."],
};
const GD_SRC={nhsStr:["NHS: Strength exercises","https://www.nhs.uk/live-well/exercise/strength-exercises/"],mayoCore:["Mayo Clinic: Core exercises","https://www.mayoclinic.org/healthy-lifestyle/fitness/in-depth/core-exercises/art-20044751"],
  nhsWalk:["NHS: Walking for health","https://www.nhs.uk/live-well/exercise/walking-for-health/"],nhsBen:["NHS: Benefits of exercise","https://www.nhs.uk/live-well/exercise/exercise-health-benefits/"]};
const GD_ALL=Object.keys(GD_MUSCLES);
const GUIDE_DEFS={
  squat:{name:"Squats",icon:"🦵",anim:"squat",tips:["Feet shoulder-width apart","Push your hips back, like sitting on a chair","Knees follow your toes","Chest up, back straight","Drive through your heels to stand"],
    P:["quads","glutes"],S:["hams","adductors","calves","abs","lowback"],
    ben:[["🦵","Strong legs","Builds the thigh and bottom muscles you use to stand up, climb stairs and jump."],["⚖️","Better balance","Trains the leg and core muscles that keep you steady."],["🦴","Stronger bones","Working against your body weight helps keep bones and joints strong."],["🏃","Everyday power","The same movement as sitting down and standing up, so daily life gets easier."]],src:["nhsStr"]},
  lunge:{name:"Lunges",icon:"🚶",anim:"lunge",tips:["Step one foot forward","Lower until both knees bend to about 90°","Front knee stays over your ankle","Back knee hovers just above the floor","Push through your front heel to come back up"],
    P:["quads","glutes"],S:["hams","adductors","calves","abs"],
    ben:[["⚖️","Balance","Working one leg at a time trains balance and control."],["🦵","Strong legs","Builds the thighs and glutes, one side at a time."],["🔁","Even both sides","Helps your weaker leg catch up with your stronger one."],["🪜","Stairs and climbing","The same pattern you use on stairs and hills."]],src:["nhsStr"]},
  wallsit:{name:"Wall Sit",icon:"🧱",anim:"wallsit",tips:["Back flat against the wall","Slide down until your knees are at about 90°","Knees over your ankles","Hands off your thighs","Breathe steadily"],
    P:["quads"],S:["glutes","calves","adductors","abs"],
    ben:[["⏱️","Leg endurance","Holding still trains your thighs to keep working for longer."],["🦵","Strong thighs","Builds the quadriceps without any jumping."],["🦿","Supports the knees","Strengthens the muscles around the knee."],["🏠","Anywhere","Needs only a wall."]],src:["nhsStr"]},
  plank:{name:"Plank",icon:"🧱",anim:"plank",tips:["Elbows under your shoulders","Body in one straight line, head to heels","Squeeze your tummy and bottom","Keep breathing, don't hold your breath","Start with 20 to 30 seconds"],
    P:["abs","obliques"],S:["delts","glutes","quads","lowback","chest","triceps"],
    ben:[["🧱","Strong core","Builds the deep tummy and back muscles that hold your body steady."],["🧍","Better posture","A strong core helps you sit and stand tall."],["🛡️","Healthier back","Strengthening the muscles around your spine supports your back."],["💪","Whole-body hold","Shoulders, bottom and legs all work together to stay still."]],src:["mayoCore","nhsStr"]},
  pushup:{name:"Push-up",icon:"💪",anim:"pushup",tips:["Hands a little wider than your shoulders","Body in one straight line","Lower your chest towards the floor","Elbows angle back, not straight out","Push the floor away to come up"],
    P:["chest","triceps","delts"],S:["abs","obliques","glutes","quads"],
    ben:[["💪","Upper-body strength","Builds the chest, shoulders and arms you use to push and lift."],["🧱","Core too","Your tummy works hard to keep your body straight."],["🏠","No equipment","Just you and the floor."],["📈","Easy to scale","Do them on your knees or against a wall to start, then progress."]],src:["nhsStr"]},
  hang:{name:"Passive Hang",icon:"🙌",anim:"hang",tips:["Grip the bar with hands shoulder-width apart","Arms straight, shoulders relaxed","Hang still, no swinging","Breathe slowly; drop down safely when tired"],
    P:["forearms","lats"],S:["delts","traps","abs","biceps"],
    ben:[["✊","Grip strength","Hanging trains the forearm muscles that hold on tight."],["🤸","Shoulder stretch","Gently stretches the shoulders and back."],["🧗","Climbing ready","Builds a base for pull-ups and climbing."],["🧘","Calm focus","Holding still while breathing slowly takes patience."]],src:[]},
  walking:{name:"Walking",icon:"🚶",anim:"walking",tips:["Stand tall, look ahead","Swing your arms naturally","Land on your heel, roll to your toes","Walk briskly enough to breathe a little faster"],
    P:["calves","quads","glutes"],S:["hams","shins","abs"],
    ben:[["❤️","Heart and lungs","Brisk walking gets your heart pumping and counts as exercise."],["⚖️","Healthy weight","Regular walking helps manage weight."],["🦵","Easy on joints","Low impact, so it suits most people."],["😊","Mood boost","Being active, especially outdoors, lifts your mood."]],src:["nhsWalk"]},
  running:{name:"Running",icon:"🏃",anim:"running",tips:["Lean slightly forward from your ankles","Land softly, feet under your body","Arms bent, swing forward and back","Breathe steadily and start slow"],
    P:["quads","glutes","hams","calves"],S:["shins","abs","obliques","lowback"],
    ben:[["❤️","Heart and lung fitness","Running is a vigorous activity that builds stamina."],["🦴","Strong bones","Each landing loads your bones, which helps keep them strong."],["😊","Mood","Exercise like running helps you feel good."],["🔋","Energy","Fitter heart and lungs make everyday things feel easier."]],src:["nhsBen"]},
  steps:{name:"Steps",icon:"👣",anim:"walking",tips:["Stand tall, look ahead","Swing your arms naturally","Land on your heel, roll to your toes","Take the stairs when you can"],
    P:["calves","quads","glutes"],S:["hams","shins","abs"],
    ben:[["❤️","Heart and lungs","More steps through the day means more time active."],["⚖️","Healthy weight","Moving more helps manage weight."],["🦵","Easy on joints","Low impact, so it suits most people."],["🪑","Less sitting","Breaking up long sitting is good for your body."]],src:["nhsWalk"]},
  strength:{name:"Strength Training",icon:"🏋️",anim:"mix",tips:["Warm up first","Good form before heavier weights","Breathe out as you push or lift","Work all the major muscle groups","Rest a day before training the same muscles hard again"],
    P:[],S:GD_ALL,
    ben:[["💪","Stronger muscles","Working against resistance builds and keeps muscle."],["🦴","Stronger bones","Strength activities help keep bones healthy."],["🧍","Everyday ease","Carrying, lifting and climbing get easier."],["📅","Twice a week","Health guidance suggests strength activities on at least 2 days a week."]],src:["nhsStr"],general:true},
  chess:{name:"Chess",icon:"♟️",brain:true,tips:[],P:[],S:[],
    ben:[["🎯","Focus","Practises paying attention to one thing for a long time."],["🗺️","Planning ahead","Thinking a few moves ahead before acting."],["🧠","Memory","Remembering openings, patterns and past games."],["🧩","Problem solving","Finding the best move when there are many choices."],["⏳","Patience","Waiting, thinking, and not rushing."]],src:[]},
};
function gdMatch(name){
  const n=String(name||"").toLowerCase();
  if(/wall\s*-?\s*sit/.test(n)) return "wallsit";
  if(/squat/.test(n)) return "squat";
  if(/lunge/.test(n)) return "lunge";
  if(/plank/.test(n)) return "plank";
  if(/push\s*-?\s*up/.test(n)) return "pushup";
  if(/hang/.test(n)) return "hang";
  if(/run|jog/.test(n)) return "running";
  if(/step/.test(n)) return "steps";
  if(/walk/.test(n)) return "walking";
  if(/chess/.test(n)) return "chess";
  if(/strength|weight|gym/.test(n)) return "strength";
  return null;
}
const GD_SIL=[["circle",{cx:80,cy:28,r:17}],["rect",{x:72,y:42,width:16,height:14,rx:5}],
  ["path",{d:"M48 62 Q80 52 112 62 L116 96 Q112 128 108 160 Q104 176 112 186 L48 186 Q56 176 52 160 Q48 128 44 96 Z"}],
  ["path",{d:"M46 64 Q34 66 32 84 L26 150 Q24 172 22 186 L32 188 Q36 170 40 150 L48 98 Z"}],["path",{d:"M114 64 Q126 66 128 84 L134 150 Q136 172 138 186 L128 188 Q124 170 120 150 L112 98 Z"}],
  ["path",{d:"M50 182 L78 182 L76 250 Q74 300 72 340 L58 340 Q56 300 54 250 Z"}],["path",{d:"M82 182 L110 182 L106 250 Q104 300 102 340 L88 340 Q86 300 84 250 Z"}]];
const GD_FRONT=[["delts","ellipse",{cx:49,cy:74,rx:11,ry:13}],["chest","path",{d:"M57 68 Q70 64 79 68 L79 94 Q68 99 57 92 Z"}],["biceps","ellipse",{cx:41,cy:108,rx:7,ry:16}],["forearms","ellipse",{cx:33,cy:146,rx:6,ry:18}],
  ["obliques","path",{d:"M57 100 L68 102 L68 150 Q62 158 56 154 Q53 128 57 100 Z"}],["quads","path",{d:"M56 192 Q66 186 76 194 Q78 226 72 250 Q62 254 58 246 Q52 222 56 192 Z"}],
  ["adductors","path",{d:"M76 194 Q80 194 79 206 Q78 224 74 236 Q72 214 76 194 Z"}],["shins","ellipse",{cx:64,cy:290,rx:6,ry:28}]];
const GD_FRONT_MID=[["abs","rect",{x:70,y:100,width:9,height:13,rx:3}],["abs","rect",{x:81,y:100,width:9,height:13,rx:3}],["abs","rect",{x:70,y:116,width:9,height:13,rx:3}],["abs","rect",{x:81,y:116,width:9,height:13,rx:3}],["abs","rect",{x:70,y:132,width:9,height:14,rx:3}],["abs","rect",{x:81,y:132,width:9,height:14,rx:3}],["abs","path",{d:"M71 149 L89 149 Q86 166 80 172 Q74 166 71 149 Z"}]];
const GD_BACK=[["delts","ellipse",{cx:49,cy:74,rx:11,ry:13}],["triceps","ellipse",{cx:41,cy:108,rx:7,ry:16}],["forearms","ellipse",{cx:33,cy:146,rx:6,ry:18}],["lats","path",{d:"M58 86 L78 100 L78 140 Q66 146 60 132 Q54 108 58 86 Z"}],
  ["glutes","ellipse",{cx:68,cy:180,rx:13,ry:14}],["hams","path",{d:"M56 198 Q66 194 77 198 Q78 228 72 252 Q62 254 58 248 Q52 222 56 198 Z"}],["calves","ellipse",{cx:65,cy:278,rx:8,ry:22}]];
const GD_BACK_MID=[["traps","path",{d:"M80 50 L104 70 L92 84 L80 104 L68 84 L56 70 Z"}],["lowback","rect",{x:71,y:136,width:8,height:26,rx:4}],["lowback","rect",{x:81,y:136,width:8,height:26,rx:4}]];
const GD_CSS=`
.gd-mus{fill:var(--empty,#DCE3EA);stroke:var(--line);stroke-width:.8;cursor:pointer;transition:fill .3s}
.gd-mus.p{fill:#F97316;animation:gdPulse 1.6s ease-in-out infinite}
.gd-mus.s{fill:#FDBA74}
.gd-mus.sel{stroke:var(--text);stroke-width:2}
.gd-mus:focus-visible{outline:2px solid var(--accent)}
.gd-sil{fill:var(--bg2,var(--line));opacity:.55}
@keyframes gdPulse{0%,100%{opacity:1}50%{opacity:.65}}
@keyframes gdBrain{0%,100%{transform:scale(1)}50%{transform:scale(1.08)}}
@media (prefers-reduced-motion:reduce){.gd-mus.p{animation:none}}
`;
function GdBody({side,P,S,sel,onPick}){
  const list=side==="front"?GD_FRONT:GD_BACK, mid=side==="front"?GD_FRONT_MID:GD_BACK_MID;
  const shape=(m,t,a,k)=>{ const Tag=t; const cls="gd-mus"+(P.includes(m)?" p":S.includes(m)?" s":"")+(sel===m?" sel":"");
    return <Tag key={k} {...a} className={cls} data-m={m} tabIndex={0} role="button" aria-label={GD_MUSCLES[m][0]} onClick={()=>onPick(m)} onKeyDown={e=>{ if(e.key==="Enter"||e.key===" "){ e.preventDefault(); onPick(m); } }}/>; };
  return <svg viewBox="0 0 160 360" role="img" aria-label={side==="front"?"Front of body":"Back of body"} style={{width:"100%",height:"auto",display:"block"}}>
    <g>{GD_SIL.map(([t,a],i)=>{ const Tag=t; return <Tag key={i} {...a} className="gd-sil"/>; })}</g>
    <g>{list.map(([m,t,a],i)=>shape(m,t,a,"l"+i))}</g>
    <g transform="translate(160 0) scale(-1 1)">{list.map(([m,t,a],i)=>shape(m,t,a,"r"+i))}</g>
    <g>{mid.map(([m,t,a],i)=>shape(m,t,a,"m"+i))}</g>
  </svg>;
}
function GdStage({anim,tips}){
  const ref=useRef(null);
  const[paused,setPaused]=useState(false), [slow,setSlow]=useState(false);
  const[cap,setCap]=useState({cue:0,count:null,hold:false});
  const st=useRef({t0:performance.now(),paused:false,pausedAt:0,slow:false});
  useEffect(()=>{ st.current.t0=performance.now(); },[anim]);
  useEffect(()=>{
    const cv=ref.current; if(!cv) return; const g=cv.getContext("2d"); let raf=0, last=-1;
    const reduce=(()=>{ try{ return matchMedia("(prefers-reduced-motion: reduce)").matches; }catch{ return false; } })();
    const loop=now=>{
      raf=requestAnimationFrame(loop);
      const r=cv.getBoundingClientRect(), d=Math.min(2,window.devicePixelRatio||1), w=Math.round(r.width*d), h=Math.round(r.height*d);
      if(!w||!h) return;
      if(cv.width!==w||cv.height!==h){ cv.width=w; cv.height=h; }
      g.setTransform(cv.width/GD_W,0,0,cv.height/GD_H,0,0);
      const cs=getComputedStyle(document.documentElement), v=k=>cs.getPropertyValue(k).trim();
      const css={floor:v("--empty")||"#E3E9EF",line:v("--line")||"#C9D3DD",accent:v("--accent")||"#E2621B",fg:v("--text")||"#16202B",wall:v("--bg2")||"#E8EDF2",bar:v("--muted")||"#8A97A6"};
      const S=st.current, tNow=S.paused?S.pausedAt:now; let el=(tNow-S.t0)/(S.slow?2.2:1);
      let key=anim;
      if(anim==="mix"){ const seg=Math.floor(el/5200)%2; key=seg?"pushup":"squat"; el=el%5200; }
      if(reduce){ el=key==="squat"||key==="lunge"||key==="pushup"?1250:6000; }
      const res=gdFrame(g,key,el,css);
      if(res&&(res.cue!==last||res.count!==cap.count)){ last=res.cue; setCap(c=>(c.cue===res.cue&&c.count===res.count&&c.hold===res.hold)?c:res); }
      if(reduce) cancelAnimationFrame(raf);
    };
    raf=requestAnimationFrame(loop);
    return ()=>cancelAnimationFrame(raf);
  },[anim]); // eslint-disable-line
  const toggle=()=>{ const S=st.current; S.paused=!S.paused; if(S.paused) S.pausedAt=performance.now(); else S.t0+=performance.now()-S.pausedAt; setPaused(S.paused); };
  const slowT=()=>{ const S=st.current, now=performance.now(), el=(now-S.t0)/(S.slow?2.2:1); S.slow=!S.slow; S.t0=now-el*(S.slow?2.2:1); setSlow(S.slow); };
  const tipI=anim==="mix"?-1:cap.cue;
  return <div>
    <div style={{position:"relative",borderRadius:14,overflow:"hidden",background:"var(--card)",border:"1px solid var(--line)",aspectRatio:"5/4",width:"100%"}}>
      <canvas ref={ref} data-testid="gd-canvas" aria-label="Animated demonstration" style={{width:"100%",height:"100%",display:"block"}}/>
      {tips.length>0&&<div style={{position:"absolute",left:10,right:10,top:10,display:"flex",justifyContent:"space-between",gap:8,pointerEvents:"none"}}>
        <span data-testid="gd-cue" style={{background:"rgba(15,23,32,.8)",color:"#fff",borderRadius:10,padding:"6px 10px",fontSize:13,fontWeight:600,maxWidth:"75%"}}>{tips[Math.max(0,tipI)%tips.length]}</span>
        {cap.count!=null&&anim!=="mix"&&<b style={{background:"var(--accent)",color:"var(--on-accent,#fff)",borderRadius:10,padding:"5px 10px",fontSize:14}}>{cap.count} reps</b>}
      </div>}
    </div>
    <div style={{display:"flex",gap:8,marginTop:10,flexWrap:"wrap"}}>
      <button onClick={toggle} data-testid="gd-pause" style={{border:"1px solid var(--line)",background:"var(--card)",color:"var(--text)",borderRadius:10,padding:"7px 13px",fontWeight:700,fontSize:13,cursor:"pointer"}}>{paused?"▶ Play":"⏸ Pause"}</button>
      <button onClick={slowT} style={{border:"1px solid var(--line)",background:"var(--card)",color:"var(--text)",borderRadius:10,padding:"7px 13px",fontWeight:700,fontSize:13,cursor:"pointer"}}>{slow?"⚡ Normal speed":"🐢 Slow motion"}</button>
    </div>
    {tips.length>0&&<ol style={{margin:"12px 0 0",paddingLeft:20,display:"flex",flexDirection:"column",gap:3,fontSize:14}}>
      {tips.map((t,i)=><li key={i} style={i===tipI?{color:"var(--accent-ink)",fontWeight:800}:{color:"var(--text)"}}>{t}</li>)}</ol>}
  </div>;
}
function GuideView({gk}){
  const G=GUIDE_DEFS[gk];
  const[sel,setSel]=useState(null);
  useEffect(()=>setSel(null),[gk]);
  const card={background:"var(--card)",border:"1px solid var(--line)",borderRadius:16,padding:16,minWidth:0};
  const lab={fontSize:12,fontWeight:800,letterSpacing:".08em",textTransform:"uppercase",color:"var(--muted)",marginBottom:10};
  const chip=(m,main)=><button key={m} onClick={()=>setSel(m)} data-testid={"gd-chip-"+m} style={{border:`1.5px solid ${main?"#F97316":"#FDBA74"}`,background:sel===m?(main?"#F97316":"#FDBA74"):"transparent",color:sel===m?"#1A0E05":"var(--text)",borderRadius:999,padding:"4px 10px",fontSize:12,fontWeight:700,cursor:"pointer"}}>{GD_MUSCLES[m][0]}</button>;
  return <div data-testid={"guide-"+gk}>
    <style>{GD_CSS}</style>
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,320px),1fr))",gap:14}}>
      <section style={card}>
        <div style={lab}>{G.brain?"What it trains":"How to do it"}</div>
        {G.brain?<div style={{display:"flex",flexDirection:"column",alignItems:"center",gap:10,padding:"20px 0"}}>
            <div style={{fontSize:96,animation:"gdBrain 2.4s ease-in-out infinite"}} aria-hidden="true">🧠</div>
            <div style={{fontSize:14,color:"var(--muted)",textAlign:"center",maxWidth:"36ch"}}>Chess exercises the mind rather than the muscles.</div>
          </div>
          :<GdStage key={G.anim} anim={G.anim} tips={G.tips}/>}
        {G.general&&<div style={{fontSize:12,color:"var(--muted)",marginTop:8}}>Strength training covers many exercises, so this shows two examples and a whole-body map.</div>}
      </section>
      {!G.brain&&<section style={card}>
        <div style={lab}>Muscles it works</div>
        <div style={{display:"flex",justifyContent:"center",gap:10}}>
          {["front","back"].map(sd=><figure key={sd} style={{margin:0,flex:1,maxWidth:190,textAlign:"center"}}><GdBody side={sd} P={G.P} S={G.S} sel={sel} onPick={setSel}/><figcaption style={{fontSize:12,color:"var(--muted)",fontWeight:700}}>{sd==="front"?"Front":"Back"}</figcaption></figure>)}
        </div>
        {G.P.length>0&&<div style={{marginTop:10}}><div style={{fontSize:12,fontWeight:800,color:"var(--muted)",marginBottom:6}}>🟠 Main muscles</div><div data-testid="gd-main" style={{display:"flex",flexWrap:"wrap",gap:6}}>{G.P.map(m=>chip(m,true))}</div></div>}
        {G.S.length>0&&<div style={{marginTop:10}}><div style={{fontSize:12,fontWeight:800,color:"var(--muted)",marginBottom:6}}>{G.general?"Muscles worked across a full routine":"🟡 Helper muscles"}</div><div data-testid="gd-help" style={{display:"flex",flexWrap:"wrap",gap:6}}>{G.S.map(m=>chip(m,false))}</div></div>}
        <div data-testid="gd-info" aria-live="polite" style={{marginTop:12,background:"var(--bg2,var(--card))",border:"1px solid var(--line)",borderRadius:12,padding:"10px 12px",fontSize:13,minHeight:54}}>
          {sel?<><b>{GD_MUSCLES[sel][0]}</b> <span style={{color:"var(--muted)"}}>({GD_MUSCLES[sel][1]})</span><div>{GD_MUSCLES[sel][2]} <span style={{color:"var(--accent-ink)",fontWeight:700}}>{G.P.includes(sel)?"Main muscle in this move.":G.S.includes(sel)?(G.general?"":"Helps in this move."):"Not much used in this move."}</span></div></>
            :<span style={{color:"var(--muted)"}}>Tap a muscle on the body or a name above to learn what it does.</span>}
        </div>
      </section>}
    </div>
    <section style={{...card,marginTop:14}}>
      <div style={lab}>Why it's good for you</div>
      <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,220px),1fr))",gap:10}}>
        {G.ben.map(([e,h,p])=><div key={h} style={{background:"var(--bg2,var(--card))",border:"1px solid var(--line)",borderRadius:12,padding:12,display:"flex",gap:10,minWidth:0}}>
          <span style={{fontSize:22,lineHeight:1}} aria-hidden="true">{e}</span><div><b style={{fontSize:14}}>{h}</b><div style={{fontSize:13,color:"var(--muted)"}}>{p}</div></div></div>)}
      </div>
      {G.src.length>0&&<div style={{fontSize:12,color:"var(--muted)",marginTop:10}}>Sources: {G.src.map((k,i)=><span key={k}>{i?" · ":""}<a href={GD_SRC[k][1]} target="_blank" rel="noopener noreferrer" style={{color:"var(--accent-ink)"}}>{GD_SRC[k][0]}</a></span>)}</div>}
      {!G.brain&&<div style={{fontSize:12,color:"var(--muted)",marginTop:6}}>Form tips only, not medical advice. Stop if anything hurts.</div>}
    </section>
  </div>;
}
function GuidesPage({members,initialId}){
  const[mid,setMid]=useState(()=>(members.find(m=>m.id===initialId)||members[0]||{}).id);
  const m=members.find(x=>x.id===mid);
  const mine=[]; for(const a of (m&&m.activities)||[]){ const k=gdMatch(a.name); if(k&&!mine.includes(k)) mine.push(k); }
  const[gk,setGk]=useState(()=>mine[0]||"squat");
  useEffect(()=>{ if(mine.length&&!mine.includes(gk)) setGk(mine[0]); },[mid]); // eslint-disable-line
  const pill=(k,on,onClick,tid)=><button key={k} data-testid={tid} aria-pressed={on} onClick={onClick}
    style={{padding:"7px 13px",borderRadius:999,fontWeight:700,fontSize:13,cursor:"pointer",border:`1.5px solid ${on?"var(--accent)":"var(--line)"}`,background:on?"var(--accent)":"var(--card)",color:on?"var(--on-accent,#fff)":"var(--text)"}}>{k}</button>;
  const others=Object.keys(GUIDE_DEFS).filter(k=>!mine.includes(k));
  return <div className="ff-in" data-testid="guides">
    <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:12}} role="group" aria-label="Whose activities">
      {members.map(x=>pill(`${x.emoji||"⭐"} ${x.name}`,x.id===mid,()=>setMid(x.id),"gd-who-"+x.name))}
    </div>
    {mine.length>0&&<><div style={{fontSize:12,fontWeight:800,color:"var(--muted)",margin:"2px 0 6px"}}>{m?.name}'s activities</div>
      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:10}}>{mine.map(k=>pill(`${GUIDE_DEFS[k].icon} ${GUIDE_DEFS[k].name}`,gk===k,()=>setGk(k),"gd-pick-"+k))}</div></>}
    <details style={{marginBottom:14}}><summary style={{cursor:"pointer",fontSize:13,fontWeight:700,color:"var(--muted)"}}>More guides</summary>
      <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:8}}>{others.map(k=>pill(`${GUIDE_DEFS[k].icon} ${GUIDE_DEFS[k].name}`,gk===k,()=>setGk(k),"gd-pick-"+k))}</div></details>
    <GuideView gk={gk}/>
  </div>;
}

const GUIDES_TAB="__guides";
// ── Health calculators: BMI and daily protein. Inputs stay on this device only; nothing is synced. ──
const CALC_TAB="__calc";
const BMI_STD={
  asia:{name:"Asian (India)",cuts:[[18.5,"Underweight","#3B82F6"],[23,"Healthy","#16A34A"],[25,"Overweight","#F59E0B"],[Infinity,"Obese","#DC2626"]],healthy:[18.5,22.9],
    src:["India consensus statement (Misra et al., 2009)","https://pubmed.ncbi.nlm.nih.gov/19582986/"]},
  who:{name:"WHO standard",cuts:[[18.5,"Underweight","#3B82F6"],[25,"Healthy","#16A34A"],[30,"Overweight","#F59E0B"],[Infinity,"Obese","#DC2626"]],healthy:[18.5,24.9],
    src:["WHO BMI classification","https://www.who.int/data/gho/data/themes/topics/topic-details/GHO/body-mass-index"]},
};
function bmiCalc(kg,cm){ if(!(kg>0)||!(cm>0)) return null; const m=cm/100; return kg/(m*m); }
function bmiCategory(b,std){ for(const c of BMI_STD[std].cuts) if(b<c[0]) return {label:c[1],color:c[2]}; return null; }
const PROTEIN={adult:{label:"Adult (18+)",rate:0.8},teen:{label:"Teen (14–17)",rate:0.85},child:{label:"Child (4–13)",rate:0.95}};
function proteinCalc(kg,group,active){
  if(!(kg>0)) return null;
  if(group==="adult"&&active) return {lo:kg*1.4,hi:kg*2.0,rate:"1.4–2.0"};
  const r=PROTEIN[group].rate; return {lo:kg*r,hi:kg*r,rate:String(r)};
}
function calcRead(){ try{ return JSON.parse(localStorage.getItem("ff_calc")||"{}")||{}; }catch{ return {}; } }
function calcWrite(o){ try{ localStorage.setItem("ff_calc",JSON.stringify(o)); }catch{} }
function CalcPage(){
  const init=calcRead();
  const[kg,setKg]=useState(init.kg||"");
  const[unit,setUnit]=useState(init.unit||"cm");
  const[cm,setCm]=useState(init.cm||"");
  const[ft,setFt]=useState(init.ft||"");
  const[inch,setInch]=useState(init.inch||"");
  const[age,setAge]=useState(init.age||"");
  const[std,setStd]=useState(init.std||"asia");
  const[group,setGroup]=useState(init.group||"adult");
  const[active,setActive]=useState(!!init.active);
  useEffect(()=>{ calcWrite({kg,unit,cm,ft,inch,age,std,group,active}); },[kg,unit,cm,ft,inch,age,std,group,active]);
  const w=parseFloat(kg), hcm=unit==="cm"?parseFloat(cm):((parseFloat(ft)||0)*30.48+(parseFloat(inch)||0)*2.54);
  const b=bmiCalc(w,hcm>0?hcm:NaN), yrs=parseFloat(age), child=yrs>0&&yrs<18;
  const cat=b&&!child?bmiCategory(b,std):null, S=BMI_STD[std];
  const hm=hcm/100, range=hcm>0?[S.healthy[0]*hm*hm,S.healthy[1]*hm*hm]:null;
  const pr=proteinCalc(w,group,active);
  const card={background:"var(--card)",border:"1px solid var(--line)",borderRadius:16,padding:18,minWidth:0};
  const lab={fontSize:12,fontWeight:800,letterSpacing:".08em",textTransform:"uppercase",color:"var(--muted)"};
  const inp={width:"100%",padding:"10px 12px",borderRadius:10,border:"1.5px solid var(--line)",background:"var(--bg2,var(--card))",color:"var(--text)",fontSize:16,fontWeight:700,boxSizing:"border-box"};
  const fl={display:"flex",flexDirection:"column",gap:5,fontSize:13,fontWeight:700,color:"var(--muted)",minWidth:0};
  const seg=(val,set,opts,tid)=><div role="group" style={{display:"inline-flex",gap:3,padding:3,borderRadius:11,background:"var(--bg2,var(--card))",border:"1px solid var(--line)",flexWrap:"wrap"}}>
    {opts.map(([k,l])=><button key={String(k)} data-testid={tid+"-"+k} aria-pressed={val===k} onClick={()=>set(k)} style={{border:"none",borderRadius:8,padding:"6px 11px",fontWeight:700,fontSize:12,cursor:"pointer",background:val===k?"var(--accent)":"transparent",color:val===k?"var(--on-accent,#fff)":"var(--text)"}}>{l}</button>)}</div>;
  // BMI scale bar 15..35
  const lo=15, hi=35, pos=b?Math.max(0,Math.min(100,(b-lo)/(hi-lo)*100)):null;
  let prev=lo; const segs=S.cuts.map(([c,l,col])=>{ const e=Math.min(c,hi), s={l,col,from:prev,to:e}; prev=e; return s; });
  return <div className="ff-in" data-testid="calc">
    <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,340px),1fr))",gap:14}}>
      <section style={card} data-testid="bmi">
        <div style={lab}>⚖️ Body Mass Index (BMI)</div>
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginTop:12}}>
          <label style={fl}>Weight (kg)<input data-testid="bmi-kg" style={inp} type="number" inputMode="decimal" min="1" step="0.1" value={kg} onChange={e=>setKg(e.target.value)} placeholder="e.g. 70"/></label>
          <label style={fl}>Age (optional)<input data-testid="bmi-age" style={inp} type="number" inputMode="numeric" min="2" max="120" value={age} onChange={e=>setAge(e.target.value)} placeholder="years"/></label>
        </div>
        <div style={{display:"flex",alignItems:"center",gap:10,marginTop:12,flexWrap:"wrap"}}><span style={{fontSize:13,fontWeight:700,color:"var(--muted)"}}>Height in</span>{seg(unit,setUnit,[["cm","cm"],["ft","ft + in"]],"bmi-unit")}</div>
        {unit==="cm"?<label style={{...fl,marginTop:8}}>Height (cm)<input data-testid="bmi-cm" style={inp} type="number" inputMode="decimal" min="30" step="0.1" value={cm} onChange={e=>setCm(e.target.value)} placeholder="e.g. 170"/></label>
          :<div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginTop:8}}>
            <label style={fl}>Feet<input data-testid="bmi-ft" style={inp} type="number" inputMode="numeric" min="1" max="8" value={ft} onChange={e=>setFt(e.target.value)} placeholder="5"/></label>
            <label style={fl}>Inches<input data-testid="bmi-in" style={inp} type="number" inputMode="decimal" min="0" max="11.9" step="0.5" value={inch} onChange={e=>setInch(e.target.value)} placeholder="7"/></label></div>}
        <div style={{display:"flex",alignItems:"center",gap:10,marginTop:12,flexWrap:"wrap"}}><span style={{fontSize:13,fontWeight:700,color:"var(--muted)"}}>Ranges</span>{seg(std,setStd,[["asia","Asian (India)"],["who","WHO standard"]],"bmi-std")}</div>
        <div style={{marginTop:16,padding:14,borderRadius:14,background:"var(--bg2,var(--card))",border:"1px solid var(--line)"}}>
          {b?<>
            <div style={{display:"flex",alignItems:"baseline",gap:10,flexWrap:"wrap"}}>
              <span data-testid="bmi-val" style={{fontSize:40,fontWeight:900,fontVariantNumeric:"tabular-nums",color:"var(--text)"}}>{b.toFixed(1)}</span>
              {cat&&<span data-testid="bmi-cat" style={{fontWeight:800,fontSize:16,color:"#fff",background:cat.color,borderRadius:999,padding:"4px 12px"}}>{cat.label}</span>}
            </div>
            {!child&&<div style={{position:"relative",marginTop:12}}>
              <div style={{display:"flex",height:12,borderRadius:999,overflow:"hidden"}}>{segs.map(s=><div key={s.l} title={s.l} style={{flex:s.to-s.from,background:s.col,opacity:.85}}/>)}</div>
              <div aria-hidden="true" style={{position:"absolute",top:-5,left:`calc(${pos}% - 2px)`,width:4,height:22,borderRadius:2,background:"var(--text)"}}/>
              <div style={{display:"flex",justifyContent:"space-between",fontSize:11,color:"var(--muted)",marginTop:4,fontVariantNumeric:"tabular-nums"}}><span>15</span>{S.cuts.slice(0,3).map(c=><span key={c[0]}>{c[0]}</span>)}<span>35</span></div>
            </div>}
            {child?<div data-testid="bmi-child" style={{fontSize:13,marginTop:8,color:"var(--text)"}}>Under 18, adult BMI ranges don't apply. Children's BMI is judged against growth charts for their age and sex (BMI-for-age), so check with a doctor rather than reading a label here.</div>
              :range&&<div data-testid="bmi-range" style={{fontSize:13,marginTop:10,color:"var(--text)"}}>Healthy weight for this height ({S.name}): <b>{range[0].toFixed(1)}–{range[1].toFixed(1)} kg</b></div>}
          </>:<div style={{fontSize:13,color:"var(--muted)"}}>Enter weight and height to see BMI.</div>}
        </div>
        <div style={{fontSize:12,color:"var(--muted)",marginTop:10,lineHeight:1.45}}>BMI is a rough screening number. It doesn't tell muscle from fat, so very muscular people can read high. Asian (India) ranges are lower because health risks start at a lower BMI; a <a href="https://pubmed.ncbi.nlm.nih.gov/39814628/" target="_blank" rel="noopener noreferrer" style={{color:"var(--accent-ink)"}}>2025 revision</a> also looks at waist size and health checks. Source: <a href={S.src[1]} target="_blank" rel="noopener noreferrer" style={{color:"var(--accent-ink)"}}>{S.src[0]}</a>.</div>
      </section>
      <section style={card} data-testid="protein">
        <div style={lab}>🥚 Daily protein</div>
        <label style={{...fl,marginTop:12}}>Weight (kg)<input data-testid="pr-kg" style={inp} type="number" inputMode="decimal" min="1" step="0.1" value={kg} onChange={e=>setKg(e.target.value)} placeholder="e.g. 70"/></label>
        <div style={{display:"flex",alignItems:"center",gap:10,marginTop:12,flexWrap:"wrap"}}><span style={{fontSize:13,fontWeight:700,color:"var(--muted)"}}>Who</span>{seg(group,setGroup,Object.entries(PROTEIN).map(([k,v])=>[k,v.label]),"pr-group")}</div>
        {group==="adult"&&<div style={{display:"flex",alignItems:"center",gap:10,marginTop:10,flexWrap:"wrap"}}><span style={{fontSize:13,fontWeight:700,color:"var(--muted)"}}>Activity</span>{seg(active,setActive,[[false,"Everyday"],[true,"Trains regularly"]],"pr-active")}</div>}
        <div style={{marginTop:16,padding:14,borderRadius:14,background:"var(--bg2,var(--card))",border:"1px solid var(--line)"}}>
          {pr?<>
            <div data-testid="pr-val" style={{fontSize:40,fontWeight:900,fontVariantNumeric:"tabular-nums",color:"var(--text)"}}>{pr.lo===pr.hi?Math.round(pr.lo):`${Math.round(pr.lo)}–${Math.round(pr.hi)}`} <span style={{fontSize:18,fontWeight:800}}>g a day</span></div>
            <div style={{fontSize:13,color:"var(--muted)"}}>{pr.rate} g per kg of body weight · about {pr.lo===pr.hi?Math.round(pr.lo/3):`${Math.round(pr.lo/3)}–${Math.round(pr.hi/3)}`} g per meal over 3 meals</div>
            <div style={{fontSize:12,color:"var(--muted)",marginTop:10,fontWeight:700}}>Roughly how much protein is in:</div>
            <div style={{display:"flex",flexWrap:"wrap",gap:6,marginTop:6}}>{[["🥚","1 egg","6 g"],["🥛","1 glass milk (250 ml)","8 g"],["🍲","1 katori cooked dal","7 g"],["🧀","100 g paneer","18 g"],["🥜","2 tbsp peanuts","7 g"]].map(([e,n,v])=><span key={n} style={{fontSize:12,border:"1px solid var(--line)",borderRadius:999,padding:"4px 10px"}}>{e} {n} ≈ <b>{v}</b></span>)}</div>
          </>:<div style={{fontSize:13,color:"var(--muted)"}}>Enter weight to see the daily amount.</div>}
        </div>
        <div style={{fontSize:12,color:"var(--muted)",marginTop:10,lineHeight:1.45}}>
          0.8 g/kg is the standard adult recommendation (ICMR-NIN uses 0.83 g/kg for Indian adults). Children need a little more per kg while growing. People who train hard regularly are often advised 1.4–2.0 g/kg. Food values are approximate. Sources: <a href="https://www.nin.res.in/rdabook/brief_note.pdf" target="_blank" rel="noopener noreferrer" style={{color:"var(--accent-ink)"}}>ICMR-NIN</a> · <a href="https://pmc.ncbi.nlm.nih.gov/articles/PMC8147948/" target="_blank" rel="noopener noreferrer" style={{color:"var(--accent-ink)"}}>Protein needs in children</a> · <a href="https://pubmed.ncbi.nlm.nih.gov/17908291/" target="_blank" rel="noopener noreferrer" style={{color:"var(--accent-ink)"}}>ISSN position stand</a>.</div>
      </section>
    </div>
    <div style={{fontSize:12,color:"var(--muted)",marginTop:12}}>These numbers stay on this device and aren't saved to the family data. General guidance only, not medical advice.</div>
  </div>;
}

// ── Catch-up Planner (replaces the What-If Simulator). Power Points only, text only. Read-only. ──
function cuPlan(chaser,target,logs,opts){
  const today=todayStr(), yest=_addDaysStr(today,-1);
  const C=computePowerPoints(chaser,logs), T=computePowerPoints(target,logs);
  const gap=Math.round(T.total-C.total); // + = chaser behind
  const firstOf=x=>Object.keys(x.dailyEarned||{}).sort()[0]||today;
  let from=_addDaysStr(today,-28); const later=[firstOf(C),firstOf(T)].sort().pop(); if(later>from) from=later;
  const paceDays=Math.max(0,_daysBetweenStr(from,yest)+1);
  const paceC=paceDays>0?_ppPaceBetween(C,from,yest)/paceDays:0, paceT=paceDays>0?_ppPaceBetween(T,from,yest)/paceDays:0;
  const m=getStreakMultiplier(memberStreakCount(chaser,logs));
  const r100=x=>Math.round(x/100)*100;
  // what each extra action is worth today, from the app's own scoring rules
  const acts=(chaser.activities||[]).map(a=>({id:a.id,name:a.name,unit:a.unit,
    session:r100(200*(a.ppMultiplier??1)*m), pb:r100(100*(a.ppMultiplier??1)*m), perUnit:(a.distanceBonusRate?r100((a.distanceBonusRate||0)*m):0)}));
  const egg=chaser.eggMeter?1000:0;
  const act=acts.find(a=>a.id===opts.actId)||acts.slice().sort((x,y)=>y.session-x.session)[0]||null;
  const extra=(act?act.session*opts.sessions+act.pb*opts.pbs/7:0)+egg*opts.eggs;
  const simC=paceC+extra;
  const closeNow=paceC-paceT, closeSim=simC-paceT;
  const daysAt=close=>gap>0&&close>0?Math.ceil(gap/close):null;
  const needed=n=>gap>0?Math.max(0,Math.ceil(paceT+gap/n-paceC)):0;
  // concrete ideas only when they're humanly doable (up to 5 extra sessions and 6 eggs a day)
  const deadlines=[30,90,180,365].map(n=>{ const need=needed(n); const ideas=[]; let realistic=true;
    if(need>0){
      const ses=act&&act.session>0?Math.ceil(need/act.session):Infinity, eg=egg?Math.ceil(need/egg):Infinity;
      if(ses<=5) ideas.push(`${ses} extra ${act.name} session${ses===1?"":"s"} a day`);
      if(eg<=6) ideas.push(`${eg} egg${eg===1?"":"s"} a day`);
      if(act&&act.session>0&&egg&&ses>1){ for(let k=1;k<=5;k++){ const rest=need-k*act.session; if(rest<=0) break; const e2=Math.ceil(rest/egg); if(e2<=6){ ideas.push(`${k} extra session${k===1?"":"s"} + ${e2} egg${e2===1?"":"s"} a day`); break; } } }
      realistic=ideas.length>0;
    }
    return {n,need,ideas,realistic}; });
  const ms=[0.25,0.5,0.75].map(f=>{ const d=closeSim>0&&gap>0?Math.ceil(gap*f/closeSim):null; return {f,days:d,date:d?_addDaysStr(today,d):null}; });
  // history: gap between the two, day by day, from when both were tracking
  const dates=[...new Set([...Object.keys(C.dailyEarned||{}),...Object.keys(T.dailyEarned||{})])].sort();
  let cc=100,tt=100,closest=null,biggestCut=null,changes=0,prevSign=0,prevDiff=null;
  for(const d of dates){ cc+=(C.dailyEarned[d]||0); tt+=(T.dailyEarned[d]||0); if(d<later) { prevDiff=tt-cc; continue; }
    const diff=tt-cc, sign=Math.sign(diff);
    if(diff>0&&(!closest||diff<closest.v)) closest={v:Math.round(diff),d};
    if(prevDiff!=null){ const cut=prevDiff-diff; if(cut>0&&(!biggestCut||cut>biggestCut.v)) biggestCut={v:Math.round(cut),d}; }
    if(sign&&prevSign&&sign!==prevSign) changes++; if(sign) prevSign=sign; prevDiff=diff; }
  return {gap,paceDays,paceC,paceT,simC,extra,closeNow,closeSim,dAt:daysAt(closeNow),dSim:daysAt(closeSim),deadlines,ms,acts,act,egg,m,
    history:{closest,biggestCut,changes},totals:{c:C.total,t:T.total}};
}
const _cuN=n=>Math.round(n||0).toLocaleString("en-US");
const _cuDate=ds=>new Date(ds+"T12:00:00").toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"});
const _cuWhen=d=>d==null?null:d>730?"more than 2 years":d<14?`~${d} day${d===1?"":"s"}`:d<120?`~${Math.ceil(d/7)} weeks`:`~${Math.round(d/30)} months`;
// ── Catch-up Simulator: what it takes for whoever is behind. Power Points only. Read-only. ──
// Model: the chaser's real pace (last 28 days) plus the modelled difference between a plan and their current
// routine, both scored with the app's rules (tiers, extra sessions, PBs, streak multiplier, mystery days, eggs),
// plus gem trade value when they trade new gems monthly. The target keeps their real pace × a scenario factor.
const CU_MYST = 8/7; // one mystery (2×) day a week, on average
function cuRoutine(member, logs, res){
  const today=todayStr(), acts=member.activities||[], eg=getEggLogs(logs,member.id);
  let done=0, above=0, extra=0, active=0, eggs=0, pbs=0;
  for(let i=28;i>=1;i--){
    const d=_addDaysStr(today,-i); let any=false;
    for(const a of acts){
      const l=getActivityLogs(logs,member.id,a.id)[d];
      if(l&&l.status!=="skipped"&&l.status!=="shielded"&&l.value>0){
        any=true; done++;
        if(l.value>(l.target??a.target)) above++;
        if(l.sessions&&l.sessions.length>1) extra+=l.sessions.length-1;
      }
    }
    if(any) active++;
    eggs+=eg[d]||0;
    pbs+=((res.dailyTags||{})[d]||[]).filter(t=>t==="pb").length;
  }
  const r1=x=>Math.round(x*10)/10;
  return {acts:active?r1(done/active):0, aboveShare:done?Math.round(above/done*100)/100:0, sessions:active?r1(extra/active):0,
    pbs:r1(pbs/4), eggs:r1(eggs/28), misses:r1((28-active)/28*30), trade:false};
}
function cuGemDaily(p){
  const tot=p.acts+p.sessions; let v=(tot>=3?1:tot>=2?0.35:0)*GEM_TRADE_PP.emerald;
  v+=GEM_TRADE_PP.gold/7*Math.max(0,1-p.misses*7/30);
  if(p.misses<=0) v+=GEM_TRADE_PP.platinum/30+GEM_TRADE_PP.diamond/30;
  v+=GEM_TRADE_PP.sapphire/7*Math.pow(p.aboveShare,7);
  v+=(GEM_TRADE_PP.silver+0.15*GEM_TRADE_PP.ruby)*p.pbs/7;
  return v;
}
function cuSim(member, p, days, startStreak){
  const acts=member.activities||[], avgM=acts.length?acts.reduce((s,a)=>s+(a.ppMultiplier??1),0)/acts.length:1;
  const stack=!!member.stackPoints, out=new Float64Array(days);
  const every=p.misses>0?30/p.misses:Infinity; let acc=0, streak=startStreak;
  const tier=100+100*p.aboveShare, nActs=stack?p.acts:Math.min(1,p.acts);
  const dayBase=(nActs*tier + Math.min(p.pbs/7,Math.max(nActs,0))*(300-tier) + p.sessions*tier)*avgM;
  const gem=p.trade?cuGemDaily(p):0;
  for(let i=0;i<days;i++){
    acc+=1; let miss=false; if(acc>=every){ miss=true; acc-=every; }
    if(miss||p.acts<=0){ out[i]=(streak>=7?-100:0)+p.eggs*EGG_PP*CU_MYST+gem*0; streak=0; continue; }
    streak++;
    out[i]=dayBase*getStreakMultiplier(streak)*CU_MYST + p.eggs*EGG_PP*CU_MYST + gem;
  }
  return out;
}
// What the member could cash in today: gems and achievement badges still held, at the trade rates
function cuHeldValue(member, logs, members){
  let g=0; try{ const h=computeGemHeld(member,logs); for(const [id,n] of Object.entries(h)) g+=(GEM_TRADE_PP[id]||0)*n; }catch{}
  let b=0; try{
    const acts=member.activities||[], fs=computeFamStats(members,logs);
    const ov=(member.alternating&&acts.length>1)?computeMemberLevelStats(member,logs):{};
    const earned=new Set(acts.flatMap(a=>earnedBadges(getActivityLogs(logs,member.id,a.id),a.target,a.unit,{...fs,...ov})));
    const traded=tradedBadgeIds(logs,member.id);
    for(const x of getMemberBadges(member)) if(earned.has(x.id)&&!traded.has(x.id)) b+=BADGE_TRADE_PP[x.tier]||0;
  }catch{}
  return {gems:g,badges:b,total:g+b};
}
const CU_TFACT=[[1,"Keeps pace"],[0.85,"Eases off 15%"],[0.7,"Slows 30%"],[1.15,"Pushes 15% harder"]];
const CU_DEADLINES=[[30,"1 month"],[90,"3 months"],[180,"6 months"],[365,"1 year"]];

function CatchUpPlanner({members,logs}){
  const ms=members.filter(m=>(m.activities||[]).length);
  const saved=(()=>{ try{ return JSON.parse(localStorage.getItem("ff_cu")||"{}")||{}; }catch{ return {}; } })();
  const[open,setOpen]=useState(!!saved.open);
  const tot=id=>{ try{ return computePowerPoints(ms.find(m=>m.id===id),logs).total; }catch{ return 0; } };
  const[cid,setCid]=useState(saved.c||null), [tid,setTid]=useState(saved.t||null);
  const[margin,setMargin]=useState(saved.margin||5000);
  const[goal,setGoal]=useState(saved.goal||"auto");      // auto | pact | level | half
  const[dl,setDl]=useState(saved.dl||90);                 // deadline days
  const[tf,setTf]=useState(1), [tLump,setTLump]=useState(false), [cLump,setCLump]=useState(false);
  const[plan,setPlan]=useState(null), [planFor,setPlanFor]=useState(null);
  const valid=id=>ms.some(m=>m.id===id);
  let C=valid(cid)?cid:null, T=valid(tid)&&tid!==C?tid:null;
  if(!C||!T){ const s=ms.map(m=>({id:m.id,t:tot(m.id)})).sort((a,b)=>a.t-b.t); if(!C) C=[s[0]&&s[0].id,s[1]&&s[1].id].find(x=>x&&x!==T); if(!T||T===C) T=[...s].reverse().map(x=>x.id).find(x=>x!==C); }
  useEffect(()=>{ try{ localStorage.setItem("ff_cu",JSON.stringify({open,c:C,t:T,margin,goal,dl})); }catch{} },[open,C,T,margin,goal,dl]);
  const chaser=ms.find(m=>m.id===C), target=ms.find(m=>m.id===T);
  const {son,dad}=agreeParties(members);
  const pact=!!(son&&dad&&chaser&&target&&chaser.id===dad.id&&target.id===son.id);
  const base=useMemo(()=>{
    if(!open||!chaser||!target) return null;
    const cu=cuPlan(chaser,target,logs,{sessions:0,eggs:0,pbs:0,actId:null});
    const res=computePowerPoints(chaser,logs);
    const routine=cuRoutine(chaser,logs,res);
    return {cu, routine, streak:memberStreakCount(chaser,logs), held:{c:cuHeldValue(chaser,logs,members), t:cuHeldValue(target,logs,members)}, nActs:(chaser.activities||[]).length};
  },[open,chaser,target,logs,members]);
  // plan starts as the chaser's current routine; reset when the chaser changes
  useEffect(()=>{ if(base&&planFor!==C){ setPlan({...base.routine}); setPlanFor(C); } },[base,C]);
  const H=730;
  const sim=useMemo(()=>{
    if(!base||!plan) return null;
    const {cu,routine,streak,held}=base;
    const cur=cuSim(chaser,routine,H,streak);
    const effGoal=goal==="auto"?(pact?"pact":"level"):goal;
    const goalGap=effGoal==="pact"?margin:effGoal==="half"?Math.max(0,cu.gap/2):0;
    const lC=cLump?held.c.total:0, lT=tLump?held.t.total:0;
    const paceT=cu.paceT*tf;
    const project=p=>{ const s=cuSim(chaser,p,H,streak); const C0=cu.totals.c+lC, T0=cu.totals.t+lT; const c=new Float64Array(H), t=new Float64Array(H); let a=C0,b=T0;
      for(let i=0;i<H;i++){ a+=cu.paceC+s[i]-cur[i]; b+=paceT; c[i]=a; t[i]=b; } return {c,t,avg:cu.paceC+(s.reduce((x,y)=>x+y,0)-cur.reduce((x,y)=>x+y,0))/H}; };
    const hit=(pr,gg)=>{ for(let i=0;i<H;i++) if(pr.c[i]>=pr.t[i]-gg) return i+1; return null; };
    const startGap=cu.totals.t+lT-(cu.totals.c+lC);
    const now=project(routine), mine=project(plan);
    const dNow=startGap<=goalGap?0:hit(now,goalGap), dPlan=startGap<=goalGap?0:hit(mine,goalGap);
    // presets
    const all=base.nActs, cap=(x,lo)=>Math.max(lo,x), E=chaser.eggMeter?1:0;
    const presets=[
      {id:"steady",icon:"🟢",label:"Steady",desc:E?"Your routine + 1 egg a day":"Your routine + 1 extra session a day",p:E?{...routine,eggs:routine.eggs+1}:{...routine,sessions:routine.sessions+1}},
      {id:"push",icon:"🟠",label:"Push",desc:"Every activity, beat target, 3 extra sessions, no misses, +1 egg",p:{...routine,acts:all,aboveShare:1,sessions:cap(routine.sessions,3),misses:0,eggs:routine.eggs+E}},
      {id:"beast",icon:"🔴",label:"Beast",desc:"Push + 4 PBs a week, +2 eggs, trade new gems monthly",p:{...routine,acts:all,aboveShare:1,sessions:cap(routine.sessions,3),misses:0,eggs:routine.eggs+2*E,pbs:cap(routine.pbs,4),trade:true}},
    ].map(x=>{ const pr=project(x.p); return {...x,days:startGap<=goalGap?0:hit(pr,goalGap),avg:pr.avg}; });
    // ranked single changes
    const singles=[
      ["egg1","🥚 1 more egg a day",{eggs:routine.eggs+1}],
      ["egg2","🥚🥚 2 more eggs a day",{eggs:routine.eggs+2}],
      ["sess","➕ 1 extra session a day",{sessions:routine.sessions+1}],
      ["emer","🟢 3+ sessions daily, trade the Emeralds",{sessions:Math.max(routine.sessions,3-Math.min(routine.acts,3)),trade:true}],
      ["beat","🎯 Beat target every time",{aboveShare:1}],
      ["all","✅ Do every activity, every day",{acts:all,misses:0}],
      ["miss","🔥 Never miss a day",{misses:0}],
      ["pb","🏅 1 more PB a week",{pbs:routine.pbs+1}],
      ["gems","💱 Trade new gems monthly",{trade:true}],
    ].filter(([id])=>!(id==="emer"&&routine.acts+routine.sessions>=3)).map(([id,label,ch])=>{ const p={...routine,...ch}; const pr=project(p); const d=startGap<=goalGap?0:hit(pr,goalGap);
      return {id,label,gain:pr.avg-now.avg,days:d,saved:dNow&&d?dNow-d:null}; })
      .filter(x=>x.gain>1&&(E||!x.id.startsWith("egg"))).sort((a,b)=>b.gain-a.gain);
    return {now,mine,dNow,dPlan,goalGap,effGoal,startGap,presets,singles,paceT,lC,lT};
  },[base,plan,goal,margin,dl,tf,tLump,cLump,pact]);
  // the deadline recipe searches thousands of plans, so it only reruns when the goal or scenario changes
  const recipe=useMemo(()=>{
    if(!base) return null;
    const {cu,routine,streak,held}=base;
    const effGoal=goal==="auto"?(pact?"pact":"level"):goal;
    const goalGap=effGoal==="pact"?margin:effGoal==="half"?Math.max(0,cu.gap/2):0;
    const lC=cLump?held.c.total:0, lT=tLump?held.t.total:0, paceT=cu.paceT*tf;
    const startGap=cu.totals.t+lT-(cu.totals.c+lC);
    const all=base.nActs, E=chaser.eggMeter?1:0;
    const cur=cuSim(chaser,routine,H,streak);
    // recipe for the deadline: cheapest combination of changes that gets there
    let recipe=null;
    if(startGap>goalGap){
      const D=Math.min(dl,H); const curSum=cur.slice(0,D).reduce((x,y)=>x+y,0);
      const need=(startGap-goalGap)+paceT*D-cu.paceC*D; // extra PP needed over D days beyond current routine
      let best=null;
      const opts=(cur,arr)=>[...new Set(arr.map(v=>Math.round(v*10)/10))];
      for(const ab of opts(0,[routine.aboveShare,1])) for(const ac of opts(0,[routine.acts,all])) for(const ms2 of opts(0,[routine.misses,0]))
      for(let s=0;s<=6;s++) for(let e=0;e<=3*E;e++) for(let pb=0;pb<=5;pb++) for(const tr of [false,true]){
        const p={acts:ac,aboveShare:ab,sessions:routine.sessions+s,eggs:routine.eggs+e,pbs:routine.pbs+pb,misses:ms2,trade:tr};
        const ss=cuSim(chaser,p,D,streak); let sum=0; for(let i=0;i<D;i++) sum+=ss[i];
        const extra=sum-curSum; if(extra<need) continue;
        const effort=(ab!==routine.aboveShare?2:0)+(ac!==routine.acts?Math.max(0.5,ac-routine.acts):0)+(ms2!==routine.misses?1.5:0)+s*1.5+(e<=1?e:1+(e-1)*2.5)+pb*1.2+(tr?0.4:0);
        if(!best||effort<best.effort-1e-9||(Math.abs(effort-best.effort)<1e-9&&extra>best.extra)) best={p,effort,extra,s,e,pb};
      }
      recipe={D,needDay:Math.max(0,need/D),best};
    }
    return recipe;
  },[base,goal,margin,dl,tf,tLump,cLump,pact]);
  const box={background:"var(--bg2,var(--card))",border:"1px solid var(--line)",borderRadius:12,padding:"12px 14px"};
  const head={fontSize:11,fontWeight:800,letterSpacing:".06em",color:"var(--muted)",margin:"16px 0 6px"};
  const row={display:"flex",justifyContent:"space-between",gap:10,padding:"5px 0",fontSize:13,borderBottom:"1px solid var(--line)"};
  const sel={width:"100%",padding:"8px 10px",borderRadius:8,border:"1.5px solid var(--line)",fontSize:14,fontWeight:700,background:"var(--card)",color:"var(--text)"};
  const chip=(on)=>({border:"1px solid var(--line)",borderRadius:999,padding:"5px 11px",fontSize:12,fontWeight:700,cursor:"pointer",background:on?"var(--accent)":"var(--card)",color:on?"var(--on-accent,#fff)":"var(--text)"});
  const good="#16A34A", bad="#DC2626";
  const fmt1=x=>Number.isInteger(x)?String(x):x.toFixed(1);
  const when=d=>d===0?"already there":d?`${_cuWhen(d)} (around ${_cuDate(_addDaysStr(todayStr(),d))})`:"not within 2 years";
  const goalWord=g=>g==="pact"?`get within ${_cuN(margin)} PP (the Pact line)`:g==="half"?"close half the gap":"draw level";
  const setP=(k,v)=>setPlan(p=>({...p,[k]:v}));
  const stepper=(label,k,max,tidx,hint)=>{ const v=plan[k];
    return <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"6px 0",borderBottom:"1px solid var(--line)"}}>
      <span style={{fontSize:13,fontWeight:600,minWidth:0}}>{label}{hint&&<span style={{display:"block",fontSize:11,color:"var(--muted)",fontWeight:500}}>{hint}</span>}</span>
      <span style={{display:"flex",alignItems:"center",gap:6}}>
        <button aria-label={"Less "+label} data-testid={tidx+"-minus"} onClick={()=>setP(k,Math.max(0,Math.round((v-1)*10)/10))} style={{width:30,height:30,borderRadius:8,border:"1px solid var(--line)",background:"var(--card)",color:"var(--text)",fontWeight:800,cursor:"pointer"}}>−</button>
        <b data-testid={tidx} style={{minWidth:34,textAlign:"center",fontVariantNumeric:"tabular-nums"}}>{fmt1(v)}</b>
        <button aria-label={"More "+label} data-testid={tidx+"-plus"} onClick={()=>setP(k,Math.min(max,Math.round((v+1)*10)/10))} style={{width:30,height:30,borderRadius:8,border:"1px solid var(--line)",background:"var(--card)",color:"var(--text)",fontWeight:800,cursor:"pointer"}}>+</button>
      </span></div>; };
  const Chart=({s})=>{
    const W=640, Hh=170, P=8;
    const end=Math.min(H, Math.max(60, Math.ceil(((s.dPlan||s.dNow||365))*1.25)));
    const series=[s.mine.c,s.now.c,s.mine.t];
    let lo=Infinity,hi=-Infinity; for(const a of series) for(let i=0;i<end;i++){ lo=Math.min(lo,a[i]); hi=Math.max(hi,a[i]); }
    const pad=(hi-lo)*0.08||1; lo-=pad; hi+=pad;
    const x=i=>P+(W-2*P)*i/(end-1), y=v=>Hh-P-(Hh-2*P)*(v-lo)/(hi-lo);
    const path=(a,off=0)=>{ let d=""; const st=Math.max(1,Math.floor(end/160)); for(let i=0;i<end;i+=st) d+=(d?"L":"M")+x(i).toFixed(1)+" "+y(a[i]-off).toFixed(1); return d; };
    const cross=s.dPlan&&s.dPlan<=end?s.dPlan-1:null;
    const months=[]; for(let i=30;i<end;i+=Math.max(30,Math.round(end/6/30)*30)) months.push(i);
    return <svg data-testid="cu-chart" viewBox={`0 0 ${W} ${Hh+18}`} style={{width:"100%",height:"auto",display:"block"}} role="img" aria-label="Projected Power Points">
      {months.map(i=><g key={i}><line x1={x(i)} x2={x(i)} y1={P} y2={Hh-P} stroke="var(--line)" strokeDasharray="2 4"/><text x={x(i)} y={Hh+12} fontSize="10" fill="var(--muted)" textAnchor="middle">{new Date(_addDaysStr(todayStr(),i)+"T12:00:00").toLocaleDateString("en-GB",{month:"short"})}</text></g>)}
      {s.goalGap>0&&<path d={path(s.mine.t,s.goalGap)} fill="none" stroke="#F59E0B" strokeWidth="1.5" strokeDasharray="6 4"/>}
      <path d={path(s.mine.t)} fill="none" stroke="#7C3AED" strokeWidth="2.5"/>
      <path d={path(s.now.c)} fill="none" stroke="var(--muted)" strokeWidth="2" strokeDasharray="4 4"/>
      <path d={path(s.mine.c)} fill="none" stroke="#16A34A" strokeWidth="3"/>
      {cross!=null&&<g><circle cx={x(cross)} cy={y(s.mine.c[cross])} r="6" fill="#16A34A" stroke="#fff" strokeWidth="2"/></g>}
    </svg>;
  };
  return <div data-testid="catchup" style={{background:"var(--card)",border:"1.5px solid var(--line)",borderRadius:16,overflow:"hidden"}}>
    <button onClick={()=>setOpen(o=>!o)} aria-expanded={open} data-testid="cu-toggle" style={{width:"100%",padding:"14px 20px",display:"flex",alignItems:"center",justifyContent:"space-between",background:"none",border:"none",cursor:"pointer",textAlign:"left",color:"var(--text)"}}>
      <span><span style={{fontSize:11,fontWeight:800,color:"var(--muted)",letterSpacing:".06em",display:"block"}}>🎯 CATCH-UP SIMULATOR</span>
        <span style={{fontSize:13,fontWeight:600}}>What it takes for whoever is behind: set a goal, try a plan, see when you get there</span></span>
      <span style={{color:"var(--muted)"}}>{open?"▾":"▸"}</span>
    </button>
    {open&&<div style={{padding:"0 20px 20px",borderTop:"1px solid var(--line)"}}>
      {ms.length<2?<div style={{fontSize:13,color:"var(--muted)",paddingTop:14}}>Needs at least two people with activities.</div>:<>
      <div style={{display:"grid",gridTemplateColumns:"1fr auto 1fr",gap:8,alignItems:"end",marginTop:14}}>
        <label style={{fontSize:11,fontWeight:800,color:"var(--muted)"}}>WHO IS CHASING<select data-testid="cu-chaser" value={C||""} onChange={e=>{ const v=e.target.value; if(v===T) setTid(C); setCid(v); }} style={{...sel,marginTop:4}}>{ms.map(m=><option key={m.id} value={m.id}>{m.emoji||""} {m.name}</option>)}</select></label>
        <button data-testid="cu-swap" aria-label="Swap" title="Swap" onClick={()=>{ setCid(T); setTid(C); }} style={{height:38,padding:"0 10px",borderRadius:8,border:"1px solid var(--line)",background:"var(--card)",color:"var(--text)",cursor:"pointer",fontWeight:800}}>⇄</button>
        <label style={{fontSize:11,fontWeight:800,color:"var(--muted)"}}>CHASING<select data-testid="cu-target" value={T||""} onChange={e=>{ const v=e.target.value; if(v===C) setCid(T); setTid(v); }} style={{...sel,marginTop:4}}>{ms.map(m=><option key={m.id} value={m.id}>{m.emoji||""} {m.name}</option>)}</select></label>
      </div>
      {base&&plan&&sim&&(()=>{ const cu=base.cu, ch=chaser.name, tg=target.name;
        return <>
        <div data-testid="cu-status" style={{...box,marginTop:14,fontSize:15,fontWeight:800}}>
          {cu.gap>0?<>{ch} is <span style={{color:pact?good:"var(--text)"}}>{_cuN(cu.gap)} PP</span> behind {tg}.</>
            :cu.gap<0?<>{ch} is <span style={{color:pact?bad:good}}>{_cuN(-cu.gap)} PP ahead</span> of {tg}.</>:<>{ch} and {tg} are level.</>}
          <div style={{fontSize:12,fontWeight:600,color:"var(--muted)",marginTop:4}}>{ch} {_cuN(cu.totals.c)} PP · {tg} {_cuN(cu.totals.t)} PP · paces (last {cu.paceDays} days): {ch} {_cuN(cu.paceC)}/day, {tg} {_cuN(cu.paceT)}/day</div>
        </div>
        {pact&&<div data-testid="cu-pact" style={{...box,marginTop:10,borderColor:cu.gap<=0?bad:cu.gap<margin?"#F59E0B":good}}>
          <div style={{fontWeight:800,fontSize:14}}>📜 Pact watch</div>
          {cu.gap<=0?<div style={{fontSize:13,marginTop:4,color:bad,fontWeight:700}}>🚨 The Power Points Pact is broken. Penalty is due!</div>:<>
            <div style={{fontSize:13,marginTop:4}}>Safe zone: <b>{_cuN(cu.gap)} PP</b> below {tg}.</div>
            {cu.closeNow>0
              ?<div data-testid="cu-pact-closing" style={{fontSize:13,marginTop:2}}>{ch} is gaining <b>{_cuN(cu.closeNow)} PP a day</b>. At current paces the Pact would break in <b>{_cuWhen(cu.dAt)}</b>.</div>
              :cu.paceT-cu.paceC>=1
                ?<div data-testid="cu-pact-headroom" style={{fontSize:13,marginTop:2}}>{ch} isn't gaining. Headroom: {ch} can earn up to <b>{_cuN(cu.paceT-cu.paceC)} PP a day more</b> than now and still never catch {tg} at his pace.</div>
                :<div data-testid="cu-pact-headroom" style={{fontSize:13,marginTop:2}}>Neither is gaining on the other right now (same pace over the last {cu.paceDays} days).</div>}
            {cu.gap<margin&&<div style={{fontSize:13,marginTop:6,fontWeight:800,color:"#B45309"}}>⚠️ Within {_cuN(margin)} PP of breaking the Pact.</div>}
            <div style={{display:"flex",gap:6,alignItems:"center",marginTop:8,flexWrap:"wrap",fontSize:12,color:"var(--muted)"}}>Pact line
              {[1000,5000,20000].map(v=><button key={v} data-testid={"cu-margin-"+v} aria-pressed={margin===v} onClick={()=>setMargin(v)} style={chip(margin===v)}>{_cuN(v)} PP below</button>)}</div>
          </>}
        </div>}
        {cu.gap>0&&<>
        {/* 1. Goal → recipe */}
        <div style={head}>1 · YOUR GOAL</div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
          {(pact?[["pact","Stay just under the Pact line"],["half","Close half the gap"],["level","Overtake (breaks the Pact)"]]:[["level","Draw level"],["half","Close half the gap"]]).map(([g,l])=>
            <button key={g} data-testid={"cu-goal-"+g} onClick={()=>setGoal(g)} style={chip(sim.effGoal===g)}>{l}</button>)}
        </div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:8,alignItems:"center",fontSize:12,color:"var(--muted)"}}>By
          {CU_DEADLINES.map(([d,l])=><button key={d} data-testid={"cu-dl-"+d} onClick={()=>setDl(d)} style={chip(dl===d)}>{l}</button>)}
          <span>({_cuDate(_addDaysStr(todayStr(),dl))})</span>
        </div>
        {recipe&&<div data-testid="cu-recipe" style={{...box,marginTop:10,fontSize:13}}>
          <div>To {goalWord(sim.effGoal)} by {_cuDate(_addDaysStr(todayStr(),recipe.D))}, {ch} needs about <b>{_cuN(recipe.needDay)} PP a day more</b> than now (if {tg} {CU_TFACT.find(x=>x[0]===tf)[1].toLowerCase()}).</div>
          {recipe.best?<>
            <div style={{fontWeight:800,marginTop:8}}>Easiest way to get there:</div>
            <ul data-testid="cu-recipe-list" style={{margin:"4px 0 0",paddingLeft:18,lineHeight:1.6}}>
              {(()=>{ const r=base.routine, p=recipe.best.p, L=[];
                if(p.acts!==r.acts) L.push(`Do all ${p.acts} activities every day (now ${fmt1(r.acts)})`);
                if(p.aboveShare!==r.aboveShare) L.push(`Beat target every time, not just hit it (now ${Math.round(r.aboveShare*100)}%)`);
                if(p.misses!==r.misses) L.push(`Never miss a day (now about ${fmt1(r.misses)} a month)`);
                if(recipe.best.s) L.push(`${recipe.best.s} extra session${recipe.best.s>1?"s":""} a day`);
                if(recipe.best.e) L.push(`${recipe.best.e} more egg${recipe.best.e>1?"s":""} a day`);
                if(recipe.best.pb) L.push(`${recipe.best.pb} more PB${recipe.best.pb>1?"s":""} a week`);
                if(p.trade) L.push("Trade new gems at the end of each month");
                if(!L.length) L.push("Nothing extra: your current routine already gets there");
                return L.map((t,i)=><li key={i}>{t}</li>); })()}
            </ul>
            <button data-testid="cu-recipe-use" onClick={()=>setPlan({...recipe.best.p})} style={{...chip(false),marginTop:8}}>Try this plan below ↓</button>
          </>:<div style={{marginTop:6,color:bad,fontWeight:700}}>Not reachable by then, even with every lever maxed. Try a later date{sim.effGoal!=="half"?" or a smaller goal":""}.</div>}
        </div>}

        {/* 2. Plan levers */}
        <div style={head}>2 · TRY A PLAN</div>
        <div style={{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(150px,1fr))",gap:8}}>
          {sim.presets.map(x=><button key={x.id} data-testid={"cu-preset-"+x.id} onClick={()=>setPlan({...x.p})} style={{...box,textAlign:"left",cursor:"pointer",color:"var(--text)"}}>
            <div style={{fontWeight:800,fontSize:14}}>{x.icon} {x.label}</div>
            <div style={{fontSize:11,color:"var(--muted)",marginTop:2,minHeight:28}}>{x.desc}</div>
            <div style={{fontSize:12,fontWeight:800,marginTop:6,color:x.days!=null?good:bad}}>{x.days===0?"Already there":x.days?_cuDate(_addDaysStr(todayStr(),x.days)):"Not within 2 years"}</div>
            <div style={{fontSize:11,color:"var(--muted)"}}>{_cuN(x.avg)} PP/day</div>
          </button>)}
        </div>
        <div style={{marginTop:8}}>
          {stepper("Activities a day","acts",base.nActs,"cu-acts",`of ${base.nActs}`)}
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"6px 0",borderBottom:"1px solid var(--line)",flexWrap:"wrap"}}>
            <span style={{fontSize:13,fontWeight:600}}>Beat target</span>
            <span style={{display:"flex",gap:6}}>{[[base.routine.aboveShare,`As now (${Math.round(base.routine.aboveShare*100)}%)`],[1,"Every time"]].map(([v,l],i)=><button key={i} data-testid={"cu-beat-"+i} onClick={()=>setP("aboveShare",v)} style={chip(plan.aboveShare===v)}>{l}</button>)}</span>
          </div>
          {stepper("Extra sessions a day","sessions",10,"cu-sess","each scores like a full session")}
          {stepper("Personal bests a week","pbs",14,"cu-pbs")}
          {chaser.eggMeter&&stepper("Eggs a day","eggs",10,"cu-eggs","1,000 PP each, 2× on mystery days")}
          {stepper("Missed days a month","misses",10,"cu-miss","a miss resets the streak multiplier")}
          <div style={{display:"flex",alignItems:"center",justifyContent:"space-between",gap:8,padding:"6px 0",borderBottom:"1px solid var(--line)"}}>
            <span style={{fontSize:13,fontWeight:600}}>Trade new gems monthly</span>
            <button data-testid="cu-trade" aria-pressed={plan.trade} onClick={()=>setP("trade",!plan.trade)} style={chip(plan.trade)}>{plan.trade?"Yes":"No"}</button>
          </div>
          <button data-testid="cu-reset" onClick={()=>setPlan({...base.routine})} style={{...chip(false),marginTop:8}}>↺ Back to my routine</button>
        </div>

        {/* 3. Target scenario + lumps */}
        <div style={head}>3 · WHAT IF {tg.toUpperCase()}…</div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>{CU_TFACT.map(([f,l])=><button key={f} data-testid={"cu-tf-"+f} onClick={()=>setTf(f)} style={chip(tf===f)}>{l}</button>)}</div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",marginTop:8}}>
          <button data-testid="cu-tlump" aria-pressed={tLump} onClick={()=>setTLump(x=>!x)} style={chip(tLump)}>{tg} cashes in gems & badges now (+{_cuN(base.held.t.total)})</button>
          <button data-testid="cu-clump" aria-pressed={cLump} onClick={()=>setCLump(x=>!x)} style={chip(cLump)}>{ch} cashes in gems & badges now (+{_cuN(base.held.c.total)})</button>
        </div>

        {/* 4. Result + chart */}
        <div data-testid="cu-result" style={{...box,marginTop:14}}>
          <div style={{fontSize:13}}>This plan: <b>{_cuN(sim.mine.avg)} PP/day</b> <span style={{color:"var(--muted)"}}>(now {_cuN(sim.now.avg)}/day · {tg} {_cuN(sim.paceT)}/day)</span></div>
          <div data-testid="cu-plan-when" style={{fontSize:15,fontWeight:800,marginTop:4,color:sim.dPlan!=null?good:bad}}>{sim.dPlan!=null?`${ch} would ${goalWord(sim.effGoal)} in ${when(sim.dPlan)}.`:`${ch} wouldn't ${goalWord(sim.effGoal)} within 2 years on this plan.`}</div>
          <div style={{fontSize:12,color:"var(--muted)",marginTop:2}}>Current routine: {when(sim.dNow)}{sim.dNow&&sim.dPlan&&sim.dNow>sim.dPlan?` · ${_cuN(sim.dNow-sim.dPlan)} days sooner`:""}</div>
          <div style={{marginTop:10}}><Chart s={sim}/></div>
          <div style={{display:"flex",gap:12,flexWrap:"wrap",fontSize:11,color:"var(--muted)",marginTop:4}}>
            <span><b style={{color:"#16A34A"}}>━</b> {ch} on this plan</span><span><b>┅</b> {ch} as now</span><span><b style={{color:"#7C3AED"}}>━</b> {tg}</span>{sim.goalGap>0&&<span><b style={{color:"#F59E0B"}}>┅</b> goal line</span>}
          </div>
        </div>

        {/* 5. Ranked wins */}
        <div style={head}>BIGGEST WINS FIRST · one change at a time</div>
        {sim.singles.map(x=><div key={x.id} data-testid="cu-win" style={row}>
          <span>{x.label}</span>
          <b style={{color:good,whiteSpace:"nowrap"}}>+{_cuN(x.gain)}/day{x.saved>0?` · ${_cuN(x.saved)} days sooner`:x.days&&!sim.dNow?` · gets there ${_cuDate(_addDaysStr(todayStr(),x.days))}`:""}</b>
        </div>)}
        </>}

        <div style={head}>CHASE HISTORY</div>
        <div style={row}><span>Closest {ch} got</span><b>{cu.history.closest?`${_cuN(cu.history.closest.v)} PP behind · ${_cuDate(cu.history.closest.d)}`:"–"}</b></div>
        <div style={row}><span>Biggest one-day cut</span><b>{cu.history.biggestCut?`${_cuN(cu.history.biggestCut.v)} PP · ${_cuDate(cu.history.biggestCut.d)}`:"–"}</b></div>
        <div style={row}><span>Times the lead changed hands</span><b>{cu.history.changes}</b></div>
        <div style={{fontSize:11,color:"var(--muted)",marginTop:8,lineHeight:1.5}}>Starts from real paces over the last 28 days. Plan changes are scored with the app's rules (tiers, extra sessions, PBs, streak multiplier, an average of one mystery day a week, eggs) and gem trade rates, so they're estimates. Your routine is read from the same 28 days.</div>
      </>; })()}
      </>}
    </div>}
  </div>;
}

export default function App(){
  const[members,setMembers]=useState(DEF_MEMBERS);
  const[logs,setLogs]=useState({});
  const[loaded,setLoaded]=useState(false);
  const[editM,setEditM]=useState(null);
  const[toasts,setToasts]=useState([]);
  const[activeTab,setActiveTab]=useState(null);
  const lastMemberTab=useRef(null); // last person viewed, so GK Facts opens on them
  const[famTab,setFamTab]=useState("overview"); // Family page: overview or GK Facts
  const[door,setDoor]=useState(false); // true = show the "Who's using this?" screen
  const doorChosen=useRef(false);      // door already decided the landing tab (incl. Family)
  const[ppPanelFor,setPpPanelFor]=useState(null);
  const[ppView,setPpView]=useState({view:"main",n:0}); // which sub-view the PP drawer opens on
  const[theme,setTheme]=useState("forest");
  const[pattern,setPattern]=useState("topo");
  const[saveStatus,setSaveStatus]=useState("saved");
  const[cloudInfo,setCloudInfo]=useState(null); // set after load: {ok,status,message,lastSync}
  const[showBackup,setShowBackup]=useState(false);
  useEffect(()=>{ _saveStatusCb = setSaveStatus; return ()=>{ _saveStatusCb=null; }; },[]);

  function handleRestore(data){
    if(Array.isArray(data.members)) _memberDelLift(data.members.map(m=>m.id)); // restoring brings deleted people back
    if(data.members) setMembers(data.members);
    if(data.logs) setLogs(data.logs);
    if(data.theme) setTheme(data.theme);
    if(data.pattern) setPattern(data.pattern);
    // Save restored data to JSONBin immediately
    setTimeout(()=>saveData({
      members:data.members||members,
      logs:data.logs||logs,
      theme:data.theme||theme,
      pattern:data.pattern||pattern,
    }), 500);
  }
  const mRef=useRef(members);const lRef=useRef(logs);
  const tRef=useRef(theme);const pRef=useRef(pattern);
  mRef.current=members;lRef.current=logs;tRef.current=theme;pRef.current=pattern;
  const mInit=useRef(false);const lInit=useRef(false);const tInit=useRef(false);const pInit=useRef(false);
  const now=new Date();
  const[yr,setYr]=useState(now.getFullYear());
  const[mo,setMo]=useState(now.getMonth());
  const[wrapped,setWrapped]=useState(null); // {kind:"member"|"family", id?, y, m}
  const[wrSeen,setWrSeen]=useState(wrSeenRead);

  useEffect(()=>{
    (async()=>{
      const d=await loadData();
      if(d){
        if(d.members&&Array.isArray(d.members)&&d.members.length>0) setMembers(d.members);
        if(d.logs&&typeof d.logs==="object") setLogs(d.logs);
        if(d.theme&&(THEMES.some(t=>t.id===d.theme)||d.theme.startsWith('#'))) setTheme(d.theme);
        if(d.pattern&&PATTERN_OPTIONS.some(p=>p.id===d.pattern)) setPattern(d.pattern);
      }
      // Family door: only when at least one member has opted into a PIN
      try{
        const ms=(d&&Array.isArray(d.members)&&d.members.length>0)?d.members:DEF_MEMBERS;
        if(ms.some(hasPin)){
          let who=null; try{ who=sessionStorage.getItem("ff_who")||localStorage.getItem("ff_who"); }catch{}
          if(who==="family"){ doorChosen.current=true; }
          else if(who&&ms.some(m=>m.id===who)){ doorChosen.current=true; setActiveTab(who); }
          else setDoor(true);
        }
      }catch{}
      setCloudInfo({..._cloud});
      if(!_cloud.ok) setSaveStatus("readonly");
      setLoaded(true);
    })();
  },[]);

  // Set active tab to first member once loaded
  useEffect(()=>{
    if(loaded&&members.length>0&&activeTab===null&&!doorChosen.current&&!door){
      setActiveTab(members[0].id);
    }
  },[loaded]);

  useEffect(()=>{if(!loaded)return;if(!mInit.current){mInit.current=true;return;}scheduleSave({members:mRef.current,logs:lRef.current,theme:tRef.current,pattern:pRef.current});},[members,loaded]);
  useEffect(()=>{if(!loaded)return;if(!lInit.current){lInit.current=true;return;}scheduleSave({members:mRef.current,logs:lRef.current,theme:tRef.current,pattern:pRef.current});},[logs,loaded]);
  useEffect(()=>{if(!loaded)return;if(!tInit.current){tInit.current=true;return;}scheduleSave({members:mRef.current,logs:lRef.current,theme:tRef.current,pattern:pRef.current});},[theme,loaded]);
  useEffect(()=>{if(!loaded)return;if(!pInit.current){pInit.current=true;return;}scheduleSave({members:mRef.current,logs:lRef.current,theme:tRef.current,pattern:pRef.current});},[pattern,loaded]);

  const handleLogAll=useCallback((mid,dateStr,entries)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...prev[mid]}};
      for(const{actId,value,status,target,sessions}of entries){
        const entry={value,status};
        if(target!==undefined) entry.target=target;
        if(sessions&&sessions.length>0) entry.sessions=sessions;
        _tombClear(mid,actId,dateStr);
        next[mid][actId]={...next[mid]?.[actId],[dateStr]:entry};
      }
      return next;
    });
  },[]);

  const handleDeleteEntry=useCallback((mid,actId,dateStr)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...prev[mid]}};
      if(!next[mid][actId]) return prev;
      const actLogs={...next[mid][actId]};
      delete actLogs[dateStr];
      next[mid][actId]=actLogs;
      _tombAdd(mid,actId,dateStr);
      return next;
    });
  },[]);

  const handleEggChange=useCallback((mid,dateStr,delta)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      const eggs={...(next[mid].eggs||{})};
      const newCount=Math.max(0,(eggs[dateStr]||0)+delta);
      // Keep a 0 instead of deleting the key: a missing key would be refilled from the cloud copy on merge.
      if(newCount===0&&!(dateStr in eggs)) { /* nothing to remove */ } else eggs[dateStr]=newCount;
      next[mid].eggs=eggs;
      return next;
    });
  },[]);

  const handleGrowthSave=useCallback((mid,entry)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      const growth=[...(next[mid].growth||[])];
      const idx=growth.findIndex(g=>g.month===entry.month);
      if(idx>=0) growth[idx]=entry; else growth.push(entry);
      next[mid].growth=growth;
      return next;
    });
  },[]);

  const handleGkSave=useCallback((mid,result)=>{
    const id = result.id || newGkId(); // generated once, outside the updater (StrictMode runs updaters twice)
    setLogs(prev=>applyGkEntry(prev, mid, {...result, id}));
  },[]);

  const handleGkUpdate=useCallback((mid,id,{points,reason})=>{
    setLogs(prev=>applyGkUpdate(prev, mid, id, {points, reason}));
  },[]);

  const handleGkDelete=useCallback((mid,id)=>{
    setLogs(prev=>applyGkDelete(prev, mid, id));
  },[]);

  const handleBraverySave=useCallback((mid,entry)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      const bravery=[...(next[mid].bravery||[]), entry];
      next[mid].bravery=bravery;
      return next;
    });
  },[]);

  const handleBraveryDelete=useCallback((mid,index)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      const bravery=[...(next[mid].bravery||[])];
      bravery.splice(index,1);
      next[mid].bravery=bravery;
      return next;
    });
  },[]);

  const handleBraveryUpdate=useCallback((mid,index,entry)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      const bravery=[...(next[mid].bravery||[])];
      bravery[index]=entry;
      next[mid].bravery=bravery;
      return next;
    });
  },[]);

  const handleIllnessSave=useCallback((mid,dateStr,reason)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      const illness={...(next[mid].illness||{})};
      illness[dateStr]={reason};
      next[mid].illness=illness;
      return next;
    });
  },[]);
  const handleIllnessDelete=useCallback((mid,dateStr)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      if(!next[mid].illness) return prev;
      const illness={...next[mid].illness};
      illness[dateStr]=null; // null (not delete) so the removal wins over the cloud copy on merge
      next[mid].illness=illness;
      return next;
    });
  },[]);

  const handleOlympiadSave=useCallback((mid,entry)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      const olympiad=[...(next[mid].olympiad||[]), entry];
      next[mid].olympiad=olympiad;
      return next;
    });
  },[]);

  const handleOlympiadDelete=useCallback((mid,index)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      const olympiad=[...(next[mid].olympiad||[])];
      olympiad.splice(index,1);
      next[mid].olympiad=olympiad;
      return next;
    });
  },[]);

  const handleOlympiadUpdate=useCallback((mid,index,entry)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      const olympiad=[...(next[mid].olympiad||[])];
      olympiad[index]=entry;
      next[mid].olympiad=olympiad;
      return next;
    });
  },[]);

  const handleGoldenGoalSave=useCallback((mid,goal)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      next[mid].goldenGoal=goal;
      return next;
    });
  },[]);

  const handlePatchMember=useCallback((mid,patch)=>{
    setMembers(p=>p.map(m=>m.id===mid?{...m,...patch}:m));
  },[]);

  const handleBadgeTrade=useCallback((mid,tid,trade)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      next[mid].badgeTrades={...(next[mid].badgeTrades||{}),[tid]:trade}; // null = undone
      return next;
    });
  },[]);

  const handleGemTrade=useCallback((mid,tid,trade)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      next[mid].gemTrades={...(next[mid].gemTrades||{}),[tid]:trade}; // null = undone (wins over the cloud copy)
      return next;
    });
  },[]);

  const handleGoldenGoalDelete=useCallback((mid)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      next[mid].goldenGoal=null; // null (not delete) so the removal wins over the cloud copy on merge
      return next;
    });
  },[]);

  const handleTargetChange=useCallback((mid,actId,target,date,prevTarget)=>{
    setLogs(prev=>{
      const next={...prev,[mid]:{...(prev[mid]||{})}};
      const th={...(next[mid].targetHistory||{})};
      const list=[...(th[actId]||[])];
      // Avoid duplicate consecutive entries
      if(list.length===0||list[list.length-1].target!==target){
        list.push({date,target,prevTarget:prevTarget??null});
      }
      th[actId]=list;
      next[mid].targetHistory=th;
      return next;
    });
  },[]);

  const handleSave=useCallback((m)=>{
    // Detect target changes vs the member as it was before this edit, and record them
    if(editM&&editM!=="new"){
      const today=todayStr();
      for(const newAct of (m.activities||[])){
        const oldAct=(editM.activities||[]).find(a=>a.id===newAct.id);
        if(oldAct&&oldAct.target!==newAct.target){
          handleTargetChange(m.id,newAct.id,newAct.target,today,oldAct.target);
        }
      }
    }
    setMembers(p=>{const ex=p.find(x=>x.id===m.id);return ex?p.map(x=>x.id===m.id?m:x):[...p,m];});
    setEditM(null);
  },[editM,handleTargetChange]);
  const handleDel=useCallback((id)=>{_memberDelAdd(id);setMembers(p=>p.filter(m=>m.id!==id));setEditM(null);},[]);
  const[celebration,setCelebration]=useState(null);
  const handleBadge=useCallback((b,memberName)=>{
    if(MAJOR_MILESTONE_IDS.has(b.id)){
      setCelebration({...b,memberName});
    } else {
      setToasts(q=>[...q,{...b,memberName,key:Date.now()+Math.random()}]);
    }
  },[]);

  const prevMo=()=>{if(mo===0){setYr(y=>y-1);setMo(11);}else setMo(m=>m-1);};
  const nextMo=()=>{if(mo===11){setYr(y=>y+1);setMo(0);}else setMo(m=>m+1);};
  const isCurMo=yr===now.getFullYear()&&mo===now.getMonth();

  // Look & feel hooks (must stay above the early returns below)
  const[modePref,setModePref]=useState(readModePref);
  const[sysTick,setSysTick]=useState(0);
  useEffect(()=>{
    if(modePref!=="auto") return;
    let mq; try{ mq=window.matchMedia("(prefers-color-scheme: dark)"); }catch{ return; }
    const f=()=>setSysTick(t=>t+1);
    mq.addEventListener?.("change",f); return ()=>mq.removeEventListener?.("change",f);
  },[modePref]);
  const mode=resolveMode(modePref); void sysTick;
  const lsGet=(k,d)=>{ try{ const v=localStorage.getItem(k); return v===null?d:v; }catch{ return d; } };
  const lsSet=(k,v)=>{ try{ if(v===null||v==="") localStorage.removeItem(k); else localStorage.setItem(k,String(v)); }catch{} };
  const[deviceLook,setDeviceLook]=useState(()=>{ const v=lsGet("ff_look",""); return LOOK_IDS.includes(v)?v:""; });
  const[deviceAcc,setDeviceAcc]=useState(()=>parseInt(lsGet("ff_look_acc","0"),10)||0);
  const[deviceCustom,setDeviceCustom]=useState(()=>{ try{ return JSON.parse(lsGet("ff_look_custom","null")); }catch{ return null; } });
  const[lopts,setLopts]=useState(()=>({side:lsGet("ff_side","on")!=="off",auto:lsGet("ff_look_auto","off")==="on",lsound:lsGet("ff_look_sound","on")!=="off",wall:(v=>["banner","full","off"].includes(v)?v:"banner")(lsGet("ff_wall","banner")),tint:lsGet("ff_tint","off")==="on",ts:[100,112,125].includes(parseInt(lsGet("ff_ts","100"),10))?parseInt(lsGet("ff_ts","100"),10):100,gap:lsGet("ff_gap","comfy")==="compact"?"compact":"comfy"}));
  const LOPT_KEYS={side:["ff_side",v=>v?"on":"off"],auto:["ff_look_auto",v=>v?"on":"off"],lsound:["ff_look_sound",v=>v?"on":"off"],wall:["ff_wall",v=>v],tint:["ff_tint",v=>v?"on":"off"],ts:["ff_ts",v=>v],gap:["ff_gap",v=>v]};
  const setLopt=(k,v)=>{ setLopts(o=>({...o,[k]:v})); const [key,f]=LOPT_KEYS[k]; lsSet(key,f(v)); };
  const[autoTick,setAutoTick]=useState(0);
  useEffect(()=>{ if(!lopts.auto) return; const t=setInterval(()=>setAutoTick(x=>x+1),60000); return ()=>clearInterval(t); },[lopts.auto]);
  const[lookPreview,setLookPreview]=useState(null);
  const[showLooks,setShowLooks]=useState(false);
  const lookKeys=useRef([]);
  const setDeviceSel=(sel)=>{
    const id=(sel.id==="studio"&&!activeTab)?"":sel.id;
    setDeviceLook(id); setDeviceAcc(sel.acc|0); setDeviceCustom(sel.custom||null);
    lsSet("ff_look",id); lsSet("ff_look_acc",sel.acc?sel.acc:""); lsSet("ff_look_custom",sel.custom?JSON.stringify(sel.custom):"");
  };
  const clearDeviceSel=()=>{ setDeviceLook(""); setDeviceAcc(0); setDeviceCustom(null); lsSet("ff_look",""); lsSet("ff_look_acc",""); lsSet("ff_look_custom",""); };
  const lookFields=(sel)=>({memberLook:sel.id==="studio"?"":sel.id,memberLookAcc:sel.acc?sel.acc:undefined,memberCustom:sel.id==="custom"&&sel.custom?sel.custom:undefined});
  const setPersonSel=(memberId,sel)=>setMembers(p=>p.map(m=>m.id===memberId?{...m,...lookFields(sel)}:m));
  const setAllSel=(sel)=>setMembers(p=>p.map(m=>({...m,...lookFields(sel)})));
  const[soundOn,setSoundOn]=useState(()=>SFX.on);
  const toggleSound=()=>{
    const nx=!soundOn; SFX.on=nx; setSoundOn(nx);
    try{ localStorage.setItem("ff_sound",nx?"on":"off"); }catch{}
    if(nx){ sfxCtx(); sfx("on"); }
  };
  useEffect(()=>{
    // browsers only allow audio after a tap: prepare it on the first tap when sound is on
    const unlock=()=>{ if(SFX.on) sfxCtx(); };
    window.addEventListener("pointerdown",unlock,{passive:true});
    return ()=>window.removeEventListener("pointerdown",unlock);
  },[]);
  const cycleMode=()=>{ const nx=modePref==="light"?"dark":modePref==="dark"?"auto":"light"; setModePref(nx); try{ localStorage.setItem("ff_mode",nx); }catch{} };
  const _tabMember=activeTab?members.find(m=>m.id===activeTab):null;
  const _accentId=(_tabMember?.memberTheme)||theme;
  const _accentBase=(THEMES.find(t=>t.id===_accentId)||{}).accent||(String(_accentId).startsWith("#")?_accentId:THEMES[0].accent);
  // Which look is showing: live preview > this device's override > auto (opt-in) > this person's look > Studio
  const _pSel=(_tabMember&&LOOK_IDS.includes(_tabMember.memberLook))?{id:_tabMember.memberLook,acc:_tabMember.memberLookAcc|0,custom:_tabMember.memberCustom||null}:null;
  void autoTick; const _autoId=lopts.auto?autoLookFor(new Date()):"";
  const sel=lookPreview||(deviceLook?{id:deviceLook,acc:deviceAcc,custom:deviceCustom}:_autoId?{id:_autoId,acc:0,custom:null}:_pSel)||{id:"studio",acc:0,custom:null};
  const lookId=sel.id, customKey=sel.custom?JSON.stringify(sel.custom):"";
  const wallActive=false; // NASA daily picture switched off: Cosmos uses its built-in starfield
  const space=useSpacePicture(wallActive);
  const wallUrl=space.item?space.item.url:null;
  const accHexNow=lookAccentHex(sel.id,mode,{acc:sel.acc,custom:sel.custom})||_accentBase;
  // "Match member colours": a tinted copy used only for display; the saved colours are never changed.
  const shown=useMemo(()=>lopts.tint?members.map(m=>(/^#[0-9a-fA-F]{6}$/.test(m.color||"")?{...m,color:mixHex(m.color,accHexNow,.55)}:m)):members,[members,lopts.tint,accHexNow]);
  useEffect(()=>{
    const el=document.documentElement;
    el.setAttribute("data-mode",mode);
    el.setAttribute("data-look",lookId);
    const v={...accentVars(_accentBase,mode),...lookVars(lookId,mode,{acc:sel.acc,custom:sel.custom,side:lopts.side,wall:null,wallMode:"banner"})};
    el.removeAttribute("data-wallimg");
    lookKeys.current.forEach(k=>{ if(!(k in v)) el.style.removeProperty(k); });
    Object.keys(v).forEach(k=>el.style.setProperty(k,v[k]));
    lookKeys.current=Object.keys(v);
    if(lopts.ts!==100) el.style.setProperty("--ts",String(lopts.ts/100)); else el.style.removeProperty("--ts");
    if(lopts.gap==="compact"){ el.style.setProperty("--gap","10px"); el.style.setProperty("--gap2","12px"); } else { el.style.removeProperty("--gap"); el.style.removeProperty("--gap2"); }
    SFX.voice=lopts.lsound?(findLook(lookId,sel.custom).voice||null):null;
    if(lookId!=="studio"&&!document.getElementById("ff-look-fonts")){
      const l=document.createElement("link"); l.id="ff-look-fonts"; l.rel="stylesheet"; l.href=LOOK_FONTS_HREF; document.head.appendChild(l);
    }
  },[mode,_accentBase,lookId,sel.acc,customKey,lopts.side,lopts.ts,lopts.gap,lopts.lsound,lopts.wall,wallUrl]); // eslint-disable-line
  useEffect(()=>{
    let s=document.getElementById("ff-global-css");
    if(!s){ s=document.createElement("style"); s.id="ff-global-css"; document.head.appendChild(s); }
    s.textContent=GLOBAL_CSS;
    if(!document.querySelector('meta[name="viewport"]')){
      const m=document.createElement("meta"); m.name="viewport"; m.content="width=device-width, initial-scale=1";
      document.head.appendChild(m);
    }
    if(!document.getElementById("ff-inter")){
      const l=document.createElement("link"); l.id="ff-inter"; l.rel="stylesheet";
      l.href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap";
      document.head.appendChild(l);
    }
  },[]);

  if(!loaded) return <div style={{background:C.bg,minHeight:"100vh",display:"flex",alignItems:"center",justifyContent:"center"}}><div style={{color:C.muted,fontSize:16}}>Loading…</div></div>;

  const doorOn=members.some(hasPin);
  const enterDoor=(id,remember)=>{
    doorChosen.current=true;
    setActiveTab(id); setPpPanelFor(null); setDoor(false);
    try{ sessionStorage.setItem("ff_who",id||"family"); }catch{}
    try{ if(remember) localStorage.setItem("ff_who",id||"family"); else localStorage.removeItem("ff_who"); }catch{}
  };
  const switchWho=()=>{
    try{ sessionStorage.removeItem("ff_who"); localStorage.removeItem("ff_who"); }catch{}
    setDoor(true);
  };
  const clearPin=(id)=>setMembers(p=>p.map(m=>{ if(m.id!==id) return m; const {pin:_p,...rest}=m; return rest; }));
  if(door&&doorOn) return <FamilyDoor members={members} theme={theme} onEnter={enterDoor} onClearPin={clearPin}/>;

  // Derive active theme and pattern — per-member if set, otherwise global
  const activeMember = activeTab ? members.find(m=>m.id===activeTab) : null;
  if(activeMember) lastMemberTab.current=activeMember.id;
  const activeThemeId = (activeMember?.memberTheme) || theme;
  const activePatternId = (activeMember?.memberPattern) || pattern;

  const currentTheme = THEMES.find(t=>t.id===activeThemeId) || (activeThemeId.startsWith("#") ? {
    accent: activeThemeId,
    light: (()=>{
      const hex=activeThemeId.replace("#","");
      const r=parseInt(hex.slice(0,2),16),g=parseInt(hex.slice(2,4),16),b=parseInt(hex.slice(4,6),16);
      return `#${Math.round(r+(255-r)*0.75).toString(16).padStart(2,"0")}${Math.round(g+(255-g)*0.75).toString(16).padStart(2,"0")}${Math.round(b+(255-b)*0.75).toString(16).padStart(2,"0")}`;
    })(),
  } : THEMES[0]);
  const bgPattern = `url("data:image/svg+xml,${encodeURIComponent(getPatternSvg(activePatternId, currentTheme.accent))}")`;

  return <div className="ff-app" style={{color:C.text}}>
    <aside className="ff-side" aria-label="People">
      <div className="ff-logo"><span className="ff-logo-mark">⚡</span><span>Family Fitness</span></div>
      <div className="ff-side-label">PEOPLE</div>
      {shown.map(m=>(
        <button key={m.id} className="ff-nav" aria-label={m.name} aria-current={activeTab===m.id?"page":undefined}
          onClick={()=>{setActiveTab(m.id);setPpPanelFor(null);}}>
          <span className="ff-avatar" style={{background:m.color+"33",color:m.color}}><Face m={m} fill fallback={m.name.slice(0,1)}/></span>
          <span style={{overflow:"hidden",textOverflow:"ellipsis"}}>{m.name}</span>
        </button>
      ))}
      <div className="ff-side-sep" style={{height:1,background:"var(--side-line,var(--line))",margin:"10px 6px"}}/>
      <button className="ff-nav" aria-label="Family" aria-current={activeTab===null?"page":undefined} onClick={()=>{setActiveTab(null);setPpPanelFor(null);}}>
        <span className="ff-avatar" style={{background:"var(--accent-soft)",color:"var(--accent-ink)"}}>👨‍👩‍👧</span><span>Family</span>
      </button>
      <button className="ff-nav" aria-label="GK Facts" data-testid="nav-gk" aria-current={activeTab===GK_TAB?"page":undefined} onClick={()=>{setActiveTab(GK_TAB);setPpPanelFor(null);}}>
        <span className="ff-avatar" style={{background:"var(--accent-soft)",color:"var(--accent-ink)"}}>💡</span><span>GK Facts</span>
      </button>
      <button className="ff-nav" aria-label="Head to Head" data-testid="nav-h2h" aria-current={activeTab===H2H_TAB?"page":undefined} onClick={()=>{setActiveTab(H2H_TAB);setPpPanelFor(null);}}>
        <span className="ff-avatar" style={{background:"var(--accent-soft)",color:"var(--accent-ink)"}}>⚔️</span><span>Head to Head</span>
      </button>
      <button className="ff-nav" aria-label="Activity Guides" data-testid="nav-guides" aria-current={activeTab===GUIDES_TAB?"page":undefined} onClick={()=>{setActiveTab(GUIDES_TAB);setPpPanelFor(null);}}>
        <span className="ff-avatar" style={{background:"var(--accent-soft)",color:"var(--accent-ink)"}}>🏋️</span><span>Activity Guides</span>
      </button>
      <button className="ff-nav" aria-label="Calculators" data-testid="nav-calc" aria-current={activeTab===CALC_TAB?"page":undefined} onClick={()=>{setActiveTab(CALC_TAB);setPpPanelFor(null);}}>
        <span className="ff-avatar" style={{background:"var(--accent-soft)",color:"var(--accent-ink)"}}>🧮</span><span>Calculators</span>
      </button>
      <div className="ff-side-grow" style={{flex:1}}/>
      <button className="ff-nav ff-side-add" aria-label="Add member" onClick={()=>setEditM("new")} style={{color:"var(--side-text,var(--accent-ink))",fontWeight:700}}>
        <span className="ff-avatar" style={{background:"var(--accent-soft)",color:"var(--accent-ink)"}}>＋</span><span>Add member</span>
      </button>
    </aside>
    <div className="ff-main" style={{position:"relative"}}>
    {mode==="light"&&lookId==="studio"&&<div aria-hidden="true" style={{position:"absolute",inset:0,backgroundImage:bgPattern,backgroundRepeat:"repeat",opacity:0.28,pointerEvents:"none"}}/>}
    <div className="ff-top">
      <div style={{fontWeight:800,fontSize:18,letterSpacing:-0.4}}>{activeMember?activeMember.name:activeTab===GK_TAB?"GK Facts":activeTab===H2H_TAB?"Head to Head":activeTab===GUIDES_TAB?"Activity Guides":activeTab===CALC_TAB?"Calculators":"Family"}</div>
      <div style={{flex:1}}/>
      <div style={{display:"flex",alignItems:"center",gap:8,flexWrap:"wrap",justifyContent:"flex-end"}}>
        <button onClick={prevMo} style={navBtn} aria-label="Previous month">‹</button>
        <span style={{fontWeight:700,fontSize:14,minWidth:100,textAlign:"center"}}>{MONTHS[mo]} {yr}</span>
        <button onClick={nextMo} disabled={isCurMo} style={{...navBtn,opacity:isCurMo?0.3:1}} aria-label="Next month">›</button>
        {/* Save status indicator */}
        <div style={{fontSize:11,fontWeight:600,padding:"4px 8px",borderRadius:6,
          background:saveStatus==="saving"?"var(--t-yellow)":saveStatus==="pending"?"var(--t-yellow)":(saveStatus==="error"||saveStatus==="readonly")?"var(--t-red)":"var(--t-green)",
          color:saveStatus==="saving"?"var(--ink-brown)":saveStatus==="pending"?"var(--ink-brown)":(saveStatus==="error"||saveStatus==="readonly")?"var(--ink-red)":"var(--ink-green)",
          transition:"all 0.3s",whiteSpace:"nowrap",
        }}>
          {saveStatus==="saving"?"⟳ Saving...":saveStatus==="pending"?"⟳ Saving...":saveStatus==="error"?`⚠️ Save failed${_cloud.status?` (${_cloud.status})`:""}`:saveStatus==="readonly"?"🔒 Not saving":"✓ Saved"}
        </div>
        <button onClick={()=>setShowBackup(true)} className="ff-chip" title="Backup & Restore">💾</button>
        {doorOn&&<button onClick={switchWho} className="ff-chip" title="Switch person">⇄ Switch</button>}
        <button onClick={toggleSound} className="ff-chip" data-testid="sound-toggle" aria-pressed={soundOn} title={soundOn?"Sound effects on (click to mute)":"Sound effects off (click to turn on)"}>{soundOn?"🔊":"🔇"}</button>
        <button onClick={cycleMode} className="ff-chip" data-testid="mode-toggle" title={`Appearance: ${modePref} (click to change)`}>{modePref==="dark"?"🌙 Dark":modePref==="auto"?"🖥 Auto":"☀️ Light"}</button>
        <button onClick={()=>setShowLooks(true)} className="ff-chip" data-testid="looks-btn" title="Change the look of the app">🎨 Looks</button>
        <ThemePicker theme={theme} setTheme={setTheme}/>
        <PatternPicker pattern={pattern} setPattern={setPattern} accent={currentTheme.accent}/>
        {showBackup&&<BackupDrawer logs={logs} members={members} theme={theme} pattern={pattern}
          onRestore={handleRestore} onClose={()=>setShowBackup(false)}/>}
      </div>
    </div>
    {cloudInfo&&!cloudInfo.ok&&<div role="alert" style={{background:"var(--t-red)",borderBottom:"1px solid var(--tb-red)",color:"var(--ink-red)",padding:"10px 24px",fontSize:13,lineHeight:1.5}}>
      <div style={{maxWidth:860,margin:"0 auto",display:"flex",gap:12,alignItems:"flex-start",flexWrap:"wrap"}}>
        <div style={{flex:"1 1 300px"}}>
          <b>⚠️ Couldn't load the latest data from the cloud{cloudInfo.status?` (HTTP ${cloudInfo.status})`:""}.</b>{" "}
          You're seeing this browser's own saved copy{cloudInfo.lastSync?`, last synced ${new Date(cloudInfo.lastSync).toLocaleString("en-IN",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})}`:" (never synced on this browser)"}, which may be out of date.
          {" "}<b>Nothing you do here will be saved</b>, so your real data stays safe.
          {cloudInfo.message&&<div style={{fontSize:11,opacity:0.8,marginTop:2,wordBreak:"break-word"}}>Reason: {cloudInfo.message}</div>}
        </div>
        <button onClick={()=>window.location.reload()} style={{background:"#C62828",color:"#fff",border:"none",borderRadius:8,padding:"6px 14px",cursor:"pointer",fontWeight:700,fontSize:12}}>Retry</button>
      </div>
    </div>}

    <div className="ff-wrap" style={{maxWidth:(activeTab&&ppPanelFor===activeTab)?1500:1180}}>
      {members.length===0&&<div style={{textAlign:"center",padding:60,color:C.muted}}>
        <div style={{fontSize:40,marginBottom:12}}>🌱</div>
        <div style={{fontSize:16,fontWeight:600}}>No members yet. Add one to get started.</div>
      </div>}


      {/* Month Wrapped: "ready" nudge in the first week of a month, for last month */}
      {(()=>{
        if(!members.length||wrapped) return null;
        const t=todayStr(); if(+t.slice(8,10)>7) return null;
        const py=+t.slice(5,7)===1?+t.slice(0,4)-1:+t.slice(0,4), pm=(+t.slice(5,7)+10)%12;
        const ym=`${py}-${String(pm+1).padStart(2,"0")}`;
        let key,title,spec;
        if(activeTab){ const m=shown.find(x=>x.id===activeTab); if(!m) return null;
          key=`${m.id}:${ym}`; if(wrSeen.includes(key)) return null;
          let n=0; try{ n=wrActiveDays(m,logs,py,pm); }catch{} if(!n) return null;
          title=`${m.name}'s ${MONTHS_LONG[pm]} Wrapped is ready`; spec={kind:"member",id:m.id,y:py,m:pm};
        } else {
          key=`family:${ym}`; if(wrSeen.includes(key)) return null;
          let n=0; try{ n=shown.reduce((s,m)=>s+wrActiveDays(m,logs,py,pm),0); }catch{} if(!n) return null;
          title=`The family's ${MONTHS_LONG[pm]} Wrapped is ready`; spec={kind:"family",y:py,m:pm};
        }
        const mark=()=>{ const a=[...wrSeenRead().filter(k=>k!==key),key]; wrSeenWrite(a); setWrSeen(a); };
        return <WrappedReady title={title} onPlay={()=>{ mark(); setWrapped(spec); }} onDismiss={mark}/>;
      })()}

      {activeTab===GUIDES_TAB&&members.length>0&&<GuidesPage key="guides" members={shown} initialId={lastMemberTab.current}/>}
      {activeTab===CALC_TAB&&<CalcPage key="calc"/>}
      {activeTab===H2H_TAB&&members.length>0&&<HeadToHeadPage key="h2h" members={shown} logs={logs}/>}
      {activeTab===GK_TAB&&members.length>0&&<GkFactsPage key="gk" members={shown} logs={logs} initialId={lastMemberTab.current}/>}

      {/* Individual member tab */}
      {activeTab&&shown.filter(m=>m.id===activeTab).map(m=>(
        <div key={m.id} style={{display:"flex",gap:20,flexWrap:"wrap",alignItems:"flex-start"}}>
          <div key={m.id} className="ff-in-x" style={{flex:"1 1 460px",minWidth:0}}>
            <MemberCard member={m} logs={logs} allMembers={shown}
              onLogAll={handleLogAll} onEggChange={handleEggChange} onEdit={m=>setEditM(m)} onNewBadge={handleBadge} year={yr} month={mo} theme={theme}
              onOpenPP={(id,view)=>{setPpPanelFor(id);setPpView(v=>({view:view||"main",n:v.n+1}));}} onGrowthSave={handleGrowthSave}
              onGkSave={handleGkSave} onGkUpdate={handleGkUpdate} onGkDelete={handleGkDelete} onBraverySave={handleBraverySave} onBraveryDelete={handleBraveryDelete} onBraveryUpdate={handleBraveryUpdate} onIllnessSave={handleIllnessSave} onIllnessDelete={handleIllnessDelete} onOlympiadSave={handleOlympiadSave} onOlympiadDelete={handleOlympiadDelete} onOlympiadUpdate={handleOlympiadUpdate} onGoldenGoalSave={handleGoldenGoalSave} onGoldenGoalDelete={handleGoldenGoalDelete} onGemTrade={handleGemTrade} onBadgeTrade={handleBadgeTrade} onDeleteEntry={handleDeleteEntry} onWrapped={(id,y,m)=>setWrapped({kind:"member",id,y,m})}/>
          </div>
          {ppPanelFor===m.id&&<div style={{flex:"1 1 320px",maxWidth:380,minWidth:280}}>
            <PowerPointsPanel member={m} logs={logs} onPatchMember={handlePatchMember} view={ppView.view} viewNonce={ppView.n} onClose={()=>setPpPanelFor(null)}/>
          </div>}
        </div>
      ))}

      {/* Family tab */}
      {activeTab===null&&members.length>0&&<div key="family" className="ff-in-x">
        <div style={{display:"flex",alignItems:"center",gap:10,flexWrap:"wrap",marginBottom:14}}>
          <div role="tablist" aria-label="Family pages" style={{display:"inline-flex",gap:4,padding:4,borderRadius:12,background:"var(--card)",border:"1px solid var(--line)"}}>
            {[["overview","👨‍👩‍👧 Overview"],["agree","📜 Agreement"]].map(([k,l])=><button key={k} role="tab" aria-selected={famTab===k} data-testid={"fam-tab-"+k} onClick={()=>setFamTab(k)}
              style={{border:"none",borderRadius:9,padding:"7px 14px",fontWeight:700,fontSize:13,cursor:"pointer",background:famTab===k?"var(--accent)":"transparent",color:famTab===k?"var(--on-accent,#fff)":"var(--text)"}}>{l}</button>)}
          </div>
          <div style={{flex:1}}/>
          {famTab==="overview"&&_wrWindow(yr,mo)&&<button data-testid="wr-open-family" onClick={()=>setWrapped({kind:"family",y:yr,m:mo})} style={{background:"linear-gradient(120deg,#5B21B6,#BE185D)",border:"none",borderRadius:10,padding:"8px 14px",cursor:"pointer",fontWeight:700,fontSize:13,color:"#FFFFFF"}}>🎁 Family Wrapped · {MONTHS[mo]} {yr}{_wrWindow(yr,mo).partial?" (so far)":""}</button>}
        </div>
        {famTab==="agree"?<AgreementPage members={members} logs={logs} onSave={(id,ag)=>setMembers(prev=>prev.map(m=>{ if(m.id!==id) return m; const n={...m}; if(ag&&Object.keys(ag).length) n.agreement=ag; else delete n.agreement; return n; }))}/>:<FamilyDashboard members={shown} logs={logs} yr={yr} mo={mo} MONTHS={MONTHS}/>}
      </div>}
    </div>

    {showLooks&&<LookTray initial={sel.id==="studio"&&lookPreview?{id:"studio",acc:0,custom:null}:(deviceLook?{id:deviceLook,acc:deviceAcc,custom:deviceCustom}:(_pSel||{id:"studio",acc:0,custom:null}))} mode={mode} personName={activeMember?activeMember.name:null} deviceActive={!!deviceLook}
      lopts={lopts} onOpt={setLopt}
      onPreview={setLookPreview}
      onApplyPerson={(x)=>{ if(activeMember){ setPersonSel(activeMember.id,x); } setLookPreview(null); }}
      onApplyDevice={(x)=>{ setDeviceSel(x); setLookPreview(null); }}
      onApplyAll={(x)=>{ setAllSel(x); setLookPreview(null); }}
      onClearDevice={()=>{ clearDeviceSel(); setLookPreview(null); }}
      onClose={()=>{ setShowLooks(false); setLookPreview(null); }}/>}
    {wrapped&&<WrappedBoundary onClose={()=>setWrapped(null)}><WrappedPlayer key={JSON.stringify(wrapped)} spec={wrapped} members={shown} logs={logs} onClose={()=>setWrapped(null)}/></WrappedBoundary>}
    {celebration&&<CelebrationScreen badge={celebration} memberName={celebration.memberName} onClose={()=>setCelebration(null)}/>}
    {toasts.length>0&&<Toast badge={toasts[0]} onDismiss={()=>setToasts(q=>q.slice(1))}/>}
    {editM&&<EditModal member={editM==="new"?null:(members.find(x=>x.id===editM.id)||editM)} isNew={editM==="new"} allMembers={members} onSave={handleSave} onDelete={handleDel} onClose={()=>setEditM(null)}/>}
    </div>
  </div>;
}
