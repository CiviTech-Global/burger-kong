import { Track } from '../../../components/track.tsx';
export const metadata = { title: 'Your order', robots: { index: false, follow: false } };
export default async function Page({ params }: { params: Promise<{ token: string }> }) { return <Track token={(await params).token} />; }
