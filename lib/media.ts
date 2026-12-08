// Presentation video on YouTube, linked from the Media section.
export const PROMO_VIDEO = "1_g-znhWIfg";
// Muted ~20 s clips cut from the presentation video (intro and outro with the
// logo left out). The home opening plays them in random order, one after another.
export const PROMO_CLIPS = [1, 2, 3, 4, 5, 6].map((n) => ({ src: `/video/hero-${n}.mp4`, poster: `/video/hero-${n}.jpg` }));

// Liveries for "Cosa voliamo": one picture per livery, in public/liveries/.
// desc: short caption set by the admins. Until the admin panel can upload
// screenshots with module and description, captions stay empty (file names
// are not shown: Tommy, 1/12/2026).
export type Livery = { aircraft: string; desc?: string; src: string };
export const LIVERIES: Livery[] = [
  { aircraft: "F/A-18", src: "/liveries/2x-fa18c-carrier-parked.webp" },
  { aircraft: "F/A-18", src: "/liveries/2x-fa18c-catapult-dawn.webp" },
  { aircraft: "F/A-18", src: "/liveries/2x-fa18c-marshall-stack-tight-turn.webp" },
  { aircraft: "F/A-18", src: "/liveries/2x-fa18c-sinai-rtb.webp" },
  { aircraft: "F/A-18", src: "/liveries/2x-fa18c-taxiing-kola.webp" },
  { aircraft: "F/A-18", src: "/liveries/f18c-carrier-kola-dawn.webp" },
  { aircraft: "F/A-18", src: "/liveries/f18c-carrier-topgunm.webp" },
  { aircraft: "F/A-18", src: "/liveries/f18c-short-carrier.webp" },
  { aircraft: "F/A-18", src: "/liveries/f18c-tanker-s3.webp" },
  { aircraft: "F/A-18", src: "/liveries/fa18c-break-cockpit.webp" },
  { aircraft: "F/A-18", src: "/liveries/fa18c-carrier-moving.webp" },
  { aircraft: "F/A-18", src: "/liveries/fa18c-carrier-ts.webp" },
  { aircraft: "F/A-18", src: "/liveries/fa18c-carrier-topgun-close.webp" },
  { aircraft: "F/A-18", src: "/liveries/fa18c-evading.webp" },
  { aircraft: "F/A-18", src: "/liveries/fa18c-tanker-dawn.webp" },
  { aircraft: "F/A-18", src: "/liveries/fa18c-turning-uae.webp" },
  { aircraft: "F/A-18", src: "/liveries/fa18e-carrier-kola-dawn.webp" },
  { aircraft: "F/A-18", src: "/liveries/fa18e-catapult.webp" },
  { aircraft: "F/A-18", src: "/liveries/fa18e-cruise-sea.webp" },
  { aircraft: "F/A-18", src: "/liveries/fa18e-marshall-stack.webp" },
  { aircraft: "F/A-18", src: "/liveries/fa18e-turning.webp" },
  { aircraft: "F/A-18", src: "/liveries/screen-260903-001608.webp" },
  { aircraft: "F/A-18", src: "/liveries/screen-260903-003541.webp" },
  { aircraft: "F/A-18", src: "/liveries/screen-260903-004900.webp" },
  { aircraft: "F/A-18", src: "/liveries/screen-260903-010125.webp" },
  { aircraft: "F/A-18", src: "/liveries/screen-260903-012548.webp" },
  { aircraft: "F-16C", src: "/liveries/2x-f16c-descending.webp" },
  { aircraft: "F-16C", src: "/liveries/f16c-refueling-uae-dawn.webp" },
  { aircraft: "F-16C", src: "/liveries/f16c-sea-level.webp" },
  { aircraft: "F-16C", src: "/liveries/f16c-turning-front.webp" },
  { aircraft: "F-14B", src: "/liveries/2x-f14b-cat-ready-engines.webp" },
  { aircraft: "F-14B", src: "/liveries/3x-f14b-parked-nose.webp" },
  { aircraft: "F-14B", src: "/liveries/f14-descending-pg.webp" },
  { aircraft: "F-14B", src: "/liveries/f14b-carrier-kola-dawn.webp" },
  { aircraft: "F-14B", src: "/liveries/f14b-low-level-sparrow-uae.webp" },
  { aircraft: "F-14B", src: "/liveries/f14b-ready-cat.webp" },
  { aircraft: "F-14B", src: "/liveries/f14b-zoom-turn.webp" },
  { aircraft: "F-15E", src: "/liveries/2x-f15.webp" },
  { aircraft: "F-15E", src: "/liveries/f15e-afghanistan-cruise.webp" },
  { aircraft: "F-15E", src: "/liveries/f15e-formation-cockpit.webp" },
  { aircraft: "F-15E", src: "/liveries/f15e-night-ramp.webp" },
  { aircraft: "F-15E", src: "/liveries/f15e-turning-uae.webp" },
  { aircraft: "A-10C II", src: "/liveries/2x-a10c-afghanistan.webp" },
  { aircraft: "A-10C II", src: "/liveries/a10-landing.webp" },
  { aircraft: "F-4E", src: "/liveries/f4e-parked-cau.webp" },
  { aircraft: "F-4E", src: "/liveries/f4e-parked-kola.webp" },
  { aircraft: "AV-8B", src: "/liveries/av8b-carrier.webp" },
  { aircraft: "Mirage F1", src: "/liveries/f1-overfly.webp" },
  { aircraft: "Mirage F1", src: "/liveries/f1-takeoff.webp" },
  { aircraft: "MiG-29", src: "/liveries/2x-mig29-formation.webp" },
  { aircraft: "AH-64D", src: "/liveries/screen-260903-003550.webp" },
  { aircraft: "AH-64D", src: "/liveries/screen-260903-005030.webp" },
  { aircraft: "UH-1H", src: "/liveries/uh1-crate-drop.webp" },
  { aircraft: "UH-1H", src: "/liveries/uh1-crate-below.webp" },
  { aircraft: "Warbird WWII", src: "/liveries/bf109-camo-winter.webp" },
  { aircraft: "Warbird WWII", src: "/liveries/fw190a-shooting-fpv.webp" },
  { aircraft: "Warbird WWII", src: "/liveries/fw190a8-coastal-patrol.webp" },
  { aircraft: "Warbird WWII", src: "/liveries/fw190d-cruise-from-below.webp" },
  { aircraft: "Warbird WWII", src: "/liveries/screen-260707-232712.webp" },
  { aircraft: "Warbird WWII", src: "/liveries/screen-260712-000909.webp" },
];
/** Aircraft that have pictures, in the order of the filter buttons. */
export const LIVERY_AIRCRAFT = ["F/A-18", "F-16C", "F-14B", "F-15E", "A-10C II", "F-4E", "AV-8B", "Mirage F1", "MiG-29", "AH-64D", "UH-1H", "Warbird WWII"];

// Screenshots for the Media page slideshow: the squadron's best shots.
// "Dal cockpit" on the Media page: every screenshot we have, the hand-picked ones first.
const PICKED: string[] = [
  "/liveries/2x-fa18c-carrier-parked.webp",
  "/liveries/2x-fa18c-catapult-dawn.webp",
  "/liveries/2x-fa18c-marshall-stack-tight-turn.webp",
  "/liveries/2x-fa18c-sinai-rtb.webp",
  "/liveries/2x-fa18c-taxiing-kola.webp",
  "/liveries/2x-f16c-descending.webp",
  "/liveries/2x-f14b-cat-ready-engines.webp",
  "/liveries/3x-f14b-parked-nose.webp",
  "/liveries/2x-f15.webp",
  "/liveries/2x-a10c-afghanistan.webp",
  "/liveries/a10-landing.webp",
  "/liveries/av8b-carrier.webp",
  "/liveries/f1-overfly.webp",
  "/liveries/2x-mig29-formation.webp",
  "/liveries/uh1-crate-drop.webp",
  "/liveries/bf109-camo-winter.webp",
];
export type Shot = { src: string; aircraft?: string; desc?: string;
  /** Uploaded from the site (8/12/2026): map, mission and its day, who took it (and their pilot page). */
  map?: string; mission?: string; eventId?: string; date?: string; by?: string; bySlug?: string };
export const SHOTS: Shot[] = [...new Set([...PICKED, ...LIVERIES.map((l) => l.src)])]
  .map((src) => ({ src, aircraft: LIVERIES.find((l) => l.src === src)?.aircraft }));
