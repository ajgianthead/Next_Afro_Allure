import { getAllFeedback } from '../data'
import FeedbackPanel from '../FeedbackPanel'
import { PageTitle } from '../ui'

export const dynamic = 'force-dynamic'

export default async function AdminFeedbackPage() {
    const feedback = await getAllFeedback()
    return (
        <>
            <PageTitle>Feedback</PageTitle>
            <FeedbackPanel feedback={feedback as any} />
        </>
    )
}
