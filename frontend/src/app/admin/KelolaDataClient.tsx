'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { Card } from '@/components/ui/Card';
import { Badge } from '@/components/ui/Badge';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Select } from '@/components/ui/Select';
import { Dialog } from '@/components/ui/Dialog';
import { Alert } from '@/components/ui/Alert';
import { TableCard, Column } from '@/components/ui/TableCard';
import { SearchableSelect } from '@/components/ui/SearchableSelect';
import {
  tambahArmadaAction,
  ubahArmadaAction,
  hapusArmadaAction,
  tambahPenggunaAction,
  ubahPenggunaAction,
  hapusPenggunaAction,
  tambahJadwalAction,
  ubahJadwalAction,
  hapusJadwalAction,
} from '@/app/admin/actions';

export interface ArmadaItem {
  id: string;
  plat_nomor: string;
  jenis: string;
  kapasitas_m3: number | null;
  wilayah: string | null;
  status: 'garasi' | 'beroperasi' | 'perawatan';
  is_active: boolean;
  created_at: string;
}

export interface ProfileItem {
  id: string;
  username: string;
  nama_lengkap: string;
  role: 'sopir' | 'kabid' | 'admin';
  is_active: boolean;
  created_at: string;
}

export interface JadwalItem {
  id: string;
  nomor_urut: number;
  pengemudi: string;
  pengangkut: string | null;
  armada_id: string | null;
  plat_nomor: string;
  jenis_armada: string;
  lokasi: string;
  jml_per_minggu: number;
  senin: boolean;
  selasa: boolean;
  rabu: boolean;
  kamis: boolean;
  jumat: boolean;
  sabtu: boolean;
  minggu: boolean;
  keterangan: string | null;
  sesi_2: string | null;
}

interface TpsSelectOption {
  value: string;
  label: string;
}

interface KelolaDataClientProps {
  initialArmada: ArmadaItem[];
  initialUsers: ProfileItem[];
  initialJadwal?: JadwalItem[];
  jadwalLoadError?: string | null;
  armadaLoadError?: string | null;
  usersLoadError?: string | null;
  tpsOptionsLoadError?: string | null;
  tpsOptions?: TpsSelectOption[];
  currentAdminId: string;
  initialTab?: 'armada' | 'pengguna' | 'jadwal';
}

export function KelolaDataClient({
  initialArmada,
  initialUsers,
  initialJadwal = [],
  jadwalLoadError = null,
  armadaLoadError = null,
  usersLoadError = null,
  tpsOptionsLoadError = null,
  tpsOptions = [],
  currentAdminId,
  initialTab = 'armada',
}: KelolaDataClientProps) {
  const router = useRouter();
  // Tab Switcher state: 'armada' | 'pengguna' | 'jadwal'
  const [activeTab, setActiveTab] = useState<'armada' | 'pengguna' | 'jadwal'>(initialTab);

  // Global flash notification
  const [flashMessage, setFlashMessage] = useState<string | null>(null);

  // ==========================================
  // STATE ARMADA
  // ==========================================
  // Dialog Tambah Armada (Layar 17 / 17b)
  const [isAddArmadaOpen, setIsAddArmadaOpen] = useState(false);
  const [addPlat, setAddPlat] = useState('');
  const [addJenis, setAddJenis] = useState('Dump Truck');
  const [addKapasitas, setAddKapasitas] = useState('');
  const [addArmadaLoading, setAddArmadaLoading] = useState(false);
  const [addArmadaError, setAddArmadaError] = useState<string | null>(null);

  // Dialog Ubah Armada (Layar 18)
  const [editingArmada, setEditingArmada] = useState<ArmadaItem | null>(null);
  const [editPlat, setEditPlat] = useState('');
  const [editJenis, setEditJenis] = useState('');
  const [editKapasitas, setEditKapasitas] = useState('');
  const [editStatus, setEditStatus] = useState<'garasi' | 'beroperasi' | 'perawatan'>('garasi');
  const [editArmadaActive, setEditArmadaActive] = useState(true);
  const [editArmadaLoading, setEditArmadaLoading] = useState(false);
  const [editArmadaError, setEditArmadaError] = useState<string | null>(null);

  // Dialog Hapus Armada (Layar 19)
  const [deletingArmada, setDeletingArmada] = useState<ArmadaItem | null>(null);
  const [deleteArmadaLoading, setDeleteArmadaLoading] = useState(false);
  const [deleteArmadaError, setDeleteArmadaError] = useState<string | null>(null);

  // ==========================================
  // STATE PENGGUNA
  // ==========================================
  // Dialog Tambah Pengguna (Layar 21 / 21b)
  const [isAddUserOpen, setIsAddUserOpen] = useState(false);
  const [addNama, setAddNama] = useState('');
  const [addUsername, setAddUsername] = useState('');
  const [addPassword, setAddPassword] = useState('');
  const [addRole, setAddRole] = useState<'sopir' | 'kabid' | 'admin'>('sopir');
  const [addUserLoading, setAddUserLoading] = useState(false);
  const [addUserError, setAddUserError] = useState<string | null>(null);

  // Dialog Ubah Pengguna (Layar 22)
  const [editingUser, setEditingUser] = useState<ProfileItem | null>(null);
  const [editNama, setEditNama] = useState('');
  const [editUserRole, setEditUserRole] = useState<'sopir' | 'kabid' | 'admin'>('sopir');
  const [editUserActive, setEditUserActive] = useState(true);
  const [editUserPassword, setEditUserPassword] = useState('');
  const [editUserLoading, setEditUserLoading] = useState(false);
  const [editUserError, setEditUserError] = useState<string | null>(null);

  // Dialog Hapus Pengguna (Layar 23)
  const [deletingUser, setDeletingUser] = useState<ProfileItem | null>(null);
  const [deleteUserLoading, setDeleteUserLoading] = useState(false);
  const [deleteUserError, setDeleteUserError] = useState<string | null>(null);

  // ==========================================
  // STATE JADWAL PENGANGKUTAN
  // ==========================================
  const [jadwalSearch, setJadwalSearch] = useState('');
  const [jadwalFilterPlat, setJadwalFilterPlat] = useState('');
  const [isAddJadwalOpen, setIsAddJadwalOpen] = useState(false);
  const [editingJadwal, setEditingJadwal] = useState<JadwalItem | null>(null);
  const [deletingJadwal, setDeletingJadwal] = useState<JadwalItem | null>(null);
  const [jadwalArmadaId, setJadwalArmadaId] = useState(
    initialArmada.find((armada) => armada.is_active)?.id || ''
  );
  const [jadwalPengemudi, setJadwalPengemudi] = useState('');
  const [jadwalPengangkut, setJadwalPengangkut] = useState('');
  const [jadwalLokasi, setJadwalLokasi] = useState('');
  const [jadwalLokasiList, setJadwalLokasiList] = useState<string[]>([]);
  const [jadwalDays, setJadwalDays] = useState({
    senin: false,
    selasa: false,
    rabu: false,
    kamis: false,
    jumat: false,
    sabtu: false,
    minggu: false,
  });
  const [jadwalSesi, setJadwalSesi] = useState('');
  const [jadwalSesi2, setJadwalSesi2] = useState('');
  const [jadwalLoading, setJadwalLoading] = useState(false);
  const [jadwalError, setJadwalError] = useState<string | null>(null);

  // ==========================================
  // HANDLERS ARMADA
  // ==========================================
  const openEditArmada = (item: ArmadaItem) => {
    setEditingArmada(item);
    setEditPlat(item.plat_nomor);
    setEditJenis(item.jenis);
    setEditKapasitas(item.kapasitas_m3 == null ? '' : String(item.kapasitas_m3));
    setEditStatus(item.status);
    setEditArmadaActive(item.is_active);
    setEditArmadaError(null);
  };

  const handleTambahArmada = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddArmadaError(null);

    // Validasi Layar 17b: Data belum lengkap
    if (!addPlat.trim() || !addJenis.trim()) {
      setAddArmadaError('Data belum lengkap');
      return;
    }

    const parsedKapasitas = parseFloat(addKapasitas.replace(/[^\d.]/g, '')) || null;

    setAddArmadaLoading(true);
    try {
      const res = await tambahArmadaAction({
        plat_nomor: addPlat.trim().toUpperCase(),
        jenis: addJenis.trim(),
        kapasitas_m3: parsedKapasitas,
        wilayah: null,
        status: 'garasi',
      });

      if (!res.success) {
        setAddArmadaError(res.error || 'Data belum lengkap');
      } else {
        setFlashMessage(res.message || 'Armada berhasil ditambahkan.');
        setIsAddArmadaOpen(false);
        setAddPlat('');
        setAddKapasitas('');
        router.refresh();
      }
    } catch {
      setAddArmadaError('Data belum lengkap');
    } finally {
      setAddArmadaLoading(false);
    }
  };

  const handleUbahArmada = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingArmada) return;
    setEditArmadaError(null);

    if (!editPlat.trim() || !editJenis.trim()) {
      setEditArmadaError('Data belum lengkap');
      return;
    }

    const parsedKapasitas = parseFloat(editKapasitas.replace(/[^\d.]/g, '')) || null;

    setEditArmadaLoading(true);
    try {
      const res = await ubahArmadaAction(editingArmada.id, {
        plat_nomor: editPlat.trim().toUpperCase(),
        jenis: editJenis.trim(),
        kapasitas_m3: parsedKapasitas,
        wilayah: editingArmada.wilayah,
        status: editStatus,
        is_active: editArmadaActive,
      });

      if (!res.success) {
        setEditArmadaError(res.error || 'Gagal memperbarui armada.');
      } else {
        setFlashMessage(res.message || 'Data armada berhasil diperbarui.');
        setEditingArmada(null);
        router.refresh();
      }
    } catch {
      setEditArmadaError('Terjadi kesalahan saat memperbarui.');
    } finally {
      setEditArmadaLoading(false);
    }
  };

  const handleHapusArmada = async () => {
    if (!deletingArmada) return;
    setDeleteArmadaError(null);
    setDeleteArmadaLoading(true);

    try {
      const res = await hapusArmadaAction(deletingArmada.id);
      if (!res.success) {
        setDeleteArmadaError(res.error || 'Gagal menghapus armada.');
      } else {
        setFlashMessage(res.message || 'Data armada berhasil dihapus.');
        setDeletingArmada(null);
        router.refresh();
      }
    } catch {
      setDeleteArmadaError('Terjadi kesalahan sistem.');
    } finally {
      setDeleteArmadaLoading(false);
    }
  };

  // ==========================================
  // HANDLERS PENGGUNA
  // ==========================================
  const openEditUser = (user: ProfileItem) => {
    setEditingUser(user);
    setEditNama(user.nama_lengkap);
    setEditUserRole(user.role);
    setEditUserActive(user.is_active);
    setEditUserPassword('');
    setEditUserError(null);
  };

  const handleTambahPengguna = async (e: React.FormEvent) => {
    e.preventDefault();
    setAddUserError(null);

    if (!addNama.trim() || !addUsername.trim() || !addPassword) {
      setAddUserError('Data belum lengkap');
      return;
    }

    setAddUserLoading(true);
    try {
      const res = await tambahPenggunaAction({
        nama_lengkap: addNama.trim(),
        username: addUsername.trim().toLowerCase(),
        password: addPassword,
        role: addRole,
      });

      if (!res.success) {
        setAddUserError(res.error || 'Data belum lengkap');
      } else {
        setFlashMessage(res.message || 'Akun pengguna berhasil dibuat.');
        setIsAddUserOpen(false);
        setAddNama('');
        setAddUsername('');
        setAddPassword('');
        router.refresh();
      }
    } catch {
      setAddUserError('Data belum lengkap');
    } finally {
      setAddUserLoading(false);
    }
  };

  const handleUbahPengguna = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditUserError(null);

    if (!editNama.trim()) {
      setEditUserError('Data belum lengkap');
      return;
    }

    setEditUserLoading(true);
    try {
      const res = await ubahPenggunaAction(editingUser.id, {
        nama_lengkap: editNama.trim(),
        role: editUserRole,
        is_active: editUserActive,
        password: editUserPassword.trim() || undefined,
      });

      if (!res.success) {
        setEditUserError(res.error || 'Gagal memperbarui akun.');
      } else {
        setFlashMessage(res.message || 'Data akun pengguna berhasil diperbarui.');
        setEditingUser(null);
        router.refresh();
      }
    } catch {
      setEditUserError('Terjadi kesalahan saat memperbarui akun.');
    } finally {
      setEditUserLoading(false);
    }
  };

  const handleHapusPengguna = async () => {
    if (!deletingUser) return;
    setDeleteUserError(null);
    setDeleteUserLoading(true);

    try {
      const res = await hapusPenggunaAction(deletingUser.id);
      if (!res.success) {
        setDeleteUserError(res.error || 'Gagal menghapus pengguna.');
      } else {
        setFlashMessage(res.message || 'Akun pengguna berhasil dihapus.');
        setDeletingUser(null);
        router.refresh();
      }
    } catch {
      setDeleteUserError('Terjadi kesalahan sistem.');
    } finally {
      setDeleteUserLoading(false);
    }
  };

  // ==========================================
  // TABEL COLUMNS & RENDER
  // ==========================================
  const formatArmadaStatus = (status: 'garasi' | 'beroperasi' | 'perawatan') => {
    switch (status) {
      case 'beroperasi':
        return { label: 'Dalam Operasional', tone: 'success' as const };
      case 'garasi':
        return { label: 'Di Garasi', tone: 'neutral' as const };
      case 'perawatan':
        return { label: 'Dalam Perawatan', tone: 'warning' as const };
    }
  };

  const armadaColumns: Column<ArmadaItem>[] = [
    {
      key: 'no',
      header: 'No',
      className: 'w-16 text-center',
      render: (_, index) => <span className="text-sm text-gray-600">{(index ?? 0) + 1}</span>,
    },
    {
      key: 'plat_nomor',
      header: 'No. Plat',
      render: (item) => (
        <span className="font-mono font-bold text-sm text-gray-900">
          {item.plat_nomor}
        </span>
      ),
    },
    {
      key: 'jenis',
      header: 'Jenis Kendaraan',
      render: (item) => <span className="text-sm text-gray-900">{item.jenis}</span>,
    },
    {
      key: 'kapasitas_m3',
      header: 'Kapasitas (m³)',
      render: (item) => (
        <span className="text-sm text-gray-900">
          {item.kapasitas_m3 == null ? '-' : `${item.kapasitas_m3} m³`}
        </span>
      ),
    },
    {
      key: 'jadwal',
      header: 'TPS & Jadwal',
      render: (item) => {
        const list = initialJadwal.filter((j) => j.plat_nomor === item.plat_nomor);
        if (list.length === 0) return <span className="text-xs text-gray-400">Belum dijadwalkan</span>;
        const activeDays = [
          list.some((j) => j.senin) && 'Sen',
          list.some((j) => j.selasa) && 'Sel',
          list.some((j) => j.rabu) && 'Rab',
          list.some((j) => j.kamis) && 'Kam',
          list.some((j) => j.jumat) && 'Jum',
          list.some((j) => j.sabtu) && 'Sab',
          list.some((j) => j.minggu) && 'Min',
        ].filter(Boolean) as string[];
        return (
          <button
            type="button"
            onClick={() => {
              setJadwalFilterPlat(item.plat_nomor);
              setActiveTab('jadwal');
            }}
            className="text-left group cursor-pointer"
            title="Klik untuk lihat / kelola jadwal armada ini"
          >
            <span className="text-xs font-semibold text-primary group-hover:underline block">
              {list.length} TPS ({list[0].pengemudi})
            </span>
            <span className="text-[11px] text-gray-500">{activeDays.join(', ')}</span>
          </button>
        );
      },
    },
    {
      key: 'is_active',
      header: 'Aktivasi',
      render: (item) => (
        <Badge status={item.is_active ? 'success' : 'gray'} size="sm">
          {item.is_active ? 'Aktif' : 'Nonaktif'}
        </Badge>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => {
        const s = formatArmadaStatus(item.status);
        return (
          <span
            className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold ${
              s.tone === 'success'
                ? 'bg-[#dcfce7] text-[#166534]'
                : s.tone === 'warning'
                ? 'bg-[#fef3c7] text-[#92400e]'
                : 'bg-[#e5e7eb] text-[#374151]'
            }`}
          >
            {s.label}
          </span>
        );
      },
    },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'text-right',
      render: (item) => (
        <div className="flex items-center justify-end gap-3 text-sm font-medium">
          <button
            type="button"
            onClick={() => openEditArmada(item)}
            className="text-primary hover:underline cursor-pointer"
          >
            Ubah
          </button>
          <button
            type="button"
            onClick={() => {
              setDeletingArmada(item);
              setDeleteArmadaError(null);
            }}
            className="text-danger hover:underline cursor-pointer"
          >
            Hapus
          </button>
        </div>
      ),
    },
  ];

  const formatRoleLabel = (role: 'sopir' | 'kabid' | 'admin') => {
    switch (role) {
      case 'sopir':
        return 'Sopir/Kru';
      case 'kabid':
        return 'Kepala Bidang';
      case 'admin':
        return 'Admin DLH';
    }
  };

  const penggunaColumns: Column<ProfileItem>[] = [
    {
      key: 'no',
      header: 'No',
      className: 'w-16 text-center',
      render: (_, index) => <span className="text-sm text-gray-600">{(index ?? 0) + 1}</span>,
    },
    {
      key: 'nama_lengkap',
      header: 'Nama Lengkap',
      render: (user) => (
        <span className="font-semibold text-sm text-gray-900">
          {user.nama_lengkap}
        </span>
      ),
    },
    {
      key: 'username',
      header: 'Username',
      render: (user) => (
        <span className="text-sm text-gray-800 font-mono">
          {user.username}
        </span>
      ),
    },
    {
      key: 'role',
      header: 'Role',
      render: (user) => (
        <Badge status={user.role === 'admin' ? 'danger' : user.role === 'kabid' ? 'primary' : 'gray'} size="sm">
          {formatRoleLabel(user.role)}
        </Badge>
      ),
    },
    {
      key: 'is_active',
      header: 'Status',
      render: (user) => (
        <Badge status={user.is_active ? 'success' : 'gray'} size="sm">
          {user.is_active ? 'Aktif' : 'Nonaktif'}
        </Badge>
      ),
    },
    {
      key: 'aksi',
      header: 'Aksi',
      className: 'text-right',
      render: (user) => {
        const isSelf = user.id === currentAdminId;
        return (
          <div className="flex items-center justify-end gap-3 text-sm font-medium">
            <button
              type="button"
              onClick={() => openEditUser(user)}
              className="text-primary hover:underline cursor-pointer"
            >
              Ubah
            </button>
            {!isSelf && (
              <button
                type="button"
                onClick={() => {
                  setDeletingUser(user);
                  setDeleteUserError(null);
                }}
                className="text-danger hover:underline cursor-pointer"
              >
                Hapus
              </button>
            )}
          </div>
        );
      },
    },
  ];

  return (
    <div className="space-y-6">
      {/* Judul Halaman */}
      <div className="flex flex-col gap-1">
        <h1 className="text-2xl sm:text-3xl font-bold text-gray-900 tracking-tight">
          Kelola Data Armada, Pengguna &amp; Jadwal
        </h1>
      </div>

      {flashMessage && (
        <Alert type="success" title="Informasi Sistem">
          <div className="flex items-center justify-between gap-2">
            <span>{flashMessage}</span>
            <button
              type="button"
              onClick={() => setFlashMessage(null)}
              className="text-xs underline font-semibold text-emerald-800 cursor-pointer"
            >
              Tutup
            </button>
          </div>
        </Alert>
      )}

      {/* Tab Switcher & Action Button (Sesuai Figma) */}
      <div className="flex items-center justify-between gap-3 border-b border-gray-200/90 pb-3">
        <div className="flex items-center gap-1.5 sm:gap-2">
          {/* Tab Armada */}
          <button
            type="button"
            onClick={() => setActiveTab('armada')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer min-h-[40px] flex items-center ${
              activeTab === 'armada'
                ? 'bg-primary-light text-primary-dark font-bold'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            }`}
          >
            Armada
          </button>

          {/* Tab Pengguna */}
          <button
            type="button"
            onClick={() => setActiveTab('pengguna')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer min-h-[40px] flex items-center ${
              activeTab === 'pengguna'
                ? 'bg-primary-light text-primary-dark font-bold'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            }`}
          >
            Pengguna
          </button>

          {/* Tab Jadwal Pengangkutan */}
          <button
            type="button"
            onClick={() => setActiveTab('jadwal')}
            className={`px-4 py-2 rounded-lg text-sm font-semibold transition-colors cursor-pointer min-h-[40px] flex items-center ${
              activeTab === 'jadwal'
                ? 'bg-primary-light text-primary-dark font-bold'
                : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
            }`}
          >
            Jadwal Pengangkutan
          </button>
        </div>

        {/* Tombol Tambah (Kanan) */}
        {activeTab === 'armada' ? (
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setIsAddArmadaOpen(true);
              setAddArmadaError(null);
            }}
            className="font-semibold shadow-xs min-h-[42px]"
          >
            + Tambah Armada
          </Button>
        ) : activeTab === 'pengguna' ? (
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setIsAddUserOpen(true);
              setAddUserError(null);
            }}
            className="font-semibold shadow-xs min-h-[42px]"
          >
            + Tambah Pengguna
          </Button>
        ) : (
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setEditingJadwal(null);
              setJadwalArmadaId(initialArmada.find((armada) => armada.is_active)?.id || '');
              setJadwalPengemudi('');
              setJadwalPengangkut('');
              setJadwalLokasi('');
              setJadwalLokasiList([]);
              setJadwalDays({
                senin: false,
                selasa: false,
                rabu: false,
                kamis: false,
                jumat: false,
                sabtu: false,
                minggu: false,
              });
              setJadwalSesi('');
              setJadwalSesi2('');
              setJadwalError(null);
              setIsAddJadwalOpen(true);
            }}
            className="font-semibold shadow-xs min-h-[42px]"
          >
            + Tambah Jadwal
          </Button>
        )}
      </div>

      {/* ========================================================================= */}
      {/* KONTEN TAB ARMADA */}
      {/* ========================================================================= */}
      {activeTab === 'armada' && (
        <div className="space-y-4">
          {armadaLoadError && (
            <Alert type="error" title="Gagal memuat data armada">
              {armadaLoadError}
            </Alert>
          )}
          <div className={armadaLoadError ? 'hidden' : ''}>
            <TableCard
            data={initialArmada}
            columns={armadaColumns}
            keyExtractor={(item) => item.id}
            emptyMessage="Belum ada data armada yang terdaftar."
            renderCard={(item) => (
              <Card className="p-4 space-y-3 border border-gray-200 shadow-2xs">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="font-mono font-bold text-base text-gray-900 tracking-wide block">
                      {item.plat_nomor}
                    </span>
                    <span className="text-xs text-gray-500">{item.jenis}</span>
                  </div>
                  <div className="flex items-center gap-2">
                    {!item.is_active && <Badge status="gray" size="sm">Nonaktif</Badge>}
                    <span
                      className={`inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold ${
                        item.status === 'beroperasi'
                          ? 'bg-[#dcfce7] text-[#166534]'
                          : item.status === 'perawatan'
                          ? 'bg-[#fef3c7] text-[#92400e]'
                          : 'bg-[#e5e7eb] text-[#374151]'
                      }`}
                    >
                      {formatArmadaStatus(item.status).label}
                    </span>
                  </div>
                </div>

                <div className="text-xs text-gray-600 pt-1 border-t border-gray-100 flex items-center justify-between">
                  <span>Kapasitas (m³):</span>
                  <span className="font-medium text-gray-900">
                    {item.kapasitas_m3 == null ? '-' : `${item.kapasitas_m3} m³`}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEditArmada(item)}
                    className="w-full min-h-[40px]"
                  >
                    Ubah
                  </Button>
                  <Button
                    type="button"
                    variant="danger"
                    size="sm"
                    onClick={() => {
                      setDeletingArmada(item);
                      setDeleteArmadaError(null);
                    }}
                    className="w-full min-h-[40px]"
                  >
                    Hapus
                  </Button>
                </div>
              </Card>
            )}
            />
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* KONTEN TAB PENGGUNA */}
      {/* ========================================================================= */}
      {activeTab === 'pengguna' && (
        <div className="space-y-4">
          {usersLoadError && (
            <Alert type="error" title="Gagal memuat data pengguna">
              {usersLoadError}
            </Alert>
          )}
          <div className={usersLoadError ? 'hidden' : ''}>
            <TableCard
            data={initialUsers}
            columns={penggunaColumns}
            keyExtractor={(user) => user.id}
            emptyMessage="Belum ada data akun pengguna yang terdaftar."
            renderCard={(user) => {
              const isSelf = user.id === currentAdminId;
              return (
                <Card className="p-4 space-y-3 border border-gray-200 shadow-2xs">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-bold text-base text-gray-900 block">
                        {user.nama_lengkap}
                      </span>
                      <span className="text-xs text-gray-500 font-mono">
                        @{user.username}
                      </span>
                    </div>
                    <div>
                      <Badge
                        status={user.role === 'admin' ? 'danger' : user.role === 'kabid' ? 'primary' : 'gray'}
                        size="sm"
                      >
                        {formatRoleLabel(user.role)}
                      </Badge>
                    </div>
                  </div>

                  <div className="pt-1 border-t border-gray-100 flex items-center justify-between gap-2">
                    <span className="text-xs text-gray-600">Status akun</span>
                    <Badge status={user.is_active ? 'success' : 'gray'} size="sm">
                      {user.is_active ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </div>

                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditUser(user)}
                      className="w-full min-h-[40px]"
                    >
                      Ubah
                    </Button>
                    {!isSelf && (
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          setDeletingUser(user);
                          setDeleteUserError(null);
                        }}
                        className="w-full min-h-[40px]"
                      >
                        Hapus
                      </Button>
                    )}
                  </div>
                </Card>
              );
            }}
            />
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 17: TAMBAH DATA ARMADA */}
      {/* ========================================================================= */}
      <Dialog
        isOpen={isAddArmadaOpen}
        onClose={() => setIsAddArmadaOpen(false)}
        title="Tambah Data Armada"
      >
        <form onSubmit={handleTambahArmada} noValidate className="p-5 sm:p-6 space-y-4">
          {addArmadaError && (
            <Alert type="error" title="Gagal Menyimpan">
              {addArmadaError}
            </Alert>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              No. Plat
            </label>
            <Input
              type="text"
              placeholder="Contoh: E 1234 AB"
              value={addPlat}
              onChange={(e) => setAddPlat(e.target.value.toUpperCase())}
              disabled={addArmadaLoading}
              className="text-sm font-mono uppercase"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Jenis Kendaraan
            </label>
            <Select
              value={addJenis}
              onChange={(e) => setAddJenis(e.target.value)}
              disabled={addArmadaLoading}
              className="text-sm"
            >
              <option value="Dump Truck">Dump Truck</option>
              <option value="Arm Roll Truck">Arm Roll Truck</option>
            </Select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Kapasitas (m³, opsional)
            </label>
            <Input
              type="number"
              min={0.01}
              step={0.01}
              placeholder="Contoh: 6"
              value={addKapasitas}
              onChange={(e) => setAddKapasitas(e.target.value)}
              disabled={addArmadaLoading}
              className="text-sm"
            />
          </div>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddArmadaOpen(false)}
              disabled={addArmadaLoading}
              className="min-h-[44px]"
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={addArmadaLoading}
              className="min-h-[44px] px-6 font-semibold"
            >
              Simpan
            </Button>
          </div>
        </form>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 18: UBAH DATA ARMADA */}
      {/* ========================================================================= */}
      <Dialog
        isOpen={Boolean(editingArmada)}
        onClose={() => setEditingArmada(null)}
        title="Ubah Data Armada"
        description={`Data yang diubah : ${editingArmada?.plat_nomor || ''}`}
      >
        <form onSubmit={handleUbahArmada} noValidate className="p-5 sm:p-6 space-y-4">
          {editArmadaError && (
            <Alert type="error" title="Gagal Memperbarui">
              {editArmadaError}
            </Alert>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              No. Plat
            </label>
            <Input
              type="text"
              value={editPlat}
              onChange={(e) => setEditPlat(e.target.value.toUpperCase())}
              disabled={editArmadaLoading}
              className="text-sm font-mono uppercase"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Jenis Kendaraan
            </label>
            <Select
              value={editJenis}
              onChange={(e) => setEditJenis(e.target.value)}
              disabled={editArmadaLoading}
              className="text-sm"
            >
              <option value="Dump Truck">Dump Truck</option>
              <option value="Arm Roll Truck">Arm Roll Truck</option>
              <option value="Compactor">Compactor</option>
              <option value="Pickup">Pickup</option>
              <option value="Truk Roda 3">Truk Roda 3</option>
            </Select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Kapasitas (m³, opsional)
            </label>
            <Input
              type="number"
              min={0.01}
              step={0.01}
              value={editKapasitas}
              onChange={(e) => setEditKapasitas(e.target.value)}
              disabled={editArmadaLoading}
              className="text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Status Operasional
            </label>
            <Select
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as 'garasi' | 'beroperasi' | 'perawatan')}
              disabled={editArmadaLoading}
              className="text-sm"
            >
              <option value="beroperasi">Dalam Operasional</option>
              <option value="garasi">Di Garasi</option>
              <option value="perawatan">Dalam Perawatan</option>
            </Select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Status Akun Armada
            </label>
            <Select
              value={editArmadaActive ? 'aktif' : 'nonaktif'}
              onChange={(e) => setEditArmadaActive(e.target.value === 'aktif')}
              disabled={editArmadaLoading}
              className="text-sm"
            >
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </Select>
          </div>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingArmada(null)}
              disabled={editArmadaLoading}
              className="min-h-[44px]"
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={editArmadaLoading}
              className="min-h-[44px] px-6 font-semibold"
            >
              Simpan
            </Button>
          </div>
        </form>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 19: KONFIRMASI HAPUS ARMADA */}
      {/* ========================================================================= */}
      <Dialog
        isOpen={Boolean(deletingArmada)}
        onClose={() => setDeletingArmada(null)}
        title="Konfirmasi Hapus Data"
      >
        <div className="p-5 sm:p-6 space-y-4">
          {deleteArmadaError && (
            <Alert type="error" title="Gagal Menghapus">
              {deleteArmadaError}
            </Alert>
          )}

          <div className="space-y-1">
            <p className="font-bold text-gray-900 text-base">
              Hapus data armada {deletingArmada?.plat_nomor}?
            </p>
            <p className="text-sm text-gray-500">
              Data yang dihapus tidak dapat dikembalikan.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingArmada(null)}
              disabled={deleteArmadaLoading}
              className="min-h-[44px]"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleHapusArmada}
              isLoading={deleteArmadaLoading}
              className="min-h-[44px] px-6 font-semibold"
            >
              Hapus
            </Button>
          </div>
        </div>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 21: TAMBAH AKUN PENGGUNA */}
      {/* ========================================================================= */}
      <Dialog
        isOpen={isAddUserOpen}
        onClose={() => setIsAddUserOpen(false)}
        title="Tambah Akun Pengguna"
      >
        <form onSubmit={handleTambahPengguna} noValidate className="p-5 sm:p-6 space-y-4">
          {addUserError && (
            <Alert type="error" title="Gagal Menyimpan">
              {addUserError}
            </Alert>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Nama Lengkap
            </label>
            <Input
              type="text"
              placeholder="Nama lengkap petugas"
              value={addNama}
              onChange={(e) => setAddNama(e.target.value)}
              disabled={addUserLoading}
              className="text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Username
            </label>
            <Input
              type="text"
              placeholder="Username login"
              value={addUsername}
              onChange={(e) => setAddUsername(e.target.value.toLowerCase())}
              disabled={addUserLoading}
              className="text-sm font-mono lowercase"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Password
            </label>
            <Input
              type="password"
              placeholder="••••••••"
              value={addPassword}
              onChange={(e) => setAddPassword(e.target.value)}
              disabled={addUserLoading}
              className="text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Role
            </label>
            <Select
              value={addRole}
              onChange={(e) => setAddRole(e.target.value as 'sopir' | 'kabid' | 'admin')}
              disabled={addUserLoading}
              className="text-sm"
            >
              <option value="sopir">Sopir/Kru</option>
              <option value="kabid">Kepala Bidang</option>
              <option value="admin">Admin DLH</option>
            </Select>
          </div>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setIsAddUserOpen(false)}
              disabled={addUserLoading}
              className="min-h-[44px]"
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={addUserLoading}
              className="min-h-[44px] px-6 font-semibold"
            >
              Simpan
            </Button>
          </div>
        </form>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 22: UBAH AKUN PENGGUNA */}
      {/* ========================================================================= */}
      <Dialog
        isOpen={Boolean(editingUser)}
        onClose={() => setEditingUser(null)}
        title="Ubah Akun Pengguna"
        description={`Akun yang diubah : ${editingUser?.username || ''}`}
      >
        <form onSubmit={handleUbahPengguna} noValidate className="p-5 sm:p-6 space-y-4">
          {editUserError && (
            <Alert type="error" title="Gagal Memperbarui">
              {editUserError}
            </Alert>
          )}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Nama Lengkap
            </label>
            <Input
              type="text"
              value={editNama}
              onChange={(e) => setEditNama(e.target.value)}
              disabled={editUserLoading}
              className="text-sm"
              required
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Username
            </label>
            <Input
              type="text"
              value={editingUser?.username || ''}
              disabled
              className="text-sm font-mono bg-gray-100 text-gray-500 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Password
            </label>
            <Input
              type="password"
              placeholder="Kosongkan jika tidak diubah"
              value={editUserPassword}
              onChange={(e) => setEditUserPassword(e.target.value)}
              disabled={editUserLoading}
              className="text-sm"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Role
            </label>
            <Select
              value={editUserRole}
              onChange={(e) => setEditUserRole(e.target.value as 'sopir' | 'kabid' | 'admin')}
              disabled={editUserLoading || editingUser?.id === currentAdminId}
              className="text-sm"
            >
              <option value="sopir">Sopir/Kru</option>
              <option value="kabid">Kepala Bidang</option>
              <option value="admin">Admin DLH</option>
            </Select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1.5">
              Status Akun
            </label>
            <Select
              value={editUserActive ? 'aktif' : 'nonaktif'}
              onChange={(e) => setEditUserActive(e.target.value === 'aktif')}
              disabled={editUserLoading || editingUser?.id === currentAdminId}
              className="text-sm"
            >
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </Select>
          </div>

          <div className="pt-3 border-t border-gray-100 flex items-center justify-end gap-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => setEditingUser(null)}
              disabled={editUserLoading}
              className="min-h-[44px]"
            >
              Batal
            </Button>
            <Button
              type="submit"
              variant="primary"
              isLoading={editUserLoading}
              className="min-h-[44px] px-6 font-semibold"
            >
              Simpan
            </Button>
          </div>
        </form>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL 23: KONFIRMASI HAPUS PENGGUNA */}
      {/* ========================================================================= */}
      <Dialog
        isOpen={Boolean(deletingUser)}
        onClose={() => setDeletingUser(null)}
        title="Konfirmasi Hapus Data"
      >
        <div className="p-5 sm:p-6 space-y-4">
          {deleteUserError && (
            <Alert type="error" title="Gagal Menghapus">
              {deleteUserError}
            </Alert>
          )}

          <div className="space-y-1">
            <p className="font-bold text-gray-900 text-base">
              Hapus akun pengguna {deletingUser?.username}?
            </p>
            <p className="text-sm text-gray-500">
              Data yang dihapus tidak dapat dikembalikan.
            </p>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeletingUser(null)}
              disabled={deleteUserLoading}
              className="min-h-[44px]"
            >
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              onClick={handleHapusPengguna}
              isLoading={deleteUserLoading}
              className="min-h-[44px] px-6 font-semibold"
            >
              Hapus
            </Button>
          </div>
        </div>
      </Dialog>

      {/* ========================================================================= */}
      {/* KONTEN TAB JADWAL PENGANGKUTAN */}
      {/* ========================================================================= */}
      {activeTab === 'jadwal' && (() => {
        const filteredJadwal = initialJadwal.filter((j) => {
          if (jadwalFilterPlat && j.plat_nomor !== jadwalFilterPlat) return false;
          if (!jadwalSearch.trim()) return true;
          const q = jadwalSearch.trim().toLowerCase();
          return (
            j.pengemudi.toLowerCase().includes(q) ||
            j.plat_nomor.toLowerCase().includes(q) ||
            j.lokasi.toLowerCase().includes(q) ||
            (j.pengangkut || '').toLowerCase().includes(q)
          );
        });

        const openEditJadwal = (j: JadwalItem) => {
          setEditingJadwal(j);
          const matchedArmada = initialArmada.find((a) => a.plat_nomor === j.plat_nomor);
          setJadwalArmadaId(j.armada_id || matchedArmada?.id || initialArmada[0]?.id || '');
          setJadwalPengemudi(j.pengemudi);
          setJadwalPengangkut(j.pengangkut || '');
          setJadwalLokasi(j.lokasi);
          setJadwalDays({
            senin: j.senin,
            selasa: j.selasa,
            rabu: j.rabu,
            kamis: j.kamis,
            jumat: j.jumat,
            sabtu: j.sabtu,
            minggu: j.minggu,
          });
          setJadwalSesi(j.keterangan === 'Pagi' || j.keterangan === 'Siang' ? j.keterangan : '');
          setJadwalSesi2(j.sesi_2 === 'Pagi' || j.sesi_2 === 'Siang' ? j.sesi_2 : '');
          setJadwalError(null);
          setIsAddJadwalOpen(true);
        };

        const dayLabels = (j: JadwalItem) =>
          [
            j.senin && 'Sen',
            j.selasa && 'Sel',
            j.rabu && 'Rab',
            j.kamis && 'Kam',
            j.jumat && 'Jum',
            j.sabtu && 'Sab',
            j.minggu && 'Min',
          ].filter(Boolean) as string[];

        const jadwalColumns: Column<JadwalItem>[] = [
          {
            key: 'no',
            header: 'No',
            className: 'w-12 text-center',
            render: (_, idx) => <span className="text-xs text-gray-600">{(idx ?? 0) + 1}</span>,
          },
          {
            key: 'plat_nomor',
            header: 'Armada',
            render: (j) => (
              <div>
                <span className="font-mono font-bold text-xs text-gray-900 block">{j.plat_nomor}</span>
                <span className="text-[11px] text-gray-500">{j.jenis_armada}</span>
              </div>
            ),
          },
          {
            key: 'pengemudi',
            header: 'Pengemudi & Kru',
            render: (j) => (
              <div>
                <span className="font-semibold text-xs text-gray-900 block">{j.pengemudi}</span>
                {j.pengangkut && (
                  <span className="text-[11px] text-gray-500 block max-w-[200px] truncate" title={j.pengangkut}>
                    Kru: {j.pengangkut}
                  </span>
                )}
              </div>
            ),
          },
          {
            key: 'lokasi',
            header: 'TPS / Lokasi Diangkut',
            render: (j) => (
              <div>
                <span className="text-xs font-medium text-gray-900">{j.lokasi}</span>
                {j.keterangan && (
                  <span className="text-[11px] text-amber-700 block">Sesi 1: {j.keterangan}</span>
                )}
                {j.sesi_2 && (
                  <span className="text-[11px] text-amber-700 block">Sesi 2: {j.sesi_2}</span>
                )}
              </div>
            ),
          },
          {
            key: 'hari',
            header: 'Hari Pengangkutan',
            render: (j) => (
              <div className="flex flex-wrap gap-1">
                {dayLabels(j).map((d) => (
                  <span key={d} className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-semibold">
                    {d}
                  </span>
                ))}
              </div>
            ),
          },
          {
            key: 'aksi',
            header: 'Aksi',
            className: 'text-right',
            render: (j) => (
              <div className="flex items-center justify-end gap-3 text-xs font-medium">
                <button type="button" onClick={() => openEditJadwal(j)} className="text-primary hover:underline cursor-pointer">
                  Ubah
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeletingJadwal(j);
                    setJadwalError(null);
                  }}
                  className="text-danger hover:underline cursor-pointer"
                >
                  Hapus
                </button>
              </div>
            ),
          },
        ];

        return (
          <>
            {jadwalLoadError && (
              <Alert type="error" title="Gagal memuat jadwal">
                {jadwalLoadError}
              </Alert>
            )}
            {tpsOptionsLoadError && (
              <Alert type="info" title="Pilihan TPS tidak dapat dimuat">
                {tpsOptionsLoadError} Anda masih dapat memilih lokasi tersimpan atau memasukkan lokasi manual.
              </Alert>
            )}
            <div className={`space-y-4 ${jadwalLoadError ? 'hidden' : ''}`}>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="search"
                value={jadwalSearch}
                onChange={(e) => setJadwalSearch(e.target.value)}
                placeholder="Cari pengemudi, plat nomor, atau lokasi TPS..."
                className="flex-1 min-h-[42px] px-3.5 py-2 text-sm bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <div className="w-full sm:w-64 shrink-0">
                <Select
                  value={jadwalFilterPlat}
                  onChange={(e) => setJadwalFilterPlat(e.target.value)}
                  className="text-sm"
                >
                  <option value="">Semua Armada ({initialJadwal.length})</option>
                  {initialArmada.map((a) => (
                    <option key={a.id} value={a.plat_nomor}>
                      {a.plat_nomor} — {a.jenis}
                    </option>
                  ))}
                </Select>
              </div>
            </div>

            <TableCard
              data={filteredJadwal}
              columns={jadwalColumns}
              keyExtractor={(j) => j.id}
              emptyMessage="Belum ada data jadwal pengangkutan."
              renderCard={(j) => (
                <Card className="p-4 space-y-2 border border-gray-200">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="font-mono font-bold text-sm text-gray-900">{j.plat_nomor}</span>
                      <span className="text-xs text-gray-500 ml-1.5">({j.jenis_armada})</span>
                      <p className="text-xs font-semibold text-gray-800">{j.pengemudi}</p>
                    </div>
                    <span className="text-[11px] font-semibold bg-emerald-50 text-emerald-800 px-2 py-0.5 rounded-full">
                      {j.jml_per_minggu}x/mgg
                    </span>
                  </div>
                  <p className="text-xs text-gray-900 font-medium">{j.lokasi}</p>
                  {j.keterangan && <p className="text-xs text-amber-700">Sesi 1: {j.keterangan}</p>}
                  {j.sesi_2 && <p className="text-xs text-amber-700">Sesi 2: {j.sesi_2}</p>}
                  <div className="flex flex-wrap gap-1">
                    {dayLabels(j).map((d) => (
                      <span key={d} className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[10px] font-semibold">
                        {d}
                      </span>
                    ))}
                  </div>
                  <div className="grid grid-cols-2 gap-2 pt-2 border-t border-gray-100">
                    <Button type="button" variant="outline" size="sm" onClick={() => openEditJadwal(j)}>
                      Ubah
                    </Button>
                    <Button
                      type="button"
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        setDeletingJadwal(j);
                        setJadwalError(null);
                      }}
                    >
                      Hapus
                    </Button>
                  </div>
                </Card>
              )}
            />
            </div>
          </>
        );
      })()}

      {/* MODAL TAMBAH / UBAH JADWAL PENGANGKUTAN */}
      <Dialog
        isOpen={isAddJadwalOpen}
        onClose={() => setIsAddJadwalOpen(false)}
        title={editingJadwal ? 'Ubah Jadwal Pengangkutan' : 'Tambah Jadwal Pengangkutan'}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setJadwalError(null);
            if (!editingJadwal && jadwalLokasiList.length === 0) {
              setJadwalError('Pilih minimal 1 TPS / lokasi.');
              return;
            }
            if (jadwalSesi2 && jadwalSesi2 === jadwalSesi) {
              setJadwalError('Sesi 2 harus berbeda dari Sesi 1.');
              return;
            }
            setJadwalLoading(true);
            try {
              const payload = {
                armada_id: jadwalArmadaId,
                pengemudi: jadwalPengemudi,
                pengangkut: jadwalPengangkut || null,
                lokasi: editingJadwal ? jadwalLokasi : jadwalLokasiList,
                ...jadwalDays,
                keterangan: jadwalSesi,
                sesi_2: jadwalSesi2 || null,
              };
              const res = editingJadwal
                ? await ubahJadwalAction(editingJadwal.id, payload)
                : await tambahJadwalAction(payload);
              if (!res.success) {
                setJadwalError(res.error || 'Gagal menyimpan jadwal.');
              } else {
                setFlashMessage(res.message || 'Jadwal berhasil disimpan.');
                setIsAddJadwalOpen(false);
                router.refresh();
              }
            } finally {
              setJadwalLoading(false);
            }
          }}
          className="space-y-4"
        >
          {jadwalError && <Alert type="error" title="Gagal">{jadwalError}</Alert>}

          <div>
            <label className="block text-xs font-semibold text-gray-700 mb-1">Armada Pengangkut</label>
            <Select
              value={jadwalArmadaId}
              onChange={(e) => {
                setJadwalArmadaId(e.target.value);
                const plat = initialArmada.find((a) => a.id === e.target.value)?.plat_nomor;
                const match = initialJadwal.find((j) => j.plat_nomor === plat);
                if (match && !jadwalPengemudi) setJadwalPengemudi(match.pengemudi);
              }}
              required
            >
              {initialArmada.filter((a) => a.is_active || a.id === jadwalArmadaId).map((a) => (
                <option key={a.id} value={a.id}>
                  {a.plat_nomor} — {a.jenis}{a.is_active ? '' : ' (Nonaktif)'}
                </option>
              ))}
            </Select>
          </div>

          <div>
            <Input
              label="Nama Pengemudi"
              value={jadwalPengemudi}
              onChange={(e) => setJadwalPengemudi(e.target.value)}
              placeholder="Contoh: IRMAN HADIWIJAYA"
              list="sopir-list-options"
              required
            />
            <datalist id="sopir-list-options">
              {initialUsers
                .filter((u) => u.role === 'sopir' && u.is_active)
                .map((u) => (
                  <option key={u.id} value={u.nama_lengkap} />
                ))}
            </datalist>
          </div>

          <Input
            label="Kru Pengangkut (Opsional)"
            value={jadwalPengangkut}
            onChange={(e) => setJadwalPengangkut(e.target.value)}
            placeholder="Contoh: NONO, YADI, PARMAN"
          />

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-gray-700">
              TPS / Lokasi yang Diangkut <span className="text-danger">*</span>
            </label>
            <SearchableSelect
              value={editingJadwal ? jadwalLokasi : ''}
              onChange={(val) => {
                if (jadwalLoading) return;
                if (editingJadwal) {
                  setJadwalLokasi(val);
                  return;
                }
                const v = val.trim();
                if (!v) return;
                const key = v.toLowerCase();
                setJadwalLokasiList((prev) =>
                  prev.some((p) => p.trim().toLowerCase() === key) ? prev : [...prev, v]
                );
              }}
              options={(() => {
                const map = new Map<string, string>();
                for (const t of tpsOptions) {
                  map.set(t.value, t.label);
                }
                for (const j of initialJadwal) {
                  if (j.lokasi && !map.has(j.lokasi)) {
                    map.set(j.lokasi, j.lokasi);
                  }
                }
                const selected = editingJadwal
                  ? new Set<string>()
                  : new Set(jadwalLokasiList.map((s) => s.trim().toLowerCase()));
                return Array.from(map.entries())
                  .map(([value, label]) => ({ value, label }))
                  .filter((o) => !selected.has(o.value.trim().toLowerCase()))
                  .sort((a, b) => a.label.localeCompare(b.label, 'id'));
              })()}
              placeholder="Pilih TPS / lokasi..."
              searchPlaceholder="Cari nama TPS atau kecamatan..."
              emptyText="Data TPS tidak ditemukan."
              allowCustom
              disabled={jadwalLoading}
            />
            {!editingJadwal && jadwalLokasiList.length > 0 && (
              <ul className="flex flex-wrap gap-2 pt-1" aria-label="TPS terpilih">
                {jadwalLokasiList.map((lok) => (
                  <li
                    key={lok}
                    className="inline-flex max-w-full items-center gap-1 pl-3 pr-1 rounded-full border border-emerald-200 bg-emerald-50 text-primary-dark text-xs font-semibold"
                  >
                    <span className="min-w-0 break-words">{lok}</span>
                    <button
                      type="button"
                      aria-label={`Hapus TPS ${lok}`}
                      disabled={jadwalLoading}
                      onClick={() =>
                        setJadwalLokasiList((prev) => prev.filter((p) => p !== lok))
                      }
                      className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center rounded-full text-gray-500 hover:text-danger cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      <span aria-hidden="true" className="text-base leading-none">
                        ×
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
            {!editingJadwal && (
              <p className="text-[11px] text-gray-500">
                Bisa pilih lebih dari satu TPS. Hari dan sesi berlaku untuk semua pilihan.
              </p>
            )}
          </div>

          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-gray-700">Hari Pengangkutan</label>
            <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
              {(
                [
                  ['senin', 'Senin'],
                  ['selasa', 'Selasa'],
                  ['rabu', 'Rabu'],
                  ['kamis', 'Kamis'],
                  ['jumat', 'Jumat'],
                  ['sabtu', 'Sabtu'],
                  ['minggu', 'Minggu'],
                ] as const
              ).map(([key, label]) => (
                <label
                  key={key}
                  className={`flex items-center justify-center gap-1.5 px-2 py-2 rounded-lg border text-xs font-medium cursor-pointer select-none ${
                    jadwalDays[key]
                      ? 'bg-emerald-50 border-primary text-primary-dark font-semibold'
                      : 'bg-white border-gray-200 text-gray-600'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={jadwalDays[key]}
                    onChange={(e) =>
                      setJadwalDays((prev) => ({ ...prev, [key]: e.target.checked }))
                    }
                    className="sr-only"
                  />
                  <span>{label}</span>
                </label>
              ))}
            </div>
          </div>

          <Select
            id="jadwal-sesi"
            name="sesi"
            label="Sesi 1"
            required
            requiredIndicator
            value={jadwalSesi}
            onChange={(e) => {
              const v = e.target.value;
              setJadwalSesi(v);
              if (v && v === jadwalSesi2) setJadwalSesi2('');
            }}
            disabled={jadwalLoading}
          >
            <option value="">Pilih sesi</option>
            <option value="Pagi">Pagi</option>
            <option value="Siang">Siang</option>
          </Select>

          <Select
            id="jadwal-sesi-2"
            name="sesi2"
            label="Sesi 2 (opsional)"
            value={jadwalSesi2}
            onChange={(e) => setJadwalSesi2(e.target.value)}
            disabled={jadwalLoading}
            helperText="Kedua sesi menggunakan TPS dan hari yang sama."
          >
            <option value="">Tidak ada sesi kedua</option>
            <option value="Pagi" disabled={jadwalSesi === 'Pagi'}>
              Pagi
            </option>
            <option value="Siang" disabled={jadwalSesi === 'Siang'}>
              Siang
            </option>
          </Select>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={() => setIsAddJadwalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" isLoading={jadwalLoading}>
              Simpan
            </Button>
          </div>
        </form>
      </Dialog>

      {/* MODAL KONFIRMASI HAPUS JADWAL */}
      <Dialog
        isOpen={Boolean(deletingJadwal)}
        onClose={() => setDeletingJadwal(null)}
        title="Hapus Jadwal Pengangkutan"
      >
        <div className="p-5 sm:p-6 space-y-4">
          {jadwalError && <Alert type="error" title="Gagal">{jadwalError}</Alert>}
          <p className="text-sm text-gray-700">
            Hapus jadwal pengangkutan <strong>{deletingJadwal?.lokasi}</strong> untuk armada{' '}
            <span className="font-mono font-bold">{deletingJadwal?.plat_nomor}</span>?
          </p>
          <div className="flex items-center justify-end gap-2 pt-3 border-t border-gray-100">
            <Button type="button" variant="outline" onClick={() => setDeletingJadwal(null)}>
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={jadwalLoading}
              onClick={async () => {
                if (!deletingJadwal) return;
                setJadwalLoading(true);
                const res = await hapusJadwalAction(deletingJadwal.id);
                setJadwalLoading(false);
                if (!res.success) {
                  setJadwalError(res.error || 'Gagal menghapus jadwal.');
                } else {
                  setFlashMessage(res.message || 'Jadwal berhasil dihapus.');
                  setDeletingJadwal(null);
                  router.refresh();
                }
              }}
            >
              Hapus
            </Button>
          </div>
        </div>
      </Dialog>
    </div>
  );
}
