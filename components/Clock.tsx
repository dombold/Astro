"use client";

import { useEffect, useState } from "react";
import { timeIn } from "@/lib/timeZones";

/** The time in a zone, kept up to date. `initial` is what the server showed. */
export default function Clock({ zone, initial }: { zone: string; initial: string }) {
  const [time, setTime] = useState(initial);
  useEffect(() => {
    const timer = setInterval(() => setTime(timeIn(zone, new Date())), 1000);
    return () => clearInterval(timer);
  }, [zone]);
  return <time>{time}</time>;
}
