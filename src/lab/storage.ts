export function read(key: string) {
  try {
    return localStorage.getItem(key) === 'done'
  } catch {
    return false
  }
}
export function save(key: string) {
  try {
    localStorage.setItem(key, 'done')
    return true
  } catch {
    return false
  }
}
