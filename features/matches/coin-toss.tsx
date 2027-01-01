import { useEffect, useRef } from "react";

import { Loader2 } from "lucide-react";

import { TOSS_MS, coinAt } from "@/lib/coin-toss";
import { useMediaQuery } from "@/lib/hooks/use-media-query";
import { abbreviateEntity } from "@/lib/utils";

/** How far up the coin goes, in pixels. */
const RISE = 56;

interface CoinTossProps {
  /** The team on each side of the coin. */
  first: string;
  second: string;
  firstWins: boolean;
}

/** A coin with a team on each side, thrown as soon as it's mounted. Mount it fresh for every toss. */
function CoinToss({ first, second, firstWins }: CoinTossProps) {
  const still = useMediaQuery("(prefers-reduced-motion: reduce)");
  const coin = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);

  // Drawn straight to the elements: a React render for every frame would be wasted work.
  useEffect(() => {
    if (still) return;
    const names = [abbreviateEntity(first), abbreviateEntity(second)];
    let frame = 0;
    let start: number | null = null;
    const draw = (now: number) => {
      start ??= now;
      const progress = (now - start) / TOSS_MS;
      const pose = coinAt(progress, firstWins);
      if (coin.current)
        coin.current.style.transform = `translateY(${-RISE * pose.height}px) perspective(400px) rotateX(${pose.tilt}deg)`;
      if (label.current) label.current.textContent = names[pose.firstUp ? 0 : 1];
      if (progress < 1) frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(frame);
  }, [first, second, firstWins, still]);

  return (
    <div role="img" aria-label="Tossing the coin" className="flex h-[148px] items-end justify-center pb-2">
      {still ? (
        <Loader2 className="mb-6 size-8 animate-spin text-muted-foreground" />
      ) : (
        <div
          ref={coin}
          className="relative flex size-20 items-center justify-center rounded-full border-[3px] border-amber-700 bg-gradient-to-br from-amber-200 to-amber-500 shadow-lg will-change-transform"
        >
          <span aria-hidden className="absolute inset-[5px] rounded-full border border-amber-700/35" />
          <span ref={label} className="text-2xl font-black uppercase text-amber-900">
            {abbreviateEntity(first)}
          </span>
        </div>
      )}
    </div>
  );
}

export default CoinToss;
