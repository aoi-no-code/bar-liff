export type SeatStatusType = 'available' | 'occupied' | 'reserved' | 'cleaning'

export interface Store {
  id: string
  slug: string
  name: string
  is_active: boolean
  created_at: string
}

export interface Layout {
  id: string
  store_id: string
  type: 'image' | 'svg'
  image_url: string | null
  canvas_width: number
  canvas_height: number
  created_at: string
}

export interface Seat {
  id: string
  store_id: string
  code: string
  name: string
  capacity: number
  position_x: number
  position_y: number
  width: number
  height: number
  created_at: string
  is_active: boolean
}

export interface SeatStatus {
  seat_id: string
  status: SeatStatusType
  updated_at: string
  updated_by: string | null
}

export interface SeatWithStatus extends Seat {
  status: SeatStatusType
  updated_at?: string
}
