// Story cutscenes (STORY.md). Each shot is one pixel picture (drawn in CutsceneScene) plus lines of
// dialogue. A shot with no lines advances by itself after `ms`. Rewrite the text freely.

export type ShotArt =
  | 'black' | 'busOutside' | 'busInside' | 'cabNight' | 'gateNight'
  | 'washroom' | 'teddy' | 'teddyBack' | 'sigil' | 'choke' | 'bearhead';

export interface Line {
  who?: string; // speaker name; empty = narration / caption
  text: string;
}

export interface Shot {
  art: ShotArt;
  card?: string; // big centred text (title cards)
  ms?: number; // auto-advance after this long when there are no lines
  lines?: Line[];
}

// The legend's monster. "Karadi" is Tamil for bear: what the old staff call him.
export const MONSTER_NAME = 'the Karadi';

export const CUTSCENES: Record<string, Shot[]> = {
  intro: [
    { art: 'black', card: 'Diwali break.', ms: 2200 },
    { art: 'black', card: 'Two weeks at home.', ms: 2200 },
    { art: 'black', card: 'Two weeks of\n"So, how are placements going?"', ms: 3000 },
    {
      art: 'busOutside',
      lines: [
        { who: 'Arun', text: 'Eight hours to Chennai. Amma packed enough murukku for eight days.' },
        { who: 'Arun', text: 'She asked about my results again. I said they are still coming.' },
        { who: 'Arun', text: 'They came three weeks ago.' },
      ],
    },
    {
      art: 'busInside',
      lines: [
        { text: '(Phone buzzes.)' },
        { who: 'Amma', text: 'Reached? Eat something hot. Call when you reach.' },
        { who: 'Arun', text: 'Will call, Amma.' },
        { who: 'Arun', text: '...Tomorrow.' },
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
        { text: '(A long silence. Somewhere far away, a cracker goes off.)' },
        { who: 'Driver', text: 'My cousin worked there once. Housekeeping. Night shift.' },
        { who: 'Driver', text: 'He doesn\'t talk about it.' },
        { who: 'Arun', text: '...Okay.' },
      ],
    },
    {
      art: 'gateNight',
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
    { art: 'black', card: '11:40 PM\nGLIMPSES campus', ms: 2400 },
  ],

  // Sneha tells the legend. Played in the middle of her conversation (see SNEHA in this file).
  legend: [
    {
      art: 'washroom',
      lines: [
        { who: 'Sneha', text: 'Years ago, there was a man from the village down the road.' },
        { who: 'Sneha', text: 'He got a job here. Housekeeping. Night shift.' },
        { who: 'Sneha', text: 'One night, cleaning the common washroom in the old block, he found a teddy bear.' },
      ],
    },
    {
      art: 'teddy',
      lines: [
        { who: 'Sneha', text: 'Just sitting there on the wet floor. No name tag. Nobody\'s.' },
        { who: 'Sneha', text: 'He picked it up. Turned it around.' },
      ],
    },
    {
      art: 'teddyBack',
      lines: [
        { who: 'Sneha', text: 'The back was stitched all over with little marks. Like writing. But not any writing.' },
        { who: 'Sneha', text: 'He didn\'t understand them. He just kept turning it in his hands.' },
      ],
    },
    {
      art: 'sigil',
      lines: [
        { who: 'Sneha', text: 'One of them was an X. With a line coming out of the middle...' },
        { who: 'Sneha', text: '...that curled to the right at the end. Like a fishing rod.' },
        { who: 'Sneha', text: 'He touched that one.' },
      ],
    },
    {
      art: 'choke',
      lines: [
        { who: 'Sneha', text: 'And he couldn\'t breathe.' },
        { who: 'Sneha', text: 'Like the stuffing was in his own throat.' },
        { who: 'Sneha', text: 'He went down on that floor. Clawing at his neck. Nobody heard him.' },
        { who: 'Sneha', text: 'They found him there in the morning.' },
      ],
    },
    {
      art: 'bearhead',
      lines: [
        { who: 'Sneha', text: 'But the bear was gone.' },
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
