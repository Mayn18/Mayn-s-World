import { useLayoutEffect, useRef, useState } from 'react';
import { applyTheme, themeVariables, themes } from '../world/themes';
import { personalPageFromPath, personalPages, type PersonalPageId } from './route';
import { loadSiteColorMode, saveSiteColorMode } from './siteColorMode';
import './personal-site.css';

function WindowIllustration() {
  return (
    <figure className="site-window">
      <svg
        viewBox="0 0 360 270"
        role="img"
        aria-labelledby="window-title window-description"
        shapeRendering="crispEdges"
      >
        <title id="window-title">A little view into Mayn&apos;s World</title>
        <desc id="window-description">
          A sunny pixel-art landscape with a path, trees and a small house.
        </desc>
        <rect x="34" y="24" width="292" height="208" fill="var(--c-border)" />
        <rect x="42" y="32" width="276" height="192" fill="var(--c-paper)" />
        <rect x="54" y="44" width="252" height="148" fill="var(--c-sky-mid)" />
        <rect x="244" y="58" width="24" height="24" fill="var(--c-flower-yellow)" />
        <rect x="76" y="62" width="32" height="8" fill="var(--c-cloud)" />
        <rect x="84" y="54" width="24" height="8" fill="var(--c-cloud)" />
        <rect x="204" y="92" width="42" height="8" fill="var(--c-cloud)" />
        <rect x="212" y="84" width="26" height="8" fill="var(--c-cloud)" />
        <path d="M54 144h38v-16h38v12h30v-24h42v18h38v-16h40v74H54z" fill="var(--c-grass-light)" />
        <path d="M54 164h54v-12h32v10h44v-18h40v10h34v-12h48v50H54z" fill="var(--c-grass)" />
        <path d="M156 192h28v-18h-10v-16h16v16h8v18h14v8h-56z" fill="var(--c-path)" />
        <rect x="104" y="120" width="34" height="32" fill="var(--c-wall)" />
        <path d="M98 122h46v-8h-8v-8h-8v-8h-16v8h-8v8h-6z" fill="var(--c-roof)" />
        <rect x="110" y="132" width="8" height="10" fill="var(--c-glass)" />
        <rect x="126" y="136" width="8" height="16" fill="var(--c-wood-dark)" />
        <rect x="78" y="128" width="12" height="36" fill="var(--c-trunk)" />
        <rect x="68" y="110" width="32" height="18" fill="var(--c-leaf)" />
        <rect x="72" y="102" width="24" height="8" fill="var(--c-leaf-light)" />
        <rect x="260" y="126" width="12" height="38" fill="var(--c-trunk)" />
        <rect x="248" y="108" width="36" height="18" fill="var(--c-leaf)" />
        <rect x="256" y="100" width="22" height="8" fill="var(--c-leaf-light)" />
        <rect x="54" y="192" width="252" height="8" fill="var(--c-wood)" />
        <rect x="42" y="208" width="276" height="8" fill="var(--c-paper-shade)" />
        <rect x="66" y="200" width="8" height="8" fill="var(--c-border)" />
        <rect x="274" y="200" width="8" height="8" fill="var(--c-border)" />
        <rect x="54" y="224" width="252" height="8" fill="var(--c-border)" />
        <rect x="42" y="232" width="276" height="8" fill="var(--c-border)" />
      </svg>
      <figcaption>Today&apos;s view from here</figcaption>
      <span className="site-window__spark" aria-hidden="true">✦</span>
    </figure>
  );
}

function HomePage() {
  return (
    <div className="site-home">
      <div className="site-home__copy">
        <p className="site-handwritten">Hello there,</p>
        <h1>Welcome to<br />my little corner.</h1>
        <p className="site-home__intro">
          This is where I keep a few projects, notes as they happen, and an
          entire medieval town that&apos;s a little bigger than it looks.
        </p>
        <p className="site-home__aside">
          It&apos;s still a work in progress. Make yourself at home.
        </p>
        <p className="site-home__now">
          <span className="site-pixel-label">CURRENTLY TINKERING WITH</span>
          <a href="/projects">Mayn&apos;s World <span aria-hidden="true">↗</span></a>
        </p>
      </div>
      <WindowIllustration />
      <nav className="site-home__notebook" aria-label="A few places to start">
        <span className="site-pixel-label">IF YOU&apos;RE NEW HERE</span>
        <a href="/about">A little about me <span aria-hidden="true">↗</span></a>
        <a href="/projects">Things I&apos;ve made <span aria-hidden="true">↗</span></a>
        <a href="/blog">Notes from the notebook <span aria-hidden="true">↗</span></a>
      </nav>
    </div>
  );
}

function AboutPage() {
  return (
    <article className="site-page site-page--about">
      <p className="site-pixel-label">A NOTE ABOUT ME</p>
      <h1>I&apos;m still finding<br />the words.</h1>
      <p className="site-page__lead">
        I haven&apos;t written a proper introduction yet. I&apos;d rather leave this
        page quiet than fill it with a bio that could belong to anyone.
      </p>
      <div className="site-margin-note">
        <span aria-hidden="true">✳</span>
        <p>
          For now, the best introduction is probably the work itself. Have a
          look at the <a href="/projects">projects</a>, or take the little
          globe to the <a href="/world">medieval town</a>.
        </p>
      </div>
    </article>
  );
}

function ProjectsPage() {
  return (
    <article className="site-page site-page--projects">
      <p className="site-pixel-label">A FEW THINGS I&apos;VE MADE</p>
      <h1>Projects, big<br />and small.</h1>
      <p className="site-page__lead">
        A couple of ongoing corners of the internet. More will find their way
        onto this shelf when they&apos;re ready.
      </p>
      <div className="project-list">
        <article className="project-entry">
          <span className="project-entry__number">01</span>
          <div>
            <h2>Mayn&apos;s World <span className="project-entry__status">CURRENTLY GROWING</span></h2>
            <p>
              This website, with a personal front door and a hand-built
              medieval town through the globe portal.
            </p>
            <a href="https://github.com/Mayn18/Mayn-s-World" target="_blank" rel="noreferrer">
              Have a look at the source <span aria-hidden="true">↗</span>
            </a>
          </div>
        </article>
        <article className="project-entry">
          <span className="project-entry__number">02</span>
          <div>
            <h2>Beep-Bot</h2>
            <p>
              A cozy pixel-art chat companion in a small game world, with six
              themes, ambient details and saved preferences.
            </p>
            <a href="https://github.com/Mayn18/Beep-Bot" target="_blank" rel="noreferrer">
              Visit the repository <span aria-hidden="true">↗</span>
            </a>
          </div>
        </article>
      </div>
    </article>
  );
}

function BlogPage() {
  return (
    <article className="site-page site-page--blog">
      <p className="site-pixel-label">THE NOTEBOOK</p>
      <h1>Things I&apos;ve<br />been thinking.</h1>
      <div className="blog-empty">
        <span className="blog-empty__doodle" aria-hidden="true">✳</span>
        <p className="site-handwritten">A fresh page.</p>
        <p>
          No notes posted just yet. When there&apos;s something worth writing
          down, it&apos;ll show up here.
        </p>
      </div>
    </article>
  );
}

function ResumePage() {
  return (
    <article className="site-page site-page--resume">
      <p className="site-pixel-label">THE SHORT VERSION</p>
      <h1>Resume</h1>
      <p className="site-page__lead">
        I haven&apos;t put a resume here yet. This page will have the readable
        version and a download when it&apos;s ready.
      </p>
      <div className="resume-scribble" aria-hidden="true">
        <span /><span /><span /><i />
      </div>
    </article>
  );
}

function ContactPage() {
  return (
    <article className="site-page site-page--contact">
      <p className="site-pixel-label">THE MAILBOX</p>
      <h1>Say hello.</h1>
      <p className="site-page__lead">
        I haven&apos;t added a contact address here yet. For now, my GitHub
        profile is the best place to find me.
      </p>
      <a className="site-handwritten contact-link" href="https://github.com/Mayn18" target="_blank" rel="noreferrer">
        Find me on GitHub <span aria-hidden="true">↗</span>
      </a>
    </article>
  );
}

function NotFoundPage() {
  return (
    <article className="site-page">
      <p className="site-pixel-label">WRONG TURN</p>
      <h1>This page wandered off.</h1>
      <p className="site-page__lead"><a href="/">Let&apos;s head home.</a></p>
    </article>
  );
}

function pageContent(page: PersonalPageId | null) {
  switch (page) {
    case 'home': return <HomePage />;
    case 'about': return <AboutPage />;
    case 'projects': return <ProjectsPage />;
    case 'blog': return <BlogPage />;
    case 'resume': return <ResumePage />;
    case 'contact': return <ContactPage />;
    default: return <NotFoundPage />;
  }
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
            {personalPages.map((page) => (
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
      </main>
      <footer className="site-footer">
        <a href="/">Mayn&apos;s World</a>
        <span>Thanks for stopping by.</span>
        <a href="/world">Or take a tiny detour <span aria-hidden="true">↗</span></a>
      </footer>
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
    </div>
  );
}
