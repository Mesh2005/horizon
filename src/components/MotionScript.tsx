/** Runs before the first paint, so nothing flashes or moves for visitors who asked for less movement. */
const CODE = "(function(){var m;try{m=localStorage.getItem('hz.motion')}catch(e){}document.documentElement.dataset.motion=m==='full'||m==='reduced'?m:matchMedia('(prefers-reduced-motion: reduce)').matches?'reduced':'full'})()";
export default function MotionScript() { return <script dangerouslySetInnerHTML={{ __html: CODE }} />; }
