// Story cutscenes (STORY.md). Each shot is one pixel picture (drawn in CutsceneScene) plus lines of
// dialogue. A shot with no lines advances by itself after `ms`. Rewrite the text freely.

import type { Track } from '../systems/Music';

export type ShotArt =
  | 'black' | 'home' | 'busOutside' | 'busInside' | 'busStand' | 'cabNight' | 'gateNight'
  | 'village' | 'washroom' | 'teddy' | 'teddyBack' | 'sigil' | 'choke' | 'morning' | 'bearhead';

export interface Line {
  who?: string; // speaker name; empty = narration / caption
  text: string;
}

export interface Shot {
  art: ShotArt;
  card?: string; // big centred text (title cards)
  ms?: number; // auto-advance after this long when there are no lines
  lines?: Line[];
  /** Music for this shot (crossfades). Leave out to keep the previous shot's music. */
  music?: Track | 'none';
  /** An 8-bit heartbeat under the shot (tense moments). */
  beat?: boolean;
}

// The legend's monster. "Karadi" is Tamil for bear: what the old staff call him.
export const MONSTER_NAME = 'the Karadi';

export const CUTSCENES: Record<string, Shot[]> = {
  intro: [
    { art: 'black', card: 'Diwali break.', ms: 2400, music: 'retro_journey' },
    {
      art: 'home',
      lines: [
        { text: '(Home. The last night of the break. Diyas on every window sill.)' },
        { who: 'Periyappa', text: 'Arun! MBA boy! So? Which company? Google? Amazon?' },
        { who: 'Amma', text: 'Results are still coming, Periyappa. He is preparing.' },
        { who: 'Periyappa', text: 'Preparing, preparing. In my time we just worked.' },
        { who: 'Arun', text: '(They came three weeks ago. I haven\'t opened the email since.)' },
        { who: 'Amma', text: 'Eat one more laddu, kanna. You look thin.' },
      ],
    },
    { art: 'black', card: 'Two weeks of\n"So, how are placements going?"', ms: 3000 },
    {
      art: 'busOutside',
      lines: [
        { who: 'Arun', text: 'Eight hours to Chennai. Amma packed enough murukku for eight days.' },
        { who: 'Arun', text: 'Everyone asked which company. Nobody asked how I was.' },
        { who: 'Arun', text: 'Classes start Monday. I told them I wanted a head start.' },
        { who: 'Arun', text: 'I just didn\'t want one more dinner of questions.' },
      ],
    },
    {
      art: 'busInside',
      beat: false,
      lines: [
        { text: '(Phone buzzes.)' },
        { who: 'Amma', text: 'Reached? Eat something hot. Call when you reach.' },
        { who: 'Arun', text: 'Will call, Amma.' },
        { who: 'Arun', text: '...Tomorrow.' },
      ],
    },
    { art: 'black', card: 'Chennai.\n10:40 PM', ms: 2400 },
    {
      art: 'busStand',
      lines: [
        { who: 'Arun', text: 'The bus stand at night smells of jasmine and diesel.' },
        { who: 'Arun', text: 'Every auto wants double fare after Diwali. I book a cab instead.' },
        { text: '(Somewhere a cracker goes off. Somebody\'s Diwali is still going.)' },
      ],
    },
    {
      art: 'cabNight',
      lines: [
        { who: 'Driver', text: 'GLIMPSES? At this hour, sir?' },
        { who: 'Arun', text: 'The bus was late. Long story.' },
        { who: 'Driver', text: 'Campus people don\'t come back this early. Everyone is still at home, no?' },
        { who: 'Arun', text: 'Classes start Monday. I wanted a head start.' },
        { who: 'Driver', text: 'Head start. Hm.' },
        { text: '(A long silence. The streetlights go past, one, two, three.)' },
        { who: 'Driver', text: 'My cousin worked there once. Housekeeping. Night shift.' },
        { who: 'Driver', text: 'He doesn\'t talk about it.' },
        { who: 'Driver', text: 'He doesn\'t go near washrooms at night either. Grown man.' },
        { who: 'Arun', text: '...Okay.' },
      ],
    },
    {
      art: 'gateNight',
      music: 'night_ambience',
      lines: [
        { who: 'Guard', text: 'Name?' },
        { who: 'Arun', text: 'Arun. Hostel Block 3.' },
        { who: 'Guard', text: 'Sign here. Time... eleven forty.' },
        { who: 'Guard', text: 'Mess is closed. Power is coming and going. Don\'t wander after midnight.' },
        { who: 'Guard', text: 'And use the washroom in your own block. Not the common one.' },
        { who: 'Arun', text: 'Why?' },
        { who: 'Guard', text: '...Plumbing.' },
      ],
    },
    { art: 'black', card: '11:40 PM\nGLIMPSES campus', ms: 2600 },
  ],

  // Sneha tells the legend. Played in the middle of her conversation (see SNEHA in this file).
  legend: [
    {
      art: 'village',
      music: 'horror_legend',
      lines: [
        { who: 'Sneha', text: 'Years ago there was a man from the village down the road. Everyone called him Mani.' },
        { who: 'Sneha', text: 'Every evening at six he walked here with a steel tiffin box. His wife packed it.' },
        { who: 'Sneha', text: 'Rice, rasam, a little pickle. Same thing every night.' },
        { who: 'Sneha', text: 'Night shift. Housekeeping. The old block was his.' },
      ],
    },
    {
      art: 'washroom',
      lines: [
        { who: 'Sneha', text: 'Corridors, classrooms, and last of all, the common washroom.' },
        { who: 'Sneha', text: 'He used to hum while he mopped. Old film songs.' },
        { who: 'Sneha', text: 'That night the tube lights kept flickering. And under the last sink...' },
        { who: 'Sneha', text: '...there was a teddy bear.' },
      ],
    },
    {
      art: 'teddy',
      beat: true,
      lines: [
        { who: 'Sneha', text: 'Just sitting there on the wet floor. No name tag. Nobody\'s.' },
        { who: 'Sneha', text: 'It was dry. The floor all around it was wet, and it was dry.' },
        { who: 'Sneha', text: 'He picked it up. Turned it around.' },
      ],
    },
    {
      art: 'teddyBack',
      beat: true,
      lines: [
        { who: 'Sneha', text: 'The back was stitched all over with little marks. Like writing. But not any writing.' },
        { who: 'Sneha', text: 'He didn\'t understand them. He just kept turning it in his hands.' },
      ],
    },
    {
      art: 'sigil',
      beat: true,
      lines: [
        { who: 'Sneha', text: 'One of them was an X. With a line coming out of the middle...' },
        { who: 'Sneha', text: '...that curled to the right at the end. Like a fishing rod.' },
        { who: 'Sneha', text: 'He touched that one.' },
      ],
    },
    {
      art: 'choke',
      beat: true,
      lines: [
        { who: 'Sneha', text: 'And he couldn\'t breathe.' },
        { who: 'Sneha', text: 'Like the stuffing was in his own throat.' },
        { who: 'Sneha', text: 'He went down on that floor. Clawing at his neck. Nobody heard him.' },
        { who: 'Sneha', text: 'The tube lights kept flickering the whole time.' },
      ],
    },
    {
      art: 'morning',
      lines: [
        { who: 'Sneha', text: 'In the morning, two first-years found him.' },
        { who: 'Sneha', text: 'No marks on him. Just his own hands at his own throat.' },
        { who: 'Sneha', text: 'His tiffin box was still on the sink. Unopened.' },
        { who: 'Sneha', text: 'And the bear was gone.' },
      ],
    },
    {
      art: 'bearhead',
      beat: true,
      lines: [
        { who: 'Sneha', text: 'They say it took him. Or he took it. The head became his head.' },
        { who: 'Sneha', text: 'If you are ever alone in an empty washroom, late at night...' },
        { who: 'Sneha', text: '...you might see him. A man with a bear\'s head.' },
        { who: 'Sneha', text: 'And he will follow you. Until you are not alone anymore.' },
      ],
    },
  ],
};

// Sneha's conversation on the arrival night: before the legend, and after it.
export const SNEHA: { before: Line[]; after: Line[] } = {
  before: [
    { who: 'Sneha', text: 'Oh! Someone else is back. Thank god.' },
    { who: 'Arun', text: 'Hi... sorry, have we met?' },
    { who: 'Sneha', text: 'Sneha. Same batch. Section B.' },
    { who: 'Arun', text: '(I don\'t remember a Sneha in Section B.)' },
    { who: 'Sneha', text: 'You don\'t remember me. It\'s fine. Nobody does.' },
    { who: 'Sneha', text: 'Kidding. Mostly.' },
    { who: 'Arun', text: 'Arun. I just got in. Bus from home, then a cab.' },
    { who: 'Sneha', text: 'Brave. Coming back to an empty campus in the middle of the break.' },
    { who: 'Arun', text: 'Or stupid.' },
    { who: 'Sneha', text: 'Those are the same thing at midnight.' },
    { who: 'Sneha', text: 'Can I ask you something weird?' },
    { who: 'Arun', text: 'Weirder than meeting someone by the gate at midnight?' },
    { who: 'Sneha', text: 'Have you heard of the Karadi?' },
    { who: 'Arun', text: 'The what?' },
    { who: 'Sneha', text: 'Karadi. It means bear. That\'s what the old staff here call him.' },
    { who: 'Sneha', text: 'Sit. It\'s a short story. Mostly.' },
  ],
  after: [
    { who: 'Arun', text: '...That is a horrible story.' },
    { who: 'Sneha', text: 'It\'s a campus story. Every campus has one.' },
    { who: 'Sneha', text: 'Ours just happens to be true.' },
    { who: 'Arun', text: 'Right. Sure.' },
    { who: 'Sneha', text: 'Goodnight, Arun. Use the washroom in your own block.' },
    { who: 'Arun', text: 'The guard said the same thing.' },
    { who: 'Sneha', text: 'Smart guard.' },
  ],
};

// Saturday breakfast at the mess (in-game conversation, src/systems/MessMorning.ts).
export const MESS: { talk: Line[]; cook: Line[] } = {
  talk: [
    { who: 'Sneha', text: 'Arun! You survived the night.' },
    { who: 'Arun', text: 'Barely. The pipes in Block 3 sound like someone breathing inside them.' },
    { who: 'Sneha', text: 'That\'s just Block 3. It\'s been asthmatic for years.' },
    { who: 'Sneha', text: 'Idli is good today. Well. It\'s idli.' },
    { who: 'Arun', text: 'Monday is the COMA midterm, right?' },
    { who: 'Sneha', text: 'Cost and Management Accounting. COMA. The name is a warning.' },
    { who: 'Arun', text: 'And the marketing prof with the laser pointer.' },
    { who: 'Sneha', text: 'He will ask you about the 4 Ps. Say "it depends". Works every time.' },
    { who: 'Arun', text: 'Have you started studying?' },
    { who: 'Sneha', text: 'I\'ve been here the whole break. I\'ve read every case in the library twice.' },
    { who: 'Sneha', text: 'Some of them three times. Some of them read me back.' },
    { who: 'Arun', text: '...Right.' },
    { who: 'Arun', text: 'Can I ask you something? I looked at the hostel list at the gate last night.' },
    { who: 'Arun', text: 'There\'s no Sneha on it. Not in any block. Which room are you in?' },
    { who: 'Sneha', text: '...' },
    { who: 'Sneha', text: 'I don\'t know.' },
    { who: 'Arun', text: 'You don\'t know which room you live in?' },
    { who: 'Sneha', text: 'I remember the corridor. The light at the end of it. I don\'t remember the door.' },
    { text: '(She looks down at her plate. She hasn\'t touched it.)' },
    { who: 'Sneha', text: 'Arun. Be careful the next time you sleep.' },
    { who: 'Arun', text: 'What does that mean?' },
    { who: 'Sneha', text: 'Sleep is when this place comes closest. Don\'t follow anyone you meet there.' },
    { who: 'Sneha', text: 'Not even me.' },
  ],
  cook: [
    { who: 'Cook', text: 'Thambi. Who are you talking to?' },
    { who: 'Arun', text: 'The girl. Sneha. She was sitting right here.' },
    { who: 'Cook', text: 'Only you have come in since morning. I made idli for one.' },
    { who: 'Cook', text: 'Eat. You look like you didn\'t sleep.' },
  ],
};
