// One consistent icon set for every button (replaces the emoji icons).
// 24×24 stroke icons, inherit colour from the button.
import React from 'react';

const PATHS = {
  back: <path d="M15 5l-7 7 7 7" />,
  arrowRight: <><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></>,
  plus: <path d="M12 5v14M5 12h14" />,
  check: <path d="M5 12.5l4.2 4.2L19 7" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  print: <><path d="M7 9V3h10v6" /><rect x="3" y="9" width="18" height="8" rx="2" /><path d="M7 14h10v7H7z" /></>,
  download: <><path d="M12 4v11" /><path d="M7 10l5 5 5-5" /><path d="M5 20h14" /></>,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 005 5L15 13l5 2v4a2 2 0 01-2 2A16 16 0 013 6a2 2 0 012-2z" />,
  whatsapp: <><path d="M4 20l1.4-4.2A8 8 0 1112 20a8 8 0 01-3.9-1z" /><path d="M9 9.5c.2 2.3 2.2 4.3 4.5 4.5l1-1.2 1.6.8-.4 1.4c-3.6.4-7.3-3.3-6.9-6.9l1.4-.4.8 1.6z" /></>,
  edit: <><path d="M4 20h4L19 9l-4-4L4 16z" /><path d="M13.5 6.5l4 4" /></>,
  trash: <><path d="M4 7h16" /><path d="M9 7V4h6v3" /><path d="M6 7l1 13h10l1-13" /></>,
  save: <><path d="M5 4h11l3 3v13H5z" /><path d="M8 4v5h8V4M8 20v-6h8v6" /></>,
  refresh: <><path d="M20 11a8 8 0 10-2.3 5.7" /><path d="M20 4v7h-7" /></>,
  undo: <><path d="M9 14L4 9l5-5" /><path d="M4 9h11a5 5 0 010 10h-3" /></>,
  chevronLeft: <path d="M15 6l-6 6 6 6" />,
  chevronRight: <path d="M9 6l6 6-6 6" />,
  file: <><path d="M6 2h9l4 4v16H6z" /><path d="M9 12h7M9 16h5" /></>,
};

export default function Icon({ name, size = 18, strokeWidth = 2.2, className }) {
  return (
    <svg
      className={`icon${className ? ` ${className}` : ''}`}
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={strokeWidth}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name]}
    </svg>
  );
}
