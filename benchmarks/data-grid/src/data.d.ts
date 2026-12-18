export interface BenchColumn {
  key: string
  header: string
  numeric?: boolean
  width?: string
}
export function createRows(count: number, seed?: number): unknown[]
export const ROW_HEIGHT: number
export const VIEWPORT_HEIGHT: number
export const VIEWPORT_WIDTH: number
export const OVERSCAN: number
export const columns: BenchColumn[]
export const template: string
