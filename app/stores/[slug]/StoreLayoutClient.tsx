'use client'

import { useEffect, useState } from 'react'
import { createClient } from '@/lib/supabase/client'
import { closeWindow } from '@/lib/liff/init'
import type { Store, Layout, SeatWithStatus, SeatStatusType } from '@/types/database'

interface StoreLayoutClientProps {
  store: Store
  layout: Layout
  initialSeats: SeatWithStatus[]
  /** LINEアプリ内（LIFF）で開いている場合 true */
  isLiff?: boolean
}

const STATUS_COLORS: Record<SeatStatusType, string> = {
  available: 'bg-green-500',
  occupied: 'bg-red-500',
  reserved: 'bg-yellow-500',
  cleaning: 'bg-blue-500',
}

const STATUS_LABELS: Record<SeatStatusType, string> = {
  available: '空き',
  occupied: '使用中',
  reserved: '予約',
  cleaning: '清掃中',
}

export default function StoreLayoutClient({
  store,
  layout,
  initialSeats,
  isLiff = false,
}: StoreLayoutClientProps) {
  const [seats, setSeats] = useState<SeatWithStatus[]>(initialSeats)
  const supabase = createClient()

  useEffect(() => {
    // Realtime購読: seat_statusテーブルの変更を監視
    const seatIds = initialSeats.map(s => s.id)
    
    const channel = supabase
      .channel(`seat_status:${store.id}`)
      .on(
        'postgres_changes',
        {
          event: 'UPDATE',
          schema: 'public',
          table: 'seat_status',
        },
        (payload) => {
          // 該当店舗の席のみ更新
          if (payload.new && seatIds.includes(payload.new.seat_id)) {
            setSeats((prevSeats) =>
              prevSeats.map((seat) =>
                seat.id === payload.new.seat_id
                  ? { ...seat, status: payload.new.status as SeatStatusType }
                  : seat
              )
            )
          }
        }
      )
      .subscribe()

    return () => {
      supabase.removeChannel(channel)
    }
  }, [store.id, initialSeats, supabase])

  const canvasStyle = {
    width: `${layout.canvas_width}px`,
    height: `${layout.canvas_height}px`,
    maxWidth: '100%',
    maxHeight: '100vh',
  }

  return (
    <div className="min-h-screen bg-gray-50 p-2 sm:p-4">
      <div className="max-w-7xl mx-auto">
        {/* ヘッダー */}
        <div className="mb-4 sm:mb-6 flex flex-wrap items-start justify-between gap-2">
          <div>
            <h1 className="text-xl sm:text-2xl font-bold text-gray-900">{store.name}</h1>
            <p className="text-xs sm:text-sm text-gray-600 mt-1">空席状況（リアルタイム更新）</p>
          </div>
          {isLiff && (
            <button
              type="button"
              onClick={() => closeWindow()}
              className="px-3 py-1.5 text-sm font-medium text-gray-700 bg-white border border-gray-300 rounded-lg shadow-sm hover:bg-gray-50"
            >
              閉じる
            </button>
          )}
        </div>

        {/* 凡例 */}
        <div className="mb-4 flex flex-wrap gap-2 sm:gap-4 p-3 sm:p-4 bg-white rounded-lg shadow-sm">
          <span className="text-xs sm:text-sm font-medium text-gray-700">凡例:</span>
          {Object.entries(STATUS_LABELS).map(([status, label]) => (
            <div key={status} className="flex items-center gap-1 sm:gap-2">
              <div className={`w-3 h-3 sm:w-4 sm:h-4 rounded ${STATUS_COLORS[status as SeatStatusType]}`} />
              <span className="text-xs sm:text-sm text-gray-600">{label}</span>
            </div>
          ))}
        </div>

        {/* レイアウトキャンバス */}
        <div className="bg-white rounded-lg shadow-lg p-4 overflow-auto">
          <div
            className="relative mx-auto"
            style={canvasStyle}
          >
            {/* 背景画像 */}
            {layout.image_url && (
              <img
                src={layout.image_url}
                alt={`${store.name}のレイアウト`}
                className="absolute inset-0 w-full h-full object-contain"
                style={{ zIndex: 0 }}
              />
            )}

            {/* 座席オーバーレイ */}
            <div className="relative" style={{ zIndex: 1 }}>
              {seats.map((seat) => (
                <div
                  key={seat.id}
                  className="absolute cursor-pointer group"
                  style={{
                    left: `${seat.position_x}px`,
                    top: `${seat.position_y}px`,
                    width: `${seat.width}px`,
                    height: `${seat.height}px`,
                  }}
                  title={`${seat.name} (${seat.code}) - ${STATUS_LABELS[seat.status]} - 定員: ${seat.capacity}名`}
                >
                  <div
                    className={`w-full h-full rounded-lg border-2 border-white shadow-md flex items-center justify-center transition-all ${
                      STATUS_COLORS[seat.status]
                    } hover:scale-110`}
                  >
                    <span className="text-white text-xs font-bold drop-shadow">
                      {seat.code}
                    </span>
                  </div>
                  {/* ホバー時の詳細表示 */}
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    <div className="bg-gray-900 text-white text-xs rounded px-2 py-1 whitespace-nowrap">
                      <div className="font-medium">{seat.name}</div>
                      <div>{STATUS_LABELS[seat.status]}</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* 座席一覧（モバイル向け） */}
        <div className="mt-4 sm:mt-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 sm:gap-3">
          {seats.map((seat) => (
            <div
              key={seat.id}
              className="bg-white rounded-lg p-2 sm:p-3 shadow-sm border border-gray-200"
            >
              <div className="flex items-center gap-2">
                <div
                  className={`w-3 h-3 rounded ${STATUS_COLORS[seat.status]}`}
                />
                <span className="font-medium text-xs sm:text-sm">{seat.name}</span>
                <span className="text-xs text-gray-500">({seat.code})</span>
              </div>
              <div className="mt-1 text-xs text-gray-600">
                {STATUS_LABELS[seat.status]} · 定員: {seat.capacity}名
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
