/** «12 min 30 s» */
export function dur(s: number) {
  const m = Math.floor(s / 60);
  const r = Math.round(s % 60);
  return m ? (r ? `${m} min ${r} s` : `${m} min`) : `${r} s`;
}
