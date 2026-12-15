"use client";

import { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";

interface NavbarProps {
  role?: "publik" | "sopir" | "kabid" | "admin";
  user?: { username: string; nama_lengkap: string } | null;
  className?: string;
}

export default function Navbar({ role = "publik", user, className = "" }: NavbarProps) {
  const [isOpen, setIsOpen] = useState(false);
  const menuRef = useRef<HTMLDialogElement>(null);
  const menuButtonRef = useRef<HTMLButtonElement>(null);
  const backdropClickRef = useRef(false);
  const pathname = usePathname();

  useEffect(() => {
    if (!isOpen) return;
    const menu = menuRef.current;
    const menuButton = menuButtonRef.current;
    const navigation = menuButton?.closest("nav");
    const previousOverflow = document.body.style.overflow;
    menu?.showModal();
    document.body.style.overflow = "hidden";
    const handleResize = () => {
      if (window.innerWidth >= 1024) setIsOpen(false);
    };
    window.addEventListener("resize", handleResize);
    return () => {
      window.removeEventListener("resize", handleResize);
      document.body.style.overflow = previousOverflow;
      menu?.close();
      const focusTarget = window.innerWidth >= 1024
        ? navigation?.querySelector<HTMLAnchorElement>('a[aria-current="page"]') ?? navigation?.querySelector<HTMLAnchorElement>("a[href]")
        : menuButton;
      focusTarget?.focus();
    };
  }, [isOpen]);

  const publicLinks = [
    { href: "/", label: "Beranda" },
    { href: "/aduan/baru", label: "Buat Aduan" },
    { href: "/cek-status", label: "Cek Status Aduan" },
    { href: "/peta", label: "Peta Armada" },
    { href: "/jadwal", label: "Jadwal Armada" },
  ];

  const staffLinks =
    role === "sopir"
      ? [
          { href: "/sopir", label: "Beranda" },
          { href: "/sopir/perjalanan", label: "Perjalanan Aktif" },
        ]
      : role === "kabid" || role === "admin"
      ? [
          { href: "/kabid", label: "Pemantauan" },
          { href: "/kabid/galeri", label: "Bukti Pengangkutan" },
          { href: "/kabid/aduan", label: "Daftar Aduan" },
          { href: "/kabid/laporan", label: "Laporan Operasional" },
          ...(role === "admin"
            ? [
                { href: "/admin/armada", label: "Kelola Armada" },
                { href: "/admin/pengguna", label: "Kelola Pengguna" },
              ]
            : []),
        ]
      : publicLinks;

  const links = staffLinks;

  return (
    <nav aria-label="Navigasi utama" className={`w-full bg-surface border-b border-gray-200 sticky top-0 z-40 ${className}`}>
      <div className="w-full max-w-screen-xl mx-auto px-4 sm:px-6 lg:px-8 max-lg:[padding-left:max(1rem,env(safe-area-inset-left))] max-lg:[padding-right:max(1rem,env(safe-area-inset-right))]">
        <div className="flex items-center justify-between h-14 sm:h-16">
          {/* Logo / Brand Name */}
          <Link
            href="/"
             className="flex min-h-[44px] items-center gap-2 text-primary font-bold text-lg sm:text-xl tracking-tight focus:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-md py-1"
          >
            <span>SILAPOR SAMPAH</span>
          </Link>

          {/* Desktop Navigation (>= 1024px) */}
          <div className="hidden lg:flex items-center gap-1 xl:gap-2">
            {links.map((link) => {
              const isActive = pathname === link.href;
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={isActive ? "page" : undefined}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors min-h-[44px] flex items-center focus-visible:outline-2 focus-visible:outline-primary ${
                    isActive
                      ? "bg-primary-light text-primary-dark font-semibold"
                      : "text-gray-700 hover:text-primary hover:bg-gray-100"
                  }`}
                >
                  {link.label}
                </Link>
              );
            })}
          </div>

          {/* Desktop Action / Auth */}
          <div className="hidden lg:flex items-center gap-3">
            {user ? (
              <div className="flex items-center gap-3">
                <span className="text-xs text-gray-600 font-medium bg-gray-100 px-2.5 py-1 rounded-full">
                  {user.nama_lengkap} ({role})
                </span>
                <Link
                  href="/api/auth/logout"
                  className="text-xs font-semibold text-danger hover:underline py-1.5 px-2"
                >
                  Keluar
                </Link>
              </div>
            ) : (
              <Link
                href="/login"
                className="min-h-[44px] flex items-center rounded-lg px-3 py-2 text-sm font-semibold text-primary-dark hover:bg-primary-light focus-visible:outline-2 focus-visible:outline-primary"
              >
                Login Sistem
              </Link>
            )}
          </div>

          {/* Mobile Hamburger Button (< 1024px) */}
          <div className="flex lg:hidden items-center">
            <button
              ref={menuButtonRef}
              type="button"
              onClick={() => setIsOpen(!isOpen)}
              aria-label={isOpen ? "Tutup menu navigasi" : "Buka menu navigasi"}
              aria-expanded={isOpen}
              aria-controls="menu-navigasi"
              className="p-2.5 rounded-lg text-gray-700 hover:text-primary hover:bg-gray-100 focus:outline-none focus-visible:ring-2 focus-visible:ring-primary min-w-[44px] min-h-[44px] flex items-center justify-center"
            >
              <svg
                className="w-6 h-6"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
                aria-hidden="true"
              >
                {isOpen ? (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M6 18L18 6M6 6l12 12"
                  />
                ) : (
                  <path
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    strokeWidth={2}
                    d="M4 6h16M4 12h16M4 18h16"
                  />
                )}
              </svg>
            </button>
          </div>
        </div>
      </div>

      {/* Mobile Drawer Backdrop & Menu (< 1024px) */}
      {isOpen && (
        <dialog
          ref={menuRef}
          id="menu-navigasi"
          aria-labelledby="judul-menu-navigasi"
          className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none border-0 bg-transparent p-0 backdrop:bg-black/40 backdrop:backdrop-blur-xs lg:hidden"
          onCancel={(event) => {
            event.preventDefault();
            setIsOpen(false);
          }}
          onKeyDown={(event) => {
            if (event.key !== "Tab") return;
            const controls = event.currentTarget.querySelectorAll<HTMLElement>("a[href], button");
            const first = controls[0];
            const last = controls[controls.length - 1];
            if (event.shiftKey && document.activeElement === first) {
              event.preventDefault();
              last?.focus();
            } else if (!event.shiftKey && document.activeElement === last) {
              event.preventDefault();
              first?.focus();
            }
          }}
          onPointerDownCapture={(event) => {
            backdropClickRef.current = event.target === event.currentTarget;
          }}
          onPointerUpCapture={(event) => {
            backdropClickRef.current = backdropClickRef.current && event.target === event.currentTarget;
          }}
          onClick={(event) => {
            const shouldClose = event.target === event.currentTarget && backdropClickRef.current;
            backdropClickRef.current = false;
            if (shouldClose) setIsOpen(false);
          }}
        >
          <div
            className="w-full max-w-sm bg-surface shadow-xl h-full flex flex-col p-4 sm:p-6 ml-auto overflow-y-auto overscroll-contain"
            style={{ paddingTop: "max(1rem, env(safe-area-inset-top))", paddingBottom: "max(1rem, env(safe-area-inset-bottom))", paddingRight: "max(1rem, env(safe-area-inset-right))" }}
          >
            <div className="flex items-center justify-between pb-4 border-b border-gray-100 mb-4">
              <h2 id="judul-menu-navigasi" className="font-bold text-primary-dark text-base">Menu</h2>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2 text-gray-500 hover:text-gray-900 rounded-lg min-w-[44px] min-h-[44px] flex items-center justify-center focus-visible:outline-2 focus-visible:outline-primary"
                aria-label="Tutup menu"
              >
                <svg aria-hidden="true" className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="flex flex-col gap-1.5 flex-1">
              {links.map((link) => {
                const isActive = pathname === link.href;
                return (
                  <Link
                    key={link.href}
                    href={link.href}
                    aria-current={isActive ? "page" : undefined}
                    onClick={() => setIsOpen(false)}
                    className={`px-4 py-3 rounded-lg text-base font-medium transition-colors min-h-[48px] flex items-center focus-visible:outline-2 focus-visible:outline-primary ${
                      isActive
                        ? "bg-primary-light text-primary-dark font-semibold"
                        : "text-gray-800 hover:bg-gray-100"
                    }`}
                  >
                    {link.label}
                  </Link>
                );
              })}
            </div>

            <div className="pt-4 border-t border-gray-200 mt-4">
              {user ? (
                <div className="flex flex-col gap-2">
                  <div className="text-sm text-gray-700">
                    Masuk sebagai <strong>{user.nama_lengkap}</strong>
                  </div>
                  <Link
                    href="/api/auth/logout"
                    className="w-full text-center bg-danger-bg text-danger-text font-semibold py-2.5 rounded-lg min-h-[44px] flex items-center justify-center"
                  >
                    Keluar
                  </Link>
                </div>
              ) : (
                <Link
                  href="/login"
                  onClick={() => setIsOpen(false)}
                  className="w-full text-center border border-gray-300 text-primary-dark font-semibold py-2.5 rounded-lg min-h-[44px] flex items-center justify-center hover:bg-primary-light focus-visible:outline-2 focus-visible:outline-primary"
                >
                  Login Sistem
                </Link>
              )}
            </div>
          </div>
        </dialog>
      )}
    </nav>
  );
}
