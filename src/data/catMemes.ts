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
