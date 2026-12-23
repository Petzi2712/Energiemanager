const shapes: Record<string, string> = {
  dashboard: "M3 3h7v8H3z M14 3h7v5h-7z M3 15h7v6H3z M14 12h7v9h-7z",
  customers:
    "M2 21h20 M4 21V4h10v17 M14 9h6v12 M8 8h2 M8 12h2 M8 21v-5h2v5 M17 13v1 M17 17v1",
  kataster:
    "M4 3h6l2 3h8a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2Z M7 11h10 M7 15h6",
  meters:
    "M4 19a10 10 0 1 1 16 0Z M12 14l5-6 M6 13h1 M12 6v1 M7 8l1 1 M17 13h1 M10.5 14a1.5 1.5 0 1 0 3 0a1.5 1.5 0 1 0-3 0",
  fleet:
    "M3 11l2.4-6h13.2l2.4 6v7H3z M3 11h18 M4 18v2h3v-2 M17 18v2h3v-2 M6 14.5h2 M16 14.5h2 M2 9h2 M20 9h2",
  reports: "M5 2h10l5 5v15H5z M14 2v6h6 M9 17v-3 M12.5 17v-6 M16 17v-4",
  analysis: "M3 3v17h18 M6 15l4-6 4 3 7-8 M16 4h5v5",
  improvements:
    "M3 9a9.5 9.5 0 0 1 16-4l2 3 M21 3v5h-5 M21 15a9.5 9.5 0 0 1-16 4l-2-3 M3 21v-5h5 M13 6l-5 7h4l-1 5 5-7h-4z",
  users:
    "M3 20v-1a6 6 0 0 1 12 0v1 M9 3a3.7 3.7 0 1 0 0 7.4A3.7 3.7 0 1 0 9 3 M16 4a3.5 3.5 0 0 1 0 6.5 M17 13.5Q21 15 21 20",
  audit: "M3 5v5h5 M3 10a9 9 0 1 1 1.5 7 M12 7v5l3 2",
  profile:
    "M10 2h4l.8 2.8 2.2 1.3 2.9-.6 2 3.5-2 2v2l2 2-2 3.5-2.9-.6-2.2 1.3L14 22h-4l-.8-2.8L7 18l-2.9.5-2-3.5 2-2v-2l-2-2 2-3.5 2.9.6 2.2-1.3z M12 8.5a3.5 3.5 0 1 0 0 7 3.5 3.5 0 1 0 0-7",
  update: "M12 3v12 M7 10l5 5 5-5 M4 16v4h16v-4",
};
export function CategoryIcon({ name }: { name: string }) {
  return (
    <svg
      className="category-icon"
      aria-hidden="true"
      width="20"
      height="20"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d={shapes[name]} />
    </svg>
  );
}
