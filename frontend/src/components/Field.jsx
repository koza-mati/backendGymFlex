export default function Field({ label, value, onChange, type = 'text', ...props }) {
  return (
    <label className="field-label">
      {label}
      <input className="field" type={type} value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...props} />
    </label>
  )
}
