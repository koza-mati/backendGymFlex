export default function SectionTitle({ kicker, title, aside }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-3">
      <div>
        <p className="eyebrow text-slate-400">{kicker}</p>
        <h1 className="mt-2 text-3xl font-black tracking-tight sm:text-4xl">{title}</h1>
      </div>
      {aside && <span className="text-sm text-slate-500">{aside}</span>}
    </div>
  )
}
