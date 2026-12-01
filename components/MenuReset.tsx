"use client";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
// Closes the phone menu after navigating.
export function MenuReset({ id }: { id: string }) {
  const path = usePathname();
  useEffect(() => { const c = document.getElementById(id) as HTMLInputElement | null; if (c) c.checked = false; }, [path, id]);
  return null;
}
