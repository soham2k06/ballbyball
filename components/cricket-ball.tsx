import type { SVGProps } from "react";

/** A ball with its seam, drawn to sit beside the lucide icons. */
function CricketBall(props: SVGProps<SVGSVGElement>) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" {...props}>
      <circle cx="12" cy="12" r="10" />
      <path d="M8.5 2.7c3.2 5.6 3.2 13 0 18.6M15.5 2.7c-3.2 5.6-3.2 13 0 18.6" />
    </svg>
  );
}

export default CricketBall;
