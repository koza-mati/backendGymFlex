import { statusLabel } from '../labels.js'

const COLORS = {
  PAID: 'status-green',
  CONFIRMED: 'status-green',
  ATTENDED: 'status-green',
  PENDING: 'status-amber',
  FAILED: 'status-red',
  NO_SHOW: 'status-red',
}

export default function Status({ value }) {
  return <span className={`status ${COLORS[value] ?? 'status-neutral'}`}>{statusLabel(value)}</span>
}
