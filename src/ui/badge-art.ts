// The badges' drawings, approved by the owner on 2026-12-30 (specs/012-redesign/step-2-look.md).
// Each is the medal's color and an icon, as SVG in a 96 by 96 box.
const P = '#d6006f'
const D = '#a10053'
const Y = '#ffc21a'
const T = '#007f7a'
const C = '#fff6e0'
const K = '#211a2c' // the outline
const R = '#e4483b'
const B = '#4b7be0'
const N = '#2a2036'
const k=`stroke="${K}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`
const f = (d: string, c: string) => `<path d="${d}" fill="${c}" ${k}/>`
const l = (d: string, c = K, w = 3) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`
const tx = (x: number, y: number, s: number, t: string, c = K) => `<text x="${x}" y="${y}" font-size="${s}" fill="${c}" text-anchor="middle" font-weight="800" font-family="'Avenir Next Condensed','Roboto Condensed','Arial Narrow',sans-serif">${t}</text>`
const heart='M48 70C30 58 25 49 25 41a11.5 11.5 0 0 1 23-3 11.5 11.5 0 0 1 23 3c0 8-5 17-23 29Z'
const star = (x: number, y: number, r: number) => {let d='';for(let i=0;i<10;i++){const a=-Math.PI/2+i*Math.PI/5,q=i%2?r*.45:r;d+=(i?'L':'M')+(x+q*Math.cos(a)).toFixed(1)+' '+(y+q*Math.sin(a)).toFixed(1)}return d+'Z'}

export const BADGE_ART: Record<string, [color: string, icon: string]> = {
  'opening-night': [T,
 f('M25 28h46v40H25Z',N)+f(star(48,49,12),Y)+f('M25 28h17Q41 52 25 61ZM71 28H54q1 24 17 33Z',P)+f('M22 24h52v8H22Z',D)],
  'full-marquee': [P,
 f('M38 62h20v9H38Z',D)+f('M23 31h50v31H23Z',C)+`<path d="M27.5 35.5h41v22h-41Z" fill="none" stroke="${P}" stroke-width="3" stroke-dasharray="0 5.5" stroke-linecap="round"/>`+tx(48,54.5,22,'10')+f(star(48,27,8),Y)],
  'double-feature': [B,
 `<g transform="rotate(-14 48 48)">${f('M24 28h42v7a4 4 0 0 0 0 8v7H24v-7a4 4 0 0 0 0-8Z',Y)}${tx(45,45,17,'ES')}</g><g transform="rotate(8 48 56)">${f('M31 49h42v7a4 4 0 0 0 0 8v7H31v-7a4 4 0 0 0 0-8Z',P)}${tx(52,66,17,'EN','#fff')}</g>`],
  'hard-to-beat': [Y,
 f('M35 60h25v13H35Z',C)+f('M34 61c-8-8-12-18-9-26 3-9 13-12 25-11 13 1 20 8 20 19 0 8-4 12-9 18Z',R)+f('M28 44c-1-6 10-9 16-4 5 5 1 12-6 11',R)+l('M57 32q6 3 6 9','#fff')],
  'not-a-scratch': [T,
 f('M48 23l25 8c0 21-7 35-25 43-18-8-25-22-25-43Z',C)+`<g transform="translate(14.4 15) scale(.7)">${f(heart,P)}${l('M33 41q0-6 5-7','#fff',4)}</g>`],
  'not-from-madrid': [R,
 f('M45 56h6v18h-6Z',C)+f('M22 32h52v24H22Z','#fff')+tx(48,48,11.5,'MADRID')+l('M25 60 71 28',K,8)+l('M25 60 71 28',Y,4)],
  'lost-in-translation': [Y,
 f('M22 28h30v21H36l-8 8v-8h-6Z',P)+tx(37,43,12.5,'¡Ah!','#fff')+f('M44 47h30v20h-6v8l-8-8H44Z','#fff')+tx(59,61.5,12.5,'¿Eh?')],
  'movie-buff': [P,
 l('M50 70h23',K,9)+l('M50 70h23',C,3.5)+`<circle cx="47" cy="48" r="23" fill="${C}" ${k}/>`+[0,72,144,216,288].map(a=>`<circle cx="${(47+13*Math.sin(a*Math.PI/180)).toFixed(1)}" cy="${(48-13*Math.cos(a*Math.PI/180)).toFixed(1)}" r="5.2" fill="${N}"/>`).join('')+`<circle cx="47" cy="48" r="3" fill="${P}"/>`],
  'large-popcorn': [B,
 [[36,37],[60,37],[48,30],[42,40],[54,40]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="8" fill="#fff3cf" ${k}/>`).join('')+f('M29 42h38l-5 31H34Z','#fff')+`<path d="M36 43.5h7l2 28h-6ZM53 43.5h7l-3 28h-6Z" fill="${P}"/>`+f('M29 42h38l-5 31H34Z','none')],
  'the-sequel': [T,
 f('M24 42h48v29H24Z',N)+`<g transform="rotate(-10 24 42)">${f('M24 31h48v10H24Z',C)}<path d="m33 32-5 8h7l5-8ZM48 32l-5 8h7l5-8ZM63 32l-5 8h7l5-8Z" fill="${K}"/></g>`+tx(48,65.5,26,'2',Y)],
  'the-return': [P,
 f('M25 30h46v41H25Z','#fff')+f('M25 30h46v11H25Z',Y)+l('M36 25v9M60 25v9')+l('M59 63H45a7 7 0 0 1 0-14h11',T,5)+l('m52 43 6 6-6 6',T,5)],
  'happy-ending': [N,
 `<circle cx="48" cy="50" r="17" fill="${Y}" ${k}/>`+l('M48 24v5M27 32l4 4M69 32l-4 4M21 49h5M70 49h5',Y,4)+f('M21 55q13-8 27 0t27 0v12q-12 8-27 8t-27-8Z',P)+tx(48,70,15,'FIN','#fff')],
  'marathon': [Y,
 f('M43 21h10v8H43Z',P)+l('m66 31 4-4',K,5)+`<circle cx="48" cy="50" r="23" fill="#fff" ${k}/>`+`<circle cx="48" cy="50" r="17" fill="none" stroke="${P}" stroke-width="4" stroke-dasharray="80 107" transform="rotate(-90 48 50)"/>`+tx(48,56.5,18,'50')],
  'lost-both-ways': [B,
 f('M45 24h6v50h-6Z',C)+f('M27 28h36l8 7-8 7H27Z',Y)+tx(46,39.5,13,'EN ?')+f('M69 47H33l-8 7 8 7h36Z',P)+tx(50,58.5,13,'ES ?','#fff')],
  'film-critic': [T,
 f('M25 25h34v42H25Z','#fff')+l('M32 34h20M32 42h9',K,3)+l('M64 65l8 8',K,9)+l('M64 65l8 8',Y,4)+`<circle cx="55" cy="54" r="14" fill="${C}" ${k}/>`+l('m50 49 10 10M60 49 50 59',R,4.5)],
  'all-day-ticket': [R,
 `<g transform="rotate(-8 48 48)">${f('M20 33h56v9a5.5 5.5 0 0 0 0 11v10H20V53a5.5 5.5 0 0 0 0-11Z',C)}<circle cx="35" cy="48" r="6" fill="${Y}" ${k}/>${l('M35 37.5v1M35 57.5v1M25.5 48h-.5M45 48h.5')}${l('M50 37v22',K,2)}${f('M66 53a8 8 0 1 1-5-13 7 7 0 0 0 5 13Z',B)}</g>`],
  'cult-classic': [N,
 f('M20 32h56v34H20Z',P)+f('M27 37h42v14H27Z',C)+tx(48,48.5,11,'CULTO')+f('M32 55h32v11H32Z',Y)+`<circle cx="40" cy="60.5" r="2.6" fill="${K}"/><circle cx="56" cy="60.5" r="2.6" fill="${K}"/>`],
  'blockbuster': [P,
 l('M35 32H25q0 14 13 16M61 32h10q0 14-13 16',K,7)+l('M35 32H25q0 14 13 16M61 32h10q0 14-13 16',Y,2.5)+f('M44 54h8v10h-8Z',Y)+f('M34 26h28v15q0 15-14 15T34 41Z',Y)+f('M35 64h26v9H35Z',N)+f(star(48,40,8),'#fff')],
}
