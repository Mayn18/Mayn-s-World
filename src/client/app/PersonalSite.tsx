import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { applyTheme, themeVariables, themes } from '../world/themes';
import {
  folioOf,
  personalPageFromPath,
  personalPages,
  trailAround,
  type PersonalPageId,
} from './route';
import { loadSiteColorMode, saveSiteColorMode } from './siteColorMode';
import { updated } from '../content/profile';
import { formatLogDateFull } from '../content/logbook';
import {
  AboutPage,
  ColophonPage,
  ContactPage,
  HomePage,
  NotebookPage,
  NotFoundPage,
  ProjectsPage,
  ResumePage,
} from './SitePages';
import './personal-site.css';

const SITE_NAME = "Mayn's World";

function pageContent(page: PersonalPageId | null) {
  switch (page) {
    case 'home': return <HomePage />;
    case 'about': return <AboutPage />;
    case 'projects': return <ProjectsPage />;
    case 'blog': return <NotebookPage />;
    case 'resume': return <ResumePage />;
    case 'contact': return <ContactPage />;
    case 'colophon': return <ColophonPage />;
    default: return <NotFoundPage />;
  }
}

// "Turn the page": the notebook can be read in order as well as by menu.
function Trail({ page }: { page: PersonalPageId | null }) {
  const around = trailAround(page);
  if (!around) return null;
  const { previous, next } = around;
  const pad = (n: number | null) => String(n ?? 0).padStart(2, '0');
  return (
    <nav className="site-trail" aria-label="Turn the page">
      {page !== 'home' ? (
        <a className="site-trail__previous" href={previous.path} rel="prev">
          <span className="site-trail__hint"><span aria-hidden="true">←</span> p. {pad(folioOf(previous.id))}</span>
          <span className="site-trail__name">{previous.label}</span>
        </a>
      ) : <span />}
      <a className="site-trail__next" href={next.path} rel="next">
        <span className="site-trail__hint">{page === 'contact' ? 'back to the start' : `p. ${pad(folioOf(next.id))}`} <span aria-hidden="true">→</span></span>
        <span className="site-trail__name">{next.label}</span>
      </a>
    </nav>
  );
}

export function PersonalSite() {
  const [navigationOpen, setNavigationOpen] = useState(false);
  const [colorMode, setColorMode] = useState(loadSiteColorMode);
  const siteRef = useRef<HTMLDivElement>(null);
  const currentPage = personalPageFromPath(window.location.pathname);

  useLayoutEffect(() => {
    const site = siteRef.current;
    if (!site) return;
    if (colorMode === 'dark') {
      applyTheme(site, themes['cozy-night']);
      return;
    }
    for (const name of Object.keys(themeVariables(themes['cozy-night']))) {
      site.style.removeProperty(name);
    }
    delete site.dataset.theme;
  }, [colorMode]);

  // Each page gets its own tab title, so history and bookmarks read sensibly.
  useEffect(() => {
    const label = personalPages.find((page) => page.id === currentPage)?.label;
    document.title = currentPage === 'home' ? SITE_NAME : label ? `${label} · ${SITE_NAME}` : `Lost · ${SITE_NAME}`;
  }, [currentPage]);

  // The browser tries to jump to #workshop-log before React has drawn it, so do
  // it once the page exists.
  useEffect(() => {
    const id = decodeURIComponent(window.location.hash.slice(1));
    if (id) document.getElementById(id)?.scrollIntoView();
  }, [currentPage]);

  const toggleColorMode = () => {
    const next = colorMode === 'dark' ? 'light' : 'dark';
    setColorMode(next);
    saveSiteColorMode(next);
  };

  return (
    <div className="personal-site" data-color-mode={colorMode} ref={siteRef}>
      <a className="site-skip" href="#main-content">Skip to content</a>
      <header className="site-header">
        <div className="site-header__inner">
          <a className="site-brand" href="/" aria-label="Mayn's World home">
            <span className="site-brand__mark" aria-hidden="true"><span /></span>
            <span className="site-brand__wordmark">Mayn&apos;s World</span>
          </a>
          <button
            className="site-menu-toggle"
            type="button"
            aria-expanded={navigationOpen}
            aria-controls="site-navigation"
            onClick={() => setNavigationOpen((open) => !open)}
          >
            <span>{navigationOpen ? 'Close' : 'Menu'}</span>
            <span className="site-menu-toggle__icon" aria-hidden="true">{navigationOpen ? '×' : '≡'}</span>
          </button>
          <nav
            className={`site-nav${navigationOpen ? ' is-open' : ''}`}
            id="site-navigation"
            aria-label="Main navigation"
          >
            {personalPages.filter((page) => page.inNav).map((page) => (
              <a
                key={page.id}
                href={page.path}
                aria-current={currentPage === page.id ? 'page' : undefined}
                onClick={() => setNavigationOpen(false)}
              >
                {page.label}
              </a>
            ))}
          </nav>
          <div className="site-header__tools">
            <button
              className="site-mode-toggle"
              type="button"
              aria-label={`Switch to ${colorMode === 'dark' ? 'light' : 'dark'} mode`}
              aria-pressed={colorMode === 'dark'}
              onClick={toggleColorMode}
            >
              <span aria-hidden="true">{colorMode === 'dark' ? '☼' : '☾'}</span>
              <span>{colorMode === 'dark' ? 'Light' : 'Dark'}</span>
            </button>
            <a className="site-header__world" href="/world">A little town <span aria-hidden="true">↗</span></a>
          </div>
        </div>
      </header>
      <main className="site-main" id="main-content" tabIndex={-1}>
        {pageContent(currentPage)}
        <Trail page={currentPage} />
      </main>
      <footer className="site-footer">
        <a href="/">Mayn&apos;s World</a>
        <span>
          Thanks for stopping by.
          {updated && <> Last tended <time dateTime={updated}>{formatLogDateFull(updated)}</time>.</>}
        </span>
        <span className="site-footer__links">
          <a href="/colophon">Colophon</a>
          <a href="/world">Or take a tiny detour <span aria-hidden="true">↗</span></a>
        </span>
      </footer>
      {/* On the home page the globe sits on the table in the picture instead. */}
      {currentPage !== 'home' && (
        <a className="world-portal" href="/world" aria-label="Enter the World: explore the medieval town">
          <span className="world-portal__label">Enter the World</span>
          <span className="world-portal__globe" aria-hidden="true">
            <svg viewBox="0 0 32 32" shapeRendering="crispEdges">
              <circle cx="16" cy="16" r="13" fill="var(--c-sky-mid)" stroke="var(--c-border)" strokeWidth="2" />
              <path d="M7 12h5v-3h4v5h-3v4H9v5H6v-8h2zM19 18h4v-3h4v7h-3v3h-5z" fill="var(--c-grass)" />
              <path d="M9 5h4v2H9zM22 8h3v2h-3z" fill="var(--c-cloud)" />
              <path d="M15 3h2v3h-2zM28 15h2v2h-2zM4 20h2v2H4z" fill="var(--c-flower-yellow)" />
            </svg>
          </span>
        </a>
      )}
    </div>
  );
}
