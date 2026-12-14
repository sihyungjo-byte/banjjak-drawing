/* 반짝 그림판 밑그림 (직접 그린 단순 선화, 400x300) */
window.THEMES=(()=>{
const S=i=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" fill="none" stroke="#2b2340" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${i}</svg>`;
const eye=(x,y,r=5)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="#2b2340"/>`;
const heart=(x,y,s=1)=>`<path d="M${x} ${y+12*s} l-${14*s} -${14*s} a${8*s} ${8*s} 0 0 1 ${14*s} -${10*s} a${8*s} ${8*s} 0 0 1 ${14*s} ${10*s} z"/>`;
const star=(x,y,r=12)=>{let p='';for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.45:r;p+=(i?'L':'M')+(x+q*Math.cos(a)).toFixed(1)+' '+(y+q*Math.sin(a)).toFixed(1)}return `<path d="${p}Z"/>`};
return [
{id:'princess',name:'공주',bg:'#ffd3e6',pics:[
 {id:'p1',name:'공주님',svg:S(`
  <path d="M167 165 h66 l62 105 h-190 z"/><path d="M175 120 h50 l8 45 h-66 z"/>
  <path d="M178 128 l-38 42"/><circle cx="136" cy="174" r="8"/><path d="M222 128 l38 42"/><circle cx="264" cy="174" r="8"/>
  <circle cx="200" cy="82" r="38"/>
  <path d="M162 84 a38 38 0 0 1 76 0 q-18 -22 -38 -16 q-20 -6 -38 16 z"/>
  <path d="M174 52 l4 -28 l14 16 l8 -22 l8 22 l14 -16 l4 28 z"/>
  ${eye(186,88,4)}${eye(214,88,4)}<path d="M190 102 q10 8 20 0"/>
  ${heart(200,214)}${heart(160,244,.8)}${heart(240,244,.8)}`)},
 {id:'p2',name:'성',svg:S(`
  <path d="M20 272 H380"/><rect x="110" y="130" width="180" height="142"/>
  <rect x="62" y="100" width="62" height="172"/><rect x="276" y="100" width="62" height="172"/>
  <path d="M56 100 l37 -58 l37 58 z"/><path d="M270 100 l37 -58 l37 58 z"/>
  <rect x="170" y="74" width="60" height="56"/><path d="M164 74 l36 -50 l36 50 z"/>
  <path d="M175 272 v-48 a25 25 0 0 1 50 0 v48"/>
  <circle cx="93" cy="150" r="13"/><circle cx="307" cy="150" r="13"/><circle cx="200" cy="102" r="12"/>
  <path d="M93 42 V18"/><path d="M93 18 l22 8 l-22 8 z"/><path d="M307 42 V18"/><path d="M307 18 l22 8 l-22 8 z"/>`)},
 {id:'p3',name:'왕관과 요술봉',svg:S(`
  <path d="M60 200 L48 96 L96 140 L130 76 L164 140 L212 96 L200 200 Z"/><rect x="58" y="200" width="144" height="32" rx="6"/>
  <circle cx="130" cy="168" r="14"/><circle cx="88" cy="216" r="7"/><circle cx="130" cy="216" r="7"/><circle cx="172" cy="216" r="7"/>
  ${star(305,92,44)}<path d="M296 134 l12 -2 l26 140 l-12 2 z"/>${star(360,40,10)}${star(250,40,8)}`)}
]},
{id:'animal',name:'동물',bg:'#fff2a8',pics:[
 {id:'a1',name:'고양이',svg:S(`
  <ellipse cx="200" cy="242" rx="72" ry="46"/><path d="M266 252 q60 -10 48 -74"/>
  <path d="M140 98 L150 30 L195 62 Z"/><path d="M260 98 L250 30 L205 62 Z"/>
  <circle cx="200" cy="130" r="72"/>
  <ellipse cx="174" cy="122" rx="10" ry="14"/><ellipse cx="226" cy="122" rx="10" ry="14"/>
  <path d="M192 148 h16 l-8 9 z"/><path d="M200 157 q-8 14 -20 6 M200 157 q8 14 20 6"/>
  <path d="M150 150 l-46 -8 M150 160 l-44 8 M250 150 l46 -8 M250 160 l44 8"/>`)},
 {id:'a2',name:'토끼',svg:S(`
  <ellipse cx="200" cy="248" rx="64" ry="40"/>
  <ellipse cx="172" cy="62" rx="17" ry="52"/><ellipse cx="228" cy="62" rx="17" ry="52"/>
  <ellipse cx="172" cy="62" rx="7" ry="34"/><ellipse cx="228" cy="62" rx="7" ry="34"/>
  <ellipse cx="200" cy="155" rx="62" ry="56"/>
  ${eye(180,145,6)}${eye(220,145,6)}<path d="M193 165 h14 l-7 8 z"/>
  <circle cx="160" cy="172" r="11"/><circle cx="240" cy="172" r="11"/><circle cx="200" cy="300" r="0"/>`)},
 {id:'a3',name:'병아리',svg:S(`
  <circle cx="200" cy="160" r="82"/>
  <path d="M146 180 q-34 10 -14 44 q24 -4 34 -28 z"/><path d="M254 180 q34 10 14 44 q-24 -4 -34 -28 z"/>
  <path d="M188 148 l12 16 l12 -16 z"/>${eye(176,132,6)}${eye(224,132,6)}
  <path d="M196 78 q2 -24 18 -14"/>
  <path d="M118 236 l20 -16 l20 16 l20 -16 l22 16 l22 -16 l20 16 l20 -16 l20 16 l0 44 h-164 z"/>`)}
]},
{id:'sea',name:'바다',bg:'#cdeeff',pics:[
 {id:'s1',name:'물고기',svg:S(`
  <path d="M292 150 L362 92 L362 208 Z"/><path d="M168 84 q36 -46 76 -2"/>
  <ellipse cx="190" cy="150" rx="110" ry="70"/>
  <path d="M168 82 q-24 68 0 136"/><path d="M222 82 q-24 68 0 136"/>
  <circle cx="122" cy="134" r="14"/>${eye(124,134,6)}<path d="M84 162 q10 6 20 0"/>
  <circle cx="60" cy="70" r="10"/><circle cx="40" cy="36" r="6"/><circle cx="350" cy="252" r="12"/>`)},
 {id:'s2',name:'고래',svg:S(`
  <path d="M310 168 l56 -44 l-8 50 l8 50 z"/>
  <path d="M50 176 q0 -92 146 -92 q120 0 124 92 q-8 66 -136 66 q-134 0 -134 -66 z"/>
  <path d="M56 196 q130 44 258 -8"/>${eye(110,160,7)}<path d="M80 190 q14 8 26 0"/>
  <path d="M190 84 v-40 M190 54 q-14 -24 -36 -28 M190 54 q14 -24 36 -28"/>
  <path d="M20 280 q20 -14 40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0 t40 0"/>`)},
 {id:'s3',name:'문어',svg:S(`
  <path d="M130 196 q-30 40 -62 52 q40 16 76 -34 z"/><path d="M168 204 q-12 46 -32 72 q40 0 52 -60 z"/>
  <path d="M232 204 q12 46 32 72 q-40 0 -52 -60 z"/><path d="M270 196 q30 40 62 52 q-40 16 -76 -34 z"/>
  <path d="M116 196 q0 -156 84 -156 q84 0 84 156 z"/>
  <circle cx="170" cy="130" r="16"/>${eye(172,132,7)}<circle cx="230" cy="130" r="16"/>${eye(228,132,7)}
  <path d="M182 168 q18 14 36 0"/><circle cx="160" cy="80" r="8"/><circle cx="246" cy="92" r="10"/><circle cx="200" cy="66" r="6"/>`)}
]},
{id:'dino',name:'공룡',bg:'#d9f5c8',pics:[
 {id:'d1',name:'목이 긴 공룡',svg:S(`
  <rect x="140" y="226" width="30" height="54" rx="8"/><rect x="232" y="226" width="30" height="54" rx="8"/>
  <path d="M290 192 q62 22 96 66 q-64 -16 -100 -30 z"/>
  <path d="M122 186 q-34 -84 -12 -134 l38 6 q-16 52 16 120 z"/>
  <ellipse cx="200" cy="200" rx="102" ry="56"/><ellipse cx="124" cy="48" rx="34" ry="20"/>
  ${eye(112,44,5)}<path d="M94 56 q8 4 16 2"/>
  <circle cx="180" cy="186" r="14"/><circle cx="230" cy="176" r="10"/><circle cx="250" cy="210" r="12"/>`)},
 {id:'d2',name:'공룡알',svg:S(`
  <path d="M200 30 C282 30 314 160 314 204 C314 264 264 292 200 292 C136 292 86 264 86 204 C86 160 118 30 200 30 Z"/>
  <path d="M88 184 l28 -20 l26 26 l28 -26 l28 26 l28 -26 l28 26 l28 -26 l28 20"/>
  <ellipse cx="170" cy="100" rx="16" ry="12"/><ellipse cx="236" cy="120" rx="12" ry="16"/><ellipse cx="160" cy="236" rx="18" ry="12"/><ellipse cx="246" cy="248" rx="14" ry="10"/>
  ${star(50,60,14)}${star(350,70,12)}`)},
 {id:'d3',name:'등에 뿔 공룡',svg:S(`
  <path d="M120 150 l16 -46 l22 40 z"/><path d="M160 130 l20 -54 l24 50 z"/><path d="M206 124 l22 -54 l22 54 z"/><path d="M252 132 l24 -46 l16 54 z"/>
  <rect x="130" y="210" width="30" height="62" rx="8"/><rect x="240" y="210" width="30" height="62" rx="8"/>
  <path d="M318 214 l64 -30 l-14 44 z"/>
  <path d="M86 222 q36 -110 144 -104 q92 6 100 104 z"/>
  <circle cx="72" cy="200" r="32"/>${eye(62,194,5)}<path d="M50 214 q10 6 20 2"/>`)}
]},
{id:'car',name:'탈것',bg:'#ffe0c4',pics:[
 {id:'c1',name:'자동차',svg:S(`
  <path d="M30 206 v-54 q0 -16 16 -16 h56 l42 -54 h118 l44 54 h42 q16 0 16 16 v54 z"/>
  <path d="M150 136 l30 -42 h44 v42 z"/><path d="M240 136 v-42 h34 l32 42 z"/>
  <circle cx="110" cy="210" r="36"/><circle cx="110" cy="210" r="13"/><circle cx="292" cy="210" r="36"/><circle cx="292" cy="210" r="13"/>
  <circle cx="356" cy="160" r="10"/><path d="M10 270 H390"/>`)},
 {id:'c2',name:'버스',svg:S(`
  <rect x="34" y="70" width="332" height="164" rx="22"/>
  <rect x="54" y="92" width="58" height="52" rx="6"/><rect x="128" y="92" width="58" height="52" rx="6"/><rect x="202" y="92" width="58" height="52" rx="6"/>
  <rect x="290" y="92" width="56" height="120" rx="6"/><path d="M34 172 H290"/>
  <circle cx="100" cy="238" r="30"/><circle cx="100" cy="238" r="10"/><circle cx="300" cy="238" r="30"/><circle cx="300" cy="238" r="10"/>`)},
 {id:'c3',name:'로켓',svg:S(`
  <path d="M168 210 q32 96 64 0 z"/>
  <path d="M152 156 l-42 64 l48 -10 z"/><path d="M248 156 l42 64 l-48 -10 z"/>
  <path d="M200 22 q64 52 52 188 h-104 q-12 -136 52 -188 z"/>
  <circle cx="200" cy="112" r="26"/><path d="M160 170 H240"/>
  ${star(70,60,16)}${star(330,80,12)}${star(80,230,10)}${star(330,240,14)}`)}
]}
];
})();
