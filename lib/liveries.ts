// Squadron liveries, one entry per livery: a card on /media/livree, and a pop-up
// with all its pictures. Pictures go in public/livree/<module>/<livery>/ (webp).
// The first picture is the card's cover.
export type LiveryPack = { module: string; name: string; author?: string; note?: string; images: string[] };
export const LIVERY_MODULES = ["F/A-18C", "F-16C", "F-14A/B", "F-15E", "F-15C", "A-10C II", "F-4E", "AV-8B", "Mirage F1", "M-2000C", "MiG-29", "AH-64D", "UH-1H", "CH-47F", "A-4E-C", "WWII"];
export const LIVERY_PACKS: LiveryPack[] = [
  // { module: "F-16C", name: "527th Aggressor Splinter", author: "ienatom", images: ["/livree/f-16c/splinter/1.webp", "/livree/f-16c/splinter/2.webp"] },
];
