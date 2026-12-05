import type { ReactNode } from 'react';
import { aboutFacts, aboutParagraphs, pinnedNotes, updated } from '../content/profile';
import {
  formatLogDate,
  formatLogDateFull,
  groupLogByMonth,
  LOG_KIND_LABEL,
  logbook,
  type LogEntry,
} from '../content/logbook';
import { GROWTH_STAGES, projects } from '../content/projects';
import { HomeScene } from './HomeScene';
import { StageIcon } from './StageIcon';
import { folioOf, trailPages, type PersonalPageId } from './route';

const pad = (n: number) => String(n).padStart(2, '0');

// Every page is a "spread": a narrow rail for the facts about the page (folio,
// kind of page, dates) and a reading column beside it. The rail is where the
// lived-in details go, so each page can say something true about itself.
function Spread({
  page,
  kicker,
  meta = [],
  children,
}: {
  page: PersonalPageId;
  kicker: string;
  meta?: readonly (readonly [string, string])[];
  children: ReactNode;
}) {
  const folio = folioOf(page);
  return (
    <article className={`spread spread--${page}`}>
      <div className="spread__rail">
        <p className="spread__folio">
          {folio ? `p. ${pad(folio)} / ${pad(trailPages.length)}` : 'an extra page'}
        </p>
        <p className="site-pixel-label spread__kicker">{kicker}</p>
        {meta.length > 0 && (
          <dl className="spread__meta">
            {meta.map(([term, value]) => (
              <div key={term}>
                <dt>{term}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        )}
      </div>
      <div className="spread__body">{children}</div>
    </article>
  );
}

function LogList({ entries, showDetail = true }: { entries: readonly LogEntry[]; showDetail?: boolean }) {
  return (
    <ol className="log">
      {entries.map((entry) => (
        <li key={entry.id} className="log__entry">
          <time className="log__date" dateTime={entry.date}>{formatLogDate(entry.date)}</time>
          <div className="log__body">
            <p className="log__title">
              {entry.href ? (
                <a href={entry.href} target="_blank" rel="noreferrer">
                  {entry.title} <span aria-hidden="true">↗</span>
                </a>
              ) : (
                entry.title
              )}
            </p>
            {showDetail && <p className="log__detail">{entry.detail}</p>}
            <p className="log__tags">
              <span>{entry.project}</span>
              <span className={`log__kind log__kind--${entry.kind}`}>{LOG_KIND_LABEL[entry.kind]}</span>
            </p>
            {entry.note && <p className="log__note">{entry.note}</p>}
          </div>
        </li>
      ))}
    </ol>
  );
}

// A table of contents: names, a dotted leader and a folio, with one line each
// underneath. Read in order it is also a tour of the site.
const contents = [
  { id: 'about', name: 'About me', path: '/about', line: 'Still finding the words, and happy to leave the page quiet until I do.' },
  { id: 'projects', name: 'Projects', path: '/projects', line: `${projects.length} things on the shelf, with their growth stage.` },
  { id: 'blog', name: 'Notebook', path: '/blog', line: 'A fresh page, and the workshop log in the meantime.' },
  { id: 'resume', name: 'Resume', path: '/resume', line: 'Not here yet.' },
  { id: 'contact', name: 'Contact', path: '/contact', line: 'GitHub for now.' },
] as const satisfies readonly { id: PersonalPageId; name: string; path: string; line: string }[];

export function HomePage() {
  const recent = logbook.slice(0, 4);
  return (
    <div className="site-home">
      <section className="home-masthead" aria-label="Welcome">
        <div className="home-masthead__copy">
          <p className="site-handwritten">Hello there,</p>
          <h1>Welcome to my little corner.</h1>
          <p className="home-intro">
            This is where I keep a few projects, notes as they happen, and an
            entire medieval town that&apos;s a little bigger than it looks.
          </p>
          <p className="home-aside">It&apos;s still a work in progress. Make yourself at home.</p>
          {pinnedNotes.length > 0 && (
            <ul className="site-pins" aria-label="Currently">
              {pinnedNotes.map((note) => (
                <li key={note.label}>
                  <span className="site-pixel-label">{note.label}</span>
                  {note.href ? (
                    <a href={note.href}>{note.text} <span aria-hidden="true">↗</span></a>
                  ) : (
                    <span className="site-pins__text">{note.text}</span>
                  )}
                </li>
              ))}
              {updated && (
                <li className="site-pins__tended">
                  <span className="site-pixel-label">LAST TENDED</span>
                  <time dateTime={updated}>{formatLogDateFull(updated)}</time>
                </li>
              )}
            </ul>
          )}
        </div>
        <HomeScene />
      </section>

      <div className="home-lower">
      <section className="home-section home-section--log" aria-labelledby="home-log-title">
        <div className="home-section__head">
          <h2 id="home-log-title">Fresh from the workshop log</h2>
          <a href="/blog#workshop-log">The whole log <span aria-hidden="true">→</span></a>
        </div>
        <LogList entries={recent} showDetail={false} />
      </section>

      <section className="home-section home-section--contents" aria-labelledby="home-contents-title">
        <div className="home-section__head">
          <h2 id="home-contents-title">Paths from here</h2>
        </div>
        <ol className="contents">
          {contents.map((item) => (
            <li key={item.id}>
              <a href={item.path}>
                <span className="contents__name">{item.name}</span>
                <span className="contents__leader" aria-hidden="true" />
                <span className="contents__folio">p. {pad(folioOf(item.id) ?? 0)}</span>
              </a>
              <p>{item.line}</p>
            </li>
          ))}
          <li className="contents__town">
            <a href="/world">
              <span className="contents__name">The town</span>
              <span className="contents__leader" aria-hidden="true" />
              <span className="contents__folio">↗ /world</span>
            </a>
            <p>A medieval town with 102 buildings, through the globe.</p>
          </li>
        </ol>
      </section>
      </div>
    </div>
  );
}

export function AboutPage() {
  const written = aboutParagraphs.length > 0;
  return (
    <Spread
      page="about"
      kicker="A NOTE ABOUT ME"
      meta={[['Status', written ? 'written' : 'unwritten'], ...aboutFacts.map((fact) => [fact.label, fact.value] as const)]}
    >
      {written ? (
        <>
          <h1>About me</h1>
          <div className="prose">
            {aboutParagraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          </div>
        </>
      ) : (
        <>
          <h1>I&apos;m still finding the words.</h1>
          <p className="site-page__lead">
            I haven&apos;t written a proper introduction yet. I&apos;d rather leave this
            page quiet than fill it with a bio that could belong to anyone.
          </p>
        </>
      )}
      <div className="site-margin-note">
        <span aria-hidden="true">✳</span>
        <p>
          For now, the best introduction is probably the work itself. Have a
          look at the <a href="/projects">projects</a>, or take the little
          globe to the <a href="/world">medieval town</a>.
        </p>
      </div>
    </Spread>
  );
}

export function ProjectsPage() {
  return (
    <Spread
      page="projects"
      kicker="A FEW THINGS I'VE MADE"
      meta={[['On the shelf', String(projects.length)]]}
    >
      <h1>Projects, big and small.</h1>
      <p className="site-page__lead">
        A couple of ongoing corners of the internet. More will find their way
        onto this shelf when they&apos;re ready.
      </p>
      <dl className="stage-legend" aria-label="What the growth stages mean">
        {Object.entries(GROWTH_STAGES).map(([stage, info]) => (
          <div key={stage}>
            <dt>{info.label}</dt>
            <dd>{info.meaning}</dd>
          </div>
        ))}
      </dl>
      <div className="specimens">
        {projects.map((project) => (
          <article key={project.id} className="specimen">
            <div className="specimen__tag">
              <StageIcon stage={project.stage} />
              <p className="specimen__stage">{GROWTH_STAGES[project.stage].label}</p>
              <p className="specimen__planted">
                Planted <time dateTime={project.planted}>{formatLogDateFull(project.planted)}</time>
              </p>
            </div>
            <div className="specimen__body">
              <h2>{project.title}</h2>
              {project.status && <p className="specimen__status">{project.status}</p>}
              <p>{project.blurb}</p>
              <p className="specimen__stack">{project.stack.join(' · ')}</p>
              <a href={project.href} target="_blank" rel="noreferrer">
                {project.linkLabel} <span aria-hidden="true">↗</span>
              </a>
            </div>
          </article>
        ))}
      </div>
    </Spread>
  );
}

export function NotebookPage() {
  return (
    <Spread
      page="blog"
      kicker="THE NOTEBOOK"
      meta={[['Notes', 'none yet'], ['Log entries', String(logbook.length)]]}
    >
      <h1>Things I&apos;ve been thinking.</h1>
      <div className="blog-empty">
        <span className="blog-empty__doodle" aria-hidden="true">✳</span>
        <p className="site-handwritten">A fresh page.</p>
        <p>
          No notes posted just yet. When there&apos;s something worth writing
          down, it&apos;ll show up here.
        </p>
      </div>
      <section className="workshop-log" id="workshop-log" aria-labelledby="workshop-log-title">
        <h2 id="workshop-log-title">The workshop log, meanwhile</h2>
        <p className="workshop-log__lead">
          Until there are essays, the projects keep a record. This one is taken
          from the repositories&apos; own history.
        </p>
        {groupLogByMonth(logbook).map((month) => (
          <div key={month.label} className="workshop-log__month">
            <h3>{month.label}</h3>
            <LogList entries={month.entries} />
          </div>
        ))}
      </section>
    </Spread>
  );
}

export function ResumePage() {
  return (
    <Spread page="resume" kicker="THE SHORT VERSION" meta={[['Status', 'not here yet']]}>
      <h1>Resume</h1>
      <p className="site-page__lead">
        I haven&apos;t put a resume here yet. This page will have the readable
        version and a download when it&apos;s ready.
      </p>
      <div className="resume-scribble" aria-hidden="true">
        <span /><span /><span /><i />
      </div>
    </Spread>
  );
}

export function ContactPage() {
  return (
    <Spread page="contact" kicker="THE MAILBOX" meta={[['Best for now', 'GitHub']]}>
      <h1>Say hello.</h1>
      <p className="site-page__lead">
        I haven&apos;t added a contact address here yet. For now, my GitHub
        profile is the best place to find me.
      </p>
      <a className="site-handwritten contact-link" href="https://github.com/Mayn18" target="_blank" rel="noreferrer">
        Find me on GitHub <span aria-hidden="true">↗</span>
      </a>
    </Spread>
  );
}

// A colophon says how a place was made. Everything on it is a fact from the
// repository, so it stays true without the owner having to write anything.
const colophon = [
  ['Built with', 'React, TypeScript and Vite on the front. A small Go server, using only the standard library, serves the site and its API from one address. PostgreSQL 17 sits behind the health check. It runs in Docker.'],
  ['Typefaces', 'Pixelify Sans for titles and Press Start 2P for the tiny labels, both served from this site rather than a font service. Reading text uses your system serif. Dates are in monospace.'],
  ['Colour', 'Six palettes named for six little worlds: Daytime Meadow, Cozy Night, Rainy Evening, Sunset Dream, Enchanted Forest and Snowy Cabin. The pages use the first two. The picture on the home page borrows a third at dawn and dusk.'],
  ['The town', 'A hand-built isometric town of 80 by 60 tiles and 102 buildings, drawn on a canvas. There is an opt-in Three.js version too. It lives at /world.'],
  ['Your visit', 'The site only remembers your own choices, such as light or dark, and keeps them in your browser. At the moment it runs no analytics and loads no third-party scripts.'],
  ['Where it came from', 'Beep-Bot, an earlier pixel-art project with the same six worlds, set the look.'],
] as const;

export function ColophonPage() {
  return (
    <Spread page="colophon" kicker="HOW THIS PLACE IS MADE">
      <h1>Colophon</h1>
      <dl className="colophon">
        {colophon.map(([term, text]) => (
          <div key={term}>
            <dt>{term}</dt>
            <dd>{text}</dd>
          </div>
        ))}
        <div>
          <dt>Source</dt>
          <dd>
            All of it is on{' '}
            <a href="https://github.com/Mayn18/Mayn-s-World" target="_blank" rel="noreferrer">GitHub</a>.
          </dd>
        </div>
      </dl>
    </Spread>
  );
}

export function NotFoundPage() {
  return (
    <article className="spread spread--missing">
      <div className="spread__rail">
        <p className="spread__folio">p. ??</p>
        <p className="site-pixel-label spread__kicker">WRONG TURN</p>
      </div>
      <div className="spread__body">
        <h1>This page wandered off.</h1>
        <p className="site-page__lead"><a href="/">Let&apos;s head home.</a></p>
      </div>
    </article>
  );
}
