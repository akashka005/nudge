import SpringCounter from "./library/spring-counter";
import OrbitMesh from "./library/orbit-mesh";
import PaletteDeck from "./library/palette-deck";
import ViewSwitcher from "./library/view-switcher";
import VolumeSlider from "./library/volume-slider";
import RippleOrb from "./library/ripple-orb";
import IntervalDial from "./library/interval-dial";
import SnapToggle from "./library/snap-toggle";
import Bookmark from "./library/bookmark";
import PhaseField from "./library/phase-field";
import StarRating from "./library/star-rating";
import CopyField from "./library/copy-field";
import { library } from "./library-index";
import { premiumLibrary } from "./premium-index";

export type PropSpec = {
  name: string;
  type: string;
  default?: string;
  description: string;
};

export const categories = [
  "All",
  "Minimal",
  "Tactile",
  "Experimental",
  "Remix",
] as const;
export type Category = (typeof categories)[number];
export type Entry = {
  slug: string;
  name: string;
  category: Exclude<Category, "All">;
  gesture: "Press" | "Hover" | "Drag" | "Type" | "Scroll" | "Auto";
  group?: string;
  number?: number;
  description: string;
  tone: "neutral" | "warm" | "night" | "cool" | "yellow";
  tier?: "free" | "premium";
  usage?: string;
  propsTable?: PropSpec[];
  Preview: React.ComponentType;
};

export const entries: Entry[] = [
  ...premiumLibrary,
  {
    slug: "spring-counter",
    name: "Spring Counter",
    category: "Tactile",
    gesture: "Press",
    tone: "warm",
    Preview: SpringCounter,
    description:
      "An increment and decrement control with a spring-loaded number roll.",
  },
  {
    slug: "orbit-mesh",
    name: "Orbit Mesh",
    category: "Experimental",
    gesture: "Hover",
    tone: "night",
    Preview: OrbitMesh,
    description:
      "A luminous wireframe that follows the pointer. Press to reshape its orbit.",
  },
  {
    slug: "palette-deck",
    name: "Palette Deck",
    category: "Remix",
    gesture: "Press",
    tone: "cool",
    Preview: PaletteDeck,
    description:
      "A stack of gradient swatches. Press the top card to cycle through the deck.",
  },
  {
    slug: "view-switcher",
    name: "View Switcher",
    category: "Minimal",
    gesture: "Press",
    tone: "neutral",
    Preview: ViewSwitcher,
    description:
      "A segmented layout picker with a sliding selection indicator.",
  },
  {
    slug: "volume-slider",
    name: "Volume Slider",
    category: "Tactile",
    gesture: "Drag",
    tone: "cool",
    Preview: VolumeSlider,
    description:
      "A responsive volume control with raised ticks. Drag or use the arrow keys to adjust.",
  },
  {
    slug: "ripple-orb",
    name: "Ripple Orb",
    category: "Experimental",
    gesture: "Press",
    tone: "night",
    Preview: RippleOrb,
    description:
      "A rotating gradient sphere that emits a ripple with every press.",
  },
  {
    slug: "interval-dial",
    name: "Interval Dial",
    category: "Remix",
    gesture: "Press",
    tone: "cool",
    Preview: IntervalDial,
    description:
      "A 30-second countdown timer with pause, resume and reset controls.",
  },
  {
    slug: "snap-toggle",
    name: "Snap Toggle",
    category: "Tactile",
    gesture: "Press",
    tone: "warm",
    Preview: SnapToggle,
    description: "A two-state switch with a weighted knob and a spring snap.",
  },
  {
    slug: "bookmark",
    name: "Bookmark",
    category: "Minimal",
    gesture: "Press",
    tone: "neutral",
    Preview: Bookmark,
    description: "A save button with a miniature animated bookmark and label.",
  },
  {
    slug: "phase-field",
    name: "Phase Field",
    category: "Experimental",
    gesture: "Press",
    tone: "night",
    Preview: PhaseField,
    description:
      "A field of overlapping curves. Press to shift the waves into a new pattern.",
  },
  {
    slug: "star-rating",
    name: "Star Rating",
    category: "Remix",
    gesture: "Press",
    tone: "yellow",
    Preview: StarRating,
    description:
      "A five-star picker with a live hover preview and spring feedback.",
  },
  {
    slug: "copy-field",
    name: "Copy Field",
    category: "Minimal",
    gesture: "Press",
    tone: "neutral",
    Preview: CopyField,
    description:
      "A compact command field with a clipboard action and copy confirmation.",
  },
  ...library,
];
