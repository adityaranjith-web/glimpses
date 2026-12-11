import { kaapiTalk } from './catMemes';

// Everyone (and every animal) wandering the campus by day. Placeholders for now: each entry has a
// stable id so it can later get its own character, schedule and dialogue (see STORY.md).
//
// `sheet` is a PNG name from assets/characters/** or assets/placeholder/animals/ (without .png).

export type ResidentKind = 'human' | 'cat' | 'dog';

export interface ResidentDef {
  id: string;
  name: string;
  kind: ResidentKind;
  sheet: string;
  lines: string[][]; // conversations; one is picked each time you talk
  /** Instead of `lines`: a conversation made up each time you talk. */
  talk?: () => string[];
  /** Stays near this door (its name in the campus map), within a few tiles. */
  home?: string;
}

// Placeholder lines, shared until each person gets their own.
const STUDENT_LINES = [
  ['Everyone went home for the break.', 'The mess is serving one dish. It is called "dish".'],
  ['Placement prep? Same. Mostly I prep snacks.'],
  ['The library closes early this week.', 'I am pretending that is why I am out here.'],
  ['Happy Diwali, if I forget to say it later.'],
  ['Have you seen the cats? They own this campus now.'],
  ['My roommate left his plant with me.', 'I have already named it and I am scared of it.'],
];
const CAT_LINES = [['Mrrp.'], ['The cat looks at you, then at your pockets.'], ['Prrrrr.'], ['It blinks slowly. You feel chosen.'], ['Mew!']];
const DOG_LINES = [['Woof!'], ['The dog wags so hard its whole back half wags too.'], ['It sniffs your shoes very seriously.']];

const humans: [string, string, string][] = [
  ['res_01', 'Arjun', 'char1_a'],
  ['res_02', 'Kavya', 'char10_a'],
  ['res_03', 'Rohan', 'char5_a'],
  ['res_04', 'Ishita', 'char6_a'],
  ['res_05', 'Dev', 'char1_b'],
  ['res_06', 'Tara', 'char10_b'],
  ['res_07', 'Nikhil', 'char5_b'],
  ['res_08', 'Ananya', 'char6_b'],
  ['res_09', 'Sameer', 'char10'],
  ['res_10', 'Priya', 'char10_b'],
  ['res_11', 'Kabir', 'char6'],
  ['res_12', 'Zoya', 'char5'],
];

const cats: [string, string][] = [
  ['Biscuit', 'cat_ginger'], ['Chai', 'cat_tabby'], ['Ladoo', 'cat_ginger'], ['Pepper', 'cat_black'],
  ['Mishti', 'cat_white'], ['Barfi', 'cat_calico'], ['Smoky', 'cat_grey'], ['Jalebi', 'cat_ginger'],
  ['Kaju', 'cat_white'], ['Noodle', 'cat_tabby'], ['Shadow', 'cat_black'], ['Rasgulla', 'cat_white'],
  ['Masala', 'cat_calico'], ['Toast', 'cat_ginger'], ['Pixel', 'cat_grey'], ['Momo', 'cat_tabby'],
  ['Kulfi', 'cat_white'], ['Ink', 'cat_black'], ['Peda', 'cat_calico'], ['Ghee', 'cat_ginger'],
];

const dogs: [string, string][] = [
  ['Bhoora', 'dog_campus'],
  ['Kaalu', 'dog_dark'],
];

export const RESIDENTS: ResidentDef[] = [
  // the philosopher cat on the road between your hostel and the mess
  { id: 'cat_kaapi', name: 'Professor Kaapi', kind: 'cat', sheet: 'cat_tabby', lines: [], talk: kaapiTalk, home: 'door_h4' },
  ...humans.map(([id, name, sheet]) => ({ id, name, kind: 'human' as const, sheet, lines: STUDENT_LINES })),
  ...cats.map(([name, sheet], i) => ({ id: `cat_${String(i + 1).padStart(2, '0')}`, name, kind: 'cat' as const, sheet, lines: CAT_LINES })),
  ...dogs.map(([name, sheet], i) => ({ id: `dog_${i + 1}`, name, kind: 'dog' as const, sheet, lines: DOG_LINES })),
];

// Sheets for the player and the story NPCs (src/data/npcs.ts ids).
export const PLAYER_SHEET = 'char1';
export const STORY_SHEETS: Record<string, string> = { pip: 'char5', moss: 'char10', wren: 'char6' };
