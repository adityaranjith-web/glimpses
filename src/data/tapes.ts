// What each floppy disk shows when you put it into a TV or monitor. Placeholder story beats that follow
// STORY.md (the missing batch, the batch photo, the Caretaker's diyas, the power cut, the roll call).
// Each panel is one picture (drawn in TapeScene) plus a caption. Rewrite freely.

export type PanelArt = 'gate' | 'window' | 'photo' | 'scratch' | 'diyas' | 'caretaker' | 'blackout' | 'fireworks' | 'roll' | 'cursor';

export interface Tape {
  disk: number;
  title: string;
  panels: { art: PanelArt; caption: string }[];
}

export const TAPES: Tape[] = [
  {
    disk: 1,
    title: 'DISK 1 - DIWALI BREAK',
    panels: [
      { art: 'gate', caption: 'Years ago. The last bus home left at six.' },
      { art: 'window', caption: 'By night, one hostel window was still lit.' },
      { art: 'window', caption: 'Someone had not gone home.' },
    ],
  },
  {
    disk: 2,
    title: 'DISK 2 - BATCH PHOTO',
    panels: [
      { art: 'photo', caption: 'Everyone smiled for the batch photo.' },
      { art: 'scratch', caption: 'Later, someone scratched one face out.' },
      { art: 'scratch', caption: 'Nobody remembers doing it.' },
    ],
  },
  {
    disk: 3,
    title: 'DISK 3 - THE DIYAS',
    panels: [
      { art: 'caretaker', caption: 'An old man walked the corridors with a lamp.' },
      { art: 'diyas', caption: 'He lit one diya for every empty room.' },
      { art: 'diyas', caption: '"So the place is never fully empty."' },
    ],
  },
  {
    disk: 4,
    title: 'DISK 4 - ELEVEN',
    panels: [
      { art: 'fireworks', caption: 'Fireworks over the villages.' },
      { art: 'blackout', caption: 'At eleven, the power went out.' },
      { art: 'fireworks', caption: 'The fireworks did not come down.' },
    ],
  },
  {
    disk: 5,
    title: 'DISK 5 - ROLL CALL',
    panels: [
      { art: 'roll', caption: 'The speakers began to call names.' },
      { art: 'roll', caption: 'Slowly. One at a time.' },
      { art: 'cursor', caption: 'They never reached the end of the list.' },
    ],
  },
];
