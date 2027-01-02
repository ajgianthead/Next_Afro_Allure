// Only for previewing the app in a browser while developing.
const KEY = 'schedule.json'
export const readFile = (): string | null => window.localStorage.getItem(KEY)
export const writeFile = (text: string) => window.localStorage.setItem(KEY, text)
export const deleteFile = () => window.localStorage.removeItem(KEY)
