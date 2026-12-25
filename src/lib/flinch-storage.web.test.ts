import { afterEach, expect, it, vi } from 'vitest'
import { createMMKV } from 'react-native-mmkv'

vi.mock('react-native-mmkv', () => ({ createMMKV: vi.fn() }))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetModules()
  vi.clearAllMocks()
})

it('renders without browser storage and never retains writes between renders', async () => {
  const { flinchStorage } = await import('./flinch-storage.web')
  flinchStorage.set('network', 'devnet')
  expect(flinchStorage.getString('network')).toBeUndefined()
  expect(flinchStorage.remove('network')).toBe(false)
  expect(createMMKV).not.toHaveBeenCalled()
})

it('uses the existing MMKV namespace in the browser', async () => {
  vi.stubGlobal('window', {})
  const store = {} as ReturnType<typeof createMMKV>
  vi.mocked(createMMKV).mockReturnValue(store)
  const { flinchStorage } = await import('./flinch-storage.web')
  expect(createMMKV).toHaveBeenCalledWith({ id: 'flinch' })
  expect(flinchStorage).toBe(store)
})
