import { useEffect, useState } from 'react';
/** True when the visitor asked for less motion. The page is built in advance, so this is only known once it is running. */
export function useStill() { const [v, set] = useState(false); useEffect(() => { const q = matchMedia('(prefers-reduced-motion: reduce)'), read = () => set(q.matches); read(); q.addEventListener('change', read); return () => q.removeEventListener('change', read); }, []); return v; }
