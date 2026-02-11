import { createClient } from './server'
import type { Store, Layout, SeatWithStatus } from '@/types/database'

export async function getStoreBySlug(slug: string): Promise<Store | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('stores')
    .select('*')
    .eq('slug', slug)
    .eq('is_active', true)
    .single()

  if (error || !data) return null
  return data as Store
}

export async function getLayoutByStoreId(storeId: string): Promise<Layout | null> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('layouts')
    .select('*')
    .eq('store_id', storeId)
    .single()

  if (error || !data) return null
  return data as Layout
}

export async function getSeatsWithStatus(storeId: string): Promise<SeatWithStatus[]> {
  const supabase = await createClient()
  const { data, error } = await supabase
    .from('seats')
    .select(`
      *,
      seat_status (
        status,
        updated_at
      )
    `)
    .eq('store_id', storeId)
    .eq('is_active', true)
    .order('code')

  if (error || !data) return []

  return data.map((seat: any) => ({
    ...seat,
    status: seat.seat_status?.status || 'available',
    updated_at: seat.seat_status?.updated_at,
  })) as SeatWithStatus[]
}
