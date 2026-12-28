// The device ID the server gave this browser (contracts/api.md). Kept in localStorage, with the
// same in-memory fallback as the other keys, so a browser that refuses storage still plays.
import { read, remove, write } from '../storage/device.ts'

const DEVICE_KEY = 'ntwic.v1.device'

export function loadDeviceId(): string | null {
  const v = read(DEVICE_KEY)
  return v && /^[\w-]{6,64}$/.test(v) ? v : null
}

export function saveDeviceId(id: string): void {
  write(DEVICE_KEY, id)
}

export function clearDeviceId(): void {
  remove(DEVICE_KEY)
}
