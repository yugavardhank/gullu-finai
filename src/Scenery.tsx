export function Scenery() {
  return (
    <svg
      className="scenery"
      aria-hidden="true"
      viewBox="0 0 520 250"
      preserveAspectRatio="none"
    >
      <defs>
        <linearGradient id="sky">
          <stop stopColor="#073e3a" />
          <stop offset="1" stopColor="#146961" />
        </linearGradient>
        <linearGradient id="ridge" x2="1" y2=".2">
          <stop stopColor="#10564f" />
          <stop offset="1" stopColor="#57ae8c" />
        </linearGradient>
      </defs>
      <path fill="url(#sky)" d="M0 0h520v250H0Z" />
      <g fill="none" stroke="#a0e6bb" opacity=".13">
        {[85, 101, 117, 133, 149, 165].map((r) => (
          <circle cx="415" cy="126" r={r} key={r} />
        ))}
      </g>
      <circle cx="416" cy="125" r="76" fill="#ffd477" />
      <path fill="#ffe5a1" d="M344 101A76 76 0 0 1 484 91Q416 72 344 101" />
      <path
        d="M311 92q30 -4 43 -15 13 -3 23 7 9 -6 17 5zM456 115q33 -5 37 -12t30 7z"
        fill="#ffedb0"
        opacity=".7"
      />
      <path
        fill="url(#ridge)"
        d="M0 200Q90 164 164 171C251 178 274 98 361 125S467 96 520 103V250H0Z"
      />
      <path
        fill="#237c69"
        d="M0 178Q147 160 217 197C273 228 402 87 520 145V250H0Z"
      />
      <path
        fill="#155c50"
        d="M0 220C124 147 168 178 261 208S418 119 520 163V250H0Z"
      />
      <path fill="#0c4b45" d="M0 228Q190 165 294 211T520 177V250H0Z" />
      <path fill="#307660" d="M226 250Q379 160 520 215V250Z" />
      <g fill="#0b423e">
        {[0, 1].map((i) => (
          <g
            key={i}
            transform={
              i
                ? "translate(520,240) scale(-1 1)"
                : "translate(273,255) scale(.8)"
            }
          >
            <path d="M0 0Q-28-93 18-142Q-13-65 8 0ZM0-34Q5-110 40-110Q38-74 0-34M0-28Q20-78 58-69Q39-36 0-28M0-14Q31-49 75-26Q32-5 0-14" />
          </g>
        ))}
      </g>
      <g fill="#ffda88">
        {[
          [300, 50],
          [233, 147],
          [487, 39],
          [280, 114],
          [205, 43],
        ].map(([x, y], i) => (
          <path
            key={x}
            transform={
              "translate(" + x + " " + y + ") scale(" + (i % 2 ? 0.54 : 1) + ")"
            }
            d="M0-9Q1-1 7 0Q1 1 0 9Q-1 1-7 0Q-1-1 0-9"
          />
        ))}
      </g>
      <path
        fill="none"
        stroke="#bde5bd"
        strokeWidth="2.5"
        strokeLinecap="round"
        d="M339 42q8-1 12 5 3-8 11-8m-36 18q5-1 8 3 3-5 7-5"
      />
    </svg>
  );
}
