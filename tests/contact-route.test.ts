import { beforeEach, describe, expect, it, vi } from 'vitest'

const TELEGRAM_HOST = 'api.telegram.org'
const fetchMock = vi.fn<(url: string, init: RequestInit) => Promise<Response>>()

const submit = async (body: unknown) => {
  // The route reads its env variables when the module loads
  vi.resetModules()
  const { POST } = await import('../app/api/contact/route')

  return POST(new Request('https://example.com/api/contact', { method: 'POST', body: JSON.stringify(body) }))
}

const validForm = { name: 'Anna', phone: '+48123456789' }

describe('POST /api/contact', () => {
  beforeEach(() => {
    vi.stubEnv('TELEGRAM_BOT_TOKEN', 'test-token')
    vi.stubEnv('TELEGRAM_CHAT_ID', 'test-chat')
    vi.stubEnv('WEB3FORMS_API_KEY', 'test-key')
    fetchMock.mockReset().mockImplementation(async () => new Response('{}'))
    vi.stubGlobal('fetch', fetchMock)
  })

  it('sends a valid form to both channels', async () => {
    const response = await submit(validForm)

    expect(response.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('rejects a form without a phone number', async () => {
    const response = await submit({ name: 'Anna', phone: ' ' })

    expect(response.status).toBe(400)
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('escapes HTML in the Telegram message', async () => {
    await submit({ ...validForm, message: '<b>hi</b>' })

    const telegramCall = fetchMock.mock.calls.find(([url]) => url.includes(TELEGRAM_HOST))
    expect(JSON.parse(String(telegramCall?.[1].body)).text).toContain('&lt;b&gt;hi&lt;/b&gt;')
  })

  it('succeeds when only one channel fails', async () => {
    fetchMock.mockImplementation(async (url) => new Response('{}', { status: url.includes(TELEGRAM_HOST) ? 500 : 200 }))

    expect((await submit(validForm)).status).toBe(200)
  })

  it('returns 500 when both channels fail', async () => {
    fetchMock.mockRejectedValue(new Error('network'))

    expect((await submit(validForm)).status).toBe(500)
  })
})
