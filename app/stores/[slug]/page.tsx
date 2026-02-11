import { notFound } from 'next/navigation'
import { getStoreBySlug, getLayoutByStoreId, getSeatsWithStatus } from '@/lib/supabase/queries'
import LiffProvider from './LiffProvider'

interface PageProps {
  params: Promise<{ slug: string }>
}

export default async function StorePage({ params }: PageProps) {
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

  return (
    <LiffProvider
      store={store}
      layout={layout}
      initialSeats={seats}
    />
  )
}
