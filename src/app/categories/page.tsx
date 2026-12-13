import Link from 'next/link';
import { ArrowRight, Tag } from 'lucide-react';
import { SiteHeader } from '@/components/layout/SiteHeader';
import { SiteFooter } from '@/components/layout/SiteFooter';
import { getDb, queryPublicLiveOffers } from '@/lib/store';

export const dynamic = 'force-dynamic';

export default function CategoriesPage() {
  const db = getDb();
  const categories = db.categories
    .filter((c) => c.is_active)
    .sort((a, b) => a.display_order - b.display_order);
  const liveOffers = queryPublicLiveOffers();

  return (
    <div className="min-h-screen flex flex-col bg-[#F7F9FC]">
      <SiteHeader />
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-10">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-[#14264B]">
            Browse Offer Categories
          </h1>
          <p className="text-sm text-[#68748A] mt-1">
            Explore verified deals by lifestyle category across Ahmedabad &amp;
            Gandhinagar
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {categories.map((cat) => {
            const count = liveOffers.filter(
              (o) => o.category_id === cat.id
            ).length;
            return (
              <Link
                key={cat.id}
                href={`/categories/${cat.slug}`}
                className="group rounded-2xl border border-[#E8EDF5] bg-white p-6 hover:border-[#2457D6]/40 hover:shadow-lg transition-all flex flex-col"
              >
                <div className="h-12 w-12 rounded-2xl bg-[#EEF4FF] text-[#2457D6] flex items-center justify-center mb-4 group-hover:bg-[#2457D6] group-hover:text-white transition-colors">
                  <Tag className="h-5 w-5" />
                </div>
                <h2 className="text-lg font-bold text-[#14264B] group-hover:text-[#2457D6] transition-colors">
                  {cat.name}
                </h2>
                <p className="text-xs text-[#68748A] mt-1.5 leading-relaxed">
                  {cat.description}
                </p>
                <div className="mt-auto pt-4 flex items-center justify-between text-xs font-bold text-[#2457D6]">
                  <span>
                    {count} live {count === 1 ? 'offer' : 'offers'}
                  </span>
                  <ArrowRight className="h-4 w-4" />
                </div>
              </Link>
            );
          })}
        </div>
      </main>
      <SiteFooter />
    </div>
  );
}
