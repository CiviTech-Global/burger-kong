// Draws the wordmark and Kong, and writes every file that uses them. Needs: npm i --no-save fontkit && node studio/mark.mjs
import * as fontkit from 'fontkit'; import fs from 'fs';  import sharp from 'sharp';
const F='node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2';
const base=fontkit.create(fs.readFileSync(F));
const r=n=>+n.toFixed(1);
// Lays out a word as outlines. skip: letters left out (their boxes are returned instead)
function word(text,{wght=900,wdth=125,size=100,track=0,skip=''}){const f=base.getVariation({wght,wdth}),k=size/f.unitsPerEm;const run=f.layout(text);let x=0,d='';const boxes=[];
 run.glyphs.forEach((g,i)=>{const p=run.positions[i],b=g.bbox;const box={ch:text[i],x:x+b.minX*k,w:(b.maxX-b.minX)*k,top:-b.maxY*k,h:(b.maxY-b.minY)*k};
  if(skip.includes(text[i])){boxes.push(box)}else for(const c of g.path.commands){const a=c.args.map((v,j)=>j%2?r(-v*k):r(x+v*k));d+={moveTo:'M',lineTo:'L',quadraticCurveTo:'Q',bezierCurveTo:'C',closePath:'Z'}[c.command]+a.join(' ');}
  x+=(p.xAdvance+track)*k;});return{d,w:x-track*k,boxes,cap:f.capHeight*k};}
// The mascot. Drawn on a 200 x 200 grid; fur, skin and crown are separate so it works on any brand color.
export const kong=({mood='grin',crown=true,edge=0}={})=>{
 const eye=(x)=>`<circle cx="${x}" cy="110" r="7.5" fill="var(--ink)"/><circle cx="${x+3}" cy="107.5" r="2.3" fill="#fff"/>`, wink=x=>`<path d="M${x-11} 113q11-9 22 0" fill="none" stroke="var(--ink)" stroke-width="6" stroke-linecap="round"/>`;
 const eyes={grin:eye(77)+eye(123),wink:eye(77)+wink(123),sleep:`<path d="M66 110q11 7 22 0M112 110q11 7 22 0" fill="none" stroke="var(--ink)" stroke-width="6" stroke-linecap="round"/>`,hungry:eye(77)+eye(123)}[mood];
 const mouth={grin:`<path d="M60 145q40 10 80 0c-1 19-18 28-40 28s-39-9-40-28Z" fill="var(--ink)"/><path d="M65 147.500q35 7.500 70 0l-3 8.500q-32 6-64 0Z" fill="#fff"/>`,
  hungry:`<path d="M68 143q32 8 64 0c2 21-13 31-32 31s-34-10-32-31Z" fill="var(--ink)"/><path d="M80 164c6-9 34-9 40 0c-5 7-12 10-20 10s-15-3-20-10Z" fill="var(--red)"/>`,
  sleep:`<path d="M82 155q18 8 36 0" fill="none" stroke="var(--ink)" stroke-width="6" stroke-linecap="round"/>`}[mood]??'';
 const m=mouth||`<path d="M64 149q36 21 72-4" fill="none" stroke="var(--ink)" stroke-width="7" stroke-linecap="round"/>`;
 const hat='M55 57L47 17C46 12 51 10 54 13L75 31L96 4C98 1 102 1 104 4L125 31L146 13C149 10 154 12 153 17L145 57C118 48 82 48 55 57Z', head='M100 38C134 38 152 57 157 82C176 96 187 124 178 151C168 179 136 191 100 191S32 179 22 151C13 124 24 96 43 82C48 57 66 38 100 38Z';
 return `<g>${edge?`<g fill="var(--bg)" stroke="var(--bg)" stroke-width="${edge}" stroke-linejoin="round"><path d="${head}"/><path d="${hat}" transform="rotate(-7 100 45)"/></g>`:''}<circle cx="27" cy="104" r="11" fill="var(--fur)"/><circle cx="173" cy="104" r="11" fill="var(--fur)"/><circle cx="26" cy="104" r="5" fill="var(--skin)"/><circle cx="174" cy="104" r="5" fill="var(--skin)"/>
<path d="${head}" fill="var(--fur)"/>
<path d="M100 92C90 80 60 80 54 102C52 112 57 119 55 126C34 137 32 181 100 181S166 137 145 126C143 119 148 112 146 102C140 80 110 80 100 92Z" fill="var(--skin)"/>${eyes}
<path d="M53 97C60 84 84 86 97 97.500Q100 99.500 103 97.500C116 86 140 84 147 97" fill="none" stroke="var(--fur)" stroke-width="17" stroke-linecap="round" stroke-linejoin="round"/>
<path d="M92 124c-9-3-17 2-16 8s10 6 17 1M108 124c9-3 17 2 16 8s-10 6-17 1" fill="none" stroke="var(--ink)" stroke-width="6.500" stroke-linecap="round"/>${m}
${crown?`<g transform="rotate(-7 100 45)"><path d="${hat}" fill="var(--crown)"/><path d="M69 42c4-6 8-3 6 3c-3 4-8 3-6-3ZM97 38c1-7 6-7 7 0c-1 5-6 5-7 0ZM131 42c-4-6-8-3-6 3c3 4 8 3 6-3Z" fill="var(--ink)"/></g>`:''}</g>`;};
const V=(fur,skin,crown,ink,red='#E23B27')=>`--fur:${fur};--skin:${skin};--crown:${crown};--ink:${ink};--red:${red}`;
export const inline=(s,v)=>{const m=Object.fromEntries(v.split(';').map(x=>x.split(/:(.*)/)));return s.replace(/var\((--\w+)\)/g,(_,k)=>m[k]);};
const R='';
const top=word('BURGER',{wdth:104,size:100,track:-10}),lower=word('KONG!',{wdth:125,size:134,track:-6,skip:'O'}),W=lower.w,s=W/top.w,o=lower.boxes[0],topH=top.cap*s,gap=9,y2=topH+gap+lower.cap,hs=o.h*1.24/150,cx=o.x+o.w/2,cy=y2-lower.cap/2,H=y2+14;
const stacked=(a,b)=>`<path d="${top.d}" transform="translate(0 ${r(topH)}) scale(${s.toFixed(4)})" fill="${a}"/><path d="${lower.d}" transform="translate(0 ${r(y2)})" fill="${b}"/><g transform="translate(${r(cx-100*hs)} ${r(cy-114*hs)}) scale(${hs.toFixed(3)})">${kong({mood:'grin',edge:16})}</g>`;
const C={black:['#FFF2D9','#FFC629',V('#E23B27','#FFF2D9','#FFC629','#171717'),'#171717'],yellow:['#171717','#E23B27',V('#171717','#FFF2D9','#E23B27','#171717'),'#FFC629'],red:['#FFF2D9','#FFC629',V('#171717','#FFF2D9','#FFC629','#171717'),'#E23B27'],cream:['#171717','#E23B27',V('#171717','#FFD9A0','#E23B27','#171717'),'#FFF2D9']};
fs.mkdirSync(R+'public/brand',{recursive:true});
for(const[k,[a,b,v,bg]]of Object.entries(C)){fs.writeFileSync(R+`public/brand/wordmark-on-${k}.svg`,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${r(W)} ${r(H)}">${inline(stacked(a,b),v+';--bg:'+bg)}</svg>`);fs.writeFileSync(R+`public/brand/kong-on-${k}.svg`,`<svg xmlns="http://www.w3.org/2000/svg" viewBox="8 -4 184 200">${inline(kong({mood:'grin'}),v)}</svg>`);}
const icon=(rx,p)=>`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" rx="${rx}" fill="#FFC629"/><g transform="translate(${p} ${p+2}) scale(${(200-2*p)/200})">${inline(kong({mood:'grin'}),C.yellow[2])}</g></svg>`;
fs.writeFileSync(R+'public/icon.svg',icon(44,14));await sharp(Buffer.from(icon(0,22)),{density:200}).resize(180).png().toFile(R+'public/apple-icon.png');
// React component: same drawing, colors from CSS variables
const jsx=x=>x.replace(/stroke-width/g,'strokeWidth').replace(/stroke-linecap/g,'strokeLinecap').replace(/stroke-linejoin/g,'strokeLinejoin');
const parts=['grin','wink','sleep','hungry'].map(m=>`  ${m}: ${JSON.stringify(jsx(kong({mood:m})).replace(/strokeWidth/g,'stroke-width').replace(/strokeLinecap/g,'stroke-linecap').replace(/strokeLinejoin/g,'stroke-linejoin'))},`).join('\n');
fs.writeFileSync(R+'src/components/kong.tsx',`// Made by studio/mark.mjs. Kong and the wordmark are drawn once and colored by CSS: --fur, --skin, --crown, --ink, --red, --bg.
export type Mood = 'grin' | 'wink' | 'sleep' | 'hungry';
const KONG: Record<Mood, string> = {
${parts}
};
const WORDMARK = ${JSON.stringify(stacked('var(--word-1)','var(--word-2)'))};
export const Kong = ({ mood = 'grin', className = '', label }: { mood?: Mood; className?: string; label?: string }) => <svg className={\`kong \${className}\`} viewBox="8 -4 184 200" role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} dangerouslySetInnerHTML={{ __html: KONG[mood] }} />;
export const Wordmark = ({ className = '' }: { className?: string }) => <svg className={\`wordmark \${className}\`} viewBox="0 0 ${r(W)} ${r(H)}" aria-hidden="true" dangerouslySetInnerHTML={{ __html: WORDMARK }} />;
`);console.log(r(W),r(H));
