// The Horizon logo that puts itself together: the house is drawn, the letters rise and the map pin lands in its place.
// The shapes are those of public/brand/horizon-logo-light.svg. The movement is in login.css.
const LETTERS = [
  'M227 131A65 69 0 1 1 357 131A65 69 0 1 1 227 131ZM257 131A35.5 42.5 0 1 0 328 131A35.5 42.5 0 1 0 257 131Z',
  'M372 66H399.5V86C407 70 425 62.5 454.5 63V93C420 93 401 106 401 139V196H372Z',
  'M469 21H499V51H469ZM469 66H499V196H469Z',
  'M516 66H624V91L554 172H628V196H512V171L583 90H516Z',
  'M778 66H806V85C815 69 833 62 851 62C882 62 900 82 900 114V196H871.5V117C871.5 98 862 88 845 88C822 88 808 103 808 128V196H778Z',
];

/** `busy` keeps the pin hopping while something loads. */
export default function LiveLogo({ busy = false }: { busy?: boolean }) {
  return (
    <svg className="live-logo" data-busy={busy || undefined} viewBox="0 0 900 290" role="img" aria-label="Horizon">
      <defs>
        <mask id="ll-draw" maskUnits="userSpaceOnUse" x="-10" y="-10" width="230" height="220">
          <g fill="none" stroke="#fff" strokeWidth="42" strokeMiterlimit="10">
            <path className="ll-wall" pathLength="1" d="M13 200V-4" />
            <path className="ll-roof" pathLength="1" d="M13 80L102.5 38L192 88V200" />
            <path className="ll-smile" pathLength="1" d="M55.5 122V138A47 47 0 0 0 149.5 138V122" />
          </g>
        </mask>
        <clipPath id="ll-line"><rect x="215" y="10" width="700" height="192" /></clipPath>
      </defs>
      <g fill="#82f108" mask="url(#ll-draw)">
        <path d="M0 0H26V60L102.5 23L205.5 80V196H178.5V95L102.5 53L26 92V196H0Z" />
        <path d="M42 127H69V138A33.7 34.5 0 0 0 136.5 138V127H163V138A60.5 60 0 0 1 42 138Z" />
      </g>
      <g fill="#fff" fillRule="evenodd" clipPath="url(#ll-line)">{LETTERS.map((d, i) => <path key={i} className="ll-letter" style={{ animationDelay: `${0.65 + i * 0.08}s` }} d={d} />)}</g>
      <ellipse className="ll-ring" cx="700" cy="266" rx="62" ry="15" fill="none" stroke="#82f108" strokeWidth="5" />
      <g className="ll-drop"><path className="ll-pin" fill="#82f108" fillRule="evenodd" d="M632 128A68 68 0 0 1 768 128C768 146 762 158 755 172L712 256Q700 273 688 256L645 172C638 158 632 146 632 128ZM666 129A34 34 0 1 0 734 129A34 34 0 1 0 666 129Z" /></g>
    </svg>
  );
}
