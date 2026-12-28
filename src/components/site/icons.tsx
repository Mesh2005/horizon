// Small inline icons for the public website.
import LandPlan from './LandPlan';

const s = { fill: 'none', stroke: 'currentColor', strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export const PinIcon = () => <svg width="15" height="15" viewBox="0 0 24 24" {...s} strokeWidth="2.2"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>;
export const SizeIcon = () => <svg width="15" height="15" viewBox="0 0 24 24" {...s} strokeWidth="2.2"><path d="M4 9V4h5M20 15v5h-5M4 4l6 6M20 20l-6-6" /></svg>;
export const RoadIcon = () => <svg width="15" height="15" viewBox="0 0 24 24" {...s} strokeWidth="2.2"><path d="M8 3L4 21M16 3l4 18M12 5v3M12 11v3M12 17v3" /></svg>;
export const CameraIcon = () => <svg width="13" height="13" viewBox="0 0 24 24" {...s} strokeWidth="2.4"><path d="M4 8h3l2-3h6l2 3h3v12H4z" /><circle cx="12" cy="13" r="3.5" /></svg>;
/** Shown until a property has its own photos. */
const PLANS = [[4, '330 60 760 560'], [39, '520 380 760 560'], [7, '820 -30 760 560'], [37, '120 420 760 560']] as const;
export const NoPhoto = ({ index = 0 }: { index?: number }) => <><LandPlan look="pale" plot={PLANS[index % 4][0]} view={PLANS[index % 4][1]} /><span>Photos coming soon</span></>;
export const ArrowRight = () => <svg width="18" height="18" viewBox="0 0 24 24" {...s} strokeWidth="2.4"><path d="M5 12h14M13 6l6 6-6 6" /></svg>;
export const SearchIcon = () => <svg width="18" height="18" viewBox="0 0 24 24" {...s} strokeWidth="2.4"><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></svg>;
export const CheckIcon = () => <svg width="36" height="36" viewBox="0 0 24 24" {...s} strokeWidth="3"><path d="M5 12l5 5 9-10" /></svg>;
export const WhatsAppIcon = () => (
  <svg width="28" height="28" viewBox="0 0 24 24" fill="currentColor"><path d="M17.5 14.4c-.3-.1-1.7-.8-2-.9-.3-.1-.5-.1-.7.1-.2.3-.8.9-.9 1.1-.2.2-.3.2-.6.1-.3-.1-1.2-.5-2.3-1.4-.9-.8-1.4-1.7-1.6-2-.2-.3 0-.5.1-.6l.4-.5c.1-.2.2-.3.3-.5.1-.2 0-.4 0-.5l-.9-2.2c-.2-.6-.5-.5-.7-.5h-.6c-.2 0-.5.1-.8.4-.3.3-1 1-1 2.5s1.1 2.9 1.2 3.1c.1.2 2.1 3.2 5.1 4.5.7.3 1.3.5 1.7.6.7.2 1.4.2 1.9.1.6-.1 1.7-.7 2-1.4.2-.7.2-1.2.2-1.4-.1-.1-.3-.2-.6-.3zM12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2z" /></svg>
);
