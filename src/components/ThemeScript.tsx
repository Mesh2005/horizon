/** Runs before the first paint, so a dark screen never flashes white. The choice is kept with the person's account and on the device. */
const code = "(function(){var t;try{t=localStorage.getItem('hz.theme')}catch(e){}document.documentElement.dataset.theme=t==='dark'||(t==='auto'&&matchMedia('(prefers-color-scheme: dark)').matches)?'dark':'light'})()";
export default function ThemeScript() { return <script dangerouslySetInnerHTML={{ __html: code }} />; }
