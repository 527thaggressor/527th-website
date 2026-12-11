"use client";
import { useRef } from "react";
import type { LiveryPack } from "@/lib/liveries";

// One livery: the cover as a card; a click opens a pop-up with all its pictures.
export function LiveryCard({ l, close }: { l: LiveryPack; close: string }) {
  const dlg = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button className="livcard" data-dlg onClick={() => dlg.current?.showModal()}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={l.thumb ?? l.images[0]} alt={`${l.module}, ${l.name}`} loading="lazy" />
        <span><b>{l.name}</b>{l.author && <small> · {l.author}</small>}<em>{l.images.length}</em></span>
      </button>
      <dialog ref={dlg} className="livdlg" onClick={(e) => { if (e.target === dlg.current) dlg.current?.close(); }}>
        <header><b>{l.module}</b> {l.name}{l.author && <small> · {l.author}</small>}<button className="x" aria-label={close} onClick={() => dlg.current?.close()}>×</button></header>
        {l.note && <p className="meta">{l.note}</p>}
        <div className="livshots">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {l.images.map((src, i) => <img key={src} src={src} alt={`${l.module}, ${l.name} (${i + 1}/${l.images.length})`} loading="lazy" />)}
        </div>
      </dialog>
    </>
  );
}
