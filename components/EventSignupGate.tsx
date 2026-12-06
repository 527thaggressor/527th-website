"use client";
import type { SquadEvent } from "@/lib/data";
import { useMe, useLogin } from "./Zone";
import { Signup } from "./Signup";

type T = ReturnType<typeof import("@/lib/zone").zt>;

// Event page: signed-in members sign up right here (same box as in the Zona);
// everyone else sees the ATO as the server rendered it, with a sign-in button.
export function EventSignupGate({ ev, t, aircraft, next, children }: { ev: SquadEvent; t: T; aircraft: string[]; next: string; children: React.ReactNode }) {
  const me = useMe();
  const login = useLogin();
  if (me && !ev.cancelled) return <Signup ev={ev} t={t} aircraft={aircraft} />;
  return (
    <>
      {children}
      {me === null && !ev.dksOp && !ev.cancelled && <p className="actions"><button type="button" className="btn s" onClick={() => login(next)}>{t.login}</button></p>}
    </>
  );
}
