'use client';

import { useState } from 'react';
import { mulaiPerjalananAction } from './actions';
import { Button } from '@/components/ui/Button';
import { Select } from '@/components/ui/Select';
import { Alert } from '@/components/ui/Alert';

interface ArmadaOption {
  id: string;
  plat_nomor: string;
  jenis: string;
  wilayah: string | null;
  status?: string;
}

interface JadwalItem {
  id: string;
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
  pengangkut: string | null;
}

interface FormMulaiPerjalananProps {
  armadaList: ArmadaOption[];
  assignedArmada?: ArmadaOption | null;
  jadwalList?: JadwalItem[];
  uploadedNotesToday?: string[];
  semuaSelesaiHariIni?: boolean;
}

function getTodayKeyWib(): { key: keyof JadwalItem; label: string } {
  const day = new Intl.DateTimeFormat('en-US', {
    timeZone: 'Asia/Jakarta',
    weekday: 'short',
  }).format(new Date());
  switch (day) {
    case 'Mon':
      return { key: 'senin', label: 'Senin' };
    case 'Tue':
      return { key: 'selasa', label: 'Selasa' };
    case 'Wed':
      return { key: 'rabu', label: 'Rabu' };
    case 'Thu':
      return { key: 'kamis', label: 'Kamis' };
    case 'Fri':
      return { key: 'jumat', label: 'Jumat' };
    case 'Sat':
      return { key: 'sabtu', label: 'Sabtu' };
    default:
      return { key: 'minggu', label: 'Minggu' };
  }
}

export function FormMulaiPerjalanan({
  armadaList,
  assignedArmada = null,
  jadwalList = [],
  uploadedNotesToday = [],
  semuaSelesaiHariIni = false,
}: FormMulaiPerjalananProps) {
  const [selectedId, setSelectedId] = useState(
    assignedArmada?.id ?? armadaList[0]?.id ?? ''
  );
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [isPending, setIsPending] = useState(false);
  const today = getTodayKeyWib();
  const pengangkut = jadwalList.find((j) => j.pengangkut)?.pengangkut;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId) {
      setErrorMsg('Silakan pilih salah satu armada terlebih dahulu');
      return;
    }

    setIsPending(true);
    setErrorMsg(null);

    const formData = new FormData();
    formData.append('armada_id', selectedId);

    try {
      const res = await mulaiPerjalananAction(formData);
      if (res?.error) {
        setErrorMsg(res.error);
        setIsPending(false);
      }
    } catch (err: unknown) {
      // In Next.js, redirect() throws an error that should be re-thrown
      if (err && typeof err === 'object' && 'digest' in err) {
        throw err;
      }
      setErrorMsg('Terjadi kesalahan saat memulai perjalanan');
      setIsPending(false);
    }
  };

  const options = armadaList.map((a) => ({
    value: a.id,
    label: `${a.plat_nomor} — ${a.jenis} (${a.wilayah || 'Kuningan'})`,
  }));

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {errorMsg && (
        <Alert type="error" title="Gagal Memulai Perjalanan">
          {errorMsg}
        </Alert>
      )}

      {assignedArmada ? (
        <>
          {/* Unit Armada Tetap Sesuai Jadwal */}
          <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-2">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
                Unit Armada Anda
              </span>
              <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white border border-emerald-200 text-emerald-800">
                {assignedArmada.status === 'perawatan'
                  ? 'Dalam Perawatan'
                  : assignedArmada.status === 'beroperasi'
                  ? 'Beroperasi'
                  : 'Di Garasi'}
              </span>
            </div>
            <div className="text-xl font-mono font-extrabold text-gray-900">
              {assignedArmada.plat_nomor}{' '}
              <span className="font-sans text-sm font-semibold text-gray-700">
                — {assignedArmada.jenis}
              </span>
            </div>
            {assignedArmada.wilayah && (
              <p className="text-xs text-gray-600">Wilayah: {assignedArmada.wilayah}</p>
            )}
            {pengangkut && (
              <p className="text-xs text-gray-700 pt-1 border-t border-emerald-100">
                <span className="font-semibold">Kru Pengangkut:</span> {pengangkut}
              </p>
            )}
          </div>

          {/* Daftar Lokasi Pengangkutan Sesuai Jadwal */}
          {jadwalList.length > 0 && (
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold text-gray-800">
                  Daftar Lokasi Pengangkutan ({jadwalList.length} titik)
                </p>
                <span className="text-[11px] font-medium text-emerald-700">
                  Hari ini: {today.label}
                </span>
              </div>
              <ul className="divide-y divide-gray-100 rounded-xl border border-gray-200 bg-white max-h-64 overflow-y-auto">
                {jadwalList.map((j, idx) => {
                  const isToday = Boolean(j[today.key]);
                  const doneToday =
                    isToday &&
                    uploadedNotesToday.some((note) =>
                      note.includes(`[Lokasi: ${j.lokasi}]`)
                    );
                  return (
                    <li
                      key={j.id}
                      className={`px-3.5 py-2.5 text-xs flex items-start justify-between gap-3 ${
                        isToday ? 'bg-emerald-50/40' : ''
                      }`}
                    >
                      <div className="space-y-0.5">
                        <p className="font-medium text-gray-900">
                          {idx + 1}. {j.lokasi}
                        </p>
                        {j.keterangan && (
                          <span className="text-[11px] text-amber-700 font-medium">
                            Ket: {j.keterangan}
                          </span>
                        )}
                      </div>
                      <span
                        className={`shrink-0 px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                          doneToday
                            ? 'bg-emerald-700 text-white'
                            : isToday
                            ? 'bg-emerald-100 text-emerald-800'
                            : 'bg-gray-100 text-gray-500'
                        }`}
                      >
                        {doneToday
                          ? 'Selesai ✓'
                          : isToday
                          ? `Jadwal ${today.label}`
                          : `${j.jml_per_minggu}x/mgg`}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}

          {semuaSelesaiHariIni && (
            <Alert type="success" title={`Tugas Hari ${today.label} Selesai`}>
              Seluruh lokasi jadwal hari {today.label} sudah diunggah bukti fotonya. Anda tidak dapat memulai perjalanan baru hari ini.
            </Alert>
          )}

          <div className="pt-2">
            <Button
              type="submit"
              fullWidth
              size="lg"
              isLoading={isPending}
              disabled={assignedArmada.status === 'perawatan' || semuaSelesaiHariIni || isPending}
              className="min-h-[56px] text-base font-bold shadow-md"
            >
              {semuaSelesaiHariIni
                ? `Seluruh Tugas Hari ${today.label} Selesai`
                : isPending
                ? 'Menyiapkan Perjalanan...'
                : 'Mulai Perjalanan Armada'}
            </Button>
          </div>
        </>
      ) : armadaList.length === 0 ? (
        <div className="p-6 bg-amber-50 rounded-xl border border-amber-200 text-center text-sm text-amber-800 space-y-1">
          <p className="font-bold">Tidak ada unit armada di garasi saat ini.</p>
          <p className="text-xs text-amber-700">
            Semua armada sedang bertugas atau dalam perawatan berkala.
          </p>
        </div>
      ) : (
        <>
          <div>
            <Select
              label="Pilih Unit Armada (Status: Di Garasi)"
              id="armada_id"
              name="armada_id"
              value={selectedId}
              onChange={(e) => setSelectedId(e.target.value)}
              options={options}
              requiredIndicator
              required
              disabled={isPending}
              helperText="Hanya armada yang siap jalan dan berada di garasi yang ditampilkan"
            />
          </div>

          <div className="pt-2">
            <Button
              type="submit"
              fullWidth
              size="lg"
              isLoading={isPending}
              disabled={!selectedId || isPending}
              className="min-h-[56px] text-base font-bold shadow-md"
            >
              {isPending ? 'Menyiapkan Perjalanan...' : 'Mulai Perjalanan Armada'}
            </Button>
          </div>
        </>
      )}
    </form>
  );
}
