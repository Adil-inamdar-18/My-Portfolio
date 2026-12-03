'use client';

import dynamic from 'next/dynamic';
import { CinematicProvider } from './CinematicProvider';
import SkyWorld from './SkyWorld';
import ChapterNav from './ChapterNav';
import Loader from './Loader';
import Transitions from './Transitions';
import Awakening from './scenes/Awakening';
import Journey from './scenes/Journey';
import Storm from './scenes/Storm';
import Creations from './scenes/Creations';
import Escape from './scenes/Escape';
import FinalHorizon from './scenes/FinalHorizon';
import type { CinematicData } from './types';

// particle canvas is lazy-loaded and client-only
const FXCanvas = dynamic(() => import('./FXCanvas'), { ssr: false });

export interface CinematicPortfolioProps {
  data: CinematicData;
  /** optional path/URL of your own ambient track; omit to use the built-in synthesized ambience */
  audioSrc?: string;
}

/**
 * BEYOND REALITY — one continuous scroll-driven journey.
 * Presentation layer: pass your portfolio data in. The only network call is the contact form (POST /api/contact).
 */
export default function CinematicPortfolio({ data, audioSrc }: CinematicPortfolioProps) {
  return (
    <CinematicProvider>
      <Loader name={data.name} />
      <SkyWorld />
      <FXCanvas />
      <Transitions />
      <ChapterNav name={data.name} audioSrc={audioSrc} />
      <main className="cin-main">
        <Awakening data={data} />
        <Journey data={data} />
        <Storm data={data} />
        <Creations data={data} />
        <Escape data={data} />
        <FinalHorizon data={data} />
      </main>
    </CinematicProvider>
  );
}
