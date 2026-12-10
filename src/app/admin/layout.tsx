import { redirect } from "next/navigation"
import { adminEnvironmentLabel, isFounder } from "@/lib/auth/requireFounder"
import { AdminShell } from "./AdminShell"

export const dynamic = 'force-dynamic'

export const metadata = {
    title: 'Admin | AfroAllure',
}

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
    // Guards the pages only; each admin server action checks isFounder() itself.
    if (!(await isFounder())) redirect('/')

    return <AdminShell envLabel={adminEnvironmentLabel()}>{children}</AdminShell>
}
