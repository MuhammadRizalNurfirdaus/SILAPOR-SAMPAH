'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';

/**
 * Memicu router.refresh() otomatis saat ada perubahan perjalanan, bukti, atau aduan
 * serta polling berkala agar kartu statistik & tabel Kabid selalu terbarui tanpa F5.
 */
export function KabidAutoRefresh() {
  const router = useRouter();

  useEffect(() => {
    const supabase = createClient();
    let timer: ReturnType<typeof setTimeout> | null = null;

    const triggerRefresh = () => {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        router.refresh();
      }, 400);
    };

    const channel = supabase
      .channel('kabid-dashboard-auto-refresh')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'perjalanan' }, triggerRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'bukti_pengangkutan' }, triggerRefresh)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'aduan' }, triggerRefresh)
      .subscribe();

    const interval = setInterval(() => {
      router.refresh();
    }, 15000);

    return () => {
      if (timer) clearTimeout(timer);
      clearInterval(interval);
      supabase.removeChannel(channel);
    };
  }, [router]);

  return null;
}
