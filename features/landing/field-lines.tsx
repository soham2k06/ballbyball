/**
 * A cricket ground from above, to scale (5.6 units = 1 m): 68 m boundary, the
 * 30-yard circle (a half circle around each set of stumps, joined by straight
 * lines) and the pitch with its creases. Decoration only. Keep it square.
 */
function FieldLines({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 800 800"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.5"
      className={className}
    >
      <circle cx="400" cy="400" r="396" fill="currentColor" fillOpacity=".12" />
      <circle cx="400" cy="400" r="381" strokeOpacity=".6" />
      <path
        d="M246 344a154 154 0 0 1 308 0v112a154 154 0 0 1-308 0z"
        fill="currentColor"
        fillOpacity=".14"
        strokeDasharray="8 8"
      />
      <rect
        x="391"
        y="338"
        width="18"
        height="124"
        rx="1"
        fill="currentColor"
        fillOpacity=".35"
      />
      <path d="M388 351h24M388 449h24" />
    </svg>
  );
}

export default FieldLines;
