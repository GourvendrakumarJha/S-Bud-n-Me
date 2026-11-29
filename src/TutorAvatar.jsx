import React, { useId } from "react";

// Lightweight, sculpted SVG portraits keep the whole cast visible without four WebGL contexts.
export default function TutorAvatar({
  tutor,
  speaking = false,
  className = "",
}) {
  const id = useId().replace(/:/g, "");
  const { color, dark, accent, id: kind } = tutor;
  return (
    <svg
      viewBox="0 0 260 245"
      className={`tutor-avatar ${speaking ? "talking" : ""} ${className}`}
      role="img"
      aria-label={`${tutor.name}, ${tutor.title}`}
    >
      <defs>
        <radialGradient id={`${id}body`} cx="32%" cy="24%" r="80%">
          <stop stopColor={accent} />
          <stop offset=".42" stopColor={color} />
          <stop offset="1" stopColor={dark} />
        </radialGradient>
        <linearGradient id={`${id}foot`} x2="0" y2="1">
          <stop stopColor={color} />
          <stop offset="1" stopColor={dark} />
        </linearGradient>
        <radialGradient id={`${id}shine`}>
          <stop stopColor="white" stopOpacity=".5" />
          <stop offset="1" stopColor="white" stopOpacity="0" />
        </radialGradient>
        <filter id={`${id}shadow`} x="-30%" y="-30%" width="170%" height="180%">
          <feDropShadow
            dx="0"
            dy="10"
            stdDeviation="6"
            floodColor={dark}
            floodOpacity=".23"
          />
        </filter>
      </defs>
      <ellipse cx="130" cy="220" rx="74" ry="12" fill={dark} opacity=".12" />
      <ellipse cx="130" cy="213" rx="77" ry="15" fill="white" opacity=".48" />
      <g className="portrait-float" filter={`url(#${id}shadow)`}>
        <ellipse
          cx="98"
          cy="202"
          rx="25"
          ry="12"
          transform="rotate(-10 98 202)"
          fill={`url(#${id}foot)`}
        />
        <ellipse
          cx="164"
          cy="202"
          rx="25"
          ry="12"
          transform="rotate(10 164 202)"
          fill={`url(#${id}foot)`}
        />
        {kind === "bud" && (
          <>
            <ellipse
              cx="106"
              cy="62"
              rx="15"
              ry="33"
              transform="rotate(-17 106 62)"
              fill={`url(#${id}body)`}
            />
            <ellipse
              cx="151"
              cy="60"
              rx="15"
              ry="35"
              transform="rotate(20 151 60)"
              fill={`url(#${id}body)`}
            />
          </>
        )}
        {kind === "blaze" && (
          <>
            <path d="m77 84 8-46 36 35" fill="#FFC779" />
            <path d="m141 69 33-33 14 47" fill="#FFC779" />
          </>
        )}
        <ellipse
          cx="60"
          cy="153"
          rx="16"
          ry="25"
          transform="rotate(-28 60 153)"
          fill={dark}
        />
        <ellipse
          cx="202"
          cy="131"
          rx="15"
          ry="27"
          transform="rotate(28 202 131)"
          fill={color}
        />
        <path
          d="M65 136c0-49 23-78 65-78s65 29 65 78v23c0 34-24 49-65 49s-65-15-65-49z"
          fill={`url(#${id}body)`}
        />
        <ellipse cx="107" cy="100" rx="42" ry="35" fill={`url(#${id}shine)`} />
        <ellipse cx="107" cy="129" rx="16" ry="22" fill="#FFFDF8" />
        <ellipse cx="153" cy="129" rx="16" ry="22" fill="#FFFDF8" />
        <g className="portrait-eyes">
          <ellipse cx="111" cy="133" rx="8" ry="12" fill="#30233E" />
          <ellipse cx="150" cy="133" rx="8" ry="12" fill="#30233E" />
          <circle cx="114" cy="128" r="3" fill="white" />
          <circle cx="153" cy="128" r="3" fill="white" />
        </g>
        {kind === "blaze" ? (
          <>
            <path
              d="m90 103 25 8m29-1 25-10"
              stroke="#74382D"
              strokeWidth="6"
              strokeLinecap="round"
            />
            <path
              d="M119 170q11-6 22 0"
              stroke="#74382D"
              strokeWidth="3"
              fill="none"
              strokeLinecap="round"
            />
          </>
        ) : (
          <path
            className="portrait-mouth"
            d="M118 162q13 18 26-1"
            stroke={kind === "pixel" ? "#836030" : "#443250"}
            strokeWidth="3.5"
            fill="none"
            strokeLinecap="round"
          />
        )}
        <ellipse cx="86" cy="158" rx="10" ry="5" fill="#E998B4" opacity=".48" />
        <ellipse
          cx="176"
          cy="158"
          rx="10"
          ry="5"
          fill="#E998B4"
          opacity=".48"
        />
        {kind === "nova" && (
          <g transform="rotate(-10 128 55)">
            <path
              d="m93 56-5-27 23 13 17-25 15 25 24-13-4 27z"
              fill="#E9BD59"
              stroke="#F5D984"
              strokeWidth="2"
            />
            <path d="M94 56h68v9H94z" fill="#DDAA43" />
            <circle cx="128" cy="48" r="4" fill="#E8FAF2" />
          </g>
        )}
        {kind === "pixel" && (
          <>
            <path d="M78 82c8-37 76-45 98-10l-46 9z" fill="#748ABF" />
            <path d="M126 75h69q8 9-10 13h-61z" fill="#5F73A7" />
            <circle
              cx="107"
              cy="131"
              r="25"
              fill="none"
              stroke="#58658B"
              strokeWidth="5"
            />
            <circle
              cx="154"
              cy="131"
              r="25"
              fill="none"
              stroke="#58658B"
              strokeWidth="5"
            />
            <path d="M130 127h2" stroke="#58658B" strokeWidth="5" />
          </>
        )}
        <path
          d="M110 189q20 8 40-1"
          fill="none"
          stroke="white"
          strokeOpacity=".14"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </g>
      <path
        d="m34 83 3 8 8 3-8 3-3 8-3-8-8-3 8-3 3-8zM217 178l2 5 5 2-5 2-2 5-2-5-5-2 5-2 2-5z"
        fill={color}
        opacity=".6"
      />
    </svg>
  );
}
