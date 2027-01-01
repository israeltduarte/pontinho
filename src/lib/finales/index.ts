import { sunflower } from './1';
import { sky } from './2';
import { castle } from './3';
import { lanterns } from './4';
import { silent } from './5';
import { sea } from './6';
import { moon } from './7';
import type { MakeFinale } from './kit';

/** A posição na lista é o que `drawFinale` sorteia: só acrescentar no fim, e manter `FINALES` em dia. */
export const finales: MakeFinale[] = [sunflower, sky, castle, lanterns, silent, sea, moon];
