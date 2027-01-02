import { PageTitle } from '../../ui'
import { UpdateEditor } from '../UpdateEditor'

export default function NewUpdatePage() {
    return (
        <>
            <PageTitle>Write an update</PageTitle>
            <UpdateEditor release={null} />
        </>
    )
}
