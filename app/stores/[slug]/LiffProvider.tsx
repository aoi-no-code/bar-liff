'use client'

import { useLiff } from '@/lib/liff/hook'
import StoreLayoutClient from './StoreLayoutClient'
import type { Store, Layout, SeatWithStatus } from '@/types/database'

interface LiffProviderProps {
  store: Store
  layout: Layout
  initialSeats: SeatWithStatus[]
}

/**
 * 店舗ページをLIFF対応でラップします。
 * NEXT_PUBLIC_LIFF_ID が設定されている場合のみLIFFを初期化し、
 * 未設定の場合は通常のStoreLayoutClientを表示します。
 */
export default function LiffProvider({
  store,
  layout,
  initialSeats,
}: LiffProviderProps) {
  const liffId = process.env.NEXT_PUBLIC_LIFF_ID
  const { isInitialized, isInLiff, error, loading } = useLiff(liffId)

  // LIFF IDが未設定の場合はそのまま表示（通常のWebアクセス）
  if (!liffId) {
    return (
      <StoreLayoutClient
        store={store}
        layout={layout}
        initialSeats={initialSeats}
      />
    )
  }

  // LIFF初期化中
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50">
        <div className="text-center">
          <div className="inline-block w-8 h-8 border-2 border-gray-300 border-t-gray-800 rounded-full animate-spin mb-4" />
          <p className="text-gray-600">読み込み中...</p>
        </div>
      </div>
    )
  }

  // LIFF初期化エラー（LINE外で開いた場合などはエラーにならないので、主に設定ミス時）
  if (error && isInLiff) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 p-4">
        <div className="bg-white rounded-lg shadow-lg p-6 max-w-md text-center">
          <p className="text-red-600 font-medium mb-2">読み込みに失敗しました</p>
          <p className="text-sm text-gray-600 mb-4">
            LINEアプリから再度お試しください。問題が続く場合はお店にお問い合わせください。
          </p>
        </div>
      </div>
    )
  }

  return (
    <StoreLayoutClient
      store={store}
      layout={layout}
      initialSeats={initialSeats}
      isLiff={isInitialized && isInLiff}
    />
  )
}
