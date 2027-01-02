import { File, Paths } from 'expo-file-system'

// One small file in the app's own cache folder, which phones leave out of backups.
const file = () => new File(Paths.cache, 'schedule.json')

export const readFile = (): string | null => { const f = file(); return f.exists ? f.textSync() : null }
export const writeFile = (text: string) => { const f = file(); if (!f.exists) f.create(); f.write(text) }
export const deleteFile = () => { const f = file(); if (f.exists) f.delete() }
