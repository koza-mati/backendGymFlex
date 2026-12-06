export default function Status({ value }) {
  const green = ['PAID', 'CONFIRMED', 'ATTENDED'].includes(value)
  return <span className={`status ${green ? 'status-green' : 'status-neutral'}`}>{value}</span>
}
