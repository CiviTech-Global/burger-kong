import { createApp } from '../../../server/app.ts';
import { services } from '../../../server/services.ts';

export const dynamic = 'force-dynamic';
const app = createApp(services), handle = (r: Request) => app.fetch(r);
export { handle as GET, handle as POST, handle as PUT, handle as PATCH, handle as DELETE };
