/**
 * "Booking by AfroAllure", linking to the AfroAllure home page (a normal,
 * followed link). Builder sites show it in their Footer section; this is for
 * booking sites that don't have one: older Sections and Puck sites, and
 * builder pages without a Footer.
 */
export function BookingByAfroAllure() {
    return (
        <p className="w-full py-6 text-center text-[13px]" style={{ color: '#6F6863' }}>
            Booking by <a href="https://afroallure.co" className="underline underline-offset-2 hover:opacity-80" style={{ color: 'inherit' }}>AfroAllure</a>
        </p>
    )
}
