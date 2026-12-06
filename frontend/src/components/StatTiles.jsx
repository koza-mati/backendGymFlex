// Kafelki z najważniejszymi liczbami na górze panelu: 4 w rzędzie na dużym ekranie, na telefonie jeden pod drugim.
export function StatGrid({ children }) {
  return <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">{children}</div>
}

export default function StatTile({ label, value, hint, featured = false, children }) {
  return (
    <div
      className={`flex flex-col rounded-2xl border p-5 shadow-sm ${
        featured ? 'border-ink bg-ink text-white' : 'border-black/5 bg-white'
      }`}
    >
      <p className={`eyebrow ${featured ? 'text-lime' : 'text-slate-400'}`}>{label}</p>
      <p className="mt-3 truncate text-3xl font-black tracking-tight">{value}</p>
      {hint && <p className={`mt-1 text-sm ${featured ? 'text-white/60' : 'text-slate-500'}`}>{hint}</p>}
      {children && <div className="mt-auto pt-4">{children}</div>}
    </div>
  )
}
