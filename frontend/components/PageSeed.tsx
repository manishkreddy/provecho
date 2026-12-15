'use client';

import React, { createContext, useContext } from 'react';

/**
 * The page's heading and one-line summary, looked up on the server. Pages that load their data
 * in the browser show these while loading, so search engines and link previews get a real
 * heading instead of an empty skeleton.
 */
export interface PageSeed {
  heading: string;
  summary?: string;
}

const Ctx = createContext<PageSeed | null>(null);

export function PageSeedProvider({ seed, children }: { seed: PageSeed | null; children: React.ReactNode }) {
  return <Ctx.Provider value={seed}>{children}</Ctx.Provider>;
}

export function usePageSeed(): PageSeed | null {
  return useContext(Ctx);
}
