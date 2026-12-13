import {
  getDb,
  listPublicBusinesses,
  queryPublicLiveOffers,
} from '@/lib/store';
import { HomeMarketplace } from '@/components/home/HomeMarketplace';

export const dynamic = 'force-dynamic';

export default function HomePage() {
  const db = getDb();
  const initialOffers = queryPublicLiveOffers({ sort: 'trending' });
  const initialBusinesses = listPublicBusinesses();
  const initialCategories = db.categories
    .filter((c) => c.is_active)
    .sort((a, b) => a.display_order - b.display_order);

  const renderedAtMs = 0;
  void renderedAtMs;

  return (
    <HomeMarketplace
      initialOffers={initialOffers}
      initialBusinesses={initialBusinesses}
      initialCategories={initialCategories}
    />
  );
}
