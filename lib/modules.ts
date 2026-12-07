// How many active pilots own each DCS module, from the squadron's "527th Moduli"
// sheet (counts only: who owns what stays in the members' area).
// Snapshot of 30/11/2026; later each pilot ticks their modules from their profile.
// Full Fidelity modules and maps only: Flaming Cliffs aircraft are left out.
export const MODULES_ACTIVE = 20;
export type ModuleCount = { name: string; kind: "jet" | "helo" | "ww2" | "map" | "other"; owners: number };
const m = (kind: ModuleCount["kind"], list: [string, number][]) => list.map(([name, owners]) => ({ name, kind, owners }));
export const MODULES: ModuleCount[] = [
  ...m("jet", [["F/A-18C", 17], ["F-16C", 16], ["A-10C II", 13], ["F-15E", 9], ["F-14A/B", 9], ["F-4E", 5],
    ["M-2000C", 4], ["MiG-21bis", 4], ["AV-8B", 3], ["F-5E", 3], ["AJS-37 Viggen", 2], ["Mirage F1", 2], ["JF-17", 1], ["MiG-19P", 1], ["MiG-15bis", 1], ["L-39 Albatros", 1]]),
  ...m("helo", [["AH-64D", 8], ["Ka-50", 6], ["UH-1H", 6], ["Mi-24P", 6], ["Mi-8", 3], ["SA342 Gazelle", 2], ["OH-58D", 2], ["CH-47F", 1]]),
  ...m("ww2", [["Bf 109 K-4", 8], ["P-51D", 4], ["Fw 190 D-9", 3], ["F4U Corsair", 3], ["Fw 190 A-8", 2], ["Spitfire", 2], ["I-16", 1], ["P-47D", 1]]),
  ...m("map", [["Golfo Persico", 20], ["Siria", 20], ["Sinai", 10], ["Nevada", 9], ["Germania", 8], ["Normandia", 7], ["Kola", 6], ["Afghanistan", 4], ["Canale della Manica", 3], ["Iraq", 1]]),
  ...m("other", [["Supercarrier", 18], ["Combined Arms", 11], ["WWII Asset Pack", 10]]),
];
// What the public pages show (Tommy, 1/12/2026): the squadron's core modules, in this order.
const SHOWN = { aircraft: ["F/A-18C", "F-16C", "A-10C II", "F-15E", "F-14A/B", "AH-64D", "UH-1H", "F-4E", "Mi-24P"], maps: ["Golfo Persico", "Siria", "Sinai", "Nevada", "Germania", "Normandia"] };
const pick = (names: string[]) => names.map((n) => MODULES.find((x) => x.name === n)).filter((x): x is ModuleCount => !!x).sort((a, b) => b.owners - a.owners);
/** The core aircraft and helicopters shown on Home and Arruolamento, most owned first (Tommy 7/12/2026). */
export const topAircraft = () => pick(SHOWN.aircraft);
/** The six most owned maps, shown on Home and Arruolamento. */
export const topMaps = () => pick(SHOWN.maps);
