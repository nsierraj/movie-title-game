// Words a nickname can't contain, in Spanish and English (specs/004-leaderboards/research.md R6).
// Written without accents (ñ is n). Server only, so the list never reaches the browser.
import { fold, nicknameKey } from '../src/game/nickname.ts'

/** Blocked even inside a longer word. Keep out anything found in a real name: "marica" is in Maricarmen. */
const ANYWHERE = [
  // Spanish
  'puta', 'puto', 'putit', 'pendej', 'chinga', 'chingon', 'cabron', 'culer', 'culiao', 'culiad', 'culiar', 'mierd',
  'pinche', 'joder', 'jodid', 'nalga', 'nalgon', 'mamada', 'mamaguev', 'nomames', 'gilipoll', 'cojon', 'idiot', 'estupid',
  'imbecil', 'retrasad', 'violador', 'pedofil', 'sudaca', 'sidos', 'malparid', 'gonorrea', 'verguda', 'vergudo', 'vergon',
  // English
  'fuck', 'phuck', 'fuking', 'bitch', 'biatch', 'shithead', 'bullshit', 'shitty', 'asshole', 'arsehole', 'asswipe',
  'dumbass', 'jackass', 'bastard', 'whore', 'slut', 'nigger', 'nigga', 'faggot', 'retard', 'rapist', 'dickhead',
  'cocksuck', 'pussy', 'penis', 'vagina', 'titties', 'boobs', 'wank', 'dildo', 'blowjob', 'handjob', 'cumshot',
  'jizz', 'porn', 'orgasm', 'tranny', 'wetback', 'beaner', 'pedophil', 'paedo', 'incest', 'hitler', 'neonazi',
]

/** Blocked only as a word of its own, because real names or ordinary words contain them. "anal" is out: Ana 1, Ana L. */
const WHOLE = [
  // Spanish
  'verga', 'culo', 'culito', 'culote', 'pito', 'polla', 'joto', 'jotito', 'pene', 'teta', 'mamon', 'mamona', 'marica',
  'maricon', 'maricona', 'mariquita', 'cono', 'zorra', 'perra', 'panocha', 'chichis', 'huevon', 'huevona', 'pajero',
  'mayate', 'semen', 'sexo', 'folla', 'follar', 'pedo', 'cagada', 'cagon', 'caca', 'ojete', 'furcia', 'guarra',
  // English
  'shit', 'cunt', 'dick', 'cock', 'tit', 'cum', 'anus', 'ass', 'fag', 'rape', 'twat', 'prick', 'spic', 'chink',
  'gook', 'coon', 'nazi', 'kkk', 'kys', 'fuk', 'fck', 'slag', 'skank', 'sex',
]

/** Each letter also matches its usual stand-ins, and may repeat. */
const DISGUISE: Record<string, string> = {
  a: 'a4', b: 'b8', c: 'ckq', e: 'e3', g: 'g69', i: 'i1y', k: 'kcq', l: 'l1', o: 'o0', s: 's5z', t: 't7', u: 'uv', y: 'yi', z: 'z2s',
}
const pattern = (word: string) => [...word].map((c) => `[${DISGUISE[c] ?? c}]+`).join('')

const anywhere = new RegExp(ANYWHERE.map(pattern).join('|'))
const whole = new RegExp(`^\\d*(?:${[...ANYWHERE, ...WHOLE].map(pattern).join('|')})(?:e?[sz])?\\d*$`)

export function isOffensive(name: string): boolean {
  // Letters written apart ("p u t o") read as one word.
  const words = fold(name)
    .replace(/\b([a-z0-9])[ .'-]+(?=[a-z0-9]\b)/g, '$1')
    .split(/[^a-z0-9]+/)
  return words.some((w) => anywhere.test(w) || whole.test(w)) || whole.test(nicknameKey(name))
}
