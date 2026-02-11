'use client'

import { useEffect, useState, useRef } from 'react'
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

const AVAILABLE_CLASS = 'bg-green-500'
const UNAVAILABLE_CLASS = 'bg-gray-400'

const isSeatAvailable = (status: SeatStatusType) => status === 'available'

const getSeatColorClass = (status: SeatStatusType) =>
  isSeatAvailable(status) ? AVAILABLE_CLASS : UNAVAILABLE_CLASS

const getSeatLabel = (status: SeatStatusType) =>
  isSeatAvailable(status) ? '空席' : '利用不可'

export default function StoreLayoutClient({
  store,
  layout,
  initialSeats,
  isLiff = false,
}: StoreLayoutClientProps) {
  const [seats, setSeats] = useState<SeatWithStatus[]>(initialSeats)
  const [imageScale, setImageScale] = useState({ scaleX: 1, scaleY: 1 })
  const [currentTime, setCurrentTime] = useState(new Date())
  const imageRef = useRef<HTMLImageElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const supabase = createClient()

  // 時間表示を定期的に更新（1分ごと）
  useEffect(() => {
    const interval = setInterval(() => {
      setCurrentTime(new Date())
    }, 60000) // 1分ごと

    return () => clearInterval(interval)
  }, [])

  // 最新の更新時間を取得
  const getLatestUpdateTime = (): Date | null => {
    const updateTimes = seats
      .map(seat => seat.updated_at)
      .filter((time): time is string => !!time)
      .map(time => new Date(time))
    
    if (updateTimes.length === 0) return null
    
    return new Date(Math.max(...updateTimes.map(d => d.getTime())))
  }

  // 更新時間をフォーマット
  const formatUpdateTime = (date: Date): string => {
    const diffMs = currentTime.getTime() - date.getTime()
    const diffMins = Math.floor(diffMs / 60000)
    const diffHours = Math.floor(diffMs / 3600000)
    const diffDays = Math.floor(diffMs / 86400000)

    if (diffMins < 1) {
      return 'たった今'
    } else if (diffMins < 60) {
      return `${diffMins}分前`
    } else if (diffHours < 24) {
      return `${diffHours}時間前`
    } else if (diffDays < 7) {
      return `${diffDays}日前`
    } else {
      return date.toLocaleDateString('ja-JP', {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      })
    }
  }

  // 画像のスケールを計算
  useEffect(() => {
    const updateImageScale = () => {
      if (imageRef.current && containerRef.current && layout.image_url) {
        const container = containerRef.current
        const img = imageRef.current
        
        // コンテナの実際のサイズ
        const containerWidth = container.offsetWidth
        const containerHeight = container.offsetHeight
        
        // 画像の実際の表示サイズ（object-containでスケールされた後）
        const imgDisplayWidth = img.offsetWidth
        const imgDisplayHeight = img.offsetHeight
        
        // スケール比率を計算
        const scaleX = imgDisplayWidth / layout.canvas_width
        const scaleY = imgDisplayHeight / layout.canvas_height
        
        setImageScale({ scaleX, scaleY })
      }
    }

    updateImageScale()
    
    // リサイズ時に再計算
    window.addEventListener('resize', updateImageScale)
    
    return () => {
      window.removeEventListener('resize', updateImageScale)
    }
  }, [layout.image_url, layout.canvas_width, layout.canvas_height])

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
                  ? { 
                      ...seat, 
                      status: payload.new.status as SeatStatusType,
                      updated_at: payload.new.updated_at as string
                    }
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
            <div className="flex flex-wrap items-center gap-2 mt-1">
              <p className="text-xs sm:text-sm text-gray-600">空席状況（リアルタイム更新）</p>
              {getLatestUpdateTime() && (
                <p className="text-xs text-gray-500">
                  最終更新: {formatUpdateTime(getLatestUpdateTime()!)}
                </p>
              )}
            </div>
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

        {/* レイアウトキャンバス */}
        <div className="bg-white rounded-lg shadow-lg p-4 overflow-auto">
          <div
            ref={containerRef}
            className="relative mx-auto"
            style={canvasStyle}
          >
            {/* 背景画像 */}
            {layout.image_url && (
              <img
                ref={imageRef}
                src={layout.image_url}
                alt={`${store.name}のレイアウト`}
                className="absolute inset-0 w-full h-full object-contain"
                style={{ zIndex: 0 }}
                onLoad={() => {
                  // 画像読み込み後にスケールを再計算
                  if (imageRef.current && containerRef.current) {
                    const container = containerRef.current
                    const img = imageRef.current
                    const containerWidth = container.offsetWidth
                    const containerHeight = container.offsetHeight
                    const imgDisplayWidth = img.offsetWidth
                    const imgDisplayHeight = img.offsetHeight
                    const scaleX = imgDisplayWidth / layout.canvas_width
                    const scaleY = imgDisplayHeight / layout.canvas_height
                    setImageScale({ scaleX, scaleY })
                  }
                }}
              />
            )}

            {/* 座席オーバーレイ */}
            <div className="relative" style={{ zIndex: 1 }}>
              {seats.map((seat) => (
                <div
                  key={seat.id}
                  className="absolute cursor-pointer group"
                  style={{
                    left: `${seat.position_x * imageScale.scaleX}px`,
                    top: `${seat.position_y * imageScale.scaleY}px`,
                    width: `${seat.width * imageScale.scaleX}px`,
                    height: `${seat.height * imageScale.scaleY}px`,
                  }}
                  title={`${seat.name} (${seat.code}) - ${getSeatLabel(seat.status)} - 定員: ${seat.capacity}名`}
                >
                  <div
                    className={`w-full h-full rounded-lg border-2 border-white shadow-md flex items-center justify-center transition-all ${getSeatColorClass(
                      seat.status
                    )} hover:scale-110`}
                  >
                    <div className="flex flex-col items-center leading-tight">
                      <span className="text-white text-xs font-semibold drop-shadow">{seat.code}</span>
                      <span className="text-white text-[10px] font-medium drop-shadow">
                        {getSeatLabel(seat.status)}
                      </span>
                    </div>
                  </div>
                  {/* ホバー時の詳細表示 */}
                  <div className="absolute bottom-full left-1/2 transform -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none">
                    <div className="bg-gray-900 text-white text-xs rounded px-2 py-1 whitespace-nowrap">
                      <div className="font-medium">{seat.name}</div>
                      <div>{getSeatLabel(seat.status)}</div>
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
                  className={`w-3 h-3 rounded ${getSeatColorClass(seat.status)}`}
                />
                <span className="font-medium text-xs sm:text-sm">{seat.name}</span>
                <span className="text-xs text-gray-500">({seat.code})</span>
              </div>
              <div className="mt-1 text-xs text-gray-600">
                {getSeatLabel(seat.status)} · 定員: {seat.capacity}名
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
