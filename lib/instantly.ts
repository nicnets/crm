/**
 * Instantly.io API V2 client
 * - Token bucket rate limiter (10 req/sec)
 * - Exponential backoff retry on 429 / 5xx (up to 3 retries)
 * - API key read from DB Settings at runtime (no restart needed)
 */

import { db } from '@/lib/db'

const BASE_URL = 'https://api.instantly.ai/api/v2'

// ─── Token Bucket ────────────────────────────────────────────────────────────

class TokenBucket {
  private tokens: number
  private readonly capacity: number
  private readonly refillRate: number // tokens per ms
  private lastRefill: number

  constructor(capacity = 10, perSecond = 10) {
    this.tokens = capacity
    this.capacity = capacity
    this.refillRate = perSecond / 1000
    this.lastRefill = Date.now()
  }

  private refill() {
    const now = Date.now()
    const elapsed = now - this.lastRefill
    this.tokens = Math.min(this.capacity, this.tokens + elapsed * this.refillRate)
    this.lastRefill = now
  }

  async acquire(): Promise<void> {
    this.refill()
    if (this.tokens >= 1) {
      this.tokens -= 1
      return
    }
    // Wait until a token is available
    const waitMs = Math.ceil((1 - this.tokens) / this.refillRate)
    await sleep(waitMs)
    return this.acquire()
  }
}

const bucket = new TokenBucket(10, 10)

// ─── Helpers ─────────────────────────────────────────────────────────────────

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

async function getApiKey(): Promise<string> {
  const settings = await db.settings.findUnique({ where: { id: 'singleton' } })
  if (!settings?.instantlyApiKey) {
    throw new Error('Instantly API key not configured. Go to Settings → Integration.')
  }
  return settings.instantlyApiKey
}

// ─── Core fetch ──────────────────────────────────────────────────────────────

async function instantlyFetch<T = unknown>(
  path: string,
  options: RequestInit & { idempotencyKey?: string } = {},
  retries = 0
): Promise<T> {
  await bucket.acquire()

  const apiKey = await getApiKey()
  const { idempotencyKey, ...fetchOptions } = options

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiKey}`,
    ...(idempotencyKey ? { 'Idempotency-Key': idempotencyKey } : {}),
    ...(fetchOptions.headers as Record<string, string> | undefined),
  }

  const res = await fetch(`${BASE_URL}${path}`, {
    ...fetchOptions,
    headers,
  })

  // Retry on rate limit or server error
  if ((res.status === 429 || res.status >= 500) && retries < 3) {
    const delay = Math.pow(2, retries) * 1000
    await sleep(delay)
    return instantlyFetch<T>(path, options, retries + 1)
  }

  if (!res.ok) {
    const body = await res.text().catch(() => '')
    throw new InstantlyError(res.status, path, body)
  }

  // 204 No Content
  if (res.status === 204) return undefined as T

  return res.json() as Promise<T>
}

export class InstantlyError extends Error {
  constructor(
    public readonly status: number,
    public readonly path: string,
    public readonly body: string
  ) {
    super(`Instantly API error ${status} on ${path}: ${body}`)
    this.name = 'InstantlyError'
  }
}

// ─── Campaigns ───────────────────────────────────────────────────────────────

export interface InstantlyCampaign {
  id: string
  name: string
  status: string
  [key: string]: unknown
}

export async function listCampaigns(): Promise<InstantlyCampaign[]> {
  const data = await instantlyFetch<{ items: InstantlyCampaign[]; next_starting_after?: string }>(
    '/campaigns?limit=100'
  )
  return data.items ?? []
}

export async function getCampaign(campaignId: string): Promise<InstantlyCampaign> {
  return instantlyFetch<InstantlyCampaign>(`/campaigns/${campaignId}`)
}

// ─── Leads ───────────────────────────────────────────────────────────────────

export interface InstantlyLead {
  id: string
  email: string
  first_name?: string
  last_name?: string
  company_name?: string
  title?: string
  phone?: string
  website?: string
  linkedin_url?: string
  status?: string
  campaign_id?: string
  [key: string]: unknown
}

export interface ListLeadsOptions {
  campaignId?: string
  limit?: number
  startingAfter?: string
}

export async function listLeads(options: ListLeadsOptions = {}): Promise<{
  items: InstantlyLead[]
  next_starting_after?: string
}> {
  const params = new URLSearchParams()
  if (options.campaignId) params.set('campaign_id', options.campaignId)
  params.set('limit', String(options.limit ?? 100))
  if (options.startingAfter) params.set('starting_after', options.startingAfter)

  return instantlyFetch<{ items: InstantlyLead[]; next_starting_after?: string }>(
    `/leads?${params.toString()}`
  )
}

/** Paginate through all leads for a campaign, respecting rate limit */
export async function listAllLeads(campaignId: string): Promise<InstantlyLead[]> {
  const all: InstantlyLead[] = []
  let startingAfter: string | undefined

  while (true) {
    const page = await listLeads({ campaignId, limit: 100, startingAfter })
    all.push(...page.items)
    if (!page.next_starting_after || page.items.length === 0) break
    startingAfter = page.next_starting_after
  }

  return all
}

// ─── Emails ──────────────────────────────────────────────────────────────────

export interface SendEmailOptions {
  campaignId: string
  toEmail: string
  fromEmail?: string
  subject: string
  body: string
  idempotencyKey?: string
}

export interface SendEmailResult {
  id: string
  message_id?: string
  thread_id?: string
}

export async function sendEmail(options: SendEmailOptions): Promise<SendEmailResult> {
  return instantlyFetch<SendEmailResult>(
    '/emails/send',
    {
      method: 'POST',
      body: JSON.stringify({
        campaign_id: options.campaignId,
        to: options.toEmail,
        from: options.fromEmail,
        subject: options.subject,
        body: options.body,
      }),
      idempotencyKey: options.idempotencyKey,
    }
  )
}

// ─── Connection test ─────────────────────────────────────────────────────────

export async function testConnection(): Promise<{ ok: boolean; error?: string }> {
  try {
    await listCampaigns()
    return { ok: true }
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) }
  }
}
