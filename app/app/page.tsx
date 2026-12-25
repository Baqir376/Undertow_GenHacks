import type { Metadata, Viewport } from 'next';
import { Workspace } from '@/components/app/Workspace';
import { EARLY } from '@/lib/early';

export const metadata: Metadata = { title: 'Undertow app: check a crowd', description: 'Pick a simulated crowd, replay a real festival, or check your own video.' };
export const viewport: Viewport = { themeColor: '#03120e' };
export default function Page() { return <><script dangerouslySetInnerHTML={{ __html: EARLY }} /><Workspace /></>; }
