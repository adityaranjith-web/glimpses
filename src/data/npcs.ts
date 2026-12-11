import type { TaskState } from '../systems/GameState';

// Placeholder campus residents and their dialogue (all original text). Each entry's `id` matches
// the `id` property of a point object in the campus map's "npcs" layer.
export interface NpcDef {
  id: string;
  name: string;
  color: number;
  /** Pages of dialogue for the next conversation. `onClose` may change the task. */
  talk(task: TaskState, timesTalked: number): { pages: string[]; task?: TaskState };
}

const pick = <T>(list: T[], n: number) => list[n % list.length];

export const NPCS: Record<string, NpcDef> = {
  pip: {
    id: 'pip',
    name: 'Pip',
    color: 0x7ec8e3,
    talk: (_task, n) => ({
      pages: pick(
        [
          ['Welcome to GLIMPSES! Orientation was yesterday.', 'Nobody told you? Classic.'],
          ['The campus map is 40% paths and 60% "is this a shortcut or a wall?"'],
          ['The dining hall serves three flavours of dinner.', 'Brown, brownish, and Thursday.'],
        ],
        n,
      ),
    }),
  },

  moss: {
    id: 'moss',
    name: 'Moss',
    color: 0xb48ee0,
    talk: (task) => {
      switch (task) {
        case 'none':
          return {
            pages: [
              'Oh good, a human! I left my group project file in the Academic courtyard.',
              'Blue folder, a sticker that says "Final_v7_REAL". Could you grab it?',
              'I would go myself, but my legs have filed for a leave of absence.',
              'The courtyard is inside the Academic Blocks. Cut through the passage in either wing.',
            ],
            task: 'active',
          };
        case 'active':
          return { pages: ['Still looking? Academic courtyard, through the passage in a wing.', 'The lawn says "keep off", so you will see why it is empty. Allegedly.'] };
        case 'hasFile':
          return {
            pages: ['Final_v7_REAL! You have saved my semester.', 'Or at least Tuesday.'],
            task: 'done',
          };
        case 'done':
          return { pages: ['I am submitting it right now.', '...after a short nap.'] };
        default:
          return { pages: ['Long night? Go to sleep. We can talk tomorrow.'] };
      }
    },
  },

  wren: {
    id: 'wren',
    name: 'Wren',
    color: 0xe39a7e,
    talk: (_task, n) => ({
      pages: pick(
        [
          ['Block 3 WiFi works if you stand by the second window', 'and hold your laptop like a tray.'],
          ['Laundry rule: whatever you leave in the machine', 'becomes communal property by morning.'],
          ['Oh, and be back in your room before 11 PM.', 'Not a rule. Just a vibe the building has.'],
        ],
        n,
      ),
    }),
  },
};
