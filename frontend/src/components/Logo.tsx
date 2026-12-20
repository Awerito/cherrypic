/**
 * The logo: a cherry in the corners of a viewfinder, beside the name. Its
 * size follows the text around it.
 */
export function Logo() {
  return (
    <span className="whitespace-nowrap">
      <svg
        viewBox="0 0 120 120"
        fill="none"
        strokeLinejoin="round"
        aria-hidden
        // lowered to sit centred on the name, which keeps the baseline of
        // the text it stands beside
        className="mr-2 inline size-[1.35em] align-[-0.32em] stroke-border"
      >
        {/* the corners of the viewfinder */}
        <path
          strokeWidth="8"
          d="M30 8H8v22M90 8h22v22M30 112H8V90M90 112h22V90"
        />
        <path
          strokeWidth="7"
          className="fill-main"
          d="M60 50c-11-9-32-3-33 19-1 21 16 33 33 33s35-12 34-33c-1-22-22-28-34-19Z"
        />
        {/* stem, leaf and its vein */}
        <path
          strokeWidth="6"
          strokeLinecap="round"
          d="M60 53c-1-13 3-22 12-26"
        />
        <path
          strokeWidth="5"
          className="fill-chart-4"
          d="M71 28c6-12 21-12 26-3-7 11-20 11-26 3Z"
        />
        <path strokeWidth="3" strokeLinecap="round" d="M76 27h13" />
        {/* the shine on the cherry */}
        <rect x="40" y="63" width="10" height="10" fill="#fff" stroke="none" />
      </svg>
      cherrypic
    </span>
  )
}
