export default function Panel({ title, aside, children }) {
  return (
    <section className="rounded-2xl border border-black/5 bg-white p-5 shadow-sm sm:p-6">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
        <h2 className="text-lg font-extrabold">{title}</h2>
        {aside}
      </div>
      {children}
    </section>
  )
}
