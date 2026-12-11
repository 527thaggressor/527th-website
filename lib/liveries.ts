// Squadron liveries, one entry per livery: a card on /media/livree, and a pop-up
// with all its pictures. Pictures go in public/livree/<folder>/<livery>/ (webp,
// png, jpg), where <folder> is a module's id below (e.g. public/livree/fa-18c/
// splinter/1.webp). The first picture is the card's cover.
import { mediaName } from "./module-names.ts";
export type LiveryPack = { module: string; name: string; author?: string; note?: string; images: string[];
  /** The cover, small, for the card (the pop-up shows the images at full size). */
  thumb?: string };
export type LiveryGroup = "jet" | "helo" | "support" | "warbird";
export type LiveryModule = { id: string; name: string; full: { it: string; en: string }; group: LiveryGroup };

export const LIVERY_GROUPS: { id: LiveryGroup; it: string; en: string }[] = [
  { id: "jet", it: "Jet", en: "Jets" },
  { id: "helo", it: "Elicotteri", en: "Helicopters" },
  { id: "support", it: "Supporto", en: "Support" },
  { id: "warbird", it: "Warbird", en: "Warbirds" },
];

const m = (id: string, name: string, group: LiveryGroup, it: string, en = it): LiveryModule => ({ id, name, group, full: { it, en } });
// The modules the 527th has liveries for (Tommy, 7/12/2026), in the page's order.
export const LIVERY_MODULE_LIST: LiveryModule[] = [
  m("a-10c-ii", "A-10C II", "jet", "A-10C II Tank Killer"),
  m("a-4e-c", "A-4E-C (mod)", "jet", "A-4E Skyhawk (mod)"),
  m("av-8b", "AV-8B", "jet", "AV-8B Night Attack Harrier"),
  m("f-14", "F-14A/B", "jet", "F-14 Tomcat, tutte le versioni", "F-14 Tomcat, all versions"),
  m("f-15e", "F-15E", "jet", "F-15E Strike Eagle"),
  m("f-16c", "F-16C", "jet", "F-16C Viper"),
  m("fa-18c", "F/A-18C", "jet", "F/A-18C Hornet"),
  m("super-hornet", "F/A-18E/F/G (mod)", "jet", "Super Hornet, tutte le versioni (mod)", "Super Hornet, all versions (mod)"),
  m("f-4e", "F-4E", "jet", "F-4E Phantom II"),
  m("j-11a", "J-11A", "jet", "J-11A Flanker-L"),
  m("m-2000c", "M-2000C", "jet", "Mirage 2000C"),
  m("mirage-f1", "Mirage F1", "jet", "Mirage F1"),
  m("mig-29", "MiG-29", "jet", "MiG-29 Fulcrum: A, G, S e full fidelity", "MiG-29 Fulcrum: A, G, S and full fidelity"),
  m("su-27", "Su-27", "jet", "Su-27 Flanker"),
  m("su-33", "Su-33", "jet", "Su-33 Flanker-D"),
  m("ah-64d", "AH-64D", "helo", "AH-64D Apache"),
  m("uh-1h", "UH-1H", "helo", "UH-1H Huey"),
  m("c-130j", "C-130J", "support", "C-130J-30 Super Hercules"),
  m("assets", "Assets", "support", "Tanker, AWACS e altri asset: KC-130, E-3, E-2…", "Tankers, AWACS and other assets: KC-130, E-3, E-2…"),
  m("bf-109-k4", "Bf 109 K-4", "warbird", "Bf 109 K-4 Kurfürst"),
  m("fw-190-a8", "Fw 190 A-8", "warbird", "Fw 190 A-8 Anton"),
  m("fw-190-d9", "Fw 190 D-9", "warbird", "Fw 190 D-9 Dora"),
  m("p-47d", "P-47D", "warbird", "P-47D Thunderbolt"),
  m("p-51d", "P-51D", "warbird", "P-51D Mustang"),
  m("spitfire", "Spitfire LF Mk IX", "warbird", "Spitfire LF Mk IX"),
];
export const LIVERY_MODULES = LIVERY_MODULE_LIST.map((x) => x.name);

/** The module a folder of public/livree/ belongs to: its id or its name, ignoring case and punctuation. */
const key = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, "");
export function liveryModule(folder: string): string {
  const k = key(folder);
  return LIVERY_MODULE_LIST.find((x) => key(x.id) === k || key(x.name) === k)?.name ?? mediaName(folder);
}

export const LIVERY_PACKS: LiveryPack[] = [
  // { module: "F-16C", name: "527th Aggressor Splinter", author: "ienatom", images: ["/livree/f-16c/splinter/1.webp", "/livree/f-16c/splinter/2.webp"] },
];
