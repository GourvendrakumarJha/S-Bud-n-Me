import React, { useId } from "react";

export default function Buddy({
  className = "",
  speaking = false,
  mini = false,
}) {
  const id = useId().replace(/:/g, "");
  return (
    <svg
      className={`buddy-art ${speaking ? "is-speaking" : ""} ${className}`}
      viewBox="0 0 390 325"
      fill="none"
      role="img"
      aria-label={
        speaking
          ? "S-Bud is talking"
          : "S-Bud, your happy purple study companion"
      }
    >
      <defs>
        <linearGradient
          id={`${id}-body`}
          x1="145"
          y1="80"
          x2="263"
          y2="252"
          gradientUnits="userSpaceOnUse"
        >
          <stop stopColor="#B298F9" />
          <stop offset=".5" stopColor="#9476E4" />
          <stop offset="1" stopColor="#7351C5" />
        </linearGradient>
        <linearGradient id={`${id}-ear`} x1="210" y1="70" x2="254" y2="120">
          <stop stopColor="#BEA8FD" />
          <stop offset="1" stopColor="#8B69D9" />
        </linearGradient>
        <linearGradient id={`${id}-book`} x1="105" y1="250" x2="285" y2="285">
          <stop stopColor="#C4DAB5" />
          <stop offset="1" stopColor="#9DBD8D" />
        </linearGradient>
        <radialGradient id={`${id}-shine`}>
          <stop stopColor="#D8C7FF" stopOpacity=".7" />
          <stop offset="1" stopColor="#C1A3F8" stopOpacity="0" />
        </radialGradient>
        <filter
          id={`${id}-shadow`}
          x="-30%"
          y="-30%"
          width="170%"
          height="180%"
        >
          <feDropShadow
            dx="0"
            dy="9"
            stdDeviation="7"
            floodColor="#6B4DA0"
            floodOpacity=".15"
          />
        </filter>
      </defs>
      {!mini && (
        <g className="buddy-orbit">
          <ellipse
            cx="202"
            cy="165"
            rx="132"
            ry="117"
            fill="#E0D7F8"
            opacity=".7"
          />
          <ellipse
            cx="202"
            cy="164"
            rx="154"
            ry="134"
            stroke="#D9CEF2"
            strokeDasharray="4 7"
          />
          <path d="M66 104l7 8-5 10-6-8-10-1 9-4 2-10 3 5Z" fill="#A692D2" />
          <path
            d="M311 133l4 9 10 2-9 5-1 10-6-8-10 1 6-8-4-9 10-2Z"
            fill="#F9BB66"
          />
          <path d="M299 53l3 9 9 3-9 3-3 9-3-9-9-3 9-3 3-9Z" fill="#9274CB" />
          <circle cx="94" cy="186" r="4" fill="#A58BCF" />
          <circle cx="286" cy="223" r="3" fill="#BCA5E8" />
          <g transform="rotate(-16 91 66)">
            <rect x="72" y="47" width="39" height="34" rx="9" fill="#FFFDF8" />
            <path
              d="M82 59h17M82 65h11M82 71h14"
              stroke="#B3A3D1"
              strokeWidth="2.4"
              strokeLinecap="round"
            />
            <path
              d="m100 45 3-8M109 49l7-5"
              stroke="#C1ADD9"
              strokeWidth="2"
              strokeLinecap="round"
            />
          </g>
          <g transform="rotate(12 315 210)">
            <rect
              x="296"
              y="189"
              width="39"
              height="36"
              rx="9"
              fill="#FFFDF8"
            />
            <path
              d="m305 208 7 6 12-15"
              stroke="#A5B58A"
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </g>
        </g>
      )}
      <ellipse cx="199" cy="292" rx="97" ry="11" fill="#CFC0E8" opacity=".45" />
      <g className="buddy-float" filter={`url(#${id}-shadow)`}>
        <g transform="rotate(-5 190 270)">
          <rect x="105" y="263" width="177" height="21" rx="5" fill="#9AB68C" />
          <path d="M112 266h163v12H112z" fill="#FFFDF0" />
          <path d="M112 271h159M112 275h159" stroke="#DFE3CC" strokeWidth="1" />
          <path d="M107 261h175v6H107z" fill={`url(#${id}-book)`} />
        </g>
        <g transform="rotate(5 192 252)">
          <rect x="112" y="248" width="158" height="19" rx="4" fill="#E5AC65" />
          <path d="M117 251h145v11H117z" fill="#FFF5DE" />
          <path d="M122 254h137M122 258h137" stroke="#E6D4B6" strokeWidth="1" />
          <path d="M113 246h159v5H113z" fill="#F4C88E" />
          <path d="M240 250v22l-6-4-6 4v-22" fill="#A58BCE" />
        </g>
        <ellipse
          cx="153"
          cy="242"
          rx="24"
          ry="12"
          transform="rotate(-14 153 242)"
          fill="#684AB5"
        />
        <ellipse
          cx="236"
          cy="243"
          rx="25"
          ry="12"
          transform="rotate(11 236 243)"
          fill="#684AB5"
        />
        <path d="M144 150c-13-11-27-5-30 8-2 8 6 24 22 29" fill="#9575DC" />
        <path
          className="buddy-wave"
          d="M251 151c18 6 33-13 37-31 3-15-7-24-16-17-6 5-6 19-16 20"
          fill="#9673DE"
        />
        <path
          d="M171 97c-1-23 9-49 23-47 13 2 10 23 12 34 7-22 17-33 27-28 15 8 3 32-4 45"
          fill={`url(#${id}-ear)`}
        />
        <path
          d="M131 166c0-48 24-82 64-82 45 0 70 34 70 83v31c0 33-21 51-67 51-46 0-67-18-67-51v-32Z"
          fill={`url(#${id}-body)`}
        />
        <ellipse cx="177" cy="129" rx="42" ry="39" fill={`url(#${id}-shine)`} />
        <path
          d="M136 182c-5 45 22 58 62 58s63-14 62-54"
          stroke="#A68AE7"
          strokeOpacity=".3"
          strokeWidth="2"
        />
        <g className="buddy-eyes">
          <ellipse cx="174" cy="158" rx="16" ry="21" fill="#FFFDF9" />
          <ellipse cx="220" cy="158" rx="16" ry="21" fill="#FFFDF9" />
          <ellipse cx="178" cy="162" rx="7.5" ry="11" fill="#35264D" />
          <ellipse cx="217" cy="162" rx="7.5" ry="11" fill="#35264D" />
          <ellipse cx="180" cy="158" rx="2.5" ry="3.5" fill="white" />
          <ellipse cx="219" cy="158" rx="2.5" ry="3.5" fill="white" />
        </g>
        <ellipse
          cx="151"
          cy="184"
          rx="10"
          ry="6"
          fill="#D39BCF"
          opacity=".65"
        />
        <ellipse
          cx="242"
          cy="184"
          rx="10"
          ry="6"
          fill="#D39BCF"
          opacity=".65"
        />
        <path
          className="buddy-mouth"
          d="M184 189c5 11 19 11 25-1"
          stroke="#422B64"
          strokeWidth="3.5"
          strokeLinecap="round"
        />
        <path
          d="m167 128 10-4M215 124l10 4"
          stroke="#6E4BB1"
          strokeWidth="3"
          strokeLinecap="round"
        />
        <path
          d="M182 220c5 4 19 5 26 0"
          stroke="#B699EF"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      {!mini && (
        <g>
          <path d="m83 237 3 8 8 3-8 3-3 8-3-8-8-3 8-3 3-8Z" fill="#B7A3D8" />
          <path d="m334 92 2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5Z" fill="#B09AD6" />
        </g>
      )}
    </svg>
  );
}

export function SproutArt() {
  return (
    <svg viewBox="0 0 130 100" fill="none" aria-hidden="true">
      <ellipse cx="65" cy="88" rx="31" ry="4" fill="#CCD6B7" />
      <path d="M49 64h34l-6 24H55l-6-24Z" fill="#B4C49B" />
      <path d="M45 63h42v7H45z" fill="#C4D2AE" />
      <path
        d="M65 64V35"
        stroke="#6C8356"
        strokeWidth="3"
        strokeLinecap="round"
      />
      <path d="M65 49c-23 1-31-12-30-26 20-2 32 9 30 26Z" fill="#91AF7A" />
      <path d="M65 41c-3-17 8-28 24-29 4 17-6 29-24 29Z" fill="#ACC28B" />
      <path d="M65 56c8-13 20-13 28-7-5 11-17 15-28 7Z" fill="#D0DBB1" />
      <path
        d="m101 29 2 6 6 2-6 2-2 6-2-6-6-2 6-2 2-6ZM25 49l1 4 4 1-4 2-1 4-2-4-4-2 4-1 2-4Z"
        fill="#A8BA88"
      />
    </svg>
  );
}
