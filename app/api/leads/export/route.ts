import { NextRequest, NextResponse } from 'next/server'
import { auth } from '@/lib/auth'
import { db } from '@/lib/db'
import Papa from 'papaparse'

export async function GET(req: NextRequest) {
  const session = await auth()
  if (!session) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })

  const idsParam = req.nextUrl.searchParams.get('ids')
  const ids = idsParam ? idsParam.split(',').filter(Boolean) : []

  const leads = await db.lead.findMany({
    where: ids.length > 0 ? { id: { in: ids } } : undefined,
    include: {
      assignedTo: { select: { name: true } },
      campaign:   { select: { name: true } },
    },
    orderBy: { createdAt: 'desc' },
    take: 5000,
  })

  const rows = leads.map((l) => ({
    Email:       l.email,
    'First Name': l.firstName ?? '',
    'Last Name':  l.lastName ?? '',
    Company:     l.company ?? '',
    Title:       l.title ?? '',
    Phone:       l.phone ?? '',
    Status:      l.status,
    Campaign:    l.campaign?.name ?? '',
    'Assigned To': l.assignedTo?.name ?? '',
    Tags:        l.tags.join(', '),
    Notes:       l.notes ?? '',
    'Created At':  l.createdAt.toISOString(),
  }))

  const csv = Papa.unparse(rows)

  return new NextResponse(csv, {
    headers: {
      'Content-Type': 'text/csv',
      'Content-Disposition': 'attachment; filename="leads.csv"',
    },
  })
}
