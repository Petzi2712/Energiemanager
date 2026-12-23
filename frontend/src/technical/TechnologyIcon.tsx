import { media, type PointView } from "./types";

export function TechnologyIcon({
  view,
  asset,
}: {
  view: PointView;
  asset?: string;
}) {
  const { medium, name } = view.point;
  const pv =
    medium === "Electricity" &&
    /(?:^|[^a-z])pv(?:[^a-z]|$)|photovoltaik|fotovoltaik|solar/i.test(
      [name, view.device?.meterType, asset].join(" "),
    );
  const tech = pv ? "Photovoltaik" : media[medium];
  return (
    <svg
      className="technology-icon"
      aria-hidden="true"
      data-technology={tech}
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <title>{tech}</title>
      {pv ? (
        <>
          <circle cx="12" cy="12" r="5" />
          <path d="M12 1v3m0 16v3M1 12h3m16 0h3M4 4l2 2m12 12 2 2M4 20l2-2M18 6l2-2" />
        </>
      ) : medium === "Water" ? (
        <path d="M12 2C10 6 5 10 5 15a7 7 0 0 0 14 0c0-5-5-9-7-13ZM8 15q0 3 3 4" />
      ) : medium === "Gas" ? (
        <path d="M12 2q6 5 3 10l3-4c7 12-6 18-12 11-4-5 0-9 2-12l1 5q4-3 3-10Z" />
      ) : medium === "Heat" ? (
        <path d="M4 21h16M6 17C0 10 11 10 6 3m6 14C6 10 17 10 12 3m6 14c-6-7 5-7 0-14" />
      ) : medium === "Cooling" ? (
        <path d="M12 1v22M3 7l18 10M3 17 21 7M9 3l3 3 3-3M9 21l3-3 3 3M3 11l4-2-1-4m12 14-1-4 4-2M3 13l4 2-1 4M18 5l-1 4 4 2" />
      ) : (
        <path d="M14 2 4 14h7l-1 8 10-13h-7z" fill="currentColor" />
      )}
    </svg>
  );
}
