import { useState } from 'react';
import './personal-site.css';

const navigation = [
  { href: '#about', label: 'About Me' },
  { href: '#projects', label: 'Projects' },
  { href: '#blog', label: 'Blog' },
  { href: '#resume', label: 'Resume' },
  { href: '#contact', label: 'Contact' },
] as const;

function WindowIllustration() {
  return (
    <figure className="site-window">
      <div className="site-window__scene">
        <svg
          viewBox="0 0 360 270"
          role="img"
          aria-labelledby="window-title window-description"
          shapeRendering="crispEdges"
        >
          <title id="window-title">A little view into Mayn&apos;s World</title>
          <desc id="window-description">
            A sunny pixel-art landscape with a path, trees and a small house,
            framed like a window on a desk.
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
        <span className="site-window__spark site-window__spark--one" aria-hidden="true" />
        <span className="site-window__spark site-window__spark--two" aria-hidden="true" />
      </div>
      <figcaption className="site-window__caption">
        <span className="site-pixel-label">A WINDOW INTO THE WORLD</span>
        <span>Small things, made with care.</span>
      </figcaption>
    </figure>
  );
}

function GlobeIcon() {
  return (
    <svg viewBox="0 0 32 32" aria-hidden="true" shapeRendering="crispEdges">
      <circle cx="16" cy="16" r="13" fill="var(--c-sky-mid)" stroke="var(--c-border)" strokeWidth="2" />
      <path d="M7 12h5v-3h4v5h-3v4H9v5H6v-8h2zM19 18h4v-3h4v7h-3v3h-5z" fill="var(--c-grass)" />
      <path d="M9 5h4v2H9zM22 8h3v2h-3z" fill="var(--c-cloud)" />
      <path d="M15 3h2v3h-2zM28 15h2v2h-2zM4 20h2v2H4z" fill="var(--c-flower-yellow)" />
    </svg>
  );
}

export function PersonalSite() {
  const [navigationOpen, setNavigationOpen] = useState(false);

  return (
    <div className="personal-site">
      <a className="site-skip" href="#main-content">Skip to content</a>

      <header className="site-header" id="home">
        <div className="site-header__inner">
          <a className="site-brand" href="#home" onClick={() => setNavigationOpen(false)}>
            <span className="site-brand__mark" aria-hidden="true">
              <span />
            </span>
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
            <span className="site-menu-toggle__icon" aria-hidden="true">
              {navigationOpen ? '×' : '≡'}
            </span>
          </button>

          <nav
            className={`site-nav${navigationOpen ? ' is-open' : ''}`}
            id="site-navigation"
            aria-label="Main navigation"
          >
            <a className="site-nav__home" href="#home" onClick={() => setNavigationOpen(false)}>Home</a>
            {navigation.map((item) => (
              <a key={item.href} href={item.href} onClick={() => setNavigationOpen(false)}>
                {item.label}
              </a>
            ))}
          </nav>
          <a className="site-header__world" href="/world">
            <span aria-hidden="true">↗</span> The medieval town
          </a>
        </div>
      </header>

      <main id="main-content">
        <section className="site-hero" aria-labelledby="hero-title">
          <div className="site-hero__copy">
            <p className="site-eyebrow"><span aria-hidden="true" /> A PERSONAL CORNER OF THE INTERNET</p>
            <h1 id="hero-title">
              Ideas, projects<br />
              and notes,<br />
              <em>made with care.</em>
            </h1>
            <p className="site-hero__intro">
              A home for things I&apos;m making, learning and writing about.
              Take a look around, or follow the little globe to somewhere
              unexpected.
            </p>
            <div className="site-hero__actions">
              <a className="site-button site-button--primary" href="#projects">Take a look around <span aria-hidden="true">↓</span></a>
              <a className="site-text-link" href="#about">A note about this space <span aria-hidden="true">↘</span></a>
            </div>
            <p className="site-hero__footnote"><span aria-hidden="true">✦</span> Still growing, one small detail at a time</p>
          </div>
          <WindowIllustration />
          <div className="site-hero__index" aria-hidden="true">
            <span>FIELD NOTES</span><span>NO. 01</span>
          </div>
        </section>

        <section className="site-about site-section" id="about" aria-labelledby="about-title">
          <div className="site-about__mark" aria-hidden="true">
            <span className="site-about__sun" />
            <span className="site-about__horizon" />
          </div>
          <div className="site-about__copy">
            <p className="site-eyebrow">A PLACE TO BEGIN</p>
            <h2 id="about-title">A small world,<br /><em>with room to grow.</em></h2>
          </div>
          <div className="site-about__note">
            <p>
              This space is taking shape around projects, notes and the things
              that make the process interesting. The details will arrive as
              they&apos;re ready; for now, there are a couple of real projects to
              explore.
            </p>
            <a className="site-text-link" href="/world">Or wander through the original town <span aria-hidden="true">↗</span></a>
          </div>
        </section>

        <section className="site-projects site-section" id="projects" aria-labelledby="projects-title">
          <div className="site-section__heading">
            <div>
              <p className="site-eyebrow">MADE IN THIS CORNER</p>
              <h2 id="projects-title">Projects <span aria-hidden="true">✳</span></h2>
            </div>
            <p>Two little worlds, each with a different idea at the center.</p>
          </div>
          <div className="site-projects__layout">
            <article className="project-feature">
              <div className="project-feature__art" aria-hidden="true">
                <span className="project-tile project-tile--sky" />
                <span className="project-tile project-tile--hill" />
                <span className="project-tile project-tile--path" />
                <span className="project-tile project-tile--house" />
                <span className="project-tile project-tile--tree" />
                <span className="project-feature__stamp">IN PROGRESS</span>
              </div>
              <div className="project-feature__body">
                <p className="site-pixel-label">01 / THE HOME YOU&apos;RE IN</p>
                <h3>Mayn&apos;s World</h3>
                <p>
                  A personal website with a hand-built medieval town tucked
                  behind its own little portal. The front door is new; the
                  town is still there.
                </p>
                <a className="site-text-link" href="https://github.com/Mayn18/Mayn-s-World" target="_blank" rel="noreferrer">
                  View the source <span aria-hidden="true">↗</span>
                </a>
              </div>
            </article>
            <article className="project-side">
              <p className="site-pixel-label">02 / ANOTHER LITTLE WORLD</p>
              <h3>Beep-Bot</h3>
              <p>
                A cozy pixel-art chat companion, surrounded by six themed
                worlds, ambient details and saved preferences.
              </p>
              <a className="site-text-link" href="https://github.com/Mayn18/Beep-Bot" target="_blank" rel="noreferrer">
                Visit the repository <span aria-hidden="true">↗</span>
              </a>
              <span className="project-side__decoration" aria-hidden="true">✳</span>
            </article>
          </div>
        </section>

        <section className="site-writing site-section" id="blog" aria-labelledby="blog-title">
          <div className="site-writing__intro">
            <p className="site-eyebrow">THOUGHTS FROM THE WORKSHOP</p>
            <h2 id="blog-title">Notes &amp;<br /><em>observations.</em></h2>
            <p>
              A spot for build notes, small discoveries and the occasional
              behind-the-scenes look.
            </p>
          </div>
          <div className="site-writing__empty">
            <span className="site-writing__asterisk" aria-hidden="true">✳</span>
            <p className="site-pixel-label">THE JOURNAL IS QUIET FOR NOW</p>
            <p>No posts have been added yet. Check back when there&apos;s something worth sharing.</p>
          </div>
        </section>

        <section className="site-resume site-section" id="resume" aria-labelledby="resume-title">
          <div className="site-resume__drawing" aria-hidden="true">
            <span className="site-resume__paper">
              <i /><i /><i /><i />
            </span>
            <span className="site-resume__pencil" />
          </div>
          <div>
            <p className="site-eyebrow">THE SHORT VERSION</p>
            <h2 id="resume-title">Resume</h2>
            <p className="site-resume__copy">
              A readable resume and download will live here once the details
              are ready to share.
            </p>
          </div>
          <span className="site-pixel-label site-resume__status">COMING SOON</span>
        </section>

        <section className="site-contact site-section" id="contact" aria-labelledby="contact-title">
          <div>
            <p className="site-eyebrow">THE MAILBOX IS OPEN</p>
            <h2 id="contact-title">Say hello.</h2>
          </div>
          <div className="site-contact__details">
            <p>
              A direct contact address isn&apos;t published here yet. The public
              GitHub profile is the best place to find me for now.
            </p>
            <a className="site-button site-button--quiet" href="https://github.com/Mayn18" target="_blank" rel="noreferrer">
              Find me on GitHub <span aria-hidden="true">↗</span>
            </a>
          </div>
        </section>
      </main>

      <footer className="site-footer">
        <a className="site-brand site-brand--footer" href="#home">
          <span className="site-brand__mark" aria-hidden="true"><span /></span>
          <span className="site-brand__wordmark">Mayn&apos;s World</span>
        </a>
        <p>Made with curiosity, and a little pixel dust.</p>
        <a className="site-footer__top" href="#home">Back to the top ↑</a>
      </footer>

      <a
        className="world-portal"
        href="/world"
        aria-label="Enter the World: explore the medieval town"
      >
        <span className="world-portal__label">Enter the World</span>
        <span className="world-portal__globe"><GlobeIcon /></span>
      </a>
    </div>
  );
}
