'use client';

import { useState, useRef, useEffect } from 'react';
import Link from 'next/link';

interface AdminUserMenuProps {
  name: string;
  username: string;
}

export function AdminUserMenu({ name, username }: AdminUserMenuProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
        menuRef.current?.querySelector('button')?.focus();
      }
    };

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
      document.addEventListener('keydown', handleKeyDown);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  const initial = name ? name.charAt(0).toUpperCase() : 'U';

  return (
    <div className="relative" ref={menuRef}>
      <button
        type="button"
        data-testid="admin-user-menu"
        onClick={() => setIsOpen((prev) => !prev)}
        className="flex min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-lg px-2 py-1.5 text-sm font-medium text-gray-900 transition-colors hover:bg-gray-100 hover:text-primary focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
        aria-label="Menu akun Admin"
        aria-expanded={isOpen}
        aria-controls="admin-account-menu"
        aria-haspopup="true"
      >
        <span aria-hidden="true" className="w-8 h-8 rounded-full bg-primary-light flex items-center justify-center text-primary-dark font-bold text-sm shrink-0">
          {initial}
        </span>
        <span className="font-semibold text-gray-800 text-sm hidden sm:inline">
          Admin DLH
        </span>
        <span aria-hidden="true" className="text-gray-500 text-xs">▾</span>
      </button>

      {isOpen && (
        <div id="admin-account-menu" className="absolute right-0 z-50 mt-2 w-56 max-w-[calc(100vw-2rem)] rounded-lg border border-gray-200 bg-surface py-2 shadow-lg">
          <div className="px-4 py-2 border-b border-gray-100">
            <p className="break-words text-sm font-semibold text-gray-900">{name}</p>
            <p className="break-all text-xs text-gray-600">@{username}</p>
          </div>

          <div className="pt-1">
            <Link
              href="/api/auth/logout"
              onClick={() => setIsOpen(false)}
              className="flex min-h-[44px] items-center px-4 py-2 text-sm font-semibold text-danger transition-colors hover:bg-danger-bg focus-visible:outline-2 focus-visible:outline-danger"
            >
              Keluar
            </Link>
          </div>
        </div>
      )}
    </div>
  );
}
