'use client'

import { useEffect, useState } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Store } from '@/types/database'

export default function StoreSelector() {
  const [stores, setStores] = useState<Store[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const router = useRouter()
  const supabase = createClient()

  useEffect(() => {
    async function fetchStores() {
      const { data, error } = await supabase
        .from('stores')
        .select('*')
        .eq('is_active', true)
        .order('name')

      if (error) {
        console.error('Error fetching stores:', error)
      } else {
        setStores(data || [])
      }
      setIsLoading(false)
    }

    fetchStores()
  }, [supabase])

  if (isLoading) {
    return (
      <div className="flex items-center justify-center py-12">
        <p className="text-gray-600">読み込み中...</p>
      </div>
    )
  }

  return (
    <div>
      <h2 className="text-lg sm:text-xl font-semibold text-gray-800 mb-3 sm:mb-4">店舗を選択</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
        {stores.map((store) => (
          <button
            key={store.id}
            onClick={() => router.push(`/admin/stores/${store.slug}`)}
            className="bg-white p-4 sm:p-6 rounded-lg shadow-md hover:shadow-lg transition-shadow text-left"
          >
            <h3 className="text-base sm:text-lg font-medium text-gray-900 mb-1 sm:mb-2">{store.name}</h3>
            <p className="text-xs sm:text-sm text-gray-600">スラッグ: {store.slug}</p>
          </button>
        ))}
      </div>
    </div>
  )
}
