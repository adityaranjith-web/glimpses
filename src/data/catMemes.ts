// Professor Kaapi, the cat on the road between Hostel Block 3 and the mess. Mostly MBA memes.
// Sometimes (META_CHANCE) he says something he should not know: things about the real world on the
// player's side of the screen. All of it is read on this device only (date, clock, screen, play time);
// nothing is sent anywhere.

const MEMES: string[][] = [
  ['Cost and Management Accounting, huh?', 'COMA, huh?', 'Well. That will do that to you.'],
  ['Convince me this is not your first rodeo.'],
  ['Convince me.', 'Right now.'],
  ['Tamas. Rajas. Sattva.', '...I am mostly Tamas. Today is a Tamas day.'],
  ['Synergy.', 'Say it with me. Synergy.'],
  ['Think outside the box, they said.', 'I live in a box. It is excellent.'],
  ['Case study: a cat sits in the sun.', 'Discuss. Ten marks.'],
  ['Relative grading means I only have to be cuter than the other cats.', 'I have checked. I am.'],
  ['Is this a value-adding conversation?', 'Because I am billing you for it.'],
  ['Porter has five forces.', 'I have five naps. Same thing.'],
  ['Your CV says "team player".', 'Your posture says "group project survivor".'],
  ['Meow.', '...that was a placement answer. You would not understand.'],
];

const META_CHANCE = 0.25;
const startedAt = Date.now();

function meta(): string[] {
  const now = new Date();
  const day = now.toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const time = now.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const late = now.getHours() >= 23 || now.getHours() < 5;
  const minutes = Math.max(1, Math.round((Date.now() - startedAt) / 60000));
  const options = [
    [`It's ${day} out there.`, 'In your world, I mean. Not this one.'],
    [`Your clock says ${time}.`, late ? 'Shouldn\'t you be asleep? Arun can\'t. You can.' : 'Arun\'s clock says something else. Have you noticed?'],
    ['I know this is a simulation.', 'The grass repeats every sixteen pixels. Look.'],
    [`You've been playing for ${minutes} minute${minutes === 1 ? '' : 's'}.`, 'I have been here forever. You get used to it.'],
    [`Your screen is ${window.innerWidth} by ${window.innerHeight}.`, 'Mine is 320 by 180. We are not the same.'],
    ['Someone typed my lines.', 'They gave me better ones than they gave you.'],
    ['When you close this tab, where do I go?', '...Don\'t answer that.'],
  ];
  return options[Math.floor(Math.random() * options.length)];
}

export function kaapiTalk(): string[] {
  return Math.random() < META_CHANCE ? meta() : MEMES[Math.floor(Math.random() * MEMES.length)];
}

// Kaapi's real conversations, one per day from Saturday (Day 2). An "!" over his head means he has
// something to say. After the last one he goes back to memes (and the odd thing he shouldn't know).
import type { Line } from './cutscenes';

const K = 'Professor Kaapi';
export const KAAPI_TALKS: { from: number; lines: Line[] }[] = [
  {
    from: 2, // Saturday: simulations
    lines: [
      { who: K, text: 'Ah. The new one. Sit. No, not there, that is my spot. There.' },
      { who: 'Arun', text: '...Did that cat just talk?' },
      { who: K, text: 'Professor Kaapi. Visiting faculty. Feline Strategy and Applied Napping.' },
      { who: 'Arun', text: 'I didn\'t sleep enough. That\'s what this is.' },
      { who: K, text: 'Possibly. Tell me, Arun. Have you noticed the grass?' },
      { who: 'Arun', text: 'The grass?' },
      { who: K, text: 'It repeats. Every sixteen steps. Same tuft, same flower. Someone was in a hurry.' },
      { who: 'Arun', text: 'You\'re saying this is a simulation.' },
      { who: K, text: 'I am saying it is a campus. Same thing. Rules you did not write, a clock you cannot stop...' },
      { who: K, text: '...and everyone pretending it is all perfectly normal.' },
      { who: K, text: 'Some say the odds we are simulated are a billion to one. I say the odds are fish to no fish. Do you have a fish?' },
      { who: 'Arun', text: 'No.' },
      { who: K, text: 'Then we are both in a simulation, and only one of us is disappointed.' },
    ],
  },
  {
    from: 3, // Sunday: the MBA, and the thing Arun hasn't told anyone
    lines: [
      { who: K, text: 'Arun. You carry your shoulders like an envelope you haven\'t opened.' },
      { who: 'Arun', text: 'How would you know about that?' },
      { who: K, text: 'Cats know about unopened things. Boxes. Envelopes. Doors.' },
      { who: K, text: 'Let me guess. Results came. Not good. You told your Amma they are "still coming".' },
      { who: 'Arun', text: '...It\'s complicated.' },
      { who: K, text: 'It is an MBA. Everything here is "complicated". Then you draw a 2x2 matrix and it is "strategic".' },
      { who: K, text: 'Free consulting, since you look broke:' },
      { who: K, text: 'You are not your CGPA. You are a small, warm animal that needs sleep, rasam and someone to call.' },
      { who: 'Arun', text: 'That\'s... weirdly helpful.' },
      { who: K, text: 'I bill in fish. You may pay me later. With interest. Compound, obviously.' },
    ],
  },
  {
    from: 4, // Monday onwards: life, and the Karadi
    lines: [
      { who: K, text: 'So. You have met the girl. The one nobody remembers.' },
      { who: 'Arun', text: 'Sneha. You know her?' },
      { who: K, text: 'Everyone on this campus with whiskers knows her. The humans forget. It is a talent you have.' },
      { who: K, text: 'And she told you the story. The bear one.' },
      { who: 'Arun', text: 'The Karadi.' },
      { who: K, text: 'Karadi. Ridiculous name. "Bear." As if a real bear would bother with washrooms.' },
      { who: K, text: 'I have seen him, you know. Late, near the old block. Walks like a man. Breathes like a stuffed toy.' },
      { who: K, text: 'We have an arrangement. He does not chase cats, and I do not tell anyone his head is on backwards on Tuesdays.' },
      { who: 'Arun', text: 'That\'s a joke, right?' },
      { who: K, text: 'Half of it. Which half is your homework.' },
      { who: K, text: 'Life advice, since you are new. Never be the last one in a washroom.' },
      { who: K, text: 'Never open a box you did not pack. And call your mother.' },
      { who: 'Arun', text: '...You really are a professor.' },
      { who: K, text: 'Visiting. Always visiting. Nobody here ever really leaves.' },
    ],
  },
];

/** The conversation Kaapi wants to have now, if any. */
export function kaapiPending(day: number, heard: number, heardToday: boolean): { index: number; lines: Line[] } | null {
  if (heardToday || heard >= KAAPI_TALKS.length) return null;
  const t = KAAPI_TALKS[heard];
  return day >= t.from ? { index: heard, lines: t.lines } : null;
}
