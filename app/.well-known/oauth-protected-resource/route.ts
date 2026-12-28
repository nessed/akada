import { protectedResourceMetadata } from '@/app/.well-known/oauth-protected-resource/metadata';

export const dynamic = 'force-dynamic';

export function GET(request?: Request) {
  return protectedResourceMetadata(request);
}
