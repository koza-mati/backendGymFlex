export default function Empty({ text, children }) {
  return (
    <div className="rounded-xl bg-paper px-4 py-8 text-center text-sm text-slate-500">
      <p>{text}</p>
      {children && <div className="mt-4 flex justify-center">{children}</div>}
    </div>
  )
}
