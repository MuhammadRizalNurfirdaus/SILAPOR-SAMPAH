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
  tambahTpsAction,
  ubahTpsAction,
  hapusTpsAction,
  tambahSopirAction,
  ubahSopirAction,
  hapusSopirAction,
} from '@/app/admin/actions';
import { bandingkanPlat, type UrutanPlat } from '@/lib/plat-nomor';
import { formatSesiLabel, hitungPengangkutanMingguan } from '@/lib/jadwal';

const URUTAN_PLAT_OPTIONS = [
  { value: 'default', label: 'Urutan awal' },
  { value: 'asc', label: 'Plat kecil → besar' },
  { value: 'desc', label: 'Plat besar → kecil' },
];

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
  password_plain?: string | null;
  is_active: boolean;
  created_at: string;
}

export interface TpsItem {
  id: string;
  nama: string;
  kecamatan: string;
  alamat: string | null;
  lat: number | null;
  lng: number | null;
  is_active: boolean;
  is_container: boolean;
  created_at: string;
}

export interface SopirItem {
  id: string;
  profile_id: string | null;
  nama: string;
  armada_id: string | null;
  no_hp: string | null;
  personil: string[];
  is_active: boolean;
  created_at: string;
}

export interface JadwalItem {
  id: string;
  sopir_id: string | null;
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
  initialTps?: TpsItem[];
  initialSopir?: SopirItem[];
  jadwalLoadError?: string | null;
  armadaLoadError?: string | null;
  usersLoadError?: string | null;
  tpsLoadError?: string | null;
  sopirLoadError?: string | null;
  tpsOptionsLoadError?: string | null;
  tpsOptions?: TpsSelectOption[];
  currentAdminId: string;
  initialTab?: 'armada' | 'tps' | 'pengguna' | 'jadwal' | 'sopir';
}

export function KelolaDataClient({
  initialArmada,
  initialUsers,
  initialJadwal = [],
  initialTps = [],
  initialSopir = [],
  jadwalLoadError = null,
  armadaLoadError = null,
  usersLoadError = null,
  tpsLoadError = null,
  sopirLoadError = null,
  tpsOptionsLoadError = null,
  tpsOptions = [],
  currentAdminId,
  initialTab = 'armada',
}: KelolaDataClientProps) {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'armada' | 'tps' | 'pengguna' | 'jadwal' | 'sopir'>(initialTab);

  // Global flash notification
  const [flashMessage, setFlashMessage] = useState<string | null>(null);

  // ==========================================
  // STATE ARMADA
  // ==========================================
  const [armadaSearch, setArmadaSearch] = useState('');
  const [armadaFilterJenis, setArmadaFilterJenis] = useState('');
  const [armadaSort, setArmadaSort] = useState<UrutanPlat>('desc');
  // Dialog Tambah Armada (Layar 17 / 17b)
  const [isAddArmadaOpen, setIsAddArmadaOpen] = useState(false);
  const [addPlat, setAddPlat] = useState('');
  const [addJenis, setAddJenis] = useState('Dump Truck');
  const [addArmadaLoading, setAddArmadaLoading] = useState(false);
  const [addArmadaError, setAddArmadaError] = useState<string | null>(null);

  // Dialog Ubah Armada (Layar 18)
  const [editingArmada, setEditingArmada] = useState<ArmadaItem | null>(null);
  const [editPlat, setEditPlat] = useState('');
  const [editJenis, setEditJenis] = useState('');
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
  const [userSearch, setUserSearch] = useState('');
  const [userFilterRole, setUserFilterRole] = useState('');
  const [userSort, setUserSort] = useState<'asc' | 'desc'>('asc');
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
  const [editUsername, setEditUsername] = useState('');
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
  const [jadwalSort, setJadwalSort] = useState<'asc' | 'desc'>('asc');
  const [isAddJadwalOpen, setIsAddJadwalOpen] = useState(false);
  const [editingJadwal, setEditingJadwal] = useState<JadwalItem | null>(null);
  const [deletingJadwal, setDeletingJadwal] = useState<JadwalItem | null>(null);
  const [jadwalSopirId, setJadwalSopirId] = useState('');
  const [jadwalArmadaId, setJadwalArmadaId] = useState(
    initialArmada.find((armada) => armada.is_active)?.id || ''
  );
  const [jadwalPengemudi, setJadwalPengemudi] = useState('');
  const [jadwalPengangkut, setJadwalPengangkut] = useState('');
  const [jadwalLokasi, setJadwalLokasi] = useState('');
  const [jadwalTpsItems, setJadwalTpsItems] = useState<
    Array<{
      lokasi: string;
      senin: boolean;
      selasa: boolean;
      rabu: boolean;
      kamis: boolean;
      jumat: boolean;
      sabtu: boolean;
      minggu: boolean;
      keterangan: string;
      sesi_2: string;
    }>
  >([]);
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
  // STATE TPS
  // ==========================================
  const [tpsSearch, setTpsSearch] = useState('');
  const [tpsFilter, setTpsFilter] = useState('');
  const [tpsSort, setTpsSort] = useState<'asc' | 'desc'>('asc');
  const [isAddTpsOpen, setIsAddTpsOpen] = useState(false);
  const [addTpsNama, setAddTpsNama] = useState('');
  const [addTpsAlamat, setAddTpsAlamat] = useState('');
  const [addTpsContainer, setAddTpsContainer] = useState(false);
  const [addTpsActive, setAddTpsActive] = useState(true);
  const [addTpsLoading, setAddTpsLoading] = useState(false);
  const [tpsError, setTpsError] = useState<string | null>(null);
  const [editingTps, setEditingTps] = useState<TpsItem | null>(null);
  const [editTpsNama, setEditTpsNama] = useState('');
  const [editTpsAlamat, setEditTpsAlamat] = useState('');
  const [editTpsAktif, setEditTpsAktif] = useState(true);
  const [editTpsContainer, setEditTpsContainer] = useState(false);
  const [editTpsLoading, setEditTpsLoading] = useState(false);
  const [deletingTps, setDeletingTps] = useState<TpsItem | null>(null);
  const [deleteTpsLoading, setDeleteTpsLoading] = useState(false);

  // ==========================================
  // STATE SOPIR
  // ==========================================
  const [sopirSearch, setSopirSearch] = useState('');
  const [sopirFilterArmada, setSopirFilterArmada] = useState('');
  const [sopirSort, setSopirSort] = useState<'asc' | 'desc'>('asc');
  const [isSopirModalOpen, setIsSopirModalOpen] = useState(false);
  const [editingSopir, setEditingSopir] = useState<SopirItem | null>(null);
  const [deletingSopir, setDeletingSopir] = useState<SopirItem | null>(null);
  const [sopirNama, setSopirNama] = useState('');
  const [sopirProfileId, setSopirProfileId] = useState('');
  const [sopirArmadaId, setSopirArmadaId] = useState('');
  const [sopirNoHp, setSopirNoHp] = useState('');
  const [sopirPersonilList, setSopirPersonilList] = useState<string[]>([]);
  const [sopirPersonilInput, setSopirPersonilInput] = useState('');
  const [sopirActive, setSopirActive] = useState(true);
  const [sopirLoading, setSopirLoading] = useState(false);
  const [sopirError, setSopirError] = useState<string | null>(null);

  // ==========================================
  // HANDLERS ARMADA
  // ==========================================
  const openEditArmada = (item: ArmadaItem) => {
    setEditingArmada(item);
    setEditPlat(item.plat_nomor);
    setEditJenis(item.jenis);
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

    setAddArmadaLoading(true);
    try {
      const res = await tambahArmadaAction({
        plat_nomor: addPlat.trim().toUpperCase(),
        jenis: addJenis.trim(),
        kapasitas_m3: null,
        wilayah: null,
        status: 'garasi',
      });

      if (!res.success) {
        setAddArmadaError(res.error || 'Data belum lengkap');
      } else {
        setFlashMessage(res.message || 'Armada berhasil ditambahkan.');
        setIsAddArmadaOpen(false);
        setAddPlat('');
        router.refresh();
      }
    } catch (err: unknown) {
      setAddArmadaError(err instanceof Error ? err.message : 'Terjadi kesalahan saat menyimpan armada.');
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

    setEditArmadaLoading(true);
    try {
      const res = await ubahArmadaAction(editingArmada.id, {
        plat_nomor: editPlat.trim().toUpperCase(),
        jenis: editJenis.trim(),
        kapasitas_m3: null,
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
    setEditUsername(user.username);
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
    if (/\d/.test(addNama)) {
      setAddUserError('Nama lengkap hanya boleh berisi huruf tanpa angka.');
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
    } catch (err: unknown) {
      setAddUserError(err instanceof Error ? err.message : 'Terjadi kesalahan saat membuat akun.');
    } finally {
      setAddUserLoading(false);
    }
  };

  const handleUbahPengguna = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    setEditUserError(null);

    if (!editNama.trim() || !editUsername.trim()) {
      setEditUserError('Data belum lengkap');
      return;
    }
    if (/\d/.test(editNama)) {
      setEditUserError('Nama lengkap hanya boleh berisi huruf tanpa angka.');
      return;
    }

    setEditUserLoading(true);
    try {
      const res = await ubahPenggunaAction(editingUser.id, {
        username: editUsername.trim().toLowerCase(),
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
  const armadaColumns: Column<ArmadaItem>[] = [
    {
      key: 'plat_nomor',
      header: (
        <button
          type="button"
          onClick={() => setArmadaSort((current) => current === 'desc' ? 'asc' : 'desc')}
          aria-label={`Urutkan nomor plat ${armadaSort === 'desc' ? 'kecil ke besar' : 'besar ke kecil'}`}
          className="-my-3.5 flex min-h-[44px] items-center gap-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
        >
          No. Plat
          {armadaSort !== 'default' && (
            <svg aria-hidden="true" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.75}>
              <path
                d={armadaSort === 'asc' ? 'm5 11 5-5 5 5M10 6v10' : 'm5 9 5 5 5-5M10 14V4'}
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
          )}
        </button>
      ),
      sortDirection: armadaSort === 'default' ? undefined : armadaSort === 'asc' ? 'ascending' : 'descending',
      render: (item) => (
        <span className="font-semibold text-sm text-gray-900">
          {item.plat_nomor}
        </span>
      ),
    },
    {
      key: 'jenis',
      header: 'Jenis Kendaraan',
      isSecondary: true,
      render: (item) => <span className="text-sm text-gray-900">{item.jenis}</span>,
    },
    {
      key: 'is_active',
      header: 'Aktivasi',
      render: (item) => (
        <span className="text-sm text-gray-700">
          {item.is_active ? 'Aktif' : 'Nonaktif'}
        </span>
      ),
    },
    {
      key: 'status',
      header: 'Status',
      render: (item) => <Badge status={item.status} size="sm" />,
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
            className="min-h-[44px] min-w-[44px] rounded px-2 text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
          >
            Ubah
          </button>
          <button
            type="button"
            onClick={() => {
              setDeletingArmada(item);
              setDeleteArmadaError(null);
            }}
            className="min-h-[44px] min-w-[44px] rounded px-2 text-danger hover:underline focus-visible:outline-2 focus-visible:outline-danger cursor-pointer"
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
        return 'Sopir';
      case 'kabid':
        return 'Kepala Bidang Pengelolaan Sampah';
      case 'admin':
        return 'Admin';
    }
  };

  const penggunaColumns: Column<ProfileItem>[] = [
    {
      key: 'nama_lengkap',
      header: (
        <button
          type="button"
          onClick={() => setUserSort((current) => current === 'asc' ? 'desc' : 'asc')}
          aria-label={`Urutkan nama lengkap ${userSort === 'asc' ? 'Z ke A' : 'A ke Z'}`}
          className="-my-3.5 flex min-h-[44px] items-center gap-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
        >
          Nama Lengkap
          <svg aria-hidden="true" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.75}>
            <path
              d={userSort === 'asc' ? 'm5 11 5-5 5 5M10 6v10' : 'm5 9 5 5 5-5M10 14V4'}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </button>
      ),
      sortDirection: userSort === 'asc' ? 'ascending' : 'descending',
      render: (user) => (
        <span className="font-semibold text-sm text-gray-900">
          {user.nama_lengkap}
        </span>
      ),
    },
    {
      key: 'username',
      header: 'Nama Pengguna',
      render: (user) => (
        <span className="text-sm text-gray-800 break-all">
          {user.username}
        </span>
      ),
    },
    {
      key: 'password_plain',
      header: 'Kata Sandi',
      isSecondary: true,
      render: (user) => (
        <span className="text-sm text-gray-700 break-all">
          {user.password_plain || '-'}
        </span>
      ),
    },
    {
      key: 'role',
      header: 'Peran',
      isSecondary: true,
      render: (user) => (
        <span className="text-sm text-gray-700">
          {formatRoleLabel(user.role)}
        </span>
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
              className="min-h-[44px] min-w-[44px] rounded px-2 text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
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
                className="min-h-[44px] min-w-[44px] rounded px-2 text-danger hover:underline focus-visible:outline-2 focus-visible:outline-danger cursor-pointer"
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
    <div className="min-w-0 space-y-5">
      {/* Judul Halaman */}
      <h1 className="text-2xl font-bold text-primary-dark tracking-tight">Kelola Data</h1>

      {flashMessage && (
        <div className="sticky top-24 sm:top-[4.5rem] z-20 shadow-md rounded-lg">
          <Alert type="success" className="[&>div]:min-w-0">
            <div className="flex items-center justify-between gap-2">
              <span className="min-w-0 [overflow-wrap:anywhere]">{flashMessage}</span>
              <button
                type="button"
                onClick={() => setFlashMessage(null)}
                className="min-h-[44px] min-w-[44px] shrink-0 rounded px-2 text-sm underline font-semibold text-primary-dark focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
              >
                Tutup
              </button>
            </div>
          </Alert>
        </div>
      )}

      {/* Tab Switcher & Action Button */}
      <div className="flex flex-col gap-3 border-b border-gray-200 pb-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div role="group" aria-label="Pilih data" className="flex min-w-0 flex-wrap items-center gap-2">
          {(
            [
              ['armada', 'Armada'],
              ['tps', 'TPS'],
              ['pengguna', 'Pengguna'],
              ['sopir', 'Sopir'],
              ['jadwal', 'Jadwal'],
            ] as const
          ).map(([tabKey, tabLabel]) => (
            <button
              key={tabKey}
              type="button"
              onClick={() => setActiveTab(tabKey)}
              aria-pressed={activeTab === tabKey}
              className={`flex min-h-[44px] items-center rounded-lg px-3 py-2 text-sm font-semibold transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-primary ${
                activeTab === tabKey
                  ? 'bg-primary-light text-primary-dark font-bold'
                  : 'text-gray-600 hover:text-gray-900 hover:bg-gray-100'
              }`}
            >
              {tabLabel}
            </button>
          ))}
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
            className="w-full sm:w-auto"
          >
            Tambah Armada
          </Button>
        ) : activeTab === 'tps' ? (
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setIsAddTpsOpen(true);
              setAddTpsContainer(false);
              setAddTpsActive(true);
              setTpsError(null);
            }}
            className="w-full sm:w-auto"
          >
            Tambah TPS
          </Button>
        ) : activeTab === 'pengguna' ? (
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setIsAddUserOpen(true);
              setAddUserError(null);
            }}
            className="w-full sm:w-auto"
          >
            Tambah Pengguna
          </Button>
        ) : activeTab === 'sopir' ? (
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setEditingSopir(null);
              setSopirNama('');
              setSopirProfileId('');
              setSopirArmadaId('');
              setSopirNoHp('');
              setSopirPersonilList([]);
              setSopirPersonilInput('');
              setSopirActive(true);
              setSopirError(null);
              setIsSopirModalOpen(true);
            }}
            className="w-full sm:w-auto"
          >
            Tambah Sopir
          </Button>
        ) : (
          <Button
            type="button"
            variant="primary"
            onClick={() => {
              setEditingJadwal(null);
              const firstSopir = initialSopir.find((s) => s.is_active && s.armada_id) || initialSopir[0];
              if (firstSopir) {
                const arm = initialArmada.find((a) => a.id === firstSopir.armada_id);
                setJadwalSopirId(firstSopir.id);
                setJadwalArmadaId(firstSopir.armada_id || '');
                setJadwalPengemudi(firstSopir.nama);
                setJadwalPengangkut(
                  arm && !arm.jenis.toLowerCase().includes('arm')
                    ? firstSopir.personil.join(', ')
                    : ''
                );
              } else {
                setJadwalSopirId('');
                setJadwalArmadaId(initialArmada.find((armada) => armada.is_active)?.id || '');
                setJadwalPengemudi('');
                setJadwalPengangkut('');
              }
              setJadwalLokasi('');
              setJadwalTpsItems([]);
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
            className="w-full sm:w-auto"
          >
            Tambah Jadwal
          </Button>
        )}
      </div>

      {/* ========================================================================= */}
      {/* KONTEN TAB ARMADA */}
      {/* ========================================================================= */}
      {activeTab === 'armada' && (() => {
        const filteredArmada = initialArmada.filter((item) => {
          if (armadaFilterJenis === 'aktif' && !item.is_active) return false;
          if (armadaFilterJenis === 'nonaktif' && item.is_active) return false;
          if (
            (armadaFilterJenis === 'garasi' ||
              armadaFilterJenis === 'beroperasi' ||
              armadaFilterJenis === 'perawatan') &&
            item.status !== armadaFilterJenis
          ) {
            return false;
          }
          if (
            armadaFilterJenis &&
            armadaFilterJenis !== 'aktif' &&
            armadaFilterJenis !== 'nonaktif' &&
            armadaFilterJenis !== 'garasi' &&
            armadaFilterJenis !== 'beroperasi' &&
            armadaFilterJenis !== 'perawatan' &&
            item.jenis !== armadaFilterJenis
          ) {
            return false;
          }
          if (!armadaSearch.trim()) return true;
          const q = armadaSearch.trim().toLowerCase();
          return (
            item.plat_nomor.toLowerCase().includes(q) ||
            item.jenis.toLowerCase().includes(q)
          );
        }).sort((a, b) => bandingkanPlat(a.plat_nomor, b.plat_nomor, armadaSort));

        return (
        <div className="space-y-4">
          {armadaLoadError && (
            <Alert type="error" title="Gagal memuat data armada">
              {armadaLoadError}
            </Alert>
          )}
          <div className={`space-y-4 ${armadaLoadError ? 'hidden' : ''}`}>
            <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <input
                type="search"
                value={armadaSearch}
                onChange={(e) => setArmadaSearch(e.target.value)}
                aria-label="Cari armada"
                placeholder="Cari no. plat atau jenis kendaraan..."
                className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 text-base bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <div className="w-full sm:w-56 shrink-0">
                <Select
                  value={armadaFilterJenis}
                  onChange={(e) => setArmadaFilterJenis(e.target.value)}
                  aria-label="Filter armada"
                  className="text-base sm:text-base"
                >
                  <option value="">Semua Armada ({initialArmada.length})</option>
                  <option value="Dump Truck">Dump Truck</option>
                  <option value="Arm Roll Truck">Arm Roll Truck</option>
                  <option value="aktif">Aktivasi: Aktif</option>
                  <option value="nonaktif">Aktivasi: Nonaktif</option>
                  <option value="garasi">Status: Di Garasi</option>
                  <option value="beroperasi">Status: Dalam Operasional</option>
                  <option value="perawatan">Status: Dalam Perawatan</option>
                </Select>
              </div>
            </div>

            <TableCard
            className="min-w-0 [&_td]:py-2 [&_th]:normal-case [&_th]:tracking-normal"
            data={filteredArmada}
            columns={armadaColumns}
            keyExtractor={(item) => item.id}
            emptyMessage="Belum ada data armada yang sesuai."
            renderCard={(item) => (
              <Card padding="none" className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <span className="font-bold text-base text-gray-900 block">
                      {item.plat_nomor}
                    </span>
                    <p className="text-sm text-gray-600">{item.jenis} · {item.is_active ? 'Aktif' : 'Nonaktif'}</p>
                  </div>
                  <Badge status={item.status} size="sm" className="shrink-0" />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => openEditArmada(item)}
                    className="w-full"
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
                    className="w-full"
                  >
                    Hapus
                  </Button>
                </div>
              </Card>
            )}
            />
          </div>
        </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* KONTEN TAB TPS */}
      {/* ========================================================================= */}
      {activeTab === 'tps' && (() => {
        const filteredTps = initialTps.filter((t) => {
          if (tpsFilter === 'container' && !t.is_container) return false;
          if (tpsFilter === 'non_container' && t.is_container) return false;
          if (tpsFilter === 'aktif' && !t.is_active) return false;
          if (tpsFilter === 'nonaktif' && t.is_active) return false;
          if (!tpsSearch.trim()) return true;
          const q = tpsSearch.trim().toLowerCase();
          return (
            t.nama.toLowerCase().includes(q) ||
            (t.alamat || '').toLowerCase().includes(q)
          );
        }).sort((a, b) => a.nama.trim().localeCompare(b.nama.trim(), 'id', { numeric: true, sensitivity: 'base' }) * (tpsSort === 'asc' ? 1 : -1));

        const tpsColumns: Column<TpsItem>[] = [
          {
            key: 'nama',
            header: (
              <button
                type="button"
                onClick={() => setTpsSort((current) => current === 'asc' ? 'desc' : 'asc')}
                aria-label={`Urutkan nama TPS ${tpsSort === 'asc' ? 'Z ke A' : 'A ke Z'}`}
                className="-my-3.5 flex min-h-[44px] items-center gap-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
              >
                Nama TPS <span aria-hidden="true">{tpsSort === 'asc' ? '↑' : '↓'}</span>
              </button>
            ),
            sortDirection: tpsSort === 'asc' ? 'ascending' : 'descending',
            className: 'font-semibold [overflow-wrap:anywhere]',
          },
          {
            key: 'is_container',
            header: 'Jenis TPS',
            isSecondary: true,
            render: (t) => t.is_container ? 'Container' : '—',
          },
          {
            key: 'alamat',
            header: 'Alamat',
            isSecondary: true,
            render: (t) => t.alamat || '-',
            className: 'max-w-xs break-words',
          },
          {
            key: 'is_active',
            header: 'Status',
            render: (t) => (
              <Badge status={t.is_active ? 'success' : 'gray'} size="sm">
                {t.is_active ? 'Aktif' : 'Nonaktif'}
              </Badge>
            ),
          },
          {
            key: 'aksi',
            header: 'Aksi',
            className: 'text-right',
            render: (t) => (
              <div className="flex items-center justify-end gap-3 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => {
                    setEditingTps(t);
                    setEditTpsNama(t.nama);
                    setEditTpsAlamat(t.alamat || '');
                    setEditTpsAktif(t.is_active);
                    setEditTpsContainer(t.is_container);
                    setTpsError(null);
                  }}
                  className="min-h-[44px] min-w-[44px] rounded px-2 text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
                >
                  Ubah
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeletingTps(t);
                    setTpsError(null);
                  }}
                  className="min-h-[44px] min-w-[44px] rounded px-2 text-danger hover:underline focus-visible:outline-2 focus-visible:outline-danger cursor-pointer"
                >
                  Hapus
                </button>
              </div>
            ),
          },
        ];

        return (
          <div className="space-y-4">
            {tpsLoadError && (
              <Alert type="error" title="Gagal memuat data TPS">
                {tpsLoadError}
              </Alert>
            )}
            <div className={`space-y-4 ${tpsLoadError ? 'hidden' : ''}`}>
              <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
                <input
                  type="search"
                  value={tpsSearch}
                  onChange={(e) => setTpsSearch(e.target.value)}
                  aria-label="Cari TPS"
                  placeholder="Cari nama TPS atau alamat..."
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 text-base bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <div className="w-full sm:w-56 shrink-0">
                  <Select
                    value={tpsFilter}
                    onChange={(e) => setTpsFilter(e.target.value)}
                    aria-label="Filter TPS"
                    className="text-base sm:text-base"
                  >
                    <option value="">Semua TPS ({initialTps.length})</option>
                    <option value="container">Jenis: Container</option>
                    <option value="non_container">Jenis: Non-Container</option>
                    <option value="aktif">Status: Aktif</option>
                    <option value="nonaktif">Status: Nonaktif</option>
                  </Select>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setTpsSort((current) => current === 'asc' ? 'desc' : 'asc')}
                aria-label={`Urutkan nama TPS ${tpsSort === 'asc' ? 'Z ke A' : 'A ke Z'}`}
                className="min-h-[44px] text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary md:hidden"
              >
                Nama TPS: {tpsSort === 'asc' ? 'A–Z ↑' : 'Z–A ↓'}
              </button>
              <TableCard
                className="min-w-0 [&_td]:py-2 [&_th]:normal-case [&_th]:tracking-normal"
                data={filteredTps}
                columns={tpsColumns}
                keyExtractor={(t) => t.id}
                emptyMessage="Belum ada data TPS yang sesuai."
                renderCard={(t) => (
                  <Card padding="none" className="p-4 space-y-3">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                        <p className="font-semibold text-gray-900">{t.nama}</p>
                        {t.alamat && <p className="text-sm text-gray-600">{t.alamat}</p>}
                        {t.is_container && <p className="text-sm text-gray-600">Container</p>}
                      </div>
                      <Badge status={t.is_active ? 'success' : 'gray'} size="sm" className="shrink-0">
                        {t.is_active ? 'Aktif' : 'Nonaktif'}
                      </Badge>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          setEditingTps(t);
                          setEditTpsNama(t.nama);
                          setEditTpsAlamat(t.alamat || '');
                          setEditTpsAktif(t.is_active);
                          setEditTpsContainer(t.is_container);
                          setTpsError(null);
                        }}
                      >
                        Ubah
                      </Button>
                      <Button
                        type="button"
                        variant="danger"
                        size="sm"
                        onClick={() => {
                          setDeletingTps(t);
                          setTpsError(null);
                        }}
                      >
                        Hapus
                      </Button>
                    </div>
                  </Card>
                )}
              />
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* KONTEN TAB PENGGUNA */}
      {/* ========================================================================= */}
      {activeTab === 'pengguna' && (() => {
        const filteredUsers = initialUsers.filter((u) => {
          if (userFilterRole && u.role !== userFilterRole) return false;
          if (!userSearch.trim()) return true;
          const q = userSearch.trim().toLowerCase();
          return (
            u.nama_lengkap.toLowerCase().includes(q) ||
            u.username.toLowerCase().includes(q)
          );
        }).sort((a, b) => a.nama_lengkap.trim().localeCompare(b.nama_lengkap.trim(), 'id', { numeric: true, sensitivity: 'base' }) * (userSort === 'asc' ? 1 : -1));

        return (
        <div className="space-y-4">
          {usersLoadError && (
            <Alert type="error" title="Gagal memuat data pengguna">
              {usersLoadError}
            </Alert>
          )}
          <div className={`space-y-4 ${usersLoadError ? 'hidden' : ''}`}>
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3">
              <input
                type="search"
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                aria-label="Cari pengguna"
                placeholder="Cari nama lengkap atau nama pengguna..."
                className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 text-base bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <div className="w-full sm:w-56 shrink-0">
                <Select
                  value={userFilterRole}
                  onChange={(e) => setUserFilterRole(e.target.value)}
                  aria-label="Filter peran pengguna"
                  className="text-base sm:text-base"
                >
                  <option value="">Semua Peran ({initialUsers.length})</option>
                  <option value="sopir">Sopir</option>
                  <option value="kabid">Kepala Bidang Pengelolaan Sampah</option>
                  <option value="admin">Admin</option>
                </Select>
              </div>
            </div>

            <button
              type="button"
              onClick={() => setUserSort((current) => current === 'asc' ? 'desc' : 'asc')}
              aria-label={`Urutkan nama lengkap ${userSort === 'asc' ? 'Z ke A' : 'A ke Z'}`}
              className="min-h-[44px] text-sm font-semibold text-primary focus-visible:outline-2 focus-visible:outline-primary md:hidden"
            >
              Nama Lengkap: {userSort === 'asc' ? 'A–Z' : 'Z–A'}
            </button>
            <TableCard
            className="min-w-0 [&_td]:py-2 [&_th]:normal-case [&_th]:tracking-normal"
            data={filteredUsers}
            columns={penggunaColumns}
            keyExtractor={(user) => user.id}
            emptyMessage="Belum ada data akun pengguna yang sesuai."
            renderCard={(user) => {
              const isSelf = user.id === currentAdminId;
              return (
                <Card padding="none" className="p-4 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      <span className="font-bold text-base text-gray-900 block">
                        {user.nama_lengkap}
                      </span>
                      <span className="text-sm text-gray-600">
                        @{user.username}
                      </span>
                      <p className="text-sm text-gray-600">{formatRoleLabel(user.role)}</p>
                    </div>
                    <Badge status={user.is_active ? 'success' : 'gray'} size="sm" className="shrink-0">
                      {user.is_active ? 'Aktif' : 'Nonaktif'}
                    </Badge>
                  </div>

                  <p className="text-sm text-gray-600 [overflow-wrap:anywhere]">
                    Kata Sandi: <span className="text-gray-800">
                      {user.password_plain || '-'}
                    </span>
                  </p>

                  <div className="grid grid-cols-2 gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => openEditUser(user)}
                      className="w-full"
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
                        className="w-full"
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
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL 17: TAMBAH DATA ARMADA */}
      {/* ========================================================================= */}
      <Dialog
        isOpen={isAddArmadaOpen}
        onClose={() => setIsAddArmadaOpen(false)}
        title="Tambah Armada"
      >
        <form onSubmit={handleTambahArmada} noValidate className="space-y-4">
          {addArmadaError && (
            <Alert type="error" title="Gagal Menyimpan">
              {addArmadaError}
            </Alert>
          )}

          <div>
            <label htmlFor="add-armada-plat" className="block text-sm font-semibold text-gray-800 mb-1.5">
              No. Plat
            </label>
            <Input
              id="add-armada-plat"
              type="text"
              placeholder="Contoh: E 1234 AB"
              value={addPlat}
              onChange={(e) => setAddPlat(e.target.value.toUpperCase())}
              disabled={addArmadaLoading}
              className="text-base sm:text-base uppercase"
              required
            />
          </div>

          <div>
            <label htmlFor="add-armada-jenis" className="block text-sm font-semibold text-gray-800 mb-1.5">
              Jenis Kendaraan
            </label>
            <Select
              id="add-armada-jenis"
              value={addJenis}
              onChange={(e) => setAddJenis(e.target.value)}
              disabled={addArmadaLoading}
              className="text-base sm:text-base"
            >
              <option value="Dump Truck">Dump Truck</option>
              <option value="Arm Roll Truck">Arm Roll Truck</option>
            </Select>
          </div>

          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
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
        title="Ubah Armada"
      >
        <form onSubmit={handleUbahArmada} noValidate className="space-y-4">
          {editArmadaError && (
            <Alert type="error" title="Gagal Memperbarui">
              {editArmadaError}
            </Alert>
          )}

          <div>
            <label htmlFor="edit-armada-plat" className="block text-sm font-semibold text-gray-800 mb-1.5">
              No. Plat
            </label>
            <Input
              id="edit-armada-plat"
              type="text"
              value={editPlat}
              onChange={(e) => setEditPlat(e.target.value.toUpperCase())}
              disabled={editArmadaLoading}
              className="text-base sm:text-base uppercase"
              required
            />
          </div>

          <div>
            <label htmlFor="edit-armada-jenis" className="block text-sm font-semibold text-gray-800 mb-1.5">
              Jenis Kendaraan
            </label>
            <Select
              id="edit-armada-jenis"
              value={editJenis}
              onChange={(e) => setEditJenis(e.target.value)}
              disabled={editArmadaLoading}
              className="text-base sm:text-base"
            >
              <option value="Dump Truck">Dump Truck</option>
              <option value="Arm Roll Truck">Arm Roll Truck</option>
              <option value="Compactor">Compactor</option>
              <option value="Pickup">Pickup</option>
              <option value="Truk Roda 3">Truk Roda 3</option>
            </Select>
          </div>

          <div>
            <label htmlFor="edit-armada-status" className="block text-sm font-semibold text-gray-800 mb-1.5">
              Status Operasional
            </label>
            <Select
              id="edit-armada-status"
              value={editStatus}
              onChange={(e) => setEditStatus(e.target.value as 'garasi' | 'beroperasi' | 'perawatan')}
              disabled={editArmadaLoading}
              className="text-base sm:text-base"
            >
              <option value="beroperasi">Dalam Operasional</option>
              <option value="garasi">Di Garasi</option>
              <option value="perawatan">Dalam Perawatan</option>
            </Select>
          </div>

          <Select
            id="edit-armada-aktif"
            label="Status Armada"
            className="text-base sm:text-base"
            value={editArmadaActive ? 'aktif' : 'nonaktif'}
            onChange={(e) => setEditArmadaActive(e.target.value === 'aktif')}
            disabled={editArmadaLoading}
          >
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </Select>

          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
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
        title="Hapus Armada"
      >
        <div className="space-y-4">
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

          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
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
        title="Tambah Pengguna"
      >
        <form onSubmit={handleTambahPengguna} noValidate className="space-y-4">
          {addUserError && (
            <Alert type="error" title="Gagal Menyimpan">
              {addUserError}
            </Alert>
          )}

          <div>
            <label htmlFor="add-pengguna-nama" className="block text-sm font-semibold text-gray-800 mb-1.5">
              Nama Lengkap
            </label>
            <Input
              id="add-pengguna-nama"
              type="text"
              placeholder="Nama lengkap petugas"
              value={addNama}
              onChange={(e) => {
                const raw = e.target.value;
                setAddNama(raw.replace(/\d+/g, ''));
                if (/\d/.test(raw)) {
                  setAddUserError('Nama lengkap hanya boleh berisi huruf tanpa angka.');
                } else if (addUserError === 'Nama lengkap hanya boleh berisi huruf tanpa angka.') {
                  setAddUserError(null);
                }
              }}
              disabled={addUserLoading}
              className="text-base sm:text-base"
              required
            />
          </div>

          <div>
            <label htmlFor="add-pengguna-username" className="block text-sm font-semibold text-gray-800 mb-1.5">
              Nama Pengguna
            </label>
            <Input
              id="add-pengguna-username"
              type="text"
              placeholder="Nama pengguna untuk masuk"
              value={addUsername}
              onChange={(e) => setAddUsername(e.target.value.toLowerCase())}
              disabled={addUserLoading}
              className="text-base sm:text-base lowercase"
              required
            />
          </div>

          <div>
            <label htmlFor="add-pengguna-password" className="block text-sm font-semibold text-gray-800 mb-1.5">
              Kata Sandi
            </label>
            <Input
              id="add-pengguna-password"
              type="password"
              placeholder="••••••••"
              value={addPassword}
              onChange={(e) => setAddPassword(e.target.value)}
              disabled={addUserLoading}
              className="text-base sm:text-base"
              required
            />
          </div>

          <div>
            <label htmlFor="add-pengguna-role" className="block text-sm font-semibold text-gray-800 mb-1.5">
              Peran
            </label>
            <Select
              id="add-pengguna-role"
              value={addRole}
              onChange={(e) => setAddRole(e.target.value as 'sopir' | 'kabid' | 'admin')}
              disabled={addUserLoading}
              className="text-base sm:text-base"
            >
              <option value="sopir">Sopir</option>
              <option value="kabid">Kepala Bidang Pengelolaan Sampah</option>
              <option value="admin">Admin</option>
            </Select>
          </div>

          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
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
        title="Ubah Pengguna"
      >
        <form onSubmit={handleUbahPengguna} noValidate className="space-y-4">
          {editUserError && (
            <Alert type="error" title="Gagal Memperbarui">
              {editUserError}
            </Alert>
          )}

          <div>
            <label htmlFor="edit-pengguna-nama" className="block text-sm font-semibold text-gray-800 mb-1.5">
              Nama Lengkap
            </label>
            <Input
              id="edit-pengguna-nama"
              type="text"
              value={editNama}
              onChange={(e) => {
                const raw = e.target.value;
                setEditNama(raw.replace(/\d+/g, ''));
                if (/\d/.test(raw)) {
                  setEditUserError('Nama lengkap hanya boleh berisi huruf tanpa angka.');
                } else if (editUserError === 'Nama lengkap hanya boleh berisi huruf tanpa angka.') {
                  setEditUserError(null);
                }
              }}
              disabled={editUserLoading}
              className="text-base sm:text-base"
              required
            />
          </div>

          <Input
            id="edit-pengguna-username"
            label="Nama Pengguna"
            value={editUsername}
            onChange={(e) => setEditUsername(e.target.value)}
            disabled={editUserLoading}
            maxLength={30}
            autoCapitalize="none"
            spellCheck={false}
            className="text-base sm:text-base"
            helperText="3–30 karakter: huruf, angka, titik, garis bawah, atau minus. Gunakan nama pengguna baru untuk masuk setelah disimpan."
            required
          />

          <div>
            <label htmlFor="edit-pengguna-password" className="block text-sm font-semibold text-gray-800 mb-1.5">
              Kata Sandi
            </label>
            <Input
              id="edit-pengguna-password"
              type="password"
              placeholder="Kosongkan jika tidak diubah"
              value={editUserPassword}
              onChange={(e) => setEditUserPassword(e.target.value)}
              disabled={editUserLoading}
              className="text-base sm:text-base"
            />
          </div>

          <div>
            <label htmlFor="edit-pengguna-role" className="block text-sm font-semibold text-gray-800 mb-1.5">
              Peran
            </label>
            <Select
              id="edit-pengguna-role"
              value={editUserRole}
              onChange={(e) => setEditUserRole(e.target.value as 'sopir' | 'kabid' | 'admin')}
              disabled={editUserLoading || editingUser?.id === currentAdminId}
              className="text-base sm:text-base"
            >
              <option value="sopir">Sopir</option>
              <option value="kabid">Kepala Bidang Pengelolaan Sampah</option>
              <option value="admin">Admin</option>
            </Select>
          </div>

          <Select
            id="edit-pengguna-aktif"
            label="Status Akun"
            className="text-base sm:text-base"
            value={editUserActive ? 'aktif' : 'nonaktif'}
            onChange={(e) => setEditUserActive(e.target.value === 'aktif')}
            disabled={editUserLoading || editingUser?.id === currentAdminId}
          >
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </Select>

          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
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
        title="Hapus Pengguna"
      >
        <div className="space-y-4">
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

          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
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
          if (jadwalFilterPlat.startsWith('sesi:')) {
            const targetSesi = jadwalFilterPlat.slice(5);
            if (j.keterangan !== targetSesi && j.sesi_2 !== targetSesi) return false;
          } else if (jadwalFilterPlat.startsWith('hari:')) {
            const targetHari = jadwalFilterPlat.slice(5) as
              | 'senin'
              | 'selasa'
              | 'rabu'
              | 'kamis'
              | 'jumat'
              | 'sabtu'
              | 'minggu';
            if (!j[targetHari]) return false;
          } else if (jadwalFilterPlat === 'jenis:Arm Roll') {
            if (!j.jenis_armada.toLowerCase().includes('arm')) return false;
          } else if (jadwalFilterPlat === 'jenis:Dump Truck') {
            if (j.jenis_armada.toLowerCase().includes('arm')) return false;
          } else if (jadwalFilterPlat && j.plat_nomor !== jadwalFilterPlat) {
            return false;
          }
          if (!jadwalSearch.trim()) return true;
          const q = jadwalSearch.trim().toLowerCase();
          return (
            j.pengemudi.toLowerCase().includes(q) ||
            j.plat_nomor.toLowerCase().includes(q) ||
            j.lokasi.toLowerCase().includes(q) ||
            (j.pengangkut || '').toLowerCase().includes(q)
          );
        }).sort((a, b) => bandingkanPlat(a.plat_nomor, b.plat_nomor, jadwalSort));

        const openEditJadwal = (j: JadwalItem) => {
          setEditingJadwal(j);
          const matchedSopir = initialSopir.find(
            (s) => j.sopir_id ? s.id === j.sopir_id : s.nama.trim().toLowerCase() === j.pengemudi.trim().toLowerCase()
          );
          const matchedArmada = initialArmada.find((a) => a.plat_nomor === j.plat_nomor);
          setJadwalSopirId(matchedSopir?.id || '');
          setJadwalArmadaId(j.armada_id || matchedSopir?.armada_id || matchedArmada?.id || initialArmada[0]?.id || '');
          setJadwalPengemudi(j.pengemudi);
          setJadwalPengangkut(j.pengangkut || '');
          setJadwalTpsItems([
            {
              lokasi: j.lokasi,
              senin: j.senin,
              selasa: j.selasa,
              rabu: j.rabu,
              kamis: j.kamis,
              jumat: j.jumat,
              sabtu: j.sabtu,
              minggu: j.minggu,
              keterangan: j.keterangan === 'Pagi' || j.keterangan === 'Siang' ? j.keterangan : '',
              sesi_2: j.sesi_2 === 'Pagi' || j.sesi_2 === 'Siang' ? j.sesi_2 : '',
            },
          ]);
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
            key: 'plat_nomor',
            header: (
              <button
                type="button"
                onClick={() => setJadwalSort((current) => (current === 'asc' ? 'desc' : 'asc'))}
                aria-label={`Urutkan armada ${jadwalSort === 'asc' ? 'besar ke kecil' : 'kecil ke besar'}`}
                className="-my-3.5 flex min-h-[44px] items-center gap-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
              >
                Armada
                <svg aria-hidden="true" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.75}>
                  <path
                    d={jadwalSort === 'asc' ? 'm5 11 5-5 5 5M10 6v10' : 'm5 9 5 5 5-5M10 14V4'}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            ),
            sortDirection: jadwalSort === 'asc' ? 'ascending' : 'descending',
            render: (j) => (
              <div>
                  <span className="font-semibold text-sm text-gray-900 block">{j.plat_nomor}</span>
                  <span className="text-xs text-gray-600">{j.jenis_armada}</span>
              </div>
            ),
          },
          {
            key: 'pengemudi',
            header: 'Sopir',
            render: (j) => (
              <div>
                  <span className="font-semibold text-sm text-gray-900 block">{j.pengemudi}</span>
                {j.pengangkut && (
                    <span className="hidden max-w-[200px] text-xs text-gray-600 lg:block [overflow-wrap:anywhere]">
                    Personel: {j.pengangkut}
                  </span>
                )}
              </div>
            ),
          },
          {
            key: 'lokasi',
            header: 'TPS / Lokasi Diangkut',
            render: (j) => (
              <span className="text-sm font-medium text-gray-900 [overflow-wrap:anywhere]">{j.lokasi}</span>
            ),
          },
          {
            key: 'hari',
            header: 'Hari Pengangkutan',
            isSecondary: true,
            render: (j) => (
              <span className="text-sm text-gray-700">{dayLabels(j).join(', ')}</span>
            ),
          },
          {
            key: 'sesi',
            header: 'Sesi',
            isSecondary: true,
            render: (j) => {
              if (!j.keterangan && !j.sesi_2) {
                return <span className="text-sm text-gray-600">Belum diatur</span>;
              }
              return (
                <div className="space-y-1 text-sm text-gray-700">
                  {j.keterangan && (
                    <span className="block">
                      Sesi 1: {formatSesiLabel(j.keterangan)}
                    </span>
                  )}
                  {j.sesi_2 && (
                    <span className="block">
                      Sesi 2: {formatSesiLabel(j.sesi_2)}
                    </span>
                  )}
                </div>
              );
            },
          },
          {
            key: 'aksi',
            header: 'Aksi',
            className: 'text-right',
            render: (j) => (
              <div className="flex items-center justify-end gap-3 text-sm font-medium">
                <button type="button" onClick={() => openEditJadwal(j)} className="min-h-[44px] min-w-[44px] rounded px-2 text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer">
                  Ubah
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeletingJadwal(j);
                    setJadwalError(null);
                  }}
                  className="min-h-[44px] min-w-[44px] rounded px-2 text-danger hover:underline focus-visible:outline-2 focus-visible:outline-danger cursor-pointer"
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
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
              <input
                type="search"
                value={jadwalSearch}
                onChange={(e) => setJadwalSearch(e.target.value)}
                aria-label="Cari jadwal"
                placeholder="Cari sopir, plat nomor, atau lokasi TPS..."
                className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 text-base bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
              />
              <div className="w-full sm:w-64 shrink-0">
                <Select
                  value={jadwalFilterPlat}
                  onChange={(e) => setJadwalFilterPlat(e.target.value)}
                  aria-label="Filter jadwal armada"
                  className="text-base sm:text-base"
                >
                  <option value="">Semua Jadwal Armada ({initialJadwal.length})</option>
                  <optgroup label="Sesi">
                    <option value="sesi:Pagi">Sesi: Pagi (06.00–11.00 WIB)</option>
                    <option value="sesi:Siang">Sesi: Siang (11.00–16.00 WIB)</option>
                  </optgroup>
                  <optgroup label="Hari Pengangkutan">
                    <option value="hari:senin">Hari: Senin</option>
                    <option value="hari:selasa">Hari: Selasa</option>
                    <option value="hari:rabu">Hari: Rabu</option>
                    <option value="hari:kamis">Hari: Kamis</option>
                    <option value="hari:jumat">Hari: Jumat</option>
                    <option value="hari:sabtu">Hari: Sabtu</option>
                    <option value="hari:minggu">Hari: Minggu</option>
                  </optgroup>
                  <optgroup label="Armada">
                    <option value="jenis:Arm Roll">Arm Roll Truck</option>
                    <option value="jenis:Dump Truck">Dump Truck</option>
                  </optgroup>
                </Select>
              </div>
            </div>

            <TableCard
              className="min-w-0 [&_td]:py-2 [&_th]:normal-case [&_th]:tracking-normal"
              data={filteredJadwal}
              columns={jadwalColumns}
              keyExtractor={(j) => j.id}
              emptyMessage="Belum ada data jadwal pengangkutan."
              renderCard={(j) => (
                <Card padding="none" className="p-4 space-y-3 [overflow-wrap:anywhere]">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-semibold text-base text-gray-900">{j.lokasi}</p>
                      <p className="text-sm text-gray-700">{j.plat_nomor} · {j.jenis_armada}</p>
                      <p className="text-sm text-gray-700">{j.pengemudi}</p>
                    </div>
                    <span className="shrink-0 text-xs text-gray-600">
                      {hitungPengangkutanMingguan(j)}×/minggu
                    </span>
                  </div>
                  <div className="space-y-1 text-sm text-gray-600">
                    <p>{dayLabels(j).join(', ')}</p>
                    {j.keterangan && <p>Sesi 1: {formatSesiLabel(j.keterangan)}</p>}
                    {j.sesi_2 && <p>Sesi 2: {formatSesiLabel(j.sesi_2)}</p>}
                  </div>
                  <div className="grid grid-cols-2 gap-2">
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

      {/* MODAL TAMBAH / UBAH JADWAL ARMADA */}
      <Dialog
        isOpen={isAddJadwalOpen}
        onClose={() => setIsAddJadwalOpen(false)}
        title={editingJadwal ? 'Ubah Jadwal' : 'Tambah Jadwal'}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setJadwalError(null);
            if (jadwalTpsItems.length === 0) {
              setJadwalError('Pilih minimal 1 TPS / lokasi.');
              return;
            }
            for (const item of jadwalTpsItems) {
              const days = [
                item.senin, item.selasa, item.rabu, item.kamis,
                item.jumat, item.sabtu, item.minggu,
              ].filter(Boolean).length;
              if (days === 0) {
                setJadwalError(`Pilih minimal 1 hari pengangkutan untuk TPS "${item.lokasi}".`);
                return;
              }
              if (!item.keterangan) {
                setJadwalError(`Pilih Sesi 1 untuk TPS "${item.lokasi}".`);
                return;
              }
              if (item.sesi_2 && item.sesi_2 === item.keterangan) {
                setJadwalError(`Sesi 2 harus berbeda dari Sesi 1 untuk TPS "${item.lokasi}".`);
                return;
              }
            }
            setJadwalLoading(true);
            try {
              const firstItem = jadwalTpsItems[0];
              const payload = editingJadwal
                ? {
                    sopir_id: jadwalSopirId || null,
                    armada_id: jadwalArmadaId,
                    pengemudi: jadwalPengemudi,
                    pengangkut: jadwalPengangkut || null,
                    lokasi: firstItem.lokasi,
                    senin: firstItem.senin,
                    selasa: firstItem.selasa,
                    rabu: firstItem.rabu,
                    kamis: firstItem.kamis,
                    jumat: firstItem.jumat,
                    sabtu: firstItem.sabtu,
                    minggu: firstItem.minggu,
                    keterangan: firstItem.keterangan,
                    sesi_2: firstItem.sesi_2 || null,
                  }
                : {
                    sopir_id: jadwalSopirId || null,
                    armada_id: jadwalArmadaId,
                    pengemudi: jadwalPengemudi,
                    pengangkut: jadwalPengangkut || null,
                    items: jadwalTpsItems.map((it) => ({
                      ...it,
                      sesi_2: it.sesi_2 || null,
                    })),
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

          <div className="[&_input]:min-h-[44px] [&_input]:text-base [&_button]:min-h-[44px]">
            <label htmlFor="jadwal-pilih-sopir" className="block text-sm font-semibold text-gray-800 mb-1.5">
              Pilih Sopir <span className="text-danger">*</span>
            </label>
            <SearchableSelect
              id="jadwal-pilih-sopir"
              ariaLabel="Pilih Sopir"
              value={jadwalSopirId}
              onChange={(sid) => {
                setJadwalSopirId(sid);
                const sopir = initialSopir.find((s) => s.id === sid);
                if (sopir) {
                  setJadwalPengemudi(sopir.nama);
                  setJadwalArmadaId(sopir.armada_id || '');
                  const arm = initialArmada.find((a) => a.id === sopir.armada_id);
                  setJadwalPengangkut(
                    arm && !arm.jenis.toLowerCase().includes('arm')
                      ? sopir.personil.join(', ')
                      : ''
                  );
                } else {
                  setJadwalPengemudi('');
                  setJadwalArmadaId('');
                  setJadwalPengangkut('');
                }
              }}
              options={[
                { value: '', label: '-- Pilih Sopir --' },
                ...initialSopir
                  .filter((s) => s.is_active || s.id === jadwalSopirId)
                  .map((s) => {
                    const arm = initialArmada.find((a) => a.id === s.armada_id);
                    return {
                      value: s.id,
                      label: `${s.nama}${arm ? ` (${arm.plat_nomor} — ${arm.jenis})` : ' (Belum ada armada)'}${s.profile_id ? '' : ' — Belum terhubung ke akun'}`,
                    };
                  }),
              ]}
              placeholder="-- Pilih Sopir --"
              searchPlaceholder="Cari nama sopir atau plat nomor..."
              emptyText="Sopir tidak ditemukan."
              disabled={jadwalLoading}
            />
          </div>

          {(() => {
            const selectedArmada = initialArmada.find((a) => a.id === jadwalArmadaId);
            return (
              <div className="space-y-1 text-sm [overflow-wrap:anywhere]">
                <div className="space-y-1">
                  <span className="text-gray-600">Armada dari data sopir</span>
                  {selectedArmada ? (
                    <p className="font-semibold text-gray-900">
                      {selectedArmada.plat_nomor} — {selectedArmada.jenis}
                    </p>
                  ) : (
                    <span className="text-amber-700 font-medium">
                      Sopir belum memiliki armada (atur di tab Sopir)
                    </span>
                  )}
                </div>
                {jadwalPengangkut && (
                  <div>
                    <span className="text-gray-600">Personel: </span>
                    <span className="text-gray-800">{jadwalPengangkut}</span>
                  </div>
                )}
              </div>
            );
          })()}

          <div className="space-y-1.5 [&_input]:min-h-[44px] [&_input]:text-base [&_button]:min-h-[44px]">
            <label htmlFor="jadwal-pilih-tps" className="block text-sm font-semibold text-gray-800">
              TPS / Lokasi yang Diangkut <span className="text-danger">*</span>
            </label>
            <SearchableSelect
              id="jadwal-pilih-tps"
              ariaLabel="TPS / Lokasi yang Diangkut"
              value={editingJadwal ? (jadwalTpsItems[0]?.lokasi || '') : ''}
              onChange={(val) => {
                if (jadwalLoading) return;
                const v = val.trim();
                if (!v) return;
                if (editingJadwal) {
                  setJadwalTpsItems((prev) =>
                    prev.length > 0
                      ? [{ ...prev[0], lokasi: v }]
                      : [
                          {
                            lokasi: v,
                            senin: false,
                            selasa: false,
                            rabu: false,
                            kamis: false,
                            jumat: false,
                            sabtu: false,
                            minggu: false,
                            keterangan: '',
                            sesi_2: '',
                          },
                        ]
                  );
                  return;
                }
                const key = v.toLowerCase();
                setJadwalTpsItems((prev) =>
                  prev.some((p) => p.lokasi.trim().toLowerCase() === key)
                    ? prev
                    : [
                        ...prev,
                        {
                          lokasi: v,
                          senin: false,
                          selasa: false,
                          rabu: false,
                          kamis: false,
                          jumat: false,
                          sabtu: false,
                          minggu: false,
                          keterangan: '',
                          sesi_2: '',
                        },
                      ]
                );
              }}
              options={(() => {
                const map = new Map<string, string>();
                for (const t of tpsOptions) {
                  map.set(t.value, t.label);
                }
                const usedInJadwal = new Set(
                  initialJadwal
                    .filter((j) => !editingJadwal || j.id !== editingJadwal.id)
                    .map((j) => j.lokasi.trim().toLowerCase())
                );
                const selected = editingJadwal
                  ? new Set<string>()
                  : new Set(jadwalTpsItems.map((s) => s.lokasi.trim().toLowerCase()));
                return Array.from(map.entries())
                  .map(([value, label]) => ({ value, label }))
                  .filter((o) => {
                    const key = o.value.trim().toLowerCase();
                    return !selected.has(key) && !usedInJadwal.has(key);
                  })
                  .sort((a, b) => a.label.localeCompare(b.label, 'id'));
              })()}
              placeholder="Pilih TPS / lokasi..."
              searchPlaceholder="Cari nama TPS..."
              emptyText="Semua TPS sudah dijadwalkan atau tidak ditemukan."
              disabled={jadwalLoading}
            />
            {jadwalTpsItems.length > 0 && (
              <div className="space-y-3 pt-1" aria-label="TPS terpilih">
                {jadwalTpsItems.map((item, itemIdx) => {
                  const itemDays = [
                    item.senin, item.selasa, item.rabu, item.kamis,
                    item.jumat, item.sabtu, item.minggu,
                  ].filter(Boolean).length;
                  return (
                    <div
                      key={item.lokasi}
                      className="border-t border-gray-200 pt-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <span className="text-sm font-semibold text-gray-900 [overflow-wrap:anywhere] block">
                            {item.lokasi}
                          </span>
                          <span className="text-xs text-gray-600">
                            {itemDays} kali per minggu
                          </span>
                        </div>
                        {!editingJadwal && (
                          <button
                            type="button"
                            aria-label={`Hapus TPS ${item.lokasi}`}
                            disabled={jadwalLoading}
                            onClick={() =>
                              setJadwalTpsItems((prev) =>
                                prev.filter((_, idx) => idx !== itemIdx)
                              )
                            }
                            className="min-h-[44px] min-w-[44px] shrink-0 flex items-center justify-center rounded-lg text-gray-500 hover:text-danger focus-visible:outline-2 focus-visible:outline-danger cursor-pointer disabled:opacity-50"
                          >
                            <span aria-hidden="true" className="text-base leading-none">×</span>
                          </button>
                        )}
                      </div>

                      <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
                        {(
                          [
                            ['senin', 'Sen'],
                            ['selasa', 'Sel'],
                            ['rabu', 'Rab'],
                            ['kamis', 'Kam'],
                            ['jumat', 'Jum'],
                            ['sabtu', 'Sab'],
                            ['minggu', 'Min'],
                          ] as const
                        ).map(([key, label]) => (
                          <label
                            key={key}
                            className={`flex min-h-[44px] items-center justify-center gap-1 px-1 py-2 rounded-md border text-sm font-medium cursor-pointer select-none ${
                              item[key]
                                ? 'bg-white border-primary text-primary-dark font-semibold'
                                : 'bg-white/70 border-gray-200 text-gray-600'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={item[key]}
                              onChange={(e) =>
                                setJadwalTpsItems((prev) =>
                                  prev.map((row, idx) =>
                                    idx === itemIdx ? { ...row, [key]: e.target.checked } : row
                                  )
                                )
                              }
                              className="h-4 w-4 accent-primary focus-visible:outline-2 focus-visible:outline-primary"
                            />
                            <span>{label}</span>
                          </label>
                        ))}
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <Select
                          id={`jadwal-tps-${itemIdx}-sesi-1`}
                          label="Sesi 1"
                          required
                          requiredIndicator
                          value={item.keterangan}
                          onChange={(e) => {
                            const v = e.target.value;
                            setJadwalTpsItems((prev) =>
                              prev.map((row, idx) =>
                                idx === itemIdx
                                  ? {
                                      ...row,
                                      keterangan: v,
                                      sesi_2: v && v === row.sesi_2 ? '' : row.sesi_2,
                                    }
                                  : row
                              )
                            );
                          }}
                          disabled={jadwalLoading}
                          className="text-base sm:text-base"
                        >
                          <option value="">Pilih sesi</option>
                          <option value="Pagi">Pagi (06.00–11.00 WIB)</option>
                          <option value="Siang">Siang (11.00–16.00 WIB)</option>
                        </Select>

                        <Select
                          id={`jadwal-tps-${itemIdx}-sesi-2`}
                          label="Sesi 2 (opsional)"
                          value={item.sesi_2}
                          onChange={(e) => {
                            const v = e.target.value;
                            setJadwalTpsItems((prev) =>
                              prev.map((row, idx) =>
                                idx === itemIdx ? { ...row, sesi_2: v } : row
                              )
                            );
                          }}
                          disabled={jadwalLoading}
                          className="text-base sm:text-base"
                        >
                          <option value="">Tidak ada sesi kedua</option>
                          <option value="Pagi" disabled={item.keterangan === 'Pagi'}>
                            Pagi (06.00–11.00 WIB)
                          </option>
                          <option value="Siang" disabled={item.keterangan === 'Siang'}>
                            Siang (11.00–16.00 WIB)
                          </option>
                        </Select>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="space-y-1">
              {!editingJadwal && (
                <p className="text-xs text-gray-600">
                  Bisa pilih lebih dari satu TPS. Hari dan sesi dapat diatur masing-masing per TPS.
                </p>
              )}
              {(() => {
                const totalKali = jadwalTpsItems.reduce((sum, item) => {
                  const days = [
                    item.senin, item.selasa, item.rabu, item.kamis,
                    item.jumat, item.sabtu, item.minggu,
                  ].filter(Boolean).length;
                  return sum + days;
                }, 0);
                return (
                  <p role="status" aria-live="polite" aria-atomic="true" className="text-sm text-gray-700 pt-1">
                    Total pengangkutan: <span className="font-semibold">{totalKali} kali per minggu</span>
                    <span className="block text-xs text-gray-600">
                      Akumulasi dari {jadwalTpsItems.length} TPS terpilih (2 sesi di hari yang sama tetap dihitung 1 hari)
                    </span>
                  </p>
                );
              })()}
            </div>
          </div>

          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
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
        title="Hapus Jadwal"
      >
        <div className="space-y-4">
          {jadwalError && <Alert type="error" title="Gagal">{jadwalError}</Alert>}
          <p className="text-sm text-gray-700">
            Hapus jadwal pengangkutan <strong>{deletingJadwal?.lokasi}</strong> untuk armada{' '}
            <span className="font-semibold">{deletingJadwal?.plat_nomor}</span>?
          </p>
          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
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
      {/* ========================================================================= */}
      {/* KONTEN TAB SOPIR */}
      {/* ========================================================================= */}
      {activeTab === 'sopir' && (() => {
        const armadaById = new Map(initialArmada.map((a) => [a.id, a]));
        const filteredSopir = initialSopir.filter((s) => {
          const arm = s.armada_id ? armadaById.get(s.armada_id) : undefined;
          if (sopirFilterArmada && arm?.jenis !== sopirFilterArmada) {
            return false;
          }
          if (!sopirSearch.trim()) return true;
          const q = sopirSearch.trim().toLowerCase();
          return (
            s.nama.toLowerCase().includes(q) ||
            (s.no_hp || '').toLowerCase().includes(q) ||
            (arm?.plat_nomor || '').toLowerCase().includes(q) ||
            s.personil.some((p) => p.toLowerCase().includes(q))
          );
        }).sort((a, b) => {
          const cmp = a.nama.localeCompare(b.nama, 'id', { sensitivity: 'base' });
          return sopirSort === 'asc' ? cmp : -cmp;
        });

        const openEditSopir = (s: SopirItem) => {
          setEditingSopir(s);
          setSopirNama(s.nama);
          setSopirProfileId(s.profile_id || '');
          setSopirArmadaId(s.armada_id || '');
          setSopirNoHp(s.no_hp || '');
          setSopirPersonilList(s.personil || []);
          setSopirPersonilInput('');
          setSopirActive(s.is_active);
          setSopirError(null);
          setIsSopirModalOpen(true);
        };

        const sopirColumns: Column<SopirItem>[] = [
          {
            key: 'nama',
            header: (
              <button
                type="button"
                onClick={() => setSopirSort((current) => (current === 'asc' ? 'desc' : 'asc'))}
                aria-label={`Urutkan nama sopir ${sopirSort === 'asc' ? 'Z ke A' : 'A ke Z'}`}
                className="-my-3.5 flex min-h-[44px] items-center gap-2 text-left cursor-pointer focus-visible:outline-2 focus-visible:outline-primary"
              >
                Nama Sopir
                <svg aria-hidden="true" className="h-4 w-4 shrink-0" viewBox="0 0 20 20" fill="none" stroke="currentColor" strokeWidth={1.75}>
                  <path
                    d={sopirSort === 'asc' ? 'm5 11 5-5 5 5M10 6v10' : 'm5 9 5 5 5-5M10 14V4'}
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              </button>
            ),
            sortDirection: sopirSort === 'asc' ? 'ascending' : 'descending',
            render: (s) => (
              <div>
                <span className="font-semibold text-sm text-gray-900">{s.nama}</span>
                <p className="text-xs text-gray-600">
                  {initialUsers.find((u) => u.id === s.profile_id)?.username || 'Belum terhubung ke akun'}
                </p>
              </div>
            ),
          },
          {
            key: 'armada',
            header: 'Armada',
            render: (s) => {
              const arm = s.armada_id ? armadaById.get(s.armada_id) : undefined;
              if (!arm) return <span className="text-sm text-gray-600">Belum dipilih</span>;
              return (
                <div>
                  <span className="font-semibold text-sm text-gray-900 block">{arm.plat_nomor}</span>
                  <span className="text-xs text-gray-600">{arm.jenis}</span>
                </div>
              );
            },
          },
          {
            key: 'no_hp',
            header: 'Nomor HP',
            isSecondary: true,
            render: (s) => <span className="text-sm text-gray-800">{s.no_hp || '-'}</span>,
          },
          {
            key: 'personil',
            header: 'Personel',
            isSecondary: true,
            render: (s) => {
              const arm = s.armada_id ? armadaById.get(s.armada_id) : undefined;
              const isDumpTruck = arm ? !arm.jenis.toLowerCase().includes('arm') : false;
              if (!isDumpTruck) return <span className="text-sm text-gray-600">-</span>;
              if (!s.personil || s.personil.length === 0) {
                return <span className="text-sm text-gray-600">Belum ada personel</span>;
              }
              return (
                <span className="block max-w-[260px] text-sm text-gray-700 [overflow-wrap:anywhere]">
                  {s.personil.join(', ')}
                </span>
              );
            },
          },
          {
            key: 'is_active',
            header: 'Status',
            render: (s) => (
              <Badge status={s.is_active ? 'success' : 'gray'} size="sm">
                {s.is_active ? 'Aktif' : 'Nonaktif'}
              </Badge>
            ),
          },
          {
            key: 'aksi',
            header: 'Aksi',
            className: 'text-right',
            render: (s) => (
              <div className="flex items-center justify-end gap-3 text-sm font-medium">
                <button
                  type="button"
                  onClick={() => openEditSopir(s)}
                  className="min-h-[44px] min-w-[44px] rounded px-2 text-primary hover:underline focus-visible:outline-2 focus-visible:outline-primary cursor-pointer"
                >
                  Ubah
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setDeletingSopir(s);
                    setSopirError(null);
                  }}
                  className="min-h-[44px] min-w-[44px] rounded px-2 text-danger hover:underline focus-visible:outline-2 focus-visible:outline-danger cursor-pointer"
                >
                  Hapus
                </button>
              </div>
            ),
          },
        ];

        return (
          <div className="space-y-4">
            {sopirLoadError && (
              <Alert type="error" title="Gagal memuat data sopir">
                {sopirLoadError}
              </Alert>
            )}
            <div className={`space-y-4 ${sopirLoadError ? 'hidden' : ''}`}>
              <div className="flex flex-col sm:flex-row sm:flex-wrap items-stretch sm:items-center gap-3">
                <input
                  type="search"
                  value={sopirSearch}
                  onChange={(e) => setSopirSearch(e.target.value)}
                  aria-label="Cari sopir"
                  placeholder="Cari nama sopir, nomor HP, plat armada, atau personel..."
                  className="flex-1 min-w-0 min-h-[44px] px-3.5 py-2 text-base bg-white border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-primary"
                />
                <div className="w-full sm:w-56 shrink-0">
                  <Select
                    value={sopirFilterArmada}
                    onChange={(e) => setSopirFilterArmada(e.target.value)}
                    aria-label="Filter armada sopir"
                    className="text-base sm:text-base"
                  >
                    <option value="">Semua Armada ({initialSopir.length})</option>
                    <option value="Dump Truck">Dump Truck</option>
                    <option value="Arm Roll Truck">Arm Roll Truck</option>
                  </Select>
                </div>
              </div>

              <TableCard
                className="min-w-0 [&_td]:py-2 [&_th]:normal-case [&_th]:tracking-normal"
                data={filteredSopir}
                columns={sopirColumns}
                keyExtractor={(s) => s.id}
                emptyMessage="Belum ada data sopir yang sesuai."
                renderCard={(s) => {
                  const arm = s.armada_id ? armadaById.get(s.armada_id) : undefined;
                  const isDumpTruck = arm ? !arm.jenis.toLowerCase().includes('arm') : false;
                  return (
                    <Card padding="none" className="p-4 space-y-3 [overflow-wrap:anywhere]">
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-gray-900">{s.nama}</p>
                        </div>
                        <Badge status={s.is_active ? 'success' : 'gray'} size="sm" className="shrink-0">
                          {s.is_active ? 'Aktif' : 'Nonaktif'}
                        </Badge>
                      </div>
                      <div className="space-y-1 text-sm text-gray-700">
                        {arm ? (
                          <p>{arm.plat_nomor} · {arm.jenis}</p>
                        ) : (
                          <p className="text-gray-600">Armada belum dipilih</p>
                        )}
                        <p className="text-gray-600">{s.no_hp || 'No. HP belum diisi'}</p>
                      </div>
                      {isDumpTruck && s.personil.length > 0 && (
                        <div className="text-sm text-gray-700">
                          <span className="text-gray-500">Personel: </span>
                          <span>{s.personil.join(', ')}</span>
                        </div>
                      )}
                      <div className="grid grid-cols-2 gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => openEditSopir(s)}>
                          Ubah
                        </Button>
                        <Button
                          type="button"
                          variant="danger"
                          size="sm"
                          onClick={() => {
                            setDeletingSopir(s);
                            setSopirError(null);
                          }}
                        >
                          Hapus
                        </Button>
                      </div>
                    </Card>
                  );
                }}
              />
            </div>
          </div>
        );
      })()}

      {/* ========================================================================= */}
      {/* MODAL TPS: TAMBAH, UBAH, HAPUS */}
      {/* ========================================================================= */}
      <Dialog
        isOpen={isAddTpsOpen}
        onClose={() => setIsAddTpsOpen(false)}
        title="Tambah TPS"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setTpsError(null);
            setAddTpsLoading(true);
            const res = await tambahTpsAction({
              nama: addTpsNama,
              alamat: addTpsAlamat,
              is_active: addTpsActive,
              is_container: addTpsContainer,
            });
            setAddTpsLoading(false);
            if (!res.success) {
              setTpsError(res.error || 'Gagal menambahkan TPS.');
            } else {
              setFlashMessage(res.message || 'TPS berhasil ditambahkan.');
              setIsAddTpsOpen(false);
              setAddTpsNama('');
              setAddTpsAlamat('');
              setAddTpsContainer(false);
              setAddTpsActive(true);
              router.refresh();
            }
          }}
          className="space-y-4"
        >
          {tpsError && <Alert type="error" title="Gagal">{tpsError}</Alert>}
          <Input
            id="add-tps-nama"
            label="Nama TPS / Lokasi"
            className="text-base sm:text-base"
            value={addTpsNama}
            onChange={(e) => setAddTpsNama(e.target.value)}
            placeholder="Contoh: Pasar Baru Kuningan"
            maxLength={250}
            required
          />
          <Input
            id="add-tps-alamat"
            label="Alamat"
            className="text-base sm:text-base"
            value={addTpsAlamat}
            onChange={(e) => setAddTpsAlamat(e.target.value)}
            placeholder="Contoh: Jl. Siliwangi dekat terminal"
          />
          <fieldset>
            <legend className="text-sm font-semibold text-gray-800">Jenis TPS (opsional)</legend>
            <label className="flex min-h-[44px] items-center gap-3 text-sm text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                name="is_container"
                checked={addTpsContainer}
                onChange={(e) => setAddTpsContainer(e.target.checked)}
                disabled={addTpsLoading}
                className="h-5 w-5 accent-primary focus-visible:outline-2 focus-visible:outline-primary"
              />
              Container
            </label>
          </fieldset>
          <Select
            id="add-tps-aktif"
            label="Status TPS"
            className="text-base sm:text-base"
            value={addTpsActive ? 'aktif' : 'nonaktif'}
            onChange={(e) => setAddTpsActive(e.target.value === 'aktif')}
            disabled={addTpsLoading}
          >
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </Select>
          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setIsAddTpsOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" isLoading={addTpsLoading}>
              Simpan
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        isOpen={Boolean(editingTps)}
        onClose={() => setEditingTps(null)}
        title="Ubah TPS"
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!editingTps) return;
            setTpsError(null);
            setEditTpsLoading(true);
            const res = await ubahTpsAction(editingTps.id, {
              nama: editTpsNama,
              alamat: editTpsAlamat,
              is_active: editTpsAktif,
              is_container: editTpsContainer,
            });
            setEditTpsLoading(false);
            if (!res.success) {
              setTpsError(res.error || 'Gagal mengubah TPS.');
            } else {
              setFlashMessage(res.message || 'TPS berhasil diubah.');
              setEditingTps(null);
              router.refresh();
            }
          }}
          className="space-y-4"
        >
          {tpsError && <Alert type="error" title="Gagal">{tpsError}</Alert>}
          <Input
            id="edit-tps-nama"
            label="Nama TPS / Lokasi"
            className="text-base sm:text-base"
            value={editTpsNama}
            onChange={(e) => setEditTpsNama(e.target.value)}
            placeholder="Contoh: Pasar Baru Kuningan"
            maxLength={250}
            required
          />
          <Input
            id="edit-tps-alamat"
            label="Alamat"
            className="text-base sm:text-base"
            value={editTpsAlamat}
            onChange={(e) => setEditTpsAlamat(e.target.value)}
            placeholder="Contoh: Jl. Siliwangi dekat terminal"
          />
          <fieldset>
            <legend className="text-sm font-semibold text-gray-800">Jenis TPS (opsional)</legend>
            <label className="flex min-h-[44px] items-center gap-3 text-sm text-gray-700 cursor-pointer">
              <input
                type="checkbox"
                name="is_container"
                checked={editTpsContainer}
                onChange={(e) => setEditTpsContainer(e.target.checked)}
                disabled={editTpsLoading}
                className="h-5 w-5 accent-primary focus-visible:outline-2 focus-visible:outline-primary"
              />
              Container
            </label>
          </fieldset>
          <Select
            id="edit-tps-aktif"
            label="Status TPS"
            className="text-base sm:text-base"
            value={editTpsAktif ? 'aktif' : 'nonaktif'}
            onChange={(e) => setEditTpsAktif(e.target.value === 'aktif')}
            disabled={editTpsLoading}
          >
            <option value="aktif">Aktif</option>
            <option value="nonaktif">Nonaktif</option>
          </Select>
          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setEditingTps(null)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" isLoading={editTpsLoading}>
              Simpan Perubahan
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        isOpen={Boolean(deletingTps)}
        onClose={() => setDeletingTps(null)}
        title="Hapus TPS"
      >
        <div className="space-y-4">
          {tpsError && <Alert type="error" title="Gagal">{tpsError}</Alert>}
          <p className="text-sm text-gray-700">
            Hapus TPS <strong>{deletingTps?.nama}</strong>?
            Jika TPS sudah terhubung dengan riwayat aduan, statusnya akan dinonaktifkan.
          </p>
          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setDeletingTps(null)}>
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={deleteTpsLoading}
              onClick={async () => {
                if (!deletingTps) return;
                setDeleteTpsLoading(true);
                const res = await hapusTpsAction(deletingTps.id);
                setDeleteTpsLoading(false);
                if (!res.success) {
                  setTpsError(res.error || 'Gagal menghapus TPS.');
                } else {
                  setFlashMessage(res.message || 'TPS berhasil dihapus.');
                  setDeletingTps(null);
                  router.refresh();
                }
              }}
            >
              Hapus
            </Button>
          </div>
        </div>
      </Dialog>

      {/* ========================================================================= */}
      {/* MODAL SOPIR: TAMBAH, UBAH, HAPUS */}
      {/* ========================================================================= */}
      <Dialog
        isOpen={isSopirModalOpen}
        onClose={() => setIsSopirModalOpen(false)}
        title={editingSopir ? 'Ubah Sopir' : 'Tambah Sopir'}
      >
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            setSopirError(null);
            if (!sopirProfileId) {
              setSopirError('Akun Sopir wajib dipilih.');
              return;
            }
            if (!sopirNama.trim() || sopirNama.trim().length < 2) {
              setSopirError('Nama Sopir wajib diisi (minimal 2 karakter).');
              return;
            }
            if (!sopirArmadaId) {
              setSopirError('Armada yang Dipakai wajib dipilih.');
              return;
            }
            const cleanedHp = sopirNoHp.replace(/[\s-]+/g, '').trim();
            if (cleanedHp && !/^08\d{8,12}$/.test(cleanedHp)) {
              setSopirError('Nomor HP harus diawali 08 dan terdiri dari 10–14 digit angka Indonesia (contoh: 081234567890).');
              return;
            }
            const selectedArm = initialArmada.find((a) => a.id === sopirArmadaId);
            const isDumpTruck = selectedArm
              ? !selectedArm.jenis.toLowerCase().includes('arm')
              : false;
            const pendingPersonil = sopirPersonilInput.trim();
            const finalPersonil = isDumpTruck
              ? [
                  ...sopirPersonilList,
                  ...(pendingPersonil &&
                  !sopirPersonilList.some((p) => p.toLowerCase() === pendingPersonil.toLowerCase())
                    ? [pendingPersonil]
                    : []),
                ]
              : [];

            setSopirLoading(true);
            try {
              const payload = {
                nama: sopirNama,
                profile_id: sopirProfileId,
                armada_id: sopirArmadaId,
                no_hp: cleanedHp || null,
                personil: finalPersonil,
                is_active: sopirActive,
              };
              const res = editingSopir
                ? await ubahSopirAction(editingSopir.id, payload)
                : await tambahSopirAction(payload);
              if (!res.success) {
                setSopirError(res.error || 'Gagal menyimpan data sopir.');
              } else {
                setFlashMessage(res.message || 'Data sopir berhasil disimpan.');
                setIsSopirModalOpen(false);
                router.refresh();
              }
            } finally {
              setSopirLoading(false);
            }
          }}
          className="space-y-4"
        >
          {sopirError && <Alert type="error" title="Gagal">{sopirError}</Alert>}

          <div className="space-y-1.5 [&_input]:min-h-[44px] [&_input]:text-base [&_button]:min-h-[44px]">
          <label htmlFor="sopir-akun-login" className="block text-sm font-semibold text-gray-800">
            Akun Sopir <span className="text-danger">*</span>
          </label>
          <SearchableSelect
            id="sopir-akun-login"
            ariaLabel="Akun Sopir"
            value={sopirProfileId}
            onChange={(profileId) => {
              setSopirProfileId(profileId);
              const akun = initialUsers.find((u) => u.id === profileId);
              if (akun && !sopirNama.trim()) setSopirNama(akun.nama_lengkap);
            }}
            disabled={sopirLoading}
            options={[
              { value: '', label: '-- Pilih Akun Sopir --' },
              ...initialUsers
                .filter(
                  (u) =>
                    u.role === 'sopir' &&
                    !initialSopir.some((s) => s.profile_id === u.id && s.id !== editingSopir?.id)
                )
                .map((u) => ({
                  value: u.id,
                  label: `${u.nama_lengkap} (@${u.username})${u.is_active ? '' : ' — Nonaktif'}`,
                })),
            ]}
            placeholder="-- Pilih Akun Sopir --"
            searchPlaceholder="Cari nama atau nama pengguna sopir..."
            emptyText="Akun sopir tidak ditemukan."
          />
          <p className="text-xs text-gray-500">
            Pilih akun agar sopir dapat melihat jadwalnya setelah masuk. Buat akun melalui tab Pengguna jika belum ada.
          </p>
          </div>

          <Input
            id="sopir-nama"
            label="Nama Sopir"
            className="text-base sm:text-base"
            requiredIndicator
            value={sopirNama}
            onChange={(e) => {
              const raw = e.target.value;
              setSopirNama(raw.replace(/\d+/g, ''));
              if (/\d/.test(raw)) {
                setSopirError('Nama sopir hanya boleh berisi huruf tanpa angka.');
              } else if (sopirError === 'Nama sopir hanya boleh berisi huruf tanpa angka.') {
                setSopirError(null);
              }
            }}
            placeholder="Contoh: AHMAD NURYANTO"
            required
          />

          <div className="space-y-1.5 [&_input]:min-h-[44px] [&_input]:text-base [&_button]:min-h-[44px]">
            <label htmlFor="sopir-armada" className="block text-sm font-semibold text-gray-800">
              Armada yang Dipakai <span className="text-danger">*</span>
            </label>
            <SearchableSelect
              id="sopir-armada"
              ariaLabel="Armada yang Dipakai"
              value={sopirArmadaId}
              onChange={(nextId) => {
                setSopirArmadaId(nextId);
                const arm = initialArmada.find((a) => a.id === nextId);
                if (!arm || arm.jenis.toLowerCase().includes('arm')) {
                  setSopirPersonilList([]);
                  setSopirPersonilInput('');
                }
              }}
              options={[
                { value: '', label: '-- Pilih Armada --' },
                ...initialArmada
                  .filter(
                    (a) =>
                      (a.is_active || a.id === sopirArmadaId) &&
                      !initialSopir.some((s) => s.armada_id === a.id && s.id !== editingSopir?.id)
                  )
                  .map((a) => ({
                    value: a.id,
                    label: `${a.plat_nomor} — ${a.jenis}${a.is_active ? '' : ' (Nonaktif)'}`,
                  })),
              ]}
              placeholder="-- Pilih Armada --"
              searchPlaceholder="Cari plat nomor atau jenis armada..."
              emptyText="Armada tidak ditemukan."
              disabled={sopirLoading}
            />
          </div>

          <Input
            id="sopir-nomor-hp"
            label="Nomor HP (opsional)"
            className="text-base sm:text-base"
            type="tel"
            inputMode="numeric"
            value={sopirNoHp}
            onChange={(e) => setSopirNoHp(e.target.value)}
            placeholder="Contoh: 081234567890"
            helperText="Kosongkan jika tidak ada; jika diisi wajib diawali 08 (10–14 digit)."
          />

          {(() => {
            const selectedArm = initialArmada.find((a) => a.id === sopirArmadaId);
            const isDumpTruck = selectedArm
              ? !selectedArm.jenis.toLowerCase().includes('arm')
              : false;
            if (!isDumpTruck) return null;

            const addPersonil = () => {
              const val = sopirPersonilInput.trim();
              if (!val) return;
              if (!sopirPersonilList.some((p) => p.toLowerCase() === val.toLowerCase())) {
                setSopirPersonilList((prev) => [...prev, val]);
              }
              setSopirPersonilInput('');
            };

            return (
              <div className="space-y-2">
                <label htmlFor="sopir-personil" className="block text-sm font-semibold text-gray-800">
                  Personel / Kru (Khusus Dump Truck)
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    id="sopir-personil"
                    value={sopirPersonilInput}
                    onChange={(e) => setSopirPersonilInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        addPersonil();
                      }
                    }}
                    placeholder="Masukkan nama personel..."
                    className="text-base sm:text-base"
                  />
                  <Button
                    type="button"
                    variant="outline"
                    onClick={addPersonil}
                    className="shrink-0"
                  >
                    Tambah personel
                  </Button>
                </div>
                {sopirPersonilList.length > 0 && (
                  <ul className="divide-y divide-gray-100">
                    {sopirPersonilList.map((p, idx) => (
                      <li
                        key={`${p}-${idx}`}
                        className="flex items-center justify-between gap-2 text-sm text-gray-800"
                      >
                        <span className="min-w-0 [overflow-wrap:anywhere]">{p}</span>
                        <button
                          type="button"
                          onClick={() =>
                            setSopirPersonilList((prev) => prev.filter((_, i) => i !== idx))
                          }
                          className="min-h-[44px] min-w-[44px] shrink-0 rounded-lg text-gray-500 hover:text-danger focus-visible:outline-2 focus-visible:outline-danger cursor-pointer font-bold"
                          aria-label={`Hapus personel ${p}`}
                        >
                          ×
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            );
          })()}

          {editingSopir && (
            <Select
              id="edit-sopir-aktif"
              label="Status Sopir"
              className="text-base sm:text-base"
              value={sopirActive ? 'aktif' : 'nonaktif'}
              onChange={(e) => setSopirActive(e.target.value === 'aktif')}
              disabled={sopirLoading}
            >
              <option value="aktif">Aktif</option>
              <option value="nonaktif">Nonaktif</option>
            </Select>
          )}

          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setIsSopirModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit" variant="primary" isLoading={sopirLoading}>
              Simpan
            </Button>
          </div>
        </form>
      </Dialog>

      <Dialog
        isOpen={Boolean(deletingSopir)}
        onClose={() => setDeletingSopir(null)}
        title="Hapus Sopir"
      >
        <div className="space-y-4">
          {sopirError && <Alert type="error" title="Gagal">{sopirError}</Alert>}
          <p className="text-sm text-gray-700">
            Hapus data sopir <strong>{deletingSopir?.nama}</strong>?
          </p>
          <div className="flex flex-col gap-2 pt-2 sm:flex-row sm:justify-end">
            <Button type="button" variant="outline" onClick={() => setDeletingSopir(null)}>
              Batal
            </Button>
            <Button
              type="button"
              variant="danger"
              isLoading={sopirLoading}
              onClick={async () => {
                if (!deletingSopir) return;
                setSopirLoading(true);
                const res = await hapusSopirAction(deletingSopir.id);
                setSopirLoading(false);
                if (!res.success) {
                  setSopirError(res.error || 'Gagal menghapus sopir.');
                } else {
                  setFlashMessage(res.message || 'Sopir berhasil dihapus.');
                  setDeletingSopir(null);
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
