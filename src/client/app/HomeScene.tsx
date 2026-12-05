import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties } from 'react';
import { applyTheme, themes } from '../world/themes';
import {
  nextSkyPhase,
  SKY_CAPTION,
  SKY_PEEK_CAPTION,
  SKY_THEME,
  skyPhaseForHour,
  skyPhaseFromSearch,
  type SkyPhase,
} from './skyPhase';
import './home-scene.css';

// The picture is 480 x 320 SVG units. Each clickable object is a real link
// laid over it, positioned in percentages of the same box, so the links stay
// on their objects at any width and keyboard, touch and screen readers get
// ordinary anchors instead of SVG hit areas.
const WIDTH = 480;
const HEIGHT = 320;

function box(x: number, y: number, w: number, h: number): CSSProperties {
  return {
    left: `${(x / WIDTH) * 100}%`,
    top: `${(y / HEIGHT) * 100}%`,
    width: `${(w / WIDTH) * 100}%`,
    height: `${(h / HEIGHT) * 100}%`,
  };
}

// The objects mirror the town's own signs (cabin = About, notice board =
// Projects, signpost = Notebook, mailbox = Contact; see content/destinations.ts).
const places = [
  { href: '/about', label: 'About me', hint: 'the cabin', area: box(84, 128, 96, 90) },
  { href: '/projects', label: 'Projects', hint: 'the notice board', area: box(208, 166, 68, 50) },
  { href: '/blog', label: 'Notebook', hint: 'the signpost', area: box(294, 168, 52, 48) },
  { href: '/contact', label: 'Contact', hint: 'the mailbox', area: box(362, 166, 36, 50) },
] as const;

const globeArea = box(410, 134, 60, 82);

// The visitor can peek at another hour by clicking the sun or moon. Once they
// have, the picture stays where they put it until the page is reloaded.
function useSkyPhase(): [SkyPhase, boolean, () => void] {
  const [phase, setPhase] = useState<SkyPhase>(
    () => skyPhaseFromSearch(window.location.search) ?? skyPhaseForHour(new Date().getHours()),
  );
  const [peeking, setPeeking] = useState(false);
  const pinned = peeking || skyPhaseFromSearch(window.location.search) !== null;
  useEffect(() => {
    if (pinned) return;
    const timer = window.setInterval(() => {
      setPhase(skyPhaseForHour(new Date().getHours()));
    }, 60_000);
    return () => window.clearInterval(timer);
  }, [pinned]);
  const peek = () => {
    setPeeking(true);
    setPhase((current) => nextSkyPhase(current));
  };
  return [phase, peeking, peek];
}

const stars = [
  [30, 26], [74, 52], [128, 20], [196, 44], [246, 18], [304, 40], [338, 14], [430, 30], [452, 70],
] as const;

const flowers = [
  [40, 244, 'pink'], [66, 268, 'yellow'], [120, 252, 'white'], [214, 240, 'yellow'],
  [250, 274, 'pink'], [302, 246, 'white'], [338, 270, 'pink'], [392, 250, 'yellow'],
  [430, 280, 'white'], [20, 290, 'yellow'], [180, 292, 'pink'],
] as const;

export function HomeScene() {
  const [phase, peeking, peek] = useSkyPhase();
  const sceneRef = useRef<HTMLElement>(null);

  // The scene paints itself with its own palette, so the page's light/dark mode
  // never turns a daytime picture into a night one by accident.
  useLayoutEffect(() => {
    if (sceneRef.current) applyTheme(sceneRef.current, themes[SKY_THEME[phase]]);
  }, [phase]);

  return (
    <figure className="home-scene" data-phase={phase} ref={sceneRef}>
      <div className="home-scene__stage">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} shapeRendering="crispEdges" role="img" aria-labelledby="scene-title scene-desc">
          <title id="scene-title">A little view from Mayn&apos;s World</title>
          <desc id="scene-desc">
            A pixel-art meadow with a cabin, a notice board, a signpost, a mailbox
            and a small globe on a table. The sky matches the time of day on your device.
          </desc>
          <defs>
            <clipPath id="scene-globe-clip"><circle cx="440" cy="162" r="20" /></clipPath>
          </defs>

          {/* sky */}
          <rect width="480" height="230" fill="var(--c-sky-mid)" />
          <rect width="480" height="86" fill="var(--c-sky-top)" />
          <rect y="150" width="480" height="80" fill="var(--c-sky-low)" />

          <g className="scene-sun">
            <rect x="366" y="44" width="24" height="24" fill="var(--c-flower-yellow)" />
            <rect x="372" y="36" width="12" height="4" fill="var(--c-flower-yellow)" />
            <rect x="372" y="72" width="12" height="4" fill="var(--c-flower-yellow)" />
            <rect x="358" y="50" width="4" height="12" fill="var(--c-flower-yellow)" />
            <rect x="394" y="50" width="4" height="12" fill="var(--c-flower-yellow)" />
          </g>
          <g className="scene-moon">
            <rect x="370" y="42" width="16" height="4" fill="var(--c-flower-yellow)" />
            <rect x="366" y="46" width="24" height="16" fill="var(--c-flower-yellow)" />
            <rect x="370" y="62" width="16" height="4" fill="var(--c-flower-yellow)" />
            <rect x="378" y="46" width="12" height="14" fill="var(--c-sky-top)" />
          </g>
          {stars.map(([x, y], i) => (
            <rect key={`${x}-${y}`} className="scene-star" style={{ animationDelay: `${(i % 5) * 0.7}s` }}
              x={x} y={y} width="4" height="4" fill="var(--c-cloud)" />
          ))}

          <g transform="translate(0 58)">
            <g className="scene-cloud scene-cloud--a">
              <rect x="0" y="8" width="48" height="8" fill="var(--c-cloud)" />
              <rect x="8" y="0" width="28" height="8" fill="var(--c-cloud)" />
              <rect x="0" y="16" width="48" height="3" fill="var(--c-cloud-shade)" />
            </g>
          </g>
          <g transform="translate(0 100)">
            <g className="scene-cloud scene-cloud--b">
              <rect x="0" y="8" width="34" height="6" fill="var(--c-cloud)" />
              <rect x="6" y="2" width="18" height="6" fill="var(--c-cloud)" />
              <rect x="0" y="14" width="34" height="3" fill="var(--c-cloud-shade)" />
            </g>
          </g>

          {/* land */}
          <path d="M0 206V180h56v-12h72v12h48v-20h80v20h64v-12h88v12h72v26z" fill="var(--c-hill-far)" />
          <path d="M0 214V196h72v-8h96v8h64v-10h112v10h136v18z" fill="var(--c-hill-near)" />
          <rect y="206" width="480" height="114" fill="var(--c-grass)" />
          <rect y="206" width="480" height="6" fill="var(--c-grass-light)" />
          <rect y="298" width="480" height="22" fill="var(--c-grass-dark)" />
          <path d="M124 214h20l36 106H84z" fill="var(--c-path)" />

          {/* tree */}
          <rect x="28" y="176" width="10" height="40" fill="var(--c-trunk)" />
          <rect x="10" y="150" width="46" height="26" fill="var(--c-leaf)" />
          <rect x="18" y="138" width="30" height="14" fill="var(--c-leaf-light)" />
          <rect x="10" y="170" width="46" height="6" fill="var(--c-leaf-dark)" />

          {/* cabin: About */}
          <rect x="150" y="128" width="10" height="24" fill="var(--c-stone)" />
          <rect x="148" y="126" width="14" height="4" fill="var(--c-roof-dark)" />
          <rect x="96" y="172" width="72" height="42" fill="var(--c-wall)" />
          <rect x="156" y="172" width="12" height="42" fill="var(--c-wall-shade)" />
          <rect x="84" y="166" width="96" height="8" fill="var(--c-roof)" />
          <rect x="92" y="158" width="80" height="8" fill="var(--c-roof)" />
          <rect x="100" y="150" width="64" height="8" fill="var(--c-roof)" />
          <rect x="108" y="142" width="48" height="8" fill="var(--c-roof)" />
          <rect x="116" y="134" width="32" height="8" fill="var(--c-roof)" />
          <rect x="84" y="172" width="96" height="3" fill="var(--c-roof-dark)" />
          <rect x="122" y="188" width="16" height="26" fill="var(--c-wood-dark)" />
          <rect x="133" y="200" width="3" height="3" fill="var(--c-flower-yellow)" />
          <rect x="120" y="212" width="20" height="4" fill="var(--c-stone)" />
          <rect className="scene-glow" x="92" y="178" width="30" height="30" fill="var(--c-flower-yellow)" />
          <rect className="scene-window" x="102" y="184" width="14" height="14" fill="var(--c-glass)" />
          <rect x="108" y="184" width="2" height="14" fill="var(--c-wood-dark)" />
          <rect x="102" y="190" width="14" height="2" fill="var(--c-wood-dark)" />
          <rect className="scene-window" x="146" y="184" width="14" height="14" fill="var(--c-glass)" />
          <rect x="152" y="184" width="2" height="14" fill="var(--c-wood-dark)" />
          <rect x="146" y="190" width="14" height="2" fill="var(--c-wood-dark)" />
          {[0, 1, 2].map((i) => (
            <rect key={i} className="scene-smoke" style={{ animationDelay: `${i * 2.4}s` }}
              x="152" y="118" width="6" height="6" fill="var(--c-cloud)" />
          ))}

          {/* notice board: Projects */}
          <rect x="216" y="186" width="6" height="28" fill="var(--c-trunk)" />
          <rect x="262" y="186" width="6" height="28" fill="var(--c-trunk)" />
          <rect x="210" y="168" width="64" height="32" fill="var(--c-wood)" />
          <rect x="210" y="168" width="64" height="3" fill="var(--c-wood-dark)" />
          <rect x="210" y="197" width="64" height="3" fill="var(--c-wood-dark)" />
          <rect x="216" y="176" width="16" height="12" fill="var(--c-flower-white)" />
          <rect x="238" y="174" width="12" height="16" fill="var(--c-flower-white)" />
          <rect x="254" y="178" width="14" height="10" fill="var(--c-flower-pink)" />
          <rect x="222" y="177" width="3" height="3" fill="var(--c-outline)" />
          <rect x="243" y="175" width="3" height="3" fill="var(--c-outline)" />

          {/* signpost: Blog */}
          <rect x="306" y="166" width="6" height="48" fill="var(--c-trunk)" />
          <rect x="296" y="172" width="44" height="12" fill="var(--c-plank)" />
          <rect x="340" y="174" width="4" height="8" fill="var(--c-plank)" />
          <rect x="302" y="177" width="26" height="2" fill="var(--c-plank-ink)" />
          <rect x="300" y="188" width="38" height="10" fill="var(--c-plank)" />
          <rect x="296" y="190" width="4" height="6" fill="var(--c-plank)" />
          <rect x="306" y="192" width="20" height="2" fill="var(--c-plank-ink)" />

          {/* mailbox: Contact */}
          <rect x="372" y="186" width="6" height="28" fill="var(--c-trunk)" />
          <rect x="364" y="172" width="24" height="16" fill="var(--c-mail)" />
          <rect x="366" y="170" width="20" height="3" fill="var(--c-mail)" />
          <rect x="364" y="176" width="3" height="10" fill="var(--c-outline)" />
          <rect x="388" y="168" width="4" height="14" fill="var(--c-mail-flag)" />
          <rect x="388" y="166" width="9" height="5" fill="var(--c-mail-flag)" />

          {/* table and globe: the way into /world */}
          <rect x="418" y="196" width="46" height="6" fill="var(--c-wood)" />
          <rect x="424" y="202" width="6" height="12" fill="var(--c-wood-dark)" />
          <rect x="452" y="202" width="6" height="12" fill="var(--c-wood-dark)" />
          <rect x="437" y="180" width="6" height="16" fill="var(--c-wood-dark)" />
          <circle className="scene-globe-ring" cx="440" cy="162" r="26" fill="none" stroke="var(--c-accent)" strokeWidth="2" />
          <circle cx="440" cy="162" r="20" fill="var(--c-sky-mid)" />
          <g clipPath="url(#scene-globe-clip)">
            <g className="scene-globe-land">
              {[0, 40].map((dx) => (
                <path key={dx} transform={`translate(${dx} 0)`} fill="var(--c-grass)"
                  d="M426 156h8v-4h8v8h-6v6h-8v-4h-4zM446 170h6v8h-8v-4h2z" />
              ))}
            </g>
            <rect x="430" y="154" width="4" height="4" fill="var(--c-cloud)" />
          </g>
          <circle cx="440" cy="162" r="20" fill="none" stroke="var(--c-border)" strokeWidth="3" />

          {/* grass and flowers */}
          {flowers.map(([x, y, tone]) => (
            <rect key={`${x}-${y}`} x={x} y={y} width="4" height="4" fill={`var(--c-flower-${tone})`} />
          ))}
          <rect x="64" y="236" width="4" height="8" fill="var(--c-grass-dark)" />
          <rect x="240" y="250" width="4" height="8" fill="var(--c-grass-dark)" />
          <rect x="360" y="232" width="4" height="8" fill="var(--c-grass-dark)" />
        </svg>

        <button
          className="home-scene__sky"
          type="button"
          style={box(348, 28, 66, 56)}
          aria-label={`Try another time of day, just for you. It is showing ${phase} now.`}
          onClick={peek}
        >
          <span className="home-scene__label" aria-hidden="true">Another hour?</span>
        </button>

        <ul className="home-scene__places">
          {places.map((place) => (
            <li key={place.href} style={place.area}>
              <a href={place.href} aria-label={`${place.label} (${place.hint})`}>
                <span className="home-scene__label" aria-hidden="true">{place.label}</span>
              </a>
            </li>
          ))}
          <li style={globeArea}>
            <a href="/world" aria-label="Enter the World: explore the medieval town">
              <span className="home-scene__label home-scene__label--end" aria-hidden="true">
                <span className="home-scene__long">Enter the </span>World
              </span>
            </a>
          </li>
        </ul>
      </div>
      <figcaption aria-live="polite">
        {peeking ? SKY_PEEK_CAPTION[phase] : SKY_CAPTION[phase]}
      </figcaption>
    </figure>
  );
}
