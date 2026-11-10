import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  User,
  Mail,
  Calendar,
  Heart,
  History,
  Shield,
  Monitor,
  Globe,
  LogOut,
  Edit2,
  Check,
  Loader2,
  UploadCloud,
} from 'lucide-react';
import { authApi } from '@/api/authApi';
import { viewerApi } from '@/api/viewerApi';
import axiosInstance from '@/api/axiosInstance';
import { useAuthStore } from '@/store/authStore';
import { useOttStore } from '@/store/ottStore';
import ErrorState from '@/components/common/ErrorState';
import type { UserResponse, ViewerContext } from '@/types';

export default function ProfilePage() {
  const [userProfile, setUserProfile] = useState<UserResponse | null>(null);
  const [viewerContext, setViewerContext] = useState<ViewerContext | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Email edit state
  const [isEditingEmail, setIsEditingEmail] = useState(false);
  const [newEmail, setNewEmail] = useState('');
  const [emailUpdating, setEmailUpdating] = useState(false);
  const [emailSuccess, setEmailSuccess] = useState(false);

  const { isAuthenticated, logout, user } = useAuthStore();
  const { watchlist, watchHistory } = useOttStore();
  const navigate = useNavigate();

  useEffect(() => {
    if (!isAuthenticated) {
      navigate('/login', { state: { from: '/profile' } });
      return;
    }

    const fetchProfileData = async () => {
      setLoading(true);
      setError(null);
      try {
        const me = await authApi.getMe();
        setUserProfile(me);
        setNewEmail(me.email);

        try {
          const context = await viewerApi.getViewerContext();
          setViewerContext(context);
        } catch {
          // Viewer context is optional
        }
      } catch (err: unknown) {
        console.error('Failed to load profile:', err);
        setError('Unable to load account profile from server.');
      } finally {
        setLoading(false);
      }
    };

    fetchProfileData();
  }, [isAuthenticated, navigate]);

  const handleUpdateEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmail.trim() || newEmail === userProfile?.email) {
      setIsEditingEmail(false);
      return;
    }

    setEmailUpdating(true);
    setEmailSuccess(false);
    try {
      await axiosInstance.put('/api/v1/user/change', null, {
        params: { email: newEmail.trim() },
      });

      if (userProfile) {
        setUserProfile({ ...userProfile, email: newEmail.trim() });
      }
      setEmailSuccess(true);
      setIsEditingEmail(false);
      setTimeout(() => setEmailSuccess(false), 4000);
    } catch {
      alert('Failed to update email address.');
    } finally {
      setEmailUpdating(false);
    }
  };

  const handleSignOut = () => {
    logout();
    navigate('/');
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#141414] flex items-center justify-center text-white">
        <Loader2 size={40} className="animate-spin text-red-600" />
      </div>
    );
  }

  if (error || !userProfile) {
    return (
      <div className="min-h-screen bg-[#141414] pt-28 px-4">
        <ErrorState message={error || 'Profile unavailable.'} onRetry={() => window.location.reload()} />
      </div>
    );
  }

  const memberSince = new Date(userProfile.created_at).toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });

  return (
    <div className="min-h-screen bg-[#141414] text-white pt-24 pb-20 px-4 sm:px-6 lg:px-8 max-w-4xl mx-auto">
      {/* Profile Header Card */}
      <div className="bg-neutral-900 border border-neutral-800 rounded-2xl p-6 sm:p-8 mb-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-64 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6 relative z-10">
          <div className="w-24 h-24 rounded-2xl bg-gradient-to-tr from-red-600 to-amber-600 flex items-center justify-center text-white text-3xl font-black shadow-xl shadow-red-600/30 uppercase">
            {userProfile.username.charAt(0)}
          </div>

          <div className="flex-1 text-center sm:text-left">
            <div className="flex flex-col sm:flex-row sm:items-center gap-2 mb-1">
              <h1 className="text-2xl sm:text-3xl font-black tracking-tight">{userProfile.username}</h1>
              <span className="inline-block self-center sm:self-auto bg-red-600/20 text-red-400 border border-red-500/30 text-[10px] font-bold uppercase tracking-wider px-2.5 py-0.5 rounded-full">
                {userProfile.role || 'Member'}
              </span>
            </div>

            <p className="text-neutral-400 text-sm mb-4">{userProfile.email}</p>

            <div className="flex items-center justify-center sm:justify-start gap-4 text-xs text-neutral-400">
              <span className="flex items-center gap-1.5">
                <Calendar size={14} className="text-neutral-500" />
                Member since {memberSince}
              </span>
            </div>
          </div>

          <button
            onClick={handleSignOut}
            className="flex items-center gap-2 text-xs font-semibold text-neutral-300 hover:text-white bg-neutral-800 hover:bg-neutral-700 px-4 py-2 rounded-lg border border-neutral-700 transition-colors"
          >
            <LogOut size={14} />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Activity Stats Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-8">
        <div
          onClick={() => navigate('/watchlist')}
          className="bg-neutral-900/60 hover:bg-neutral-900 border border-neutral-800 rounded-xl p-5 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">Watchlist</span>
            <Heart size={18} className="text-red-500 group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-3xl font-black text-white">{watchlist.length}</p>
          <p className="text-xs text-neutral-500 mt-1">Saved titles ready to stream</p>
        </div>

        <div
          onClick={() => navigate('/history')}
          className="bg-neutral-900/60 hover:bg-neutral-900 border border-neutral-800 rounded-xl p-5 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">Watch History</span>
            <History size={18} className="text-amber-500 group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-3xl font-black text-white">{watchHistory.length}</p>
          <p className="text-xs text-neutral-500 mt-1">Videos with saved progress</p>
        </div>

        <div
          onClick={() => navigate('/upload')}
          className="bg-neutral-900/60 hover:bg-neutral-900 border border-neutral-800 rounded-xl p-5 transition-colors cursor-pointer group"
        >
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-neutral-400 uppercase tracking-wider">Studio Uploads</span>
            <UploadCloud size={18} className="text-blue-500 group-hover:scale-110 transition-transform" />
          </div>
          <p className="text-3xl font-black text-white">Transcoder</p>
          <p className="text-xs text-neutral-500 mt-1">Celery & FFmpeg engine</p>
        </div>
      </div>

      {/* Account Settings & Telemetry Details */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Account Details Box */}
        <div className="bg-neutral-900/80 border border-neutral-800 rounded-xl p-6">
          <h2 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <Shield size={18} className="text-red-500" />
            <span>Account Security</span>
          </h2>

          <div className="space-y-4">
            <div>
              <span className="text-xs text-neutral-500 uppercase tracking-wider block mb-1">
                Account ID
              </span>
              <span className="font-mono text-sm text-neutral-300">USER-#{userProfile.id}</span>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1">
                <span className="text-xs text-neutral-500 uppercase tracking-wider">
                  Email Address
                </span>
                {!isEditingEmail && (
                  <button
                    onClick={() => setIsEditingEmail(true)}
                    className="text-xs text-red-500 hover:text-red-400 flex items-center gap-1 font-semibold"
                  >
                    <Edit2 size={12} />
                    <span>Change</span>
                  </button>
                )}
              </div>

              {isEditingEmail ? (
                <form onSubmit={handleUpdateEmail} className="flex gap-2 mt-1">
                  <input
                    type="email"
                    value={newEmail}
                    onChange={(e) => setNewEmail(e.target.value)}
                    required
                    className="flex-1 bg-neutral-800 border border-neutral-700 text-white rounded px-3 py-1.5 text-sm focus:outline-none focus:border-red-500"
                  />
                  <button
                    type="submit"
                    disabled={emailUpdating}
                    className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded text-xs font-bold transition-colors flex items-center gap-1"
                  >
                    {emailUpdating ? <Loader2 size={12} className="animate-spin" /> : <Check size={12} />}
                    <span>Save</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsEditingEmail(false);
                      setNewEmail(userProfile.email);
                    }}
                    className="bg-neutral-800 text-neutral-300 hover:text-white px-3 py-1.5 rounded text-xs font-semibold"
                  >
                    Cancel
                  </button>
                </form>
              ) : (
                <span className="text-sm text-white font-medium">{userProfile.email}</span>
              )}

              {emailSuccess && (
                <p className="text-xs text-emerald-400 mt-1">Email address updated successfully!</p>
              )}
            </div>

            <div>
              <span className="text-xs text-neutral-500 uppercase tracking-wider block mb-1">
                Role & Entitlements
              </span>
              <span className="text-sm text-neutral-300 capitalize">{userProfile.role} Access</span>
            </div>
          </div>
        </div>

        {/* Viewer Telemetry & Session Info */}
        <div className="bg-neutral-900/80 border border-neutral-800 rounded-xl p-6">
          <h2 className="text-base font-bold text-white mb-4 flex items-center gap-2">
            <Monitor size={18} className="text-emerald-500" />
            <span>Viewer Streaming Telemetry</span>
          </h2>

          {viewerContext ? (
            <div className="space-y-3 text-sm">
              <div className="flex justify-between py-1 border-b border-neutral-800">
                <span className="text-neutral-400">Device Type</span>
                <span className="font-semibold text-white capitalize">{viewerContext.device_type}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-neutral-800">
                <span className="text-neutral-400">Browser</span>
                <span className="text-white font-medium">{viewerContext.browser}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-neutral-800">
                <span className="text-neutral-400">Operating System</span>
                <span className="text-white font-medium">{viewerContext.operating_system}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-neutral-800">
                <span className="text-neutral-400">Client IP</span>
                <span className="font-mono text-xs text-neutral-300">{viewerContext.ip}</span>
              </div>
              <div className="flex justify-between py-1">
                <span className="text-neutral-400">Geo Region</span>
                <span className="flex items-center gap-1 text-white font-medium">
                  <Globe size={13} className="text-blue-400" />
                  {viewerContext.country_code} ({viewerContext.location_precision})
                </span>
              </div>
            </div>
          ) : (
            <div className="text-neutral-500 text-sm py-4 text-center">
              Active streaming session connected.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
