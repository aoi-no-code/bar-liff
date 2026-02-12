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

const AVAILABLE_CLASS = 'bg-emerald-500'
const UNAVAILABLE_CLASS = 'bg-slate-500'

const isSeatAvailable = (status: SeatStatusType) => status === 'available'

const getSeatColorClass = (status: SeatStatusType) =>
  isSeatAvailable(status) ? AVAILABLE_CLASS : UNAVAILABLE_CLASS

const getSeatLabel = (status: SeatStatusType) =>
  isSeatAvailable(status) ? '空席' : '使用中'

/** カウンター席は code が C 始まり（編集画面の getSeatType と同一ルール） */
const isCounterSeat = (seat: { code: string }) => seat.code.startsWith('C')

export default function StoreLayoutClient({
  store,
  layout,
  initialSeats,
  isLiff = false,
}: StoreLayoutClientProps) {
  const [seats, setSeats] = useState<SeatWithStatus[]>(initialSeats)
  const [imageScale, setImageScale] = useState<{
    scaleX: number
    scaleY: number
    scaleForSize: number
    offsetX: number
    offsetY: number
  } | null>(null)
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

  // 画像のスケールとオフセットを計算（有効な寸法が取れたときだけセットし、ずれ一瞬表示を防ぐ）
  const measureAndSetScale = () => {
    if (!imageRef.current || !containerRef.current || !layout.image_url) return
    const container = containerRef.current
    const img = imageRef.current
    const containerRect = container.getBoundingClientRect()
    const imgRect = img.getBoundingClientRect()
    const imgDisplayWidth = imgRect.width
    const imgDisplayHeight = imgRect.height
    if (imgDisplayWidth <= 0 || imgDisplayHeight <= 0) return
    const offsetX = imgRect.left - containerRect.left
    const offsetY = imgRect.top - containerRect.top
    const scaleX = imgDisplayWidth / layout.canvas_width
    const scaleY = imgDisplayHeight / layout.canvas_height
    const scaleForSize = Math.min(scaleX, scaleY)
    setImageScale({ scaleX, scaleY, scaleForSize, offsetX, offsetY })
  }

  useEffect(() => {
    setImageScale(null)
    const updateImageScale = () => {
      requestAnimationFrame(() => {
        requestAnimationFrame(measureAndSetScale)
      })
    }
    updateImageScale()
    const handleResize = () => updateImageScale()
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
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

  // 元画像（canvas）のアスペクト比を保つ。幅基準で縮小し、maxHeight で高さも制限
  const canvasStyle = {
    width: '100%',
    maxWidth: '100%',
    maxHeight: '100vh',
    aspectRatio: layout.canvas_width / layout.canvas_height,
  } as React.CSSProperties

  const counterSeats = seats.filter((s) => isCounterSeat(s))
  const boxSeats = seats.filter((s) => !isCounterSeat(s))

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 pb-[env(safe-area-inset-bottom,0)]">
      {/* モバイルファースト: safe area + 余白 */}
      <div className="px-4 pt-4 pb-6 max-w-lg mx-auto sm:max-w-none sm:px-6 sm:pt-6">
        {/* ヘッダー */}
        <header className="flex items-start justify-between gap-3 mb-5">
          <div className="min-w-0 flex-1">
            <h1 className="text-2xl font-bold tracking-tight text-white truncate sm:text-3xl">
              {store.name}
            </h1>
            <div className="flex items-center gap-2 mt-1.5 flex-wrap">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-slate-800/80 px-2.5 py-1 text-xs font-medium text-slate-300">
                <span className="size-1.5 rounded-full bg-emerald-400" aria-hidden />
                リアルタイム更新
              </span>
              {getLatestUpdateTime() && (
                <span className="text-xs text-slate-500">
                  {formatUpdateTime(getLatestUpdateTime()!)}
                </span>
              )}
            </div>
          </div>
          {isLiff && (
            <button
              type="button"
              onClick={() => closeWindow()}
              className="shrink-0 touch-manipulation rounded-xl border border-slate-600 bg-slate-800/60 px-4 py-2.5 text-sm font-medium text-slate-200 hover:bg-slate-700/60 active:scale-[0.98] transition"
            >
              閉じる
            </button>
          )}
        </header>

        {/* 空席サマリ（コンパクト・1/1時は空席を強調） */}
        <div className="mb-3 rounded-xl bg-slate-800/50 px-3 py-2.5 backdrop-blur-sm">
          <h2 className="text-center text-sm font-medium text-slate-400 mb-2 tracking-widest">
            空き席
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {counterSeats.length > 0 && (() => {
              const avail = counterSeats.filter((s) => isSeatAvailable(s.status)).length
              const total = counterSeats.length
              const capacity = counterSeats.reduce((sum, s) => sum + s.capacity, 0)
              const isAllAvailable = avail === total && total > 0
              return (
                <div className="flex flex-col items-center text-center">
                  <p className="text-xs text-slate-400 mb-0.5">カウンター</p>
                  <p className="tabular-nums leading-none font-bold text-white">
                    {isAllAvailable ? (
                      <>
                        <span className="text-2xl text-emerald-400">{avail}</span>
                        <span className="text-lg text-slate-400"> / {total}</span>
                      </>
                    ) : (
                      <span className="text-xl">{avail} / {total}</span>
                    )}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-1">
                    {total}席定員{capacity}名
                  </p>
                </div>
              )
            })()}
            {boxSeats.length > 0 && (() => {
              const avail = boxSeats.filter((s) => isSeatAvailable(s.status)).length
              const total = boxSeats.length
              const capacity = boxSeats.reduce((sum, s) => sum + s.capacity, 0)
              const isAllAvailable = avail === total && total > 0
              return (
                <div className="flex flex-col items-center text-center">
                  <p className="text-xs text-slate-400 mb-0.5">ボックス</p>
                  <p className="tabular-nums leading-none font-bold text-white">
                    {isAllAvailable ? (
                      <>
                        <span className="text-2xl text-emerald-400">{avail}</span>
                        <span className="text-lg text-slate-400"> / {total}</span>
                      </>
                    ) : (
                      <span className="text-xl">{avail} / {total}</span>
                    )}
                  </p>
                  <p className="text-[10px] text-slate-500 mt-1">
                    {total}席定員{capacity}名
                  </p>
                </div>
              )
            })()}
          </div>
        </div>

        {/* レイアウトキャンバス */}
        <section className="rounded-2xl overflow-hidden bg-slate-800/40 shadow-xl shadow-black/20 ring-1 ring-slate-700/50">
          <div className="p-3 sm:p-4">
            <div
              ref={containerRef}
              className="relative mx-auto rounded-xl overflow-hidden bg-slate-900/80"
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
                    requestAnimationFrame(() => {
                      requestAnimationFrame(measureAndSetScale)
                    })
                  }}
                />
              )}

              {/* 座席オーバーレイ */}
              {imageScale && (
                <div className="relative" style={{ zIndex: 1 }}>
                  {seats.map((seat) => (
                    <div
                      key={seat.id}
                      className="absolute cursor-pointer group touch-manipulation"
                      style={{
                        left: `${imageScale.offsetX + seat.position_x * imageScale.scaleX}px`,
                        top: `${imageScale.offsetY + seat.position_y * imageScale.scaleY}px`,
                        width: `${seat.width * imageScale.scaleForSize}px`,
                        height: `${seat.height * imageScale.scaleForSize}px`,
                      }}
                      title={`${seat.name} (${seat.code}) - ${getSeatLabel(seat.status)} - 1席定員${seat.capacity}名`}
                    >
                      <div
                        className={`w-full h-full border-2 border-white/90 shadow-lg flex items-center justify-center transition-transform active:scale-95 ${getSeatColorClass(
                          seat.status
                        )} ${isCounterSeat(seat) ? 'rounded-full' : 'rounded-lg'}`}
                      >
                        <div className="flex flex-col items-center leading-tight">
                          <span className="text-white text-xs font-bold drop-shadow-md">{seat.code}</span>
                          <span className="text-white/95 text-[10px] font-medium drop-shadow whitespace-nowrap">
                            {getSeatLabel(seat.status)}
                          </span>
                        </div>
                      </div>
                      <div className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 opacity-0 group-hover:opacity-100 group-active:opacity-100 transition-opacity pointer-events-none z-10">
                        <div className="rounded-lg bg-slate-900/95 text-white text-xs px-3 py-2 whitespace-nowrap shadow-xl border border-slate-700">
                          <div className="font-semibold">{seat.name}</div>
                          <div className="text-slate-300">{getSeatLabel(seat.status)} · 1席定員{seat.capacity}名</div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>

        {/* 座席一覧（カウンター / ボックス・コンパクト） */}
        <section className="mt-3 space-y-4">
          {counterSeats.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 px-0.5">
                カウンター
              </h2>
              <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {counterSeats.map((seat) => (
                  <li
                    key={seat.id}
                    className="flex items-center gap-2.5 rounded-lg bg-slate-800/50 px-3 py-2 ring-1 ring-slate-700/50"
                  >
                    <span
                      className={`size-2.5 shrink-0 rounded-full ${isSeatAvailable(seat.status) ? 'bg-emerald-400' : 'bg-slate-500'}`}
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-100 truncate">{seat.name}</p>
                      <p className="text-[10px] text-slate-500">{seat.code} · 1席定員{seat.capacity}名</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        isSeatAvailable(seat.status)
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-slate-600/50 text-slate-400'
                      }`}
                    >
                      {getSeatLabel(seat.status)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {boxSeats.length > 0 && (
            <div>
              <h2 className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-2 px-0.5">
                ボックス
              </h2>
              <ul className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {boxSeats.map((seat) => (
                  <li
                    key={seat.id}
                    className="flex items-center gap-2.5 rounded-lg bg-slate-800/50 px-3 py-2 ring-1 ring-slate-700/50"
                  >
                    <span
                      className={`size-2.5 shrink-0 rounded-full ${isSeatAvailable(seat.status) ? 'bg-emerald-400' : 'bg-slate-500'}`}
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium text-slate-100 truncate">{seat.name}</p>
                      <p className="text-[10px] text-slate-500">{seat.code} · 1席定員{seat.capacity}名</p>
                    </div>
                    <span
                      className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-medium ${
                        isSeatAvailable(seat.status)
                          ? 'bg-emerald-500/20 text-emerald-400'
                          : 'bg-slate-600/50 text-slate-400'
                      }`}
                    >
                      {getSeatLabel(seat.status)}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
