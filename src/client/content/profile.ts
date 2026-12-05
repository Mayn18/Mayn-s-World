// The personal bits of the site, in one place and in the owner's words.
//
// Nothing here is invented. The only filled-in entry is what the home page
// already said ("currently tinkering with Mayn's World"). Every other field is
// empty and renders nothing until it is filled, so the pages never show a
// placeholder pretending to be a fact.
//
// Things only the owner can supply, and where they appear:
//   aboutParagraphs  The About page. Replaces the "still finding the words" note.
//   aboutFacts       Small labelled facts in the About page's margin.
//   pinnedNotes      The notes pinned beside the greeting on the home page.
//   updated          "Last tended" on the home page and in the footer.

export interface PinnedNote {
  // Short, shown as a small pixel-font label. Keep it under about 26 characters.
  label: string;
  // One line of text, in the owner's voice.
  text: string;
  // Optional: where the note links to. Use a path ('/projects') for this site.
  href?: string;
}

export interface AboutFact {
  label: string;
  value: string;
}

export const pinnedNotes: readonly PinnedNote[] = [
  {
    label: 'CURRENTLY TINKERING WITH',
    text: "Mayn's World",
    href: '/projects',
  },
  // { label: 'CURRENTLY READING', text: '...' },
  // { label: 'ON REPEAT', text: '...' },
  // { label: 'NEXT IDEA', text: '...' },
];

// Paragraphs, in order. Plain text.
export const aboutParagraphs: readonly string[] = [];

// For example { label: 'Based in', value: '...' }.
export const aboutFacts: readonly AboutFact[] = [];

// ISO date (YYYY-MM-DD) of the last time you looked after the pinned notes.
export const updated: string | null = null;
