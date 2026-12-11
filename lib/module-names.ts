// One name per aircraft for photos and liveries (Tommy, 11/12/2026): the admin panel's
// Module menus, Media's filters and the liveries page all use these. Older names, already
// saved with uploads or in lib/media.ts, are read through the same table.
const ALIAS: Record<string, string> = {
  "F/A-18": "F/A-18C", "F-14B": "F-14A/B", M2000C: "M-2000C", "Su-27 (J-11A)": "Su-27",
  "A-4E (mod)": "A-4E-C (mod)", "A-4E-C": "A-4E-C (mod)",
  "F/A-18E (mod)": "F/A-18E/F/G (mod)", "F/A-18F (mod)": "F/A-18E/F/G (mod)", "EA-18G (mod)": "F/A-18E/F/G (mod)", "F/A-18E/F/G": "F/A-18E/F/G (mod)",
  "Bf-109 K-4": "Bf 109 K-4", "Fw-190 A-8": "Fw 190 A-8", "Fw-190 D-9": "Fw 190 D-9",
  "Spitfire LF Mk. IX": "Spitfire LF Mk IX", Spitfire: "Spitfire LF Mk IX",
  F1: "Mirage F1", "MiG-29A": "MiG-29", "UH-1": "UH-1H",
};
export const mediaName = (m: string): string => ALIAS[m] ?? m;
