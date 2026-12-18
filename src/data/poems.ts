export interface PoemItem {
  id: string;
  number: string;
  title: string;
  theme: string;
  time: string;
  excerpt: string;
  stanzas: string[][];
  dedication: string;
}

export const POEMS: PoemItem[] = [
  {
    id: "1",
    number: "I",
    title: "The Silence Between Words",
    theme: "Love & Grief",
    time: "3 min",
    excerpt:
      "What is left unsaid echoes louder than any confession whispered in the dark.",
    dedication: "For every sentence abandoned halfway across the table",
    stanzas: [
      [
        "We learned the grammar of closed doors,",
        "the careful weight of tea cups set down gently,",
        "how a pause can stretch across a room",
        "and become its own architecture.",
      ],
      [
        "What is left unsaid echoes louder",
        "than any confession whispered in the dark—",
        "it lives inside the folded sleeve,",
        "the half-turned key, the breath held back.",
      ],
      [
        "And still I keep the margin wide,",
        "in case your hand remembers how to reach",
        "for the quiet syllable waiting",
        "between my silence and your name.",
      ],
    ],
  },
  {
    id: "2",
    number: "II",
    title: "Midnight Soliloquy",
    theme: "Solitude",
    time: "4 min",
    excerpt:
      "The clock strikes twelve, and the shadows begin to rehearse our memories.",
    dedication: "Written by lamplight when the street grew still",
    stanzas: [
      [
        "The clock strikes twelve, and the shadows",
        "begin to rehearse our memories—",
        "every laugh a lantern hung too low,",
        "every goodbye dressed in ordinary clothes.",
      ],
      [
        "Only the windowpane keeps honest counsel,",
        "showing me the shape of my own voice",
        "spoken softly to an empty chair",
        "that still holds the warmth of autumn.",
      ],
      [
        "Solitude is not an empty house;",
        "it is a room too full of echoes",
        "learning how to speak in one slow cadence",
        "until the morning lets them rest.",
      ],
    ],
  },
  {
    id: "3",
    number: "III",
    title: "Unspoken Longing",
    theme: "Distance",
    time: "2 min",
    excerpt:
      "Between two distant cities, an unwritten letter finds its quiet resting place.",
    dedication: "Across time zones and unmailed envelopes",
    stanzas: [
      [
        "Between two distant cities, rain falls",
        "on different cobblestones at different hours,",
        "yet carries the same silver scent of cedar",
        "and promises we never spoke aloud.",
      ],
      [
        "An unwritten letter folds itself",
        "inside the pocket of my winter coat—",
        "no stamp, no street, no hurried ink,",
        "only the steady compass of your absence.",
      ],
      [
        "How strange that miles can feel so thin",
        "when a single thought crosses the dark",
        "faster than any train or waking tide.",
      ],
    ],
  },
  {
    id: "4",
    number: "IV",
    title: "Letters to the Rain",
    theme: "Healing",
    time: "5 min",
    excerpt:
      "Wash away the remnants of promises that were never meant to be kept.",
    dedication: "For the season that taught the earth to soften",
    stanzas: [
      [
        "Let the roof take the rhythm of the storm,",
        "let the gutters carry what the heart outgrew—",
        "wash away the remnants of promises",
        "that were never meant to be kept.",
      ],
      [
        "I used to gather every bruised petal,",
        "pressing yesterday between heavy pages",
        "as if weight alone could keep a bloom alive.",
      ],
      [
        "Tonight I open both hands to the sky",
        "and let the rain translate my sorrow",
        "into something clear enough to drink,",
        "and light enough to leave behind.",
      ],
    ],
  },
  {
    id: "5",
    number: "V",
    title: "In the Space You Left",
    theme: "Absence",
    time: "3 min",
    excerpt:
      "The room remains unchanged, yet everything inside it has turned into weight.",
    dedication: "On the quiet gravity of familiar objects",
    stanzas: [
      [
        "The room remains unchanged—the brass lamp,",
        "the crooked spine of the dictionary,",
        "the glass left ringing on the sill—",
        "yet everything inside it has turned into weight.",
      ],
      [
        "Absence is not the lack of things;",
        "it is the sudden clarity of edges,",
        "the way a doorway remembers footsteps",
        "long after the threshold has gone dry.",
      ],
      [
        "I walk gently through this museum of small hours,",
        "learning not to break what still shines",
        "simply because nobody is here to see it.",
      ],
    ],
  },
  {
    id: "6",
    number: "VI",
    title: "Fragments of Dawn",
    theme: "Hope",
    time: "4 min",
    excerpt:
      "Even the longest night must yield to the gentlest streak of rose and gold.",
    dedication: "For the first light over quiet pages",
    stanzas: [
      [
        "Even the longest night must yield",
        "to the gentlest streak of rose and gold,",
        "thread by thread unspooling from the east",
        "until the ink on the table turns warm.",
      ],
      [
        "We are not finished when the page runs out;",
        "there are margins meant for second beginnings,",
        "and quiet mornings waiting in the spine",
        "for hands unafraid to turn toward the light.",
      ],
      [
        "Breathe in the cool silver of daybreak—",
        "some feelings only make sense in words,",
        "and some words only wake when shared.",
      ],
    ],
  },
];

export const LEGAL_DOCUMENTS = {
  privacy: {
    title: "Privacy Notice",
    subtitle: "Quiet respect for every reader",
    paragraphs: [
      "The Unspoken is a personal literary anthology presented directly in your browser. Reading poems, exploring the 3D sanctuary, and switching between Midnight and Ivory themes require no account registration or personal data submission.",
      "Your theme preference (Midnight Dark or Ivory Light) is stored locally in your browser via localStorage so the sanctuary remembers your preferred atmosphere on your next visit. No third-party tracking profiles or advertising beacons are used.",
    ],
  },
  guidelines: {
    title: "Community Guidelines",
    subtitle: "Preserving a thoughtful literary space",
    paragraphs: [
      "The Unspoken is built around quiet reflection, honesty, and care for language. All original verses and essays in this collection remain the intellectual property of Calvin Selassie.",
      "You are warmly invited to quote brief excerpts with attribution when sharing reflections with others. Please refrain from republishing full poems without permission or misrepresenting the work as your own.",
    ],
  },
} as const;
