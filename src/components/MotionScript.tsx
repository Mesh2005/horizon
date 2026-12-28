/** `on` starts with animations on, whatever the device asks for. The footer has a button to stop them. */
/** Runs before the first paint, so nothing flashes or moves for visitors who asked for less movement. */
const code = (on: boolean) => "(function(){var m;try{m=localStorage.getItem('hz.motion')}catch(e){}document.documentElement.dataset.motion=m==='full'||m==='reduced'?m:" + (on ? "'full'" : "matchMedia('(prefers-reduced-motion: reduce)').matches?'reduced':'full'") + '})()';
export default function MotionScript({ on = false }: { on?: boolean }) { return <script dangerouslySetInnerHTML={{ __html: code(on) }} />; }
