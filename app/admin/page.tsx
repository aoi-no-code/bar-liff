import { redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import StoreSelector from './StoreSelector'

export default async function AdminPage() {
  const supabase = await createClient()
  const {
    data: { user },
  } = await supabase.auth.getUser()

  if (!user) {
    redirect('/admin/login')
  }

  return (
    <div className="min-h-screen bg-gray-50">
      <div className="max-w-7xl mx-auto px-2 sm:px-4 py-4 sm:py-8">
        <div className="mb-4 sm:mb-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">スタッフ管理画面</h1>
          <form action="/auth/signout" method="post">
            <button
              type="submit"
              className="w-full sm:w-auto px-4 py-2 bg-gray-600 text-white rounded-md hover:bg-gray-700 text-sm sm:text-base"
            >
              ログアウト
            </button>
          </form>
        </div>
        <StoreSelector />
      </div>
    </div>
  )
}
