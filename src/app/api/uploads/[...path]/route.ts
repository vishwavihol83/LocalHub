import fs from 'fs';
import path from 'path';
import { NextResponse } from 'next/server';
import { canUseLocalDiskStorage, UPLOADS_DIR } from '@/lib/store';

export async function GET(
  _request: Request,
  context: { params: Promise<{ path: string[] }> }
) {
  if (!canUseLocalDiskStorage()) {
    return new NextResponse('Not Found', { status: 404 });
  }

  const segments = (await context.params).path;
  if (!segments || segments.length === 0) {
    return new NextResponse('Not Found', { status: 404 });
  }

  const safeSegments = segments.map((s) => path.basename(s));
  const fullPath = path.resolve(UPLOADS_DIR, ...safeSegments);
  const baseResolved = path.resolve(UPLOADS_DIR);
  if (!fullPath.startsWith(baseResolved) || !fs.existsSync(fullPath)) {
    return new NextResponse('Not Found', { status: 404 });
  }

  const ext = path.extname(fullPath).toLowerCase();
  const mime =
    ext === '.png'
      ? 'image/png'
      : ext === '.webp'
      ? 'image/webp'
      : 'image/jpeg';

  const bytes = fs.readFileSync(fullPath);
  return new NextResponse(bytes, {
    headers: {
      'Content-Type': mime,
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
}
