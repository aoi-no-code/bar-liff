'use client'

import { useState, useEffect, useRef } from 'react'
import { useRouter } from 'next/navigation'
import { createClient } from '@/lib/supabase/client'
import type { Store, Layout, SeatWithStatus, SeatStatusType } from '@/types/database'

interface LayoutEditorProps {
  store: Store
  initialLayout: Layout | null
  initialSeats: SeatWithStatus[]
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

interface StorageFile {
  name: string
  id: string
  updated_at: string
  created_at: string
  last_accessed_at: string
  metadata: Record<string, any>
}

export default function LayoutEditor({ store, initialLayout, initialSeats }: LayoutEditorProps) {
  const [layout, setLayout] = useState<Layout | null>(initialLayout)
  // 重複を除去して初期化
  const [seats, setSeats] = useState<SeatWithStatus[]>(() => {
    const uniqueSeats = new Map<string, SeatWithStatus>()
    initialSeats.forEach(seat => {
      if (!uniqueSeats.has(seat.id)) {
        uniqueSeats.set(seat.id, seat)
      }
    })
    return Array.from(uniqueSeats.values())
  })
  const [selectedImageUrl, setSelectedImageUrl] = useState<string | null>(
    initialLayout?.image_url || null
  )
  const [storageImages, setStorageImages] = useState<StorageFile[]>([])
  const [isLoadingImages, setIsLoadingImages] = useState(false)
  const [isSaving, setIsSaving] = useState(false)
  const [isAddingSeat, setIsAddingSeat] = useState(false)
  const [successMessage, setSuccessMessage] = useState<string | null>(null)
  const [seatType, setSeatType] = useState<'box' | 'counter'>('box') // ボックス席 or カウンター席
  const [selectedSeat, setSelectedSeat] = useState<SeatWithStatus | null>(null)
  const [draggingSeat, setDraggingSeat] = useState<{ seat: SeatWithStatus; offsetX: number; offsetY: number } | null>(null)
  const [resizingSeat, setResizingSeat] = useState<{ seat: SeatWithStatus; corner: string } | null>(null)
  const [snapLines, setSnapLines] = useState<{ type: 'vertical' | 'horizontal'; position: number }[]>([])
  const [imageSize, setImageSize] = useState({ width: 1000, height: 600 })
  const imageRef = useRef<HTMLImageElement>(null)
  const containerRef = useRef<HTMLDivElement>(null)
  const router = useRouter()
  const supabase = createClient()

  // Storageから画像一覧を取得
  useEffect(() => {
    async function fetchStorageImages() {
      setIsLoadingImages(true)
      try {
        // Supabase Storageのlist()は、パスを指定しない場合はundefinedを渡すか、空文字列を渡す
        // ただし、実際にはパラメータを省略するか、正しいパスを指定する必要がある
        let allFiles: any[] = []
        
        // 方法1: ルートから取得を試みる（パラメータを省略）
        // Supabase Storageのlist()は、パスを指定しない場合は空文字列を渡す
        const rootResult = await supabase.storage
          .from('layouts')
          .list('', {
            limit: 100,
            offset: 0,
          })
        
        if (rootResult.data && rootResult.data.length > 0) {
          allFiles = rootResult.data
        } else if (store.id) {
          // 方法2: 店舗IDフォルダをチェック
          const folderResult = await supabase.storage
            .from('layouts')
            .list(store.id, {
              limit: 100,
              offset: 0,
            })
          
          if (folderResult.data && folderResult.data.length > 0) {
            allFiles = folderResult.data
          }
        }
        
        // 画像ファイルのみをフィルタリング
        // Supabase Storageのlist()は、ファイルとフォルダの両方を返す可能性がある
        // ファイルはidプロパティを持ち、フォルダはidがnullまたはundefined
        const imageFiles = allFiles.filter((file) => {
          // ファイル名が存在し、画像拡張子を持つ
          const hasImageExtension = file.name && /\.(jpg|jpeg|png|gif|webp|svg)$/i.test(file.name)
          // idが存在する場合はファイル、存在しない場合はフォルダ
          const isFile = file.id !== null && file.id !== undefined
          return hasImageExtension && isFile
        })
        setStorageImages(imageFiles)
      } catch (error: any) {
        alert(`画像一覧の取得に失敗しました: ${error.message || JSON.stringify(error)}`)
      } finally {
        setIsLoadingImages(false)
      }
    }

    fetchStorageImages()
  }, [store.id, supabase])

  // 画像のサイズを取得
  const handleImageLoad = () => {
    if (imageRef.current) {
      setImageSize({
        width: imageRef.current.naturalWidth,
        height: imageRef.current.naturalHeight,
      })
    }
  }

  // 画像を選択
  const handleSelectImage = (fileName: string) => {
    // 画像がルートにあるか、店舗IDフォルダ内にあるかを判定
    // ファイル名にスラッシュが含まれていればそのまま使用、そうでなければルートにあると仮定
    const filePath = fileName.includes('/') ? fileName : fileName
    const publicUrl = supabase.storage.from('layouts').getPublicUrl(filePath).data.publicUrl
    setSelectedImageUrl(publicUrl)
    setSelectedSeat(null)
    setIsAddingSeat(false)
  }

  // 編集画面では「表示中の画像の自然サイズ」をキャンバスとして使う（保存後リロード時のずれ防止）
  const getEffectiveCanvasSize = () => ({
    width: imageRef.current?.naturalWidth ?? layout?.canvas_width ?? 1000,
    height: imageRef.current?.naturalHeight ?? layout?.canvas_height ?? 600,
  })

  // 画像上でクリックして座席を配置
  const handleImageClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (!selectedImageUrl || !containerRef.current || !imageRef.current) return

    const canvas = getEffectiveCanvasSize()
    const containerRect = containerRef.current.getBoundingClientRect()
    const imgRect = imageRef.current.getBoundingClientRect()

    // クリック位置をコンテナ基準に変換
    const clickX = e.clientX - containerRect.left
    const clickY = e.clientY - containerRect.top

    // 画像の左上からの相対位置を計算
    const imgOffsetX = imgRect.left - containerRect.left
    const imgOffsetY = imgRect.top - containerRect.top

    // 画像内のクリック位置（表示サイズでの座標）
    const imgClickX = clickX - imgOffsetX
    const imgClickY = clickY - imgOffsetY

    // 表示中の画像の自然サイズをキャンバスとしてスケール計算
    const scaleX = imgRect.width / canvas.width
    const scaleY = imgRect.height / canvas.height

    // canvas座標系での座標（座席のposition_x/yと同じ座標系）
    const actualX = imgClickX / scaleX
    const actualY = imgClickY / scaleY

    // 画像の範囲外をクリックした場合は無視
    if (actualX < 0 || actualY < 0 || actualX > canvas.width || actualY > canvas.height) {
      return
    }

    // リサイズ中の場合は座席の移動や追加を無視
    if (resizingSeat) return

    // 座席追加モードの場合
    if (isAddingSeat) {
      // 座席を追加
      handleAddSeat(actualX, actualY)
    } else if (!draggingSeat) {
      // 既存の座席をクリックした場合
      const clickedSeat = seats.find((seat) => {
        // 座席の表示位置とサイズを計算
        const seatDisplayX = seat.position_x * scaleX
        const seatDisplayY = seat.position_y * scaleY
        const seatDisplayWidth = seat.width * scaleX
        const seatDisplayHeight = seat.height * scaleY
        
        return (
          imgClickX >= seatDisplayX &&
          imgClickX <= seatDisplayX + seatDisplayWidth &&
          imgClickY >= seatDisplayY &&
          imgClickY <= seatDisplayY + seatDisplayHeight
        )
      })

      if (clickedSeat) {
        setSelectedSeat(clickedSeat)
        setIsAddingSeat(false)
      }
    }
  }

  // マウス移動時の処理（ドラッグ&リサイズ）
  useEffect(() => {
    if (!draggingSeat && !resizingSeat) return

    const handleMouseMove = (e: MouseEvent) => {
      if (!selectedImageUrl || !containerRef.current || !imageRef.current) return

      const canvas = imageRef.current
        ? {
            width: imageRef.current.naturalWidth ?? layout?.canvas_width ?? 1000,
            height: imageRef.current.naturalHeight ?? layout?.canvas_height ?? 600,
          }
        : { width: layout?.canvas_width ?? 1000, height: layout?.canvas_height ?? 600 }

      const containerRect = containerRef.current.getBoundingClientRect()
      const imgRect = imageRef.current.getBoundingClientRect()
      const imgOffsetX = imgRect.left - containerRect.left
      const imgOffsetY = imgRect.top - containerRect.top
      
      // 表示中の画像の自然サイズをキャンバスとしてスケール計算
      const scaleX = imgRect.width / canvas.width
      const scaleY = imgRect.height / canvas.height

      const mouseX = e.clientX - containerRect.left
      const mouseY = e.clientY - containerRect.top
      const imgClickX = mouseX - imgOffsetX
      const imgClickY = mouseY - imgOffsetY
      
      // canvas座標系での座標
      const actualX = imgClickX / scaleX
      const actualY = imgClickY / scaleY

      // ドラッグ中の処理
      if (draggingSeat) {
        const seat = draggingSeat.seat
        let newX = Math.max(0, Math.min(actualX - draggingSeat.offsetX, canvas.width - seat.width))
        let newY = Math.max(0, Math.min(actualY - draggingSeat.offsetY, canvas.height - seat.height))
        
        // スナップ機能: 他の座席との位置関係を検出
        const snapThreshold = 10 // スナップする距離の閾値（ピクセル）
        const snapLines: { type: 'vertical' | 'horizontal'; position: number }[] = []
        
        // 重複を除去した座席リストを使用
        const uniqueSeats = Array.from(new Map(seats.map(s => [s.id, s])).values())
        
        // 他の座席との位置関係をチェック
        uniqueSeats.forEach((otherSeat) => {
          if (otherSeat.id === seat.id) return
          
          // 左端の位置
          const leftDiff = Math.abs(newX - otherSeat.position_x)
          if (leftDiff < snapThreshold) {
            newX = otherSeat.position_x
            snapLines.push({ type: 'vertical', position: otherSeat.position_x * scaleX + imgOffsetX })
          }
          
          // 右端の位置
          const rightDiff = Math.abs((newX + seat.width) - (otherSeat.position_x + otherSeat.width))
          if (rightDiff < snapThreshold) {
            newX = otherSeat.position_x + otherSeat.width - seat.width
            snapLines.push({ type: 'vertical', position: (otherSeat.position_x + otherSeat.width) * scaleX + imgOffsetX })
          }
          
          // 中央の位置（X軸）
          const centerX = newX + seat.width / 2
          const otherCenterX = otherSeat.position_x + otherSeat.width / 2
          const centerXDiff = Math.abs(centerX - otherCenterX)
          if (centerXDiff < snapThreshold) {
            newX = otherCenterX - seat.width / 2
            snapLines.push({ type: 'vertical', position: otherCenterX * scaleX + imgOffsetX })
          }
          
          // 上端の位置
          const topDiff = Math.abs(newY - otherSeat.position_y)
          if (topDiff < snapThreshold) {
            newY = otherSeat.position_y
            snapLines.push({ type: 'horizontal', position: otherSeat.position_y * scaleY + imgOffsetY })
          }
          
          // 下端の位置
          const bottomDiff = Math.abs((newY + seat.height) - (otherSeat.position_y + otherSeat.height))
          if (bottomDiff < snapThreshold) {
            newY = otherSeat.position_y + otherSeat.height - seat.height
            snapLines.push({ type: 'horizontal', position: (otherSeat.position_y + otherSeat.height) * scaleY + imgOffsetY })
          }
          
          // 中央の位置（Y軸）
          const centerY = newY + seat.height / 2
          const otherCenterY = otherSeat.position_y + otherSeat.height / 2
          const centerYDiff = Math.abs(centerY - otherCenterY)
          if (centerYDiff < snapThreshold) {
            newY = otherCenterY - seat.height / 2
            snapLines.push({ type: 'horizontal', position: otherCenterY * scaleY + imgOffsetY })
          }
        })
        
        setSnapLines(snapLines)
        setSeats((prevSeats) => prevSeats.map((s) => 
          s.id === seat.id 
            ? { ...s, position_x: newX, position_y: newY }
            : s
        ))
      }

      // リサイズ中の処理
      if (resizingSeat) {
        const seat = resizingSeat.seat
        const corner = resizingSeat.corner
        const isCounter = getSeatType(seat) === 'counter' // カウンター席かどうかを判定
        const isShiftPressed = e.shiftKey // Shiftキーが押されているか
        let newWidth = seat.width
        let newHeight = seat.height
        let newX = seat.position_x
        let newY = seat.position_y

        // Shiftキーが押されている場合、対角のコーナーを固定して正方形を保つ
        if (isShiftPressed) {
          // 対角のコーナー（固定するコーナー）の位置を決定（canvas座標系）
          let fixedCornerX: number
          let fixedCornerY: number
          
          if (corner.includes('n') && corner.includes('w')) {
            // 左上をリサイズ → 右下を固定
            fixedCornerX = seat.position_x + seat.width
            fixedCornerY = seat.position_y + seat.height
          } else if (corner.includes('n') && corner.includes('e')) {
            // 右上をリサイズ → 左下を固定
            fixedCornerX = seat.position_x
            fixedCornerY = seat.position_y + seat.height
          } else if (corner.includes('s') && corner.includes('w')) {
            // 左下をリサイズ → 右上を固定
            fixedCornerX = seat.position_x + seat.width
            fixedCornerY = seat.position_y
          } else if (corner.includes('s') && corner.includes('e')) {
            // 右下をリサイズ → 左上を固定
            fixedCornerX = seat.position_x
            fixedCornerY = seat.position_y
          } else if (corner.includes('e')) {
            // 右端をリサイズ → 左上を固定
            fixedCornerX = seat.position_x
            fixedCornerY = seat.position_y
          } else if (corner.includes('w')) {
            // 左端をリサイズ → 右上を固定
            fixedCornerX = seat.position_x + seat.width
            fixedCornerY = seat.position_y
          } else if (corner.includes('s')) {
            // 下端をリサイズ → 左上を固定
            fixedCornerX = seat.position_x
            fixedCornerY = seat.position_y
          } else {
            // 上端をリサイズ → 左下を固定
            fixedCornerX = seat.position_x
            fixedCornerY = seat.position_y + seat.height
          }

          // 固定コーナーとマウス位置を表示座標系に変換して距離を計算
          // これにより、視覚的に1:1の比率を保つ
          const fixedCornerDisplayX = fixedCornerX * scaleX + imgOffsetX
          const fixedCornerDisplayY = fixedCornerY * scaleY + imgOffsetY
          const mouseDisplayX = mouseX
          const mouseDisplayY = mouseY
          
          // 表示座標系での距離（ピクセル単位）
          const deltaDisplayX = Math.abs(mouseDisplayX - fixedCornerDisplayX)
          const deltaDisplayY = Math.abs(mouseDisplayY - fixedCornerDisplayY)
          
          // 表示上の距離の最大値を取得（＝表示ピクセルでの一辺の長さ）
          const minDisplaySizePx = 20
          const displaySidePx = Math.max(minDisplaySizePx, Math.max(deltaDisplayX, deltaDisplayY))

          // 表示ピクセルで正方形にするため逆算:
          // 表示で S×S ピクセル → width * scaleX = S, height * scaleY = S
          // よって canvas 上では width = S/scaleX, height = S/scaleY（scaleX≠scaleY なら異なる値）
          newWidth = displaySidePx / scaleX
          newHeight = displaySidePx / scaleY

          // コーナーに応じて位置を設定
          if (corner.includes('n') && corner.includes('w')) {
            newX = fixedCornerX - newWidth
            newY = fixedCornerY - newHeight
          } else if (corner.includes('n') && corner.includes('e')) {
            newX = fixedCornerX
            newY = fixedCornerY - newHeight
          } else if (corner.includes('s') && corner.includes('w')) {
            newX = fixedCornerX - newWidth
            newY = fixedCornerY
          } else if (corner.includes('s') && corner.includes('e')) {
            newX = fixedCornerX
            newY = fixedCornerY
          } else if (corner.includes('e')) {
            newX = fixedCornerX
            newY = fixedCornerY
          } else if (corner.includes('w')) {
            newX = fixedCornerX - newWidth
            newY = fixedCornerY
          } else if (corner.includes('s')) {
            newX = fixedCornerX
            newY = fixedCornerY
          } else {
            newX = fixedCornerX
            newY = fixedCornerY - newHeight
          }

          // 位置を画像範囲内に制限（canvas座標系）
          newX = Math.max(0, Math.min(newX, canvas.width - newWidth))
          newY = Math.max(0, Math.min(newY, canvas.height - newHeight))
        } else {
          // Shiftキーが押されていない場合の通常のリサイズ処理
          if (corner.includes('e')) {
            newWidth = Math.max(20, actualX - seat.position_x)
          }
          if (corner.includes('w')) {
            newWidth = Math.max(20, seat.position_x + seat.width - actualX)
            newX = Math.max(0, actualX)
          }
          if (corner.includes('s')) {
            newHeight = Math.max(20, actualY - seat.position_y)
          }
          if (corner.includes('n')) {
            newHeight = Math.max(20, seat.position_y + seat.height - actualY)
            newY = Math.max(0, actualY)
          }

          // カウンター席の場合は、widthとheightを同じ値に保つ
          if (isCounter) {
            // 変更された方の値に合わせる（より大きな変更があった方）
            const widthChange = Math.abs(newWidth - seat.width)
            const heightChange = Math.abs(newHeight - seat.height)
            
            if (widthChange > heightChange) {
              // widthが変更された場合、heightをwidthに合わせる
              newHeight = newWidth
            } else {
              // heightが変更された場合、widthをheightに合わせる
              newWidth = newHeight
            }
          }
        }

        // 画像の範囲内に収める（canvas座標系）
        if (newX + newWidth > canvas.width) {
          newWidth = canvas.width - newX
          if (isShiftPressed || isCounter) {
            newHeight = newWidth
            if (corner.includes('n')) {
              newY = seat.position_y + seat.height - newHeight
            }
          }
        }
        if (newY + newHeight > canvas.height) {
          newHeight = canvas.height - newY
          // Shiftキーが押されている場合、またはカウンター席の場合は、widthも調整
          if (isShiftPressed || isCounter) {
            newWidth = newHeight
            // 左端をリサイズしている場合、X位置も調整
            if (corner.includes('w')) {
              newX = seat.position_x + seat.width - newWidth
            }
          }
        }

        setSeats((prevSeats) => prevSeats.map((s) => 
          s.id === seat.id 
            ? { ...s, position_x: newX, position_y: newY, width: newWidth, height: newHeight }
            : s
        ))
      }
    }

    const handleMouseUp = () => {
      if (draggingSeat) {
        const currentSeat = seats.find(s => s.id === draggingSeat.seat.id)
        if (currentSeat) {
          handleSeatMove(currentSeat, currentSeat.position_x, currentSeat.position_y)
        }
      }
      if (resizingSeat) {
        const currentSeat = seats.find(s => s.id === resizingSeat.seat.id)
        if (currentSeat) {
          // リサイズ時に位置も変更されている可能性があるため、位置も渡す
          handleSeatResize(currentSeat, currentSeat.width, currentSeat.height, currentSeat.position_x, currentSeat.position_y)
        }
      }
      setDraggingSeat(null)
      setResizingSeat(null)
      setSnapLines([])
    }

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [draggingSeat, resizingSeat, selectedImageUrl, seats, layout])


  // 座席のドラッグ開始
  const handleSeatMouseDown = (e: React.MouseEvent, seat: SeatWithStatus) => {
    e.stopPropagation()
    // リサイズハンドルをクリックした場合は無視
    if ((e.target as HTMLElement).classList.contains('cursor-nwse-resize') || 
        (e.target as HTMLElement).classList.contains('cursor-nesw-resize')) {
      return
    }
    
    if (!containerRef.current || !imageRef.current) return

    const canvas = getEffectiveCanvasSize()
    const containerRect = containerRef.current.getBoundingClientRect()
    const imgRect = imageRef.current.getBoundingClientRect()
    const imgOffsetX = imgRect.left - containerRect.left
    const imgOffsetY = imgRect.top - containerRect.top

    // 表示中の画像の自然サイズをキャンバスとしてスケール計算
    const scaleX = imgRect.width / canvas.width
    const scaleY = imgRect.height / canvas.height

    const mouseX = e.clientX - containerRect.left
    const mouseY = e.clientY - containerRect.top
    const imgClickX = mouseX - imgOffsetX
    const imgClickY = mouseY - imgOffsetY
    
    // canvas座標系での座標
    const actualX = imgClickX / scaleX
    const actualY = imgClickY / scaleY
    
    // クリック位置から座席の左上角までのオフセットを計算
    const offsetX = actualX - seat.position_x
    const offsetY = actualY - seat.position_y
    
    setSelectedSeat(seat)
    setDraggingSeat({ seat, offsetX, offsetY })
  }

  // リサイズハンドルのマウスダウン
  const handleResizeMouseDown = (e: React.MouseEvent, seat: SeatWithStatus, corner: string) => {
    e.stopPropagation()
    setSelectedSeat(seat)
    setResizingSeat({ seat, corner })
  }

  // 座席タイプを判定（コードの先頭文字で判定：B=ボックス席、C=カウンター席）
  // サイズではなくコードで判定することで、リサイズ後も正しく判定できる
  const getSeatType = (seat: SeatWithStatus): 'box' | 'counter' => {
    return seat.code.startsWith('C') ? 'counter' : 'box'
  }

  // 重複しない座席コードを生成するヘルパー関数
  const generateUniqueSeatCode = async (type: 'box' | 'counter'): Promise<string> => {
    const prefix = type === 'box' ? 'B' : 'C'
    
    // データベースから既存の座席コードを取得（is_activeに関わらず）
    const { data: existingSeats } = await supabase
      .from('seats')
      .select('code')
      .eq('store_id', store.id)
      .like('code', `${prefix}%`)
    
    const existingCodes = new Set(existingSeats?.map(s => s.code) || [])
    
    // 使用可能な次の番号を見つける
    let seatNumber = 1
    while (existingCodes.has(`${prefix}${seatNumber}`)) {
      seatNumber++
    }
    
    return `${prefix}${seatNumber}`
  }

  // 座席を追加
  const handleAddSeat = async (x: number, y: number) => {
    try {
      // 重複しないコードを生成
      const code = await generateUniqueSeatCode(seatType)
      const seatNumber = parseInt(code.replace(/[BC]/, ''))
      const name = seatType === 'box' ? `ボックス席${seatNumber}` : `カウンター席${seatNumber}`

      // ボックス席は四角（width !== height）、カウンター席は丸（width === height）
      const width = seatType === 'box' ? 100 : 80
      const height = seatType === 'box' ? 80 : 80

      const { data: newSeat, error } = await supabase
        .from('seats')
        .insert({
          store_id: store.id,
          code: code,
          name: name,
          capacity: seatType === 'counter' ? 1 : 4, // カウンター席は1名、ボックス席は4名
          position_x: Math.round(x),
          position_y: Math.round(y),
          width: width,
          height: height,
          is_active: true,
        })
        .select()
        .single()

      if (error) throw error

      // seat_statusはトリガーで自動的に作成されるため、取得する
      const { data: seatStatusData } = await supabase
        .from('seat_status')
        .select('status')
        .eq('seat_id', newSeat.id)
        .single()

      const seatWithStatus: SeatWithStatus = {
        ...newSeat,
        status: (seatStatusData?.status as SeatStatusType) || 'available',
      }

      // 重複をチェックして追加
      setSeats((prevSeats) => {
        if (prevSeats.some(s => s.id === seatWithStatus.id)) {
          return prevSeats // 既に存在する場合は追加しない
        }
        return [...prevSeats, seatWithStatus]
      })
      setIsAddingSeat(false)
      setSelectedSeat(seatWithStatus)
      setSuccessMessage('座席を追加しました')
      setTimeout(() => setSuccessMessage(null), 3000)
    } catch (error: any) {
      alert(`座席の追加に失敗しました: ${error.message}`)
    }
  }

  // 座席をコピー
  const handleCopySeat = async (seat: SeatWithStatus) => {
    try {
      // 重複しないコードを生成
      const seatType = getSeatType(seat)
      const code = await generateUniqueSeatCode(seatType)
      const seatNumber = parseInt(code.replace(/[BC]/, ''))
      const name = seatType === 'box' ? `ボックス席${seatNumber}` : `カウンター席${seatNumber}`

      const { data: newSeat, error } = await supabase
        .from('seats')
        .insert({
          store_id: store.id,
          code: code,
          name: name,
          capacity: seat.capacity,
          position_x: seat.position_x + 20, // 少しずらして配置
          position_y: seat.position_y + 20,
          width: seat.width,
          height: seat.height,
          is_active: true,
        })
        .select()
        .single()

      if (error) throw error

      // seat_statusはトリガーで自動的に作成されるため、取得する
      const { data: seatStatusData } = await supabase
        .from('seat_status')
        .select('status')
        .eq('seat_id', newSeat.id)
        .single()

      const seatWithStatus: SeatWithStatus = {
        ...newSeat,
        status: (seatStatusData?.status as SeatStatusType) || 'available',
      }

      // 重複をチェックして追加
      setSeats((prevSeats) => {
        if (prevSeats.some(s => s.id === seatWithStatus.id)) {
          return prevSeats // 既に存在する場合は追加しない
        }
        return [...prevSeats, seatWithStatus]
      })
      setSelectedSeat(seatWithStatus)
      setIsAddingSeat(false)
      setSuccessMessage('座席をコピーしました')
      setTimeout(() => setSuccessMessage(null), 3000)
    } catch (error: any) {
      alert(`座席のコピーに失敗しました: ${error.message}`)
    }
  }

  // 座席を移動
  const handleSeatMove = async (seat: SeatWithStatus, newX: number, newY: number) => {
    try {
      const { error } = await supabase
        .from('seats')
        .update({
          position_x: Math.round(newX),
          position_y: Math.round(newY),
        })
        .eq('id', seat.id)

      if (error) throw error

      setSeats(seats.map((s) => 
        s.id === seat.id 
          ? { ...s, position_x: Math.round(newX), position_y: Math.round(newY) }
          : s
      ))
      setSuccessMessage('座席の位置を更新しました')
      setTimeout(() => setSuccessMessage(null), 3000)
    } catch (error: any) {
      alert(`座席の移動に失敗しました: ${error.message}`)
    }
  }

  // 座席をリサイズ
  const handleSeatResize = async (seat: SeatWithStatus, newWidth: number, newHeight: number, newX?: number, newY?: number) => {
    try {
      const updateData: { width: number; height: number; position_x?: number; position_y?: number } = {
        width: Math.round(newWidth),
        height: Math.round(newHeight),
      }

      // 位置も変更されている場合は更新
      if (newX !== undefined && newY !== undefined) {
        updateData.position_x = Math.round(newX)
        updateData.position_y = Math.round(newY)
      }

      const { error } = await supabase
        .from('seats')
        .update(updateData)
        .eq('id', seat.id)

      if (error) throw error

      setSeats(seats.map((s) => 
        s.id === seat.id 
          ? { 
              ...s, 
              width: Math.round(newWidth), 
              height: Math.round(newHeight),
              ...(newX !== undefined && newY !== undefined ? {
                position_x: Math.round(newX),
                position_y: Math.round(newY)
              } : {})
            }
          : s
      ))
      setSuccessMessage('座席のサイズを更新しました')
      setTimeout(() => setSuccessMessage(null), 3000)
    } catch (error: any) {
      alert(`座席のサイズ変更に失敗しました: ${error.message}`)
    }
  }

  // 座席を削除（DBから物理削除。seat_status / seat_status_logs は CASCADE で自動削除）
  const handleDeleteSeat = async (seat: SeatWithStatus) => {
    if (!confirm(`座席を削除しますか？`)) return

    try {
      // まずDBから削除
      const { error } = await supabase
        .from('seats')
        .delete()
        .eq('id', seat.id)

      if (error) {
        console.error('Delete seat error:', error)
        throw error
      }
      // 成功したらローカル状態からも削除
      setSeats(seats.filter((s) => s.id !== seat.id))
      setSelectedSeat(null)
      setSuccessMessage('座席を削除しました')
      setTimeout(() => setSuccessMessage(null), 3000)
    } catch (error: any) {
      console.error('Error deleting seat:', error)
      alert(`座席の削除に失敗しました: ${error.message || JSON.stringify(error)}`)
    }
  }

  // レイアウトを保存（保存時点の表示画像の natural サイズを使い、imageSize の遅延更新によるずれを防ぐ）
  const handleSave = async () => {
    if (!selectedImageUrl) {
      alert('画像を選択してください')
      return
    }
    if (!imageRef.current?.naturalWidth || !imageRef.current?.naturalHeight) {
      alert('画像の読み込みが完了してから保存してください')
      return
    }

    setIsSaving(true)
    try {
      const canvasWidth = imageRef.current.naturalWidth
      const canvasHeight = imageRef.current.naturalHeight

      if (layout) {
        // 既存のレイアウトを更新
        const { error } = await supabase
          .from('layouts')
          .update({
            image_url: selectedImageUrl,
            canvas_width: canvasWidth,
            canvas_height: canvasHeight,
          })
          .eq('id', layout.id)

        if (error) throw error
        setSuccessMessage('レイアウト設定を保存しました')
        setTimeout(() => setSuccessMessage(null), 3000)
      } else {
        // 新しいレイアウトを作成
        const { data: newLayout, error } = await supabase
          .from('layouts')
          .insert({
            store_id: store.id,
            type: 'image',
            image_url: selectedImageUrl,
            canvas_width: canvasWidth,
            canvas_height: canvasHeight,
          })
          .select()
          .single()

        if (error) throw error
        setLayout(newLayout)
        setSuccessMessage('レイアウト設定を保存しました')
        setTimeout(() => setSuccessMessage(null), 3000)
      }
    } catch (error: any) {
      const message = error?.message || error?.error_description || String(error)
      alert(`保存エラー: ${message}`)
    } finally {
      setIsSaving(false)
    }
  }


  return (
    <div className="min-h-screen bg-gray-50 p-2 sm:p-4">
      <div className="max-w-7xl mx-auto">
        {/* 成功メッセージ */}
        {successMessage && (
          <div className="fixed top-4 right-4 z-50 animate-in slide-in-from-top-5 fade-in">
            <div className="bg-green-500 text-white px-4 py-3 rounded-lg shadow-lg flex items-center gap-2 min-w-[300px]">
              <svg
                className="w-5 h-5 flex-shrink-0"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M5 13l4 4L19 7"
                />
              </svg>
              <span className="flex-1">{successMessage}</span>
              <button
                onClick={() => setSuccessMessage(null)}
                className="text-white hover:text-gray-200"
              >
                <svg
                  className="w-4 h-4"
                  fill="none"
                  stroke="currentColor"
                  viewBox="0 0 24 24"
                >
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                </svg>
              </button>
            </div>
          </div>
        )}

        {/* ヘッダー */}
        <div className="mb-4 sm:mb-6">
          <button
            onClick={() => router.push(`/admin/stores/${store.slug}`)}
            className="text-blue-600 hover:text-blue-800 mb-2 text-sm sm:text-base"
          >
            ← 管理画面に戻る
          </button>
          <h1 className="text-xl sm:text-2xl font-bold text-gray-900">
            {store.name} - レイアウト設定
          </h1>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
          {/* 左側: 画像選択と座席一覧 */}
          <div className="lg:col-span-1 space-y-4 sm:space-y-6">
            {/* 画像選択 */}
            <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6">
              <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">
                画像を選択
              </h2>

              {isLoadingImages ? (
                <p className="text-sm text-gray-500">読み込み中...</p>
              ) : storageImages.length === 0 ? (
                <p className="text-sm text-gray-500">
                  バケットに画像がありません。Supabase Storageに画像をアップロードしてください。
                </p>
              ) : (
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {storageImages.map((file) => {
                    // ファイル名がルートにあるか、フォルダ内にあるかを判定
                    const filePath = file.name.includes('/') ? file.name : file.name
                    const imageUrl = supabase.storage
                      .from('layouts')
                      .getPublicUrl(filePath).data.publicUrl
                    return (
                      <button
                        key={file.id}
                        onClick={() => handleSelectImage(file.name)}
                        className={`w-full p-2 text-left border rounded-lg transition-all ${
                          selectedImageUrl === imageUrl
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                      >
                        <img
                          src={imageUrl}
                          alt={file.name}
                          className="w-full h-24 object-cover rounded mb-1"
                        />
                        <p className="text-xs text-gray-600 truncate">{file.name.split('/').pop() || file.name}</p>
                      </button>
                    )
                  })}
                </div>
              )}
            </div>

            {/* 座席追加ボタン */}
            {selectedImageUrl && (
              <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6">
                <button
                  onClick={() => {
                    setIsAddingSeat(!isAddingSeat)
                    setSelectedSeat(null)
                  }}
                  className={`w-full px-4 py-2 rounded-md text-sm sm:text-base ${
                    isAddingSeat
                      ? 'bg-red-600 text-white hover:bg-red-700'
                      : 'bg-green-600 text-white hover:bg-green-700'
                  }`}
                >
                  {isAddingSeat ? '座席追加をキャンセル' : '座席を追加'}
                </button>
                {isAddingSeat && (
                  <div className="mt-4 space-y-3">
                    <p className="text-xs text-gray-700 font-medium">座席タイプを選択</p>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        onClick={() => setSeatType('box')}
                        className={`px-3 py-2 rounded-md text-sm border-2 transition-all ${
                          seatType === 'box'
                            ? 'border-blue-500 bg-blue-50 text-blue-700'
                            : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        <div className="w-8 h-6 bg-gray-300 mx-auto mb-1 rounded-sm"></div>
                        ボックス席
                      </button>
                      <button
                        onClick={() => setSeatType('counter')}
                        className={`px-3 py-2 rounded-md text-sm border-2 transition-all ${
                          seatType === 'counter'
                            ? 'border-blue-500 bg-blue-50 text-blue-700'
                            : 'border-gray-200 bg-white text-gray-700 hover:border-gray-300'
                        }`}
                      >
                        <div className="w-6 h-6 bg-gray-300 mx-auto mb-1 rounded-full"></div>
                        カウンター席
                      </button>
                    </div>
                    <p className="text-xs text-gray-500 text-center">
                      画像上をクリックして座席を配置してください
                    </p>
                  </div>
                )}
              </div>
            )}

            {/* 座席一覧 */}
            {selectedImageUrl && (
              <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6">
                <h2 className="text-base sm:text-lg font-semibold text-gray-900 mb-3 sm:mb-4">
                  座席一覧
                </h2>
                <div className="space-y-2 max-h-64 overflow-y-auto">
                  {seats.length === 0 ? (
                    <p className="text-sm text-gray-500">座席が登録されていません</p>
                  ) : (
                    // 重複を除去して表示
                    Array.from(new Map(seats.map(seat => [seat.id, seat])).values()).map((seat) => (
                      <div
                        key={seat.id}
                        className={`p-2 border rounded-lg cursor-pointer transition-all ${
                          selectedSeat?.id === seat.id
                            ? 'border-blue-500 bg-blue-50'
                            : 'border-gray-200 hover:border-gray-300'
                        }`}
                        onClick={() => {
                          setSelectedSeat(seat)
                          setIsAddingSeat(false)
                        }}
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex-1 min-w-0">
                            <div className="flex items-center gap-2">
                              <div
                                className={`w-3 h-3 flex-shrink-0 ${STATUS_COLORS[seat.status]} ${
                                  getSeatType(seat) === 'counter' ? 'rounded-full' : 'rounded-sm'
                                }`}
                              />
                              <span className="font-medium text-sm text-gray-900 truncate">
                                {STATUS_LABELS[seat.status]} ({getSeatType(seat) === 'box' ? 'ボックス' : 'カウンター'})
                              </span>
                            </div>
                            <p className="text-xs text-gray-500 mt-1">
                              座標: ({seat.position_x}, {seat.position_y})
                            </p>
                          </div>
                          <div className="flex gap-1">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                handleCopySeat(seat)
                              }}
                              className="text-blue-600 hover:text-blue-800 text-xs px-2 py-1"
                              title="コピー"
                            >
                              コピー
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                handleDeleteSeat(seat)
                              }}
                              className="text-red-600 hover:text-red-800 text-xs px-2 py-1"
                            >
                              削除
                            </button>
                          </div>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* 右側: 画像と座席配置 */}
          <div className="lg:col-span-2">
            <div className="bg-white rounded-lg shadow-lg p-4 sm:p-6">
              {selectedImageUrl ? (
                <>
                  <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-base sm:text-lg font-semibold text-gray-900">
                      レイアウト編集
                    </h2>
                    <button
                      onClick={handleSave}
                      disabled={isSaving}
                      className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:opacity-50 text-sm sm:text-base"
                    >
                      {isSaving ? '保存中...' : '設定を保存'}
                    </button>
                  </div>

                  <div
                    ref={containerRef}
                    className="relative border border-gray-300 rounded-lg overflow-auto bg-gray-50"
                    style={{ maxHeight: '80vh', minHeight: '400px' }}
                    onClick={handleImageClick}
                  >
                    <img
                      ref={imageRef}
                      src={selectedImageUrl}
                      alt="レイアウト"
                      className="block mx-auto"
                      style={{
                        maxWidth: '100%',
                        maxHeight: '80vh',
                        width: 'auto',
                        height: 'auto',
                      }}
                      onLoad={handleImageLoad}
                    />

                    {/* 座席オーバーレイ（表示中の画像の自然サイズをキャンバスとして使用） */}
                    {imageRef.current && containerRef.current && (() => {
                      const img = imageRef.current!
                      const canvasW = img.naturalWidth ?? layout?.canvas_width ?? 1000
                      const canvasH = img.naturalHeight ?? layout?.canvas_height ?? 600
                      const imgRect = img.getBoundingClientRect()
                      const containerRect = containerRef.current!.getBoundingClientRect()
                      const imgOffsetX = imgRect.left - containerRect.left
                      const imgOffsetY = imgRect.top - containerRect.top
                      // 他画面（StoreLayoutClient等）と同じく getBoundingClientRect で表示サイズを取得
                      const imgDisplayWidth = imgRect.width
                      const imgDisplayHeight = imgRect.height
                      const scaleX = imgDisplayWidth / canvasW
                      const scaleY = imgDisplayHeight / canvasH

                      return (
                        <div
                          className="absolute"
                          style={{
                            left: `${imgOffsetX}px`,
                            top: `${imgOffsetY}px`,
                            width: `${imgDisplayWidth}px`,
                            height: `${imgDisplayHeight}px`,
                          }}
                        >
                          {/* スナップガイドライン */}
                          {snapLines.map((line, index) => (
                            <div
                              key={`snap-${index}`}
                              className="absolute pointer-events-none z-20"
                              style={{
                                ...(line.type === 'vertical'
                                  ? {
                                      left: `${line.position}px`,
                                      top: '0',
                                      width: '2px',
                                      height: '100%',
                                    }
                                  : {
                                      left: '0',
                                      top: `${line.position}px`,
                                      width: '100%',
                                      height: '2px',
                                    }),
                                backgroundColor: 'rgba(59, 130, 246, 0.6)',
                                boxShadow: '0 0 4px rgba(59, 130, 246, 0.8)',
                              }}
                            />
                          ))}
                          
                          {/* 重複を除去して表示 */}
                          {Array.from(new Map(seats.map(seat => [seat.id, seat])).values()).map((seat) => {
                            const isBox = getSeatType(seat) === 'box'
                            const isSelected = selectedSeat?.id === seat.id
                            return (
                              <div
                                key={seat.id}
                                className={`absolute border-2 ${
                                  isSelected
                                    ? 'border-blue-600 border-4'
                                    : 'border-white'
                                } ${isBox ? 'rounded-lg' : 'rounded-full'} shadow-md flex items-center justify-center cursor-move transition-all hover:scale-105 ${STATUS_COLORS[seat.status]}`}
                                style={{
                                  left: `${seat.position_x * scaleX}px`,
                                  top: `${seat.position_y * scaleY}px`,
                                  width: `${seat.width * scaleX}px`,
                                  height: `${seat.height * scaleY}px`,
                                }}
                                onMouseDown={(e) => handleSeatMouseDown(e, seat)}
                                title={STATUS_LABELS[seat.status]}
                              >
                                {/* リサイズハンドル（選択時のみ表示） */}
                                {isSelected && (
                                  <>
                                    {/* 四隅のリサイズハンドル */}
                                    <div
                                      className="absolute -top-1 -left-1 w-3 h-3 bg-blue-600 border-2 border-white rounded-full cursor-nwse-resize z-10"
                                      onMouseDown={(e) => handleResizeMouseDown(e, seat, 'nw')}
                                    />
                                    <div
                                      className="absolute -top-1 -right-1 w-3 h-3 bg-blue-600 border-2 border-white rounded-full cursor-nesw-resize z-10"
                                      onMouseDown={(e) => handleResizeMouseDown(e, seat, 'ne')}
                                    />
                                    <div
                                      className="absolute -bottom-1 -left-1 w-3 h-3 bg-blue-600 border-2 border-white rounded-full cursor-nesw-resize z-10"
                                      onMouseDown={(e) => handleResizeMouseDown(e, seat, 'sw')}
                                    />
                                    <div
                                      className="absolute -bottom-1 -right-1 w-3 h-3 bg-blue-600 border-2 border-white rounded-full cursor-nwse-resize z-10"
                                      onMouseDown={(e) => handleResizeMouseDown(e, seat, 'se')}
                                    />
                                  </>
                                )}
                              </div>
                            )
                          })}
                        </div>
                      )
                    })()}

                    {isAddingSeat && (
                      <div className="absolute top-4 left-4 bg-yellow-500 text-white px-3 py-2 rounded-lg text-sm font-medium shadow-lg">
                        画像上をクリックして座席を配置
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="flex items-center justify-center h-64 text-gray-500">
                  <p>左側から画像を選択してください</p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
