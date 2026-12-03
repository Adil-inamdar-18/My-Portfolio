import { CinematicPortfolio } from '@/components/cinematic';
import { portfolio } from '@/data/portfolio';

export default function Home() {
  return <CinematicPortfolio data={portfolio} />;
}
