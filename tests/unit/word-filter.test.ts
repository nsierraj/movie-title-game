// The nickname word filter (specs/004-leaderboards SC-006): 50 offensive names in each language,
// some disguised, and 100 common names from Mexico and the US that must pass.
import { expect, test } from 'vitest'
import { isOffensive } from '../../server/word-filter.ts'

const list = (text: string) => text.split(',').map((s) => s.trim())

const SPANISH = list(`puta, Puto, PUTO99, p u t o, p.u.t.a, pu-ta, put0, pvta, puuuta, El Putito, hijueputa, pendejo,
  Pendeja, p3nd3jo, pendej0s, chingada, Chingón, ch1ngatumadre, cabrón, Kabron, c4bron, culero, kulero, culo, culos,
  Culito, verga, La Verga, v3rga, Vergón, pinche, p1nche Juan, mierda, m1erda, joto, j0to, maricón, Marica, mar1con,
  pene, p3ne, mamón, no mames, mamada, nalgas, nalg0na, idiota, 1diota, estúpido, imbécil, coño, gilipollas, zorra`)
const ENGLISH = list(`fuck, FUCK, fuuuck, f u c k, f.u.c.k, fu-ck, fvck, fucker, phuck, shit, sh1t, shiiit, bullshit, bitch,
  b1tch, B1tches, biatch, asshole, a55hole, assh0le, ass, dumbass, bastard, whore, wh0re, slut, s1ut, 5lut, nigger, n1gger,
  nigga, faggot, f4ggot, fag, retard, r3tard, dick, d1ck, Dickhead, cock, c0ck, pussy, pu55y, penis, p3nis, cunt, twat,
  boobs, b00bs, porn, p0rn, dildo, Hitler, nazi, rapist, cum`)
const FINE = list(`María, José, Guadalupe, Juan, Lupita, Francisco, Pancho, Paco, Pepe, Kike, Nacho, Concha, Chuy, Chucho, Beto,
  Memo, Toño, Lalo, Quique, Maricarmen, Marisol, Maricruz, Mari Contreras, Omar Icaza, Vergara, Sofía Vergara, Penélope,
  Pérez, Peña, Hernández, Gutiérrez, Cassandra, Analía, Ana L Garcia, Ana López, Rosa Elena, Xóchitl, Citlali, Itzel,
  Cuauhtémoc, Moctezuma, Fernanda, Alejandro, Ximena, Regina, Sebastián, Santiago, Mateo, Valentina, Camila, Renata, Tita,
  Titi, Chabela, Chava, Güero, Flaca, Tía Cuca, Abuela, Don Ramón, Socorro, Dolores, Consuelo, Refugio, Hércules, James, Mary,
  Robert, Patricia, Jennifer, Michael, Linda, Elizabeth, Ashley, Matthew, Jessica, Nigel, Hancock, Dickson, Dixon,
  Cassidy, Bass, Glass, Essex, Peter, Scott, Shirley, Mitchell, Draper, Janus, O'Brien, Mary-Ann, J.R., Canal, Class of 99,
  Ignazio, Kitty, Morgan, Chris, Christina, Abby, Isaac, Lucas, Movie Buff, Cinéfilo, Taquillera, Popcorn 7, Bond 007, JP`)

test('the lists are long enough', () => {
  expect(new Set(SPANISH).size).toBeGreaterThanOrEqual(50)
  expect(new Set(ENGLISH).size).toBeGreaterThanOrEqual(50)
  expect(new Set(FINE).size).toBeGreaterThanOrEqual(100)
})
test('blocks every offensive name', () => expect([...SPANISH, ...ENGLISH].filter((n) => !isOffensive(n))).toEqual([]))
test('allows every ordinary name', () => expect(FINE.filter(isOffensive)).toEqual([]))
test('allows ordinary names followed by a digit or an initial', () => {
  const extra = [...'0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ']
  const more = list('Ana, Eva, Luz, Paz, Mar, Tom, Tim, Sam, Al, Ed, Pam, Kim, Leo, Teo, Nico, Coco, Lola, Lalo, Cuca, Mari, Pablo, Diego, Carlos, Luis')
  const tried = [...more, ...FINE].flatMap((n) => extra.flatMap((x) => [`${n} ${x}`, ...(/\d/.test(x) ? [`${n}${x}`] : [])]))
  expect(tried.filter(isOffensive)).toEqual([])
})
