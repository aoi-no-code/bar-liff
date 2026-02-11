import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getStoreBySlug, getLayoutByStoreId, getSeatsWithStatus } from '@/lib/supabase/queries'
import SeatEditor from './SeatEditor'

interface PageProps {
  params: Promise<{ slug: string }>
}

export default async function SeatsPage({ params }: PageProps) {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/admin/login')
  }

  const { slug } = await params
  const store = await getStoreBySlug(slug)

  if (!store) {
    notFound()
  }

  const [layout, seats] = await Promise.all([
    getLayoutByStoreId(store.id),
    getSeatsWithStatus(store.id),
  ])

  if (!layout) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <p className="text-gray-600">レイアウトが設定されていません</p>
      </div>
    )
  }

  return <SeatEditor store={store} layout={layout} initialSeats={seats} />
}
