// Only for previewing the app in a browser while developing.
type Pref = 'lock' | 'alerts-asked'
const name = (p: Pref) => `afroallure-${p}`
export const getPref = (p: Pref) => window.localStorage.getItem(name(p)) === 'on'
export const setPref = (p: Pref, on: boolean) => (on ? window.localStorage.setItem(name(p), 'on') : window.localStorage.removeItem(name(p)))
