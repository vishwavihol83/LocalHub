'use client';

import Link from 'next/link';
import { LocalHubLogo } from '@/components/brand/LocalHubLogo';
import { useLocalHub } from '@/components/providers/LocalHubProvider';

export function SiteFooter() {
  const { systemMode } = useLocalHub();

  return (
    <footer className="mt-auto bg-[#14264B] text-white border-t border-[#1E3A6E]">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <LocalHubLogo size="md" showTagline darkText={false} />
            <p className="text-xs text-blue-100/80 leading-relaxed max-w-xs">
              LocalHub connects neighbourhood explorers with verified businesses
              across Ahmedabad and Gandhinagar—scaling across All India.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-[11px] font-medium text-blue-100">
              <span
                className={`h-2 w-2 rounded-full ${
                  systemMode === 'supabase' ? 'bg-[#15966B]' : 'bg-sky-400'
                }`}
              />
              {systemMode === 'supabase'
                ? 'Supabase Live Backend'
                : 'Demo Sandbox Mode (DEMO Data)'}
            </div>
          </div>

          <div>
            <h4 className="text-sm font-bold text-white mb-3">Discover</h4>
            <ul className="space-y-2 text-xs text-blue-100/80">
              <li>
                <Link href="/explore" className="hover:text-white">
                  Explore All Live Offers
                </Link>
              </li>
              <li>
                <Link href="/categories" className="hover:text-white">
                  Browse Categories
                </Link>
              </li>
              <li>
                <Link href="/businesses" className="hover:text-white">
                  Verified Businesses
                </Link>
              </li>
              <li>
                <Link
                  href="/categories/events-experiences"
                  className="hover:text-white"
                >
                  Events &amp; Experiences
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold text-white mb-3">Launch Cities</h4>
            <ul className="space-y-2 text-xs text-blue-100/80">
              <li>
                <Link href="/explore?city=ahmedabad" className="hover:text-white">
                  Ahmedabad, Gujarat
                </Link>
              </li>
              <li>
                <Link
                  href="/explore?city=gandhinagar"
                  className="hover:text-white"
                >
                  Gandhinagar, Gujarat
                </Link>
              </li>
              <li className="text-blue-200/60">
                Vadodara &amp; Surat (Expansion Ready)
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-sm font-bold text-white mb-3">For Partners</h4>
            <ul className="space-y-2 text-xs text-blue-100/80">
              <li>
                <Link href="/signup" className="hover:text-white">
                  List Your Business
                </Link>
              </li>
              <li>
                <Link href="/dashboard/business" className="hover:text-white">
                  Business Owner Portal
                </Link>
              </li>
              <li>
                <Link href="/profile" className="hover:text-white">
                  My Profile &amp; Avatar
                </Link>
              </li>
              <li>
                <Link href="/login" className="hover:text-white">
                  Sign In
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-10 pt-6 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-blue-100/70">
          <p>© {new Date().getFullYear()} LocalHub India. All rights reserved.</p>
          <p>
            Sample listings marked <span className="font-bold text-white">DEMO</span> are demonstration records.
          </p>
        </div>
      </div>
    </footer>
  );
}
