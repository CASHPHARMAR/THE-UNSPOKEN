export type MoodEffect = "motes" | "rain" | "dawn" | "embers";
export type PoemLayoutStyle = "free-verse" | "centered" | "staggered" | "prose";
export type ReaderPaperTheme = "obsidian" | "parchment" | "ivory" | "sepia";
export type WaxSealColor = "crimson" | "rose" | "gold" | "obsidian";
export type SpineFinishId = "obsidian" | "crimson" | "emerald" | "ivory" | "amber";

export const SPINE_FINISHES: Record<
  SpineFinishId,
  { label: string; leatherHex: string; foilHex: string }
> = {
  obsidian: { label: "Obsidian Linen", leatherHex: "#1a1518", foilHex: "#d5a39b" },
  crimson: { label: "Crimson Velvet", leatherHex: "#44171f", foilHex: "#e6c38d" },
  emerald: { label: "Midnight Emerald", leatherHex: "#162b26", foilHex: "#d8be8f" },
  ivory: { label: "Antique Vellum", leatherHex: "#d9cfc2", foilHex: "#8d5852" },
  amber: { label: "Burnished Umber", leatherHex: "#3a2518", foilHex: "#e8bf84" },
};

export const CHAMBER_WINGS = [
  "All Wings",
  "Volume I · After Midnight",
  "Volume II · First Light",
  "Volume III · Quiet Hours",
] as const;

export const READER_PAPER_THEMES: Record<
  ReaderPaperTheme,
  { label: string; bg: string; text: string; muted: string; accent: string; border: string }
> = {
  obsidian: {
    label: "Obsidian",
    bg: "#0F0A0C",
    text: "#F3E1D3",
    muted: "#CBB3AC",
    accent: "#DFA69E",
    border: "rgba(223, 166, 158, 0.26)",
  },
  parchment: {
    label: "Parchment",
    bg: "#F3E6D3",
    text: "#251B18",
    muted: "#644D46",
    accent: "#8E4B45",
    border: "rgba(142, 75, 69, 0.28)",
  },
  ivory: {
    label: "Ivory",
    bg: "#FBF7F2",
    text: "#1C1618",
    muted: "#5D4F52",
    accent: "#9A5B58",
    border: "rgba(138, 92, 90, 0.26)",
  },
  sepia: {
    label: "Aged Sepia",
    bg: "#211813",
    text: "#EFE0CE",
    muted: "#C1AA97",
    accent: "#D9A077",
    border: "rgba(217, 160, 119, 0.28)",
  },
};

export const WAX_SEAL_COLORS: Record<
  WaxSealColor,
  { label: string; hex: string; border: string }
> = {
  crimson: { label: "Velvet Crimson", hex: "#8F2431", border: "#DFA69E" },
  rose: { label: "Antique Rose", hex: "#A86464", border: "#F3D7CE" },
  gold: { label: "Burnished Gold", hex: "#9E7836", border: "#F1D8A5" },
  obsidian: { label: "Black Wax", hex: "#241B1E", border: "#B89A94" },
};

export interface VoicePlaybackStats {
  whisper: number;
  baritone: number;
  storyteller: number;
}

export interface PoemItem {
  id: string;
  number: string;
  volume: string;
  title: string;
  theme: string;
  time: string;
  excerpt: string;
  stanzas: string[][];
  dedication: string;
  marginNote: string;
  writtenDate: string;
  moodEffect: MoodEffect;
  audioUrl?: string;
  pdfUrl?: string;
  coverImageUrl?: string;
  layoutStyle?: PoemLayoutStyle;
  spineFinish?: SpineFinishId;
  feelings?: string[];
  nextPoemId?: string;
  giftOpens?: number;
  stanzaPageMap?: number[];
  translationLanguage?: string;
  translationTitle?: string;
  translationStanzas?: string[][];
  publishAt?: string;
  previewSecret?: string;
  viewCount?: number;
  voiceStats?: VoicePlaybackStats;
  topHighlightedLine?: string;
  pacingNotes?: string;
  estReadAloudSec?: number;
  published?: boolean;
  sortOrder?: number;
}

export interface WhisperItem {
  id: string;
  poemId: string;
  authorName: string;
  message: string;
  resonanceTag: string;
  createdAt: string;
}

export interface ListenerNoteItem {
  id: string;
  poemId: string;
  authorName: string;
  voiceUsed: string;
  note: string;
  createdAt: string;
}

export interface CuratedSequence {
  id: string;
  title: string;
  poemIds: string[];
  createdAt: string;
}

export const KEEPSAKE_BADGES = [
  {
    id: "first-folio",
    title: "Brass Bookmark",
    requirement: "Open your first folio",
  },
  {
    id: "wing-explorer",
    title: "Gallery Key",
    requirement: "Read 3 poems in the sanctuary",
  },
  {
    id: "midnight-listener",
    title: "Owl's Lantern",
    requirement: "Listen or read after midnight",
  },
  {
    id: "whisper-keeper",
    title: "Wax Signet",
    requirement: "Highlight 2+ lines or save a stanza",
  },
] as const;

export interface PromptItem {
  id: string;
  promptText: string;
  authorAlias: string;
  approved: boolean;
  createdAt: string;
}

export interface MoodJourney {
  id: string;
  title: string;
  subtitle: string;
  mood: MoodEffect;
  poemIds: string[];
}

export interface PoemResonanceCounts {
  stayed: number;
  midnight: number;
  needed: number;
}

export interface StudyArtifact {
  id: "pen" | "envelope" | "colophon" | "waxSeal";
  title: string;
  kicker: string;
  paragraphs: string[];
}

export const STUDY_ARTIFACTS: Record<StudyArtifact["id"], StudyArtifact> = {
  pen: {
    id: "pen",
    kicker: "Study Object · Brass Nib",
    title: "The Writing Process",
    paragraphs: [
      "Every piece in The Unspoken begins on loose unlined paper late at night, before a single line reaches the screen. Writing slowly by hand forces each pause to earn its weight.",
      "Most poems take weeks of paring away ornament until only the honest cadence remains—what could not be spoken aloud across a quiet table.",
    ],
  },
  envelope: {
    id: "envelope",
    kicker: "Study Object · Wax-Sealed Letter",
    title: "An Unmailed Letter",
    paragraphs: [
      "To whoever finds these pages in the dark: none of these verses were written to solve grief or hurry healing along.",
      "They exist simply to keep company with the quiet hours—those moments between midnight and morning when feelings finally become clear in words.",
    ],
  },
  colophon: {
    id: "colophon",
    kicker: "Study Object · Edition Note",
    title: "About This 3D Edition",
    paragraphs: [
      "Crafted as a living literary sanctuary where typography, candlelit stone, drifting manuscripts, and spoken cadence remain wholly inside this chamber.",
      "Switch freely between Midnight and Ivory atmospheres, compose in-site quote cards, or leave a whisper for the next reader who passes through.",
    ],
  },
  waxSeal: {
    id: "waxSeal",
    kicker: "Study Object · Brass Wax Stamp",
    title: "The Sanctuary Seal",
    paragraphs: [
      "Each sealed poem link carries your chosen wax seal impression into another reader's quiet evening—opening directly inside this sanctuary without files ever leaving the chamber.",
      "Choose crimson, antique rose, burnished gold, or black wax when gifting any poem from the reader drawer.",
    ],
  },
};

export const POEMS: PoemItem[] = [
  {
    id: "1",
    number: "I",
    volume: "Volume I · After Midnight",
    title: "The Silence Between Words",
    theme: "Love & Grief",
    time: "3 min",
    writtenDate: "Autumn 2024",
    moodEffect: "embers",
    excerpt:
      "What is left unsaid echoes louder than any confession whispered in the dark.",
    dedication: "For every sentence abandoned halfway across the table",
    marginNote:
      "Written after a long dinner where neither of us said what we actually came to say. The pause between pouring tea and reaching for a coat felt larger than the entire room.",
    published: true,
    sortOrder: 1,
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
    volume: "Volume I · After Midnight",
    title: "Midnight Soliloquy",
    theme: "Solitude",
    time: "4 min",
    writtenDate: "Winter 2024",
    moodEffect: "motes",
    excerpt:
      "The clock strikes twelve, and the shadows begin to rehearse our memories.",
    dedication: "Written by lamplight when the street grew still",
    marginNote:
      "Composed at 12:15 AM by a single desk lamp. When a city goes silent, glass turns into a mirror and solitude stops feeling empty—it starts feeling crowded with memory.",
    published: true,
    sortOrder: 2,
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
    volume: "Volume I · After Midnight",
    title: "Unspoken Longing",
    theme: "Distance",
    time: "2 min",
    writtenDate: "January 2025",
    moodEffect: "motes",
    excerpt:
      "Between two distant cities, an unwritten letter finds its quiet resting place.",
    dedication: "Across time zones and unmailed envelopes",
    marginNote:
      "Inspired by checking the weather in another city before checking your own. Distance is strange when memory travels faster than any train.",
    published: true,
    sortOrder: 3,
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
    volume: "Volume II · First Light",
    title: "Letters to the Rain",
    theme: "Healing",
    time: "5 min",
    writtenDate: "Spring 2025",
    moodEffect: "rain",
    excerpt:
      "Wash away the remnants of promises that were never meant to be kept.",
    dedication: "For the season that taught the earth to soften",
    marginNote:
      "Drafted during the first April thunderstorm after a dry winter. Letting go rarely happens in one dramatic moment—it happens like rain softening hard soil.",
    published: true,
    sortOrder: 4,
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
    volume: "Volume II · First Light",
    title: "In the Space You Left",
    theme: "Absence",
    time: "3 min",
    writtenDate: "Summer 2025",
    moodEffect: "embers",
    excerpt:
      "The room remains unchanged, yet everything inside it has turned into weight.",
    dedication: "On the quiet gravity of familiar objects",
    marginNote:
      "Nothing changes visibly when someone leaves a room, yet every ordinary object—a lamp, a dictionary, a glass on the sill—suddenly acquires gravity.",
    published: true,
    sortOrder: 5,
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
    volume: "Volume II · First Light",
    title: "Fragments of Dawn",
    theme: "Hope",
    time: "4 min",
    writtenDate: "Autumn 2025",
    moodEffect: "dawn",
    excerpt:
      "Even the longest night must yield to the gentlest streak of rose and gold.",
    dedication: "For the first light over quiet pages",
    marginNote:
      "The closing piece of the collection. Every folio before it stays in candlelight; this one opens the shutters toward rose and gold morning air.",
    published: true,
    sortOrder: 6,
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

export const INITIAL_WHISPERS: WhisperItem[] = [
  {
    id: "w-1",
    poemId: "1",
    authorName: "Elena R.",
    message: "That line about pauses becoming their own architecture stayed with me all week.",
    resonanceTag: "This stayed with me",
    createdAt: "2026-11-12T02:14:00Z",
  },
  {
    id: "w-2",
    poemId: "2",
    authorName: "Anonymous",
    message: "Reading this at 1:40 AM with rain outside. Solitude feels gentler now.",
    resonanceTag: "Read at 2 AM",
    createdAt: "2026-11-28T01:40:00Z",
  },
  {
    id: "w-3",
    poemId: "4",
    authorName: "M. Vance",
    message: "As if weight alone could keep a bloom alive — needed to hear that tonight.",
    resonanceTag: "Needed these words",
    createdAt: "2026-12-03T22:18:00Z",
  },
];

export const MOOD_JOURNEYS: MoodJourney[] = [
  {
    id: "midnight-thoughts",
    title: "2 AM Overthinking",
    subtitle: "Quiet corridors of memory, closed doors, and unanswered silence",
    mood: "motes",
    poemIds: ["1", "2", "3"],
  },
  {
    id: "rain-and-release",
    title: "Healing & Rain",
    subtitle: "Stormwater on glass, letting go, and softening what hardened",
    mood: "rain",
    poemIds: ["4", "5", "6"],
  },
  {
    id: "ember-to-dawn",
    title: "From Ember to First Light",
    subtitle: "The complete arc from late-night candleglow to daybreak",
    mood: "dawn",
    poemIds: ["1", "4", "6"],
  },
];

export const INITIAL_PROMPTS: PromptItem[] = [
  {
    id: "pr-1",
    promptText: "I still keep the draft I typed at 3:12 AM and never hit send on.",
    authorAlias: "Anonymous",
    approved: true,
    createdAt: "2026-12-01T03:12:00Z",
  },
  {
    id: "pr-2",
    promptText: "Sometimes the heaviest goodbyes happen while both people are still smiling.",
    authorAlias: "L.M.",
    approved: true,
    createdAt: "2026-12-05T23:45:00Z",
  },
];

export const LEGAL_DOCUMENTS = {
  privacy: {
    title: "Privacy Notice",
    subtitle: "Quiet respect for every reader",
    paragraphs: [
      "The Unspoken is a personal literary anthology presented directly in your browser. Reading poems, exploring the 3D sanctuary, and switching between Midnight and Ivory themes require no account registration or personal data submission.",
      "Your theme preference (Midnight Dark or Ivory Light), bookmarks, and reading progress are stored locally in your browser via localStorage. Reader whispers and studio anthology updates are persisted via Supabase when configured.",
    ],
  },
  guidelines: {
    title: "Community Guidelines",
    subtitle: "Preserving a thoughtful literary space",
    paragraphs: [
      "The Unspoken is built around quiet reflection, honesty, and care for language. All original verses, PDFs, and essays in this collection remain the intellectual property of Calvin Selassie and reside exclusively inside this website.",
      "To respect the author's manuscripts, poems cannot be downloaded, copied, printed, or exported—instead, invite others directly into the sanctuary with sealed gift links or in-site quote links, and leave gentle whispers in the reader guestbook.",
    ],
  },
} as const;
