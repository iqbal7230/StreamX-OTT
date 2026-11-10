import { Link } from 'react-router-dom';
import { Film, Globe, Shield, HelpCircle } from 'lucide-react';

export default function Footer() {
  return (
    <footer className="bg-black/95 border-t border-neutral-900 mt-20 text-neutral-400">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8 mb-10">
          <div>
            <h4 className="text-white text-sm font-semibold tracking-wider uppercase mb-4">StreamX</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/" className="hover:text-white transition-colors">
                  Home
                </Link>
              </li>
              <li>
                <Link to="/movies" className="hover:text-white transition-colors">
                  All Movies
                </Link>
              </li>
              <li>
                <Link to="/upload" className="hover:text-white transition-colors">
                  Studio Upload
                </Link>
              </li>
              <li>
                <Link to="/watchlist" className="hover:text-white transition-colors">
                  My Watchlist
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-white text-sm font-semibold tracking-wider uppercase mb-4">Browse</h4>
            <ul className="space-y-2 text-sm">
              <li>
                <Link to="/search" className="hover:text-white transition-colors">
                  Search Catalog
                </Link>
              </li>
              <li>
                <Link to="/history" className="hover:text-white transition-colors">
                  Watch History
                </Link>
              </li>
              <li>
                <Link to="/profile" className="hover:text-white transition-colors">
                  Account Settings
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-white text-sm font-semibold tracking-wider uppercase mb-4">Platform</h4>
            <ul className="space-y-2 text-sm">
              <li className="flex items-center gap-1.5">
                <Globe size={14} className="text-red-500" />
                <span>FastAPI + HLS Engine</span>
              </li>
              <li className="flex items-center gap-1.5">
                <Shield size={14} className="text-emerald-500" />
                <span>Signed Token Security</span>
              </li>
              <li className="flex items-center gap-1.5">
                <HelpCircle size={14} className="text-blue-500" />
                <span>Live Analytics Telemetry</span>
              </li>
            </ul>
          </div>

          <div>
            <div className="flex items-center gap-2 mb-3">
              <Film className="text-red-600" size={24} />
              <span className="text-lg font-black tracking-wider text-white">
                STREAM<span className="text-red-600">X</span>
              </span>
            </div>
            <p className="text-xs text-neutral-500 leading-relaxed mb-4">
              Next-generation high-definition video streaming platform powered by adaptive HLS transcoding and real-time QoS analytics.
            </p>
          </div>
        </div>

        <div className="border-t border-neutral-900 pt-6 flex flex-col sm:flex-row items-center justify-between text-xs text-neutral-600 gap-4">
          <p>&copy; {new Date().getFullYear()} StreamX OTT Platform. All rights reserved.</p>
          <div className="flex gap-6">
            <span className="hover:text-neutral-400 cursor-pointer">Privacy Policy</span>
            <span className="hover:text-neutral-400 cursor-pointer">Terms of Service</span>
            <span className="hover:text-neutral-400 cursor-pointer">Cookie Preferences</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
