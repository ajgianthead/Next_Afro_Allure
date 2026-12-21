/**
 * A published page has exactly one h1. It's the heading of the first Hero
 * section that shows on phones (search engines index the phone view), or of
 * the first Hero if every Hero is hidden there. Other Hero headings are h2.
 * Null when the page has no Hero: BuilderPage then adds a visually hidden h1.
 */
export function primaryHeroId(content: unknown): string | null {
    if (!Array.isArray(content)) return null
    const heroes = content.filter((s): s is { type: string; props?: { id?: unknown; style?: { visibility?: { hideMobile?: boolean } } } } =>
        !!s && typeof s === 'object' && (s as { type?: unknown }).type === 'Hero' && typeof (s as { props?: { id?: unknown } }).props?.id === 'string')
    const hero = heroes.find(s => !s.props?.style?.visibility?.hideMobile) ?? heroes[0]
    return hero ? (hero.props!.id as string) : null
}
