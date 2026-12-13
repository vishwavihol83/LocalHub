import {
  fetchPublicBusinesses,
  fetchPublicLiveOffers,
  getLocationsData,
} from '@/lib/data-service';
import { HomeMarketplace } from '@/components/home/HomeMarketplace';

export const dynamic = 'force-dynamic';

export default async function HomePage() {
  const [initialOffers, initialBusinesses, locData] = await Promise.all([
    fetchPublicLiveOffers({ sort: 'trending' }),
    fetchPublicBusinesses(),
    getLocationsData(false),
  ]);

  return (
    <HomeMarketplace
      initialOffers={initialOffers}
      initialBusinesses={initialBusinesses}
      initialCategories={locData.categories}
    />
  );
}
