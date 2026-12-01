"use client";
import { useState } from "react";
export function CopyButton({ text, label, done }: { text: string; label: string; done: string }) {
  const [ok, setOk] = useState(false);
  return (
    <button className="btn s" data-copy={text} data-done={done}
      onClick={() => navigator.clipboard?.writeText(text).then(() => { setOk(true); setTimeout(() => setOk(false), 2000); })}>
      {ok ? done : label}
    </button>
  );
}
