import { notFound, redirect } from 'next/navigation'
import { createClient } from '@/lib/supabase/server'
import { getStoreBySlug, getLayoutByStoreId } from '@/lib/supabase/queries'
import LayoutEditor from './LayoutEditor'

interface PageProps {
  params: Promise<{ slug: string }>
}

export default async function LayoutPage({ params }: PageProps) {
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

  const layout = await getLayoutByStoreId(store.id)

  return <LayoutEditor store={store} initialLayout={layout} />
}
