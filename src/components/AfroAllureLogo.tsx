import Image from 'next/image'
import LOGO from '../../public/images/logo_transparent_background.png'

/** AfroAllure's logo image (the swirl and script name). Use it instead of typing the name as a logo. */
export function AfroAllureLogo({ width = 150, className, priority }: { width?: number; className?: string; priority?: boolean }) {
    return <Image src={LOGO} alt="AfroAllure" width={width} className={className} priority={priority} />
}
