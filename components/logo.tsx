/** Three stumps that read as "bbb" (ball by ball). The red ball is the one being bowled. */
function Logo(props: React.SVGProps<SVGSVGElement>) {
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 100 100"
      width={40}
      height={40}
      aria-hidden="true"
      {...props}
    >
      <g className="fill-[#12304A] dark:fill-[#F6F1E7]">
        <path d="M7 16.5a4.5 4.5 0 0 1 9 0V75H7zM37 16.5a4.5 4.5 0 0 1 9 0V75H37zM67 16.5a4.5 4.5 0 0 1 9 0V75H67z" />
        <circle cx="20" cy="75" r="13" />
        <circle cx="50" cy="75" r="13" />
      </g>
      <circle
        cx="80"
        cy="75"
        r="13"
        className="fill-[#D8412F] dark:fill-[#F0604D]"
      />
    </svg>
  );
}

export default Logo;
