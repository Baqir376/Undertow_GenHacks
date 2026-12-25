/**
 * On a slow connection the page is visible before its script is ready, and a click in that gap would be quietly undone.
 * EARLY runs with the page itself, holds such clicks back and remembers them (a choice already ticked would look like no change to React). `replay` acts on them once everything works.
 */
export const EARLY = `(()=>{const q=window.__early=[],f=(e)=>{if(Object.keys(document).some((k)=>k.startsWith('__react')))return;const t=e.target.closest&&e.target.closest('button,label');if(t&&e.isTrusted){e.preventDefault();q.push(t.control||t)}};addEventListener('click',f,true);window.__earlyOff=()=>removeEventListener('click',f,true)})()`;

export function replay() {
  const w = window as unknown as { __early?: HTMLElement[]; __earlyOff?: () => void }; w.__earlyOff?.();
  for (const el of w.__early?.splice(0) ?? []) if (el.isConnected) el.click();
}
