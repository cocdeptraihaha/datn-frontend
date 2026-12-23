import { it, expect, vi } from 'vitest'
import { renderHook, act } from '@testing-library/react'
import { useMaintenance } from '@/lib/useMaintenance'

vi.mock('@/lib/api', () => ({ getApiBaseUrl: () => 'http://api.test' }))

it('polls maintenance after a failed request', async () => {
  vi.useFakeTimers()
  vi.stubEnv('NEXT_PUBLIC_REVERB_APP_KEY', '')
  const fetchMock = vi.fn()
    .mockRejectedValueOnce(new Error('network'))
    .mockResolvedValue({ ok: true, json: async () => ({ enabled: true, message: 'Active' }) })
  vi.stubGlobal('fetch', fetchMock)
  const { result, unmount } = renderHook(() => useMaintenance('storefront'))
  try {
    await act(async () => { await vi.advanceTimersByTimeAsync(30000) })
    expect(result.current).toBe("Active");
  } finally {
    unmount()
    vi.unstubAllGlobals()
    vi.unstubAllEnvs()
    vi.useRealTimers()
  }
})
