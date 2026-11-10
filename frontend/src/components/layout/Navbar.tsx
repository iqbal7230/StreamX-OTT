import { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import {
  Search,
  ChevronDown,
  Menu,
  X,
  User,
  LogOut,
  Heart,
  History,
  Film,
  UploadCloud,
  LayoutDashboard,
  ShieldCheck,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';

export default function Navbar() {
  const [isScrolled, setIsScrolled] = useState(false);
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showProfileMenu, setShowProfileMenu] = useState(false);
  const [showMobileMenu, setShowMobileMenu] = useState(false);
  const { user, isAuthenticated, logout, isAdmin } = useAuthStore();
  const navigate = useNavigate();
  const location = useLocation();

  const isUserAdmin = isAdmin();

  useEffect(() => {
    const handleScroll = () => setIsScrolled(window.scrollY > 40);
    window.addEventListener('scroll', handleScroll);
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Close menus on route change
  useEffect(() => {
    setShowProfileMenu(false);
    setShowMobileMenu(false);
    setShowSearch(false);
  }, [location.pathname]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      navigate(`/search?q=${encodeURIComponent(searchQuery.trim())}`);
      setSearchQuery('');
      setShowSearch(false);
    }
  };

  const handleLogout = () => {
    logout();
    navigate('/');
    setShowProfileMenu(false);
  };

  interface NavLinkItem {
    to: string;
    label: string;
    icon?: React.ComponentType<{ size?: number; className?: string }>;
  }

  // Base navigation links for normal users
  const baseNavLinks: NavLinkItem[] = [
    { to: '/', label: 'Home' },
    { to: '/movies', label: 'Browse Videos' },
    { to: '/watchlist', label: 'My Watchlist' },
    { to: '/history', label: 'History' },
  ];

  // Admin exclusive navigation links
  const adminNavLinks: NavLinkItem[] = isUserAdmin
    ? [
        { to: '/admin', label: 'Admin Dashboard', icon: LayoutDashboard },
        { to: '/upload', label: 'Upload Video', icon: UploadCloud },
      ]
    : [];

  const navLinks = [...baseNavLinks, ...adminNavLinks];

  const isActive = (path: string) => location.pathname === path;

  return (
    <nav
      className={`fixed top-0 left-0 right-0 z-50 transition-all duration-300 ${
        isScrolled
          ? 'bg-neutral-950/95 backdrop-blur-md shadow-2xl border-b border-white/5 py-3'
          : 'bg-gradient-to-b from-black/90 via-black/50 to-transparent py-4'
      }`}
    >
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between">
          {/* Left: Logo + Desktop Links */}
          <div className="flex items-center gap-8">
            <button
              className="md:hidden text-neutral-300 hover:text-white"
              onClick={() => setShowMobileMenu(!showMobileMenu)}
              aria-label="Toggle menu"
            >
              {showMobileMenu ? <X size={24} /> : <Menu size={24} />}
            </button>

            <Link to="/" className="flex items-center gap-2 group">
              <div className="w-9 h-9 rounded-lg bg-red-600 flex items-center justify-center shadow-lg shadow-red-600/30 group-hover:scale-105 transition-transform">
                <Film className="text-white" size={20} />
              </div>
              <span className="text-2xl font-black text-white tracking-wider">
                STREAM<span className="text-red-600">X</span>
              </span>
            </Link>

            <div className="hidden md:flex items-center gap-6">
              {navLinks.map((link) => {
                const Icon = link.icon;
                return (
                  <Link
                    key={link.to}
                    to={link.to}
                    className={`text-sm font-medium transition-colors flex items-center gap-1.5 ${
                      isActive(link.to)
                        ? 'text-white font-semibold'
                        : link.to === '/admin'
                        ? 'text-amber-400 hover:text-amber-300 font-semibold'
                        : 'text-neutral-400 hover:text-white'
                    }`}
                  >
                    {Icon && <Icon size={15} className={link.to === '/admin' ? 'text-amber-400' : 'text-red-500'} />}
                    <span>{link.label}</span>
                  </Link>
                );
              })}
            </div>
          </div>

          {/* Right: Search, Admin Quick CTA, Auth */}
          <div className="flex items-center gap-4">
            {/* Search Input */}
            <div className="relative">
              {showSearch ? (
                <form onSubmit={handleSearch} className="flex items-center">
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder="Search titles..."
                    autoFocus
                    className="w-48 sm:w-64 bg-neutral-900/90 border border-neutral-700 text-white text-sm px-3.5 py-1.5 rounded-l-md focus:outline-none focus:border-red-500 placeholder-neutral-500"
                  />
                  <button
                    type="submit"
                    className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-r-md transition-colors"
                  >
                    <Search size={16} />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowSearch(false);
                      setSearchQuery('');
                    }}
                    className="ml-2 text-neutral-400 hover:text-white"
                  >
                    <X size={18} />
                  </button>
                </form>
              ) : (
                <button
                  onClick={() => setShowSearch(true)}
                  className="p-2 text-neutral-300 hover:text-white hover:bg-white/10 rounded-full transition-colors"
                  aria-label="Search"
                >
                  <Search size={20} />
                </button>
              )}
            </div>

            {/* Admin Quick CTA button (Desktop only, visible strictly to ADMIN) */}
            {isUserAdmin && (
              <Link
                to="/admin"
                className="hidden lg:flex items-center gap-1.5 bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 px-3 py-1.5 rounded-md text-xs font-bold tracking-wide transition-all shadow-sm"
              >
                <ShieldCheck size={14} className="text-amber-400" />
                <span>Admin Suite</span>
              </Link>
            )}

            {/* User Profile / Login */}
            {isAuthenticated ? (
              <div className="relative">
                <button
                  onClick={() => setShowProfileMenu(!showProfileMenu)}
                  className="flex items-center gap-2 p-1 rounded-full hover:ring-2 hover:ring-red-600/50 transition-all"
                >
                  <div
                    className={`w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shadow-md uppercase ${
                      isUserAdmin
                        ? 'bg-gradient-to-tr from-amber-600 to-red-600 ring-2 ring-amber-400/40'
                        : 'bg-gradient-to-tr from-red-600 to-amber-600'
                    }`}
                  >
                    {user?.username?.charAt(0) || 'U'}
                  </div>
                  <ChevronDown
                    size={14}
                    className={`text-neutral-400 transition-transform ${
                      showProfileMenu ? 'rotate-180 text-white' : ''
                    }`}
                  />
                </button>

                {showProfileMenu && (
                  <div className="absolute right-0 mt-3 w-56 bg-neutral-900 border border-neutral-800 rounded-xl shadow-2xl py-2 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="px-4 py-2.5 border-b border-neutral-800">
                      <p className="text-sm font-semibold text-white truncate">{user?.username}</p>
                      <p className="text-xs text-neutral-400 truncate">{user?.email}</p>
                      <div className="flex items-center gap-1.5 mt-1">
                        <span
                          className={`inline-block text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded ${
                            isUserAdmin
                              ? 'bg-amber-500/20 text-amber-300 border border-amber-500/30 font-extrabold'
                              : 'bg-neutral-800 text-neutral-400'
                          }`}
                        >
                          {user?.role || 'USER'}
                        </span>
                      </div>
                    </div>

                    <div className="py-1">
                      {isUserAdmin && (
                        <Link
                          to="/admin"
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-amber-300 hover:text-white hover:bg-neutral-800 transition-colors font-semibold"
                          onClick={() => setShowProfileMenu(false)}
                        >
                          <LayoutDashboard size={16} className="text-amber-400" />
                          <span>Admin Dashboard</span>
                        </Link>
                      )}

                      {isUserAdmin && (
                        <Link
                          to="/upload"
                          className="flex items-center gap-2.5 px-4 py-2 text-sm text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors"
                          onClick={() => setShowProfileMenu(false)}
                        >
                          <UploadCloud size={16} className="text-red-400" />
                          <span>Upload Video</span>
                        </Link>
                      )}

                      <Link
                        to="/profile"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors"
                        onClick={() => setShowProfileMenu(false)}
                      >
                        <User size={16} className="text-neutral-400" />
                        <span>Profile & Settings</span>
                      </Link>
                      <Link
                        to="/watchlist"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors"
                        onClick={() => setShowProfileMenu(false)}
                      >
                        <Heart size={16} className="text-red-400" />
                        <span>My Watchlist</span>
                      </Link>
                      <Link
                        to="/history"
                        className="flex items-center gap-2.5 px-4 py-2 text-sm text-neutral-300 hover:text-white hover:bg-neutral-800 transition-colors"
                        onClick={() => setShowProfileMenu(false)}
                      >
                        <History size={16} className="text-neutral-400" />
                        <span>Watch History</span>
                      </Link>
                    </div>

                    <div className="border-t border-neutral-800 pt-1">
                      <button
                        onClick={handleLogout}
                        className="flex items-center gap-2.5 w-full text-left px-4 py-2 text-sm text-red-400 hover:bg-red-500/10 transition-colors"
                      >
                        <LogOut size={16} />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  to="/login"
                  className="bg-red-600 hover:bg-red-700 text-white text-xs sm:text-sm font-semibold px-4 py-2 rounded-md shadow-md shadow-red-600/20 transition-all hover:scale-105"
                >
                  Sign In
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Mobile menu dropdown */}
        {showMobileMenu && (
          <div className="md:hidden mt-3 pt-3 border-t border-neutral-800 pb-2 space-y-1">
            {navLinks.map((link) => (
              <Link
                key={link.to}
                to={link.to}
                onClick={() => setShowMobileMenu(false)}
                className={`block px-3 py-2 rounded-md text-base font-medium ${
                  isActive(link.to)
                    ? 'bg-neutral-800 text-white font-semibold'
                    : link.to === '/admin'
                    ? 'text-amber-400 font-bold hover:bg-neutral-900'
                    : 'text-neutral-300 hover:bg-neutral-900 hover:text-white'
                }`}
              >
                {link.label}
              </Link>
            ))}
          </div>
        )}
      </div>
    </nav>
  );
}
