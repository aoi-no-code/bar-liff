import Link from 'next/link'
import { createClient } from '@/lib/supabase/server'

export default async function HomePage() {
  const supabase = await createClient()
  const { data: stores } = await supabase
    .from('stores')
    .select('slug, name')
    .eq('is_active', true)
    .order('name')

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-2 sm:p-4">
      <div className="max-w-2xl w-full bg-white rounded-lg shadow-lg p-4 sm:p-8">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 mb-6 sm:mb-8 text-center">
          空席確認システム
        </h1>

        <div className="space-y-3 sm:space-y-4 mb-6 sm:mb-8">
          <h2 className="text-lg sm:text-xl font-semibold text-gray-800 mb-3 sm:mb-4">店舗一覧</h2>
          {stores && stores.length > 0 ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4">
              {stores.map((store) => (
                <Link
                  key={store.slug}
                  href={`/stores/${store.slug}`}
                  className="block p-3 sm:p-4 bg-blue-50 rounded-lg hover:bg-blue-100 transition-colors"
                >
                  <h3 className="font-medium text-gray-900 text-sm sm:text-base">{store.name}</h3>
                  <p className="text-xs sm:text-sm text-gray-600 mt-1">空席を確認する →</p>
                </Link>
              ))}
            </div>
          ) : (
            <p className="text-sm sm:text-base text-gray-600">店舗が登録されていません</p>
          )}
        </div>

        <div className="border-t border-gray-200 pt-4 sm:pt-6">
          <Link
            href="/admin"
            className="block text-center text-xs sm:text-sm text-gray-600 hover:text-gray-900"
          >
            スタッフの方はこちら →
          </Link>
        </div>
      </div>
    </div>
  )
}
