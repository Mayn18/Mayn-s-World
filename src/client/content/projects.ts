// The shelf. Descriptions are the ones the Projects page already used; the
// stack lines and planted dates come from each repository (README, CLAUDE.md
// and the first commit).
//
// Growth stages are borrowed from digital gardens and are a judgement only the
// owner can make. They start at "budding" for both projects, which is a guess
// from the READMEs. Change them here.

export type GrowthStage = 'seedling' | 'budding' | 'evergreen';

export const GROWTH_STAGES: Record<GrowthStage, { label: string; meaning: string }> = {
  seedling: { label: 'Seedling', meaning: 'just planted, still rough' },
  budding: { label: 'Budding', meaning: 'taking shape' },
  evergreen: { label: 'Evergreen', meaning: 'settled, tended occasionally' },
};

export interface Project {
  id: string;
  title: string;
  blurb: string;
  href: string;
  linkLabel: string;
  stage: GrowthStage;
  // First commit, ISO date.
  planted: string;
  stack: readonly string[];
  // Optional short line in the owner's voice.
  status?: string;
}

export const projects: readonly Project[] = [
  {
    id: 'mayns-world',
    title: "Mayn's World",
    blurb:
      'This website, with a personal front door and a hand-built medieval town through the globe portal.',
    href: 'https://github.com/Mayn18/Mayn-s-World',
    linkLabel: 'Have a look at the source',
    stage: 'budding',
    planted: '2026-11-13',
    stack: ['React', 'TypeScript', 'Go', 'PostgreSQL'],
    status: 'Currently growing',
  },
  {
    id: 'beep-bot',
    title: 'Beep-Bot',
    blurb:
      'A cozy pixel-art chat companion in a small game world, with six themes, ambient details and saved preferences.',
    href: 'https://github.com/Mayn18/Beep-Bot',
    linkLabel: 'Visit the repository',
    stage: 'budding',
    planted: '2026-11-08',
    stack: ['Vanilla JavaScript', 'Canvas', 'No build step'],
    status: 'Frontend only, on mock replies',
  },
];
