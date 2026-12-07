import React from "react";

export function DuoBracketMark({ className = "h-8 w-8" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M4 4H13V8H8V28H13V32H4V4Z" fill="currentColor" />
      <path d="M32 4H23V8H28V28H23V32H32V4Z" fill="currentColor" />
      <rect x="14" y="14" width="8" height="8" fill="#d72424" />
    </svg>
  );
}

export function DuoCostAuditSvg({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="3" y="3" width="34" height="34" rx="2" stroke="currentColor" strokeWidth="1.5" />
      <path d="M10 26L17 19L22 23L30 13" stroke="#d72424" strokeWidth="2" strokeLinecap="square" />
      <circle cx="30" cy="13" r="2.5" fill="#afff4e" stroke="currentColor" strokeWidth="1.2" />
      <path d="M10 31H30" stroke="currentColor" strokeWidth="1.5" strokeDasharray="2 2" />
    </svg>
  );
}

export function DuoExtractionSvg({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M9 5H24L31 12V35H9V5Z" stroke="currentColor" strokeWidth="1.5" />
      <path d="M24 5V12H31" stroke="currentColor" strokeWidth="1.5" />
      <path d="M14 19H26M14 24H26M14 29H21" stroke="currentColor" strokeWidth="1.5" />
      <rect x="13" y="11" width="6" height="4" fill="#afff4e" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

export function DuoRiskRadarSvg({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="20" cy="20" r="15" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="20" cy="20" r="9" stroke="currentColor" strokeWidth="1.2" strokeDasharray="3 2" />
      <path d="M20 12V22" stroke="#d72424" strokeWidth="2" strokeLinecap="square" />
      <circle cx="20" cy="26.5" r="1.5" fill="#d72424" />
    </svg>
  );
}

export function DuoAwardSealSvg({ className = "h-10 w-10" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 40 40"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="6" y="6" width="28" height="28" rx="14" fill="#afff4e" stroke="currentColor" strokeWidth="1.5" />
      <path d="M14 20.5L18.2 24.5L26.5 15.5" stroke="currentColor" strokeWidth="2" strokeLinecap="square" />
    </svg>
  );
}
