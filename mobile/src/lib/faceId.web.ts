// Only for previewing the app in a browser: always recognises you, unless localStorage says otherwise.
export const unlockName = async (): Promise<string | null> => 'Face ID'
export const unlock = async (_why: string) => { await new Promise(r => setTimeout(r, 300)); return window.localStorage.getItem('preview-stranger') === null }
