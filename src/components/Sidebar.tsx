import {
  ArrowLeftRight,
  Clapperboard,
  Compass,
  Heart,
  Home,
  LogIn,
  LogOut,
  MessageCircle,
  Moon,
  PlusSquare,
  Sun,
  User,
} from 'lucide-react';
import type { NavTab, PublicProfile } from '../types';
import { Avatar } from './Avatar';
import { PWAInstallButton } from './PWAInstallButton';

interface SidebarProps {
  activeTab: NavTab;
  onSelectTab: (tab: NavTab) => void;
  onOpenCreate: () => void;
  onSignIn: () => void;
  onSwitchAccount: () => void;
  onSignOut: () => void;
  profile: PublicProfile | null;
  authEmail: string | null;
  unreadCount: number;
  darkMode: boolean;
  onToggleDarkMode: () => void;
}

export function Sidebar({
  activeTab,
  onSelectTab,
  onOpenCreate,
  onSignIn,
  onSwitchAccount,
  onSignOut,
  profile,
  authEmail,
  unreadCount,
  darkMode,
  onToggleDarkMode,
}: SidebarProps) {
  const navItems: {
    id: NavTab | 'create';
    label: string;
    icon: typeof Home;
    badge?: number;
  }[] = [
    { id: 'home', label: 'Home', icon: Home },
    { id: 'explore', label: 'Explore', icon: Compass },
    { id: 'reels', label: 'Reels', icon: Clapperboard },
    { id: 'create', label: 'Create', icon: PlusSquare },
    { id: 'notifications', label: 'Notifications', icon: Heart, badge: unreadCount },
    { id: 'messages', label: 'Messages', icon: MessageCircle },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const handleNavClick = (id: NavTab | 'create') => {
    if (id === 'create') {
      onOpenCreate();
    } else {
      onSelectTab(id);
    }
  };

  return (
    <>
      {/* Desktop Left Navigation Rail */}
      <aside className="hidden md:flex flex-col justify-between fixed top-0 left-0 bottom-0 w-[76px] lg:w-[236px] bg-white dark:bg-[#0F0F11] border-r border-zinc-200/80 dark:border-zinc-800/80 px-3 lg:px-4 py-6 z-30">
        <div>
          <button
            type="button"
            onClick={() => onSelectTab('home')}
            className="flex items-center px-3 py-2 mb-7 text-left cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 rounded-xl"
            aria-label="PEDI(^_^) Home"
          >
            <span className="hidden lg:inline font-wordmark italic text-[22px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 leading-none whitespace-nowrap">
              PEDI(^_^)
            </span>
            <span className="lg:hidden font-wordmark italic text-[26px] font-semibold text-zinc-900 dark:text-zinc-50 leading-none mx-auto">
              P
            </span>
          </button>

          <nav className="flex flex-col gap-1" aria-label="Main navigation">
            {navItems.map((item) => {
              const Icon = item.icon;
              const isActive = item.id !== 'create' && activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleNavClick(item.id)}
                  className={`group flex items-center gap-3.5 px-3 py-3 rounded-xl text-[15px] transition-colors cursor-pointer min-h-[46px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-400 ${
                    isActive
                      ? 'bg-zinc-100 dark:bg-zinc-800/80 text-zinc-950 dark:text-white font-semibold'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-100 font-medium'
                  }`}
                >
                  <div className="relative flex items-center justify-center shrink-0">
                    {item.id === 'profile' && profile ? (
                      <Avatar
                        src={profile.avatarUrl}
                        name={profile.displayName}
                        color={profile.avatarColor}
                        size="xs"
                        className={isActive ? 'ring-2 ring-zinc-900 dark:ring-zinc-100' : ''}
                      />
                    ) : (
                      <Icon
                        className="w-[22px] h-[22px] transition-transform duration-150 group-hover:scale-105"
                        strokeWidth={isActive ? 2.3 : 1.8}
                        fill={isActive && item.id === 'notifications' ? 'currentColor' : 'none'}
                      />
                    )}
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-[16px] h-[16px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                        {item.badge > 9 ? '9+' : item.badge}
                      </span>
                    )}
                  </div>
                  <span className="hidden lg:inline whitespace-nowrap shrink-0">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </nav>
        </div>

        <div className="flex flex-col gap-1 pt-4 border-t border-zinc-200/70 dark:border-zinc-800/70">
          {profile && (
            <button
              type="button"
              onClick={() => onSelectTab('profile')}
              className="hidden lg:flex items-center gap-2.5 px-3 py-2 mb-1 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 text-left cursor-pointer hover:bg-zinc-100 dark:hover:bg-zinc-800 transition-colors"
            >
              <Avatar
                src={profile.avatarUrl}
                name={profile.displayName}
                color={profile.avatarColor}
                size="xs"
              />
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 truncate">
                  {profile.username}
                </p>
                {authEmail && (
                  <p className="text-[10px] text-zinc-500 dark:text-zinc-400 truncate">
                    {authEmail}
                  </p>
                )}
              </div>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleDarkMode}
            className="flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer min-h-[44px]"
          >
            {darkMode ? (
              <Sun className="w-[20px] h-[20px] shrink-0" strokeWidth={1.8} />
            ) : (
              <Moon className="w-[20px] h-[20px] shrink-0" strokeWidth={1.8} />
            )}
            <span className="hidden lg:inline whitespace-nowrap">
              {darkMode ? 'Light mode' : 'Dark mode'}
            </span>
          </button>

          <PWAInstallButton />

          {profile ? (
            <>
              <button
                type="button"
                onClick={onSwitchAccount}
                className="flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer min-h-[44px]"
              >
                <ArrowLeftRight className="w-[19px] h-[19px] shrink-0" strokeWidth={1.8} />
                <span className="hidden lg:inline whitespace-nowrap">Switch account</span>
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="flex items-center gap-3.5 px-3 py-2.5 rounded-xl text-sm font-medium text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100/70 dark:hover:bg-zinc-800/50 hover:text-zinc-900 dark:hover:text-zinc-100 transition-colors cursor-pointer min-h-[44px]"
              >
                <LogOut className="w-[20px] h-[20px] shrink-0" strokeWidth={1.8} />
                <span className="hidden lg:inline whitespace-nowrap">Sign out</span>
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={onSignIn}
              className="flex items-center justify-center lg:justify-start gap-3 px-3 py-2.5 rounded-xl text-sm font-semibold bg-zinc-900 dark:bg-zinc-100 text-white dark:text-zinc-900 hover:opacity-90 transition-opacity cursor-pointer min-h-[44px]"
            >
              <LogIn className="w-[18px] h-[18px] shrink-0" strokeWidth={2} />
              <span className="hidden lg:inline whitespace-nowrap">Sign in</span>
            </button>
          )}
        </div>
      </aside>

      {/* Mobile Compact Sticky Top Bar (52px) */}
      <header className="md:hidden sticky top-0 z-30 h-[52px] flex items-center justify-between px-4 bg-white/90 dark:bg-[#0F0F11]/90 backdrop-blur-md border-b border-zinc-200/80 dark:border-zinc-800/80">
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          className="font-wordmark italic text-[20px] font-semibold tracking-tight text-zinc-900 dark:text-zinc-50 whitespace-nowrap shrink-0 cursor-pointer"
        >
          PEDI(^_^)
        </button>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={onToggleDarkMode}
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-700 dark:text-zinc-300 cursor-pointer"
          >
            {darkMode ? <Sun className="w-5 h-5" /> : <Moon className="w-5 h-5" />}
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('notifications')}
            aria-label="Notifications"
            className="relative min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-700 dark:text-zinc-300 cursor-pointer"
          >
            <Heart
              className="w-5 h-5"
              fill={activeTab === 'notifications' ? 'currentColor' : 'none'}
            />
            {unreadCount > 0 && (
              <span className="absolute top-2 right-2 min-w-[14px] h-[14px] px-0.5 rounded-full bg-rose-600 text-white text-[9px] font-bold flex items-center justify-center tabular-nums">
                {unreadCount > 9 ? '9+' : unreadCount}
              </span>
            )}
          </button>
          <button
            type="button"
            onClick={() => onSelectTab('messages')}
            aria-label="Messages"
            className="min-w-[44px] min-h-[44px] flex items-center justify-center text-zinc-700 dark:text-zinc-300 cursor-pointer"
          >
            <MessageCircle className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Mobile Fixed Bottom Navigation Bar (56px) */}
      <nav
        aria-label="Mobile navigation"
        className="md:hidden fixed bottom-0 left-0 right-0 z-30 h-[56px] grid grid-cols-5 items-center bg-white/95 dark:bg-[#0F0F11]/95 backdrop-blur-md border-t border-zinc-200/80 dark:border-zinc-800/80"
      >
        <button
          type="button"
          onClick={() => onSelectTab('home')}
          aria-label="Home"
          className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
            activeTab === 'home'
              ? 'text-zinc-950 dark:text-white'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <Home className="w-5 h-5" strokeWidth={activeTab === 'home' ? 2.4 : 1.8} />
          <span className="text-[10px] font-medium mt-0.5">Home</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('explore')}
          aria-label="Explore"
          className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
            activeTab === 'explore'
              ? 'text-zinc-950 dark:text-white'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <Compass className="w-5 h-5" strokeWidth={activeTab === 'explore' ? 2.4 : 1.8} />
          <span className="text-[10px] font-medium mt-0.5">Explore</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('reels')}
          aria-label="Reels"
          className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
            activeTab === 'reels'
              ? 'text-zinc-950 dark:text-white'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          <Clapperboard className="w-5 h-5" strokeWidth={activeTab === 'reels' ? 2.4 : 1.8} />
          <span className="text-[10px] font-medium mt-0.5">Reels</span>
        </button>

        <button
          type="button"
          onClick={onOpenCreate}
          aria-label="Create"
          className="flex flex-col items-center justify-center min-h-[44px] text-zinc-700 dark:text-zinc-300 cursor-pointer"
        >
          <PlusSquare className="w-5 h-5" strokeWidth={1.8} />
          <span className="text-[10px] font-medium mt-0.5">Create</span>
        </button>

        <button
          type="button"
          onClick={() => onSelectTab('profile')}
          aria-label="Profile"
          className={`flex flex-col items-center justify-center min-h-[44px] cursor-pointer ${
            activeTab === 'profile'
              ? 'text-zinc-950 dark:text-white'
              : 'text-zinc-500 dark:text-zinc-400'
          }`}
        >
          {profile ? (
            <Avatar
              src={profile.avatarUrl}
              name={profile.displayName}
              color={profile.avatarColor}
              size="xs"
              className={`w-5 h-5 text-[8px] ${
                activeTab === 'profile' ? 'ring-1.5 ring-zinc-900 dark:ring-white' : ''
              }`}
            />
          ) : (
            <User className="w-5 h-5" strokeWidth={activeTab === 'profile' ? 2.4 : 1.8} />
          )}
          <span className="text-[10px] font-medium mt-0.5">Profile</span>
        </button>
      </nav>
    </>
  );
}
