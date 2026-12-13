"use client";

import { useEffect, useState } from "react";
import { sessionInfo } from "./server";

export function useDemoBots() {
  const [enabled, setEnabled] = useState<boolean | null>(null);
  useEffect(() => {
    let active = true;
    sessionInfo()
      .then((info) => active && setEnabled(info.demoBots))
      .catch(() => active && setEnabled(false));
    return () => {
      active = false;
    };
  }, []);
  return enabled;
}
