// The workshop log: what actually happened in the repositories, newest first.
//
// Every entry here is taken from the projects' own history (commit dates and
// messages, and the decision records in docs/decisions.md). It is written in a
// neutral voice on purpose. The best improvement is for the owner to rewrite
// entries in their own words, or add a `note` with what it was like.

export type LogKind = 'start' | 'build' | 'decision' | 'fix' | 'docs';

export const LOG_KIND_LABEL: Record<LogKind, string> = {
  start: 'new',
  build: 'built',
  decision: 'decided',
  fix: 'fixed',
  docs: 'written',
};

export interface LogEntry {
  id: string;
  // ISO date (YYYY-MM-DD).
  date: string;
  project: "Mayn's World" | 'Beep-Bot';
  kind: LogKind;
  title: string;
  detail: string;
  href?: string;
  // In the owner's own words. Shown under the entry when present.
  note?: string;
}

export const logbook: readonly LogEntry[] = [
  {
    id: '2026-12-01-site',
    date: '2026-12-01',
    project: "Mayn's World",
    kind: 'build',
    title: 'A personal front door',
    detail:
      'The site gets a home at / with its own pages and a dark mode, and the medieval town moves to /world. An opt-in Three.js renderer for the town arrives the same day.',
  },
  {
    id: '2026-11-27-keep',
    date: '2026-11-27',
    project: "Mayn's World",
    kind: 'fix',
    title: 'The town redesign lands',
    detail:
      'The town redesign branch is merged (pull request 7), with a last fix to how a turret of Highmere Keep is hidden behind nearer buildings.',
    href: 'https://github.com/Mayn18/Mayn-s-World/pull/7',
  },
  {
    id: '2026-11-25-audit',
    date: '2026-11-25',
    project: "Mayn's World",
    kind: 'docs',
    title: 'An audit of the town',
    detail: 'A structural integrity audit of the town is written down as twenty numbered findings.',
  },
  {
    id: '2026-11-23-ambient',
    date: '2026-11-23',
    project: "Mayn's World",
    kind: 'build',
    title: 'The town starts to move',
    detail:
      'Ambient animation foundations go in, followed by fixes for alignment, responsive controls and animation levels of detail.',
  },
  {
    id: '2026-11-22-light',
    date: '2026-11-22',
    project: "Mayn's World",
    kind: 'build',
    title: 'Light, shadow and a cathedral',
    detail:
      'Daytime lighting and shadows, a theme foundation, more varied buildings and a refined Gothic cathedral.',
  },
  {
    id: '2026-11-20-redesign',
    date: '2026-11-20',
    project: "Mayn's World",
    kind: 'build',
    title: 'The town, redesigned in stages',
    detail:
      'A terraced castle hill and fortress, architectural families for housing, new roads and a market, richer riverbanks, and everyday-life props such as villagers, fields and forests.',
  },
  {
    id: '2026-11-19-pixels',
    date: '2026-11-19',
    project: "Mayn's World",
    kind: 'decision',
    title: 'Back to clean, flat shading',
    detail:
      'A pixel-art baking pipeline draws roads, paving, stairs, ramps and bridges, and the art direction returns to clean flat-shaded surfaces.',
  },
  {
    id: '2026-11-18-iso',
    date: '2026-11-18',
    project: "Mayn's World",
    kind: 'decision',
    title: 'The isometric world becomes the home page',
    detail:
      'The complete 80 by 60 tile terrain renders in the browser, and the isometric world becomes the full-window home page (ADR-017).',
  },
  {
    id: '2026-11-15-meadow',
    date: '2026-11-15',
    project: "Mayn's World",
    kind: 'build',
    title: 'A meadow and accessible navigation',
    detail:
      'The Daytime Meadow visual foundation, with palette-driven themes and keyboard-friendly navigation (ADR-015).',
  },
  {
    id: '2026-11-14-go',
    date: '2026-11-14',
    project: "Mayn's World",
    kind: 'decision',
    title: 'The backend moves from Hono to Go',
    detail:
      'The Hono server is removed in favour of Go with net/http (ADR-013). A Docker image and a Compose stack with PostgreSQL 17 and a database-aware health check follow.',
  },
  {
    id: '2026-11-13-foundation',
    date: '2026-11-13',
    project: "Mayn's World",
    kind: 'start',
    title: 'Documents before code',
    detail:
      'The first commits are requirements, architecture and visual-design documents and GitHub templates, then a small React page that checks the server is alive.',
  },
  {
    id: '2026-11-08-beep',
    date: '2026-11-08',
    project: 'Beep-Bot',
    kind: 'start',
    title: 'Beep-Bot, with six worlds',
    detail:
      'A pixel-art chat companion with six switchable worlds, each with its own painted background, palette and ambient animation.',
    href: 'https://github.com/Mayn18/Beep-Bot',
  },
];

const MONTHS = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
] as const;

// "2026-11-27" -> "27 Nov". Parsed by hand so the visitor's time zone can never
// move a date to the day before or after.
export function formatLogDate(iso: string): string {
  const [year, month, day] = iso.split('-').map(Number);
  if (!year || !month || !day || month < 1 || month > 12) return iso;
  return `${day} ${MONTHS[month - 1]}`;
}

export function formatLogDateFull(iso: string): string {
  const short = formatLogDate(iso);
  return short === iso ? iso : `${short} ${iso.slice(0, 4)}`;
}

export function logYearMonth(iso: string): string {
  const [year, month] = iso.split('-').map(Number);
  if (!year || !month || month < 1 || month > 12) return iso;
  return `${MONTHS[month - 1]} ${year}`;
}

export interface LogMonth {
  label: string;
  entries: LogEntry[];
}

export function groupLogByMonth(entries: readonly LogEntry[]): LogMonth[] {
  const months: LogMonth[] = [];
  for (const entry of entries) {
    const label = logYearMonth(entry.date);
    const last = months[months.length - 1];
    if (last && last.label === label) last.entries.push(entry);
    else months.push({ label, entries: [entry] });
  }
  return months;
}
