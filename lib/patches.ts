// Patches shown in the pilot's shadow box ("Vetrina"), in pairs: one pair per row,
// left and right of the medals. The challenge coin evens out an odd total.

export type PatchId = "p527" | "school" | "helo" | "lw" | "al" | "jatf" | "council" | "ambassador" | "cyber" | "coin";

export const PATCHES: Record<PatchId, { src: string; name: string; it: string; en: string }> = {
  p527: { src: "/img/patch.webp", name: "527th Aggressor Squadron", it: "Patch degli Aggressor: si riceve entrando a far parte del 527th.", en: "The Aggressors patch: received on joining the 527th." },
  school: { src: "/img/school.webp", name: "527th Tactical School", it: "Patch per gli Aggressor che diventano istruttori della Tactical School.", en: "Patch for Aggressors who become Tactical School instructors." },
  helo: { src: "/img/itsoac.webp", name: "ITSOAC", it: "Patch per gli Aggressor esperti di elicotteri.", en: "Patch for Aggressors who are helicopter experts." },
  lw: { src: "/img/angreifer.webp", name: "527te Angreifer", it: "Patch per gli Aggressor che volano i moduli tedeschi della seconda guerra mondiale.", en: "Patch for Aggressors flying the German WWII modules." },
  al: { src: "/img/fs527.webp", name: "527th Fighter Squadron", it: "Patch per gli Aggressor che volano i moduli alleati della seconda guerra mondiale.", en: "Patch for Aggressors flying the Allied WWII modules." },
  jatf: { src: "/img/jatf.webp", name: "Joint Air Task Force", it: "Patch per gli Aggressor abilitati alle missioni JATF.", en: "Patch for Aggressors qualified for JATF missions." },
  council: { src: "/img/jatf_council.webp", name: "JATF Board of Directors", it: "Patch per gli Aggressor membri del Board of Directors di JATF.", en: "Patch for Aggressors on the JATF Board of Directors." },
  ambassador: { src: "/img/jatf_ambassador.webp", name: "JATF Ambassador", it: "Patch per l'ambasciatore del 527th nella community JATF.", en: "Patch for the 527th ambassador to the JATF community." },
  cyber: { src: "/img/jatf_cyber.webp", name: "JATF Cyber Operations", it: "Patch per chi fa parte del team che gestisce i sistemi informatici di JATF.", en: "Patch for members of the team that runs the JATF IT systems." },
  coin: { src: "/img/coin.webp", name: "527th Challenge Coin", it: "La challenge coin del 527th.", en: "The 527th challenge coin." },
};

// JATF roles, by pilot slug (Tommy, 30/11/2026); later from the sheet.
// Tommy is also Cyber Ops, left out for lack of space.
const COUNCIL = ["ienatom", "freccia", "ned"];
const AMBASSADOR = ["luthor"];
const CYBER = ["parro"];

/** Patch pairs for a pilot, from slug, medal ids, qualifications and the WWII modules they own. */
export function patchPairs(slug: string, medals: string[], quals: string[], ww2Mods: { lw: boolean; al: boolean } = { lw: false, al: false }): [PatchId, PatchId][] {
  const has = (re: RegExp) => medals.some((m) => re.test(m)) || quals.some((q) => re.test(q));
  // WWII Experts get the patch of the side whose modules they own (Luftwaffe, Allied).
  const ww2 = medals.includes("expert-wwii");
  const flat = ([
    "p527",
    has(/instructor$/) && "school",
    has(/^(expert-)?helo/) && "helo",
    ww2 && ww2Mods.lw && "lw", ww2 && ww2Mods.al && "al",
    medals.includes("jatf") && "jatf",
    COUNCIL.includes(slug) && "council",
    AMBASSADOR.includes(slug) && "ambassador",
    CYBER.includes(slug) && "cyber",
  ].filter(Boolean)) as PatchId[];
  if (flat.length % 2) flat.push("coin");
  const out: [PatchId, PatchId][] = [];
  for (let i = 0; i < flat.length; i += 2) out.push([flat[i], flat[i + 1]]);
  return out;
}

/** Full medals per row in the shadow box: few, wide rows, up to 9. */
export const boxCols = (n: number) => (n <= 6 ? Math.max(n, 1) : n <= 8 ? 4 : n <= 12 ? 6 : n <= 16 ? 8 : 9);
