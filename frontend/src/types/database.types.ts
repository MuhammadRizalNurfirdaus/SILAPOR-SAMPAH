export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18"
  }
  public: {
    Tables: {
      aduan: {
        Row: {
          created_at: string
          deskripsi_lokasi: string
          ditangani_oleh: string | null
          foto_path: string
          id: string
          ip_hash: string | null
          kode_tiket: string
          lat: number | null
          lng: number | null
          nama_pelapor: string
          no_telepon: string
          status: Database["public"]["Enums"]["aduan_status"]
          tps_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          deskripsi_lokasi: string
          ditangani_oleh?: string | null
          foto_path: string
          id?: string
          ip_hash?: string | null
          kode_tiket?: string
          lat?: number | null
          lng?: number | null
          nama_pelapor: string
          no_telepon: string
          status?: Database["public"]["Enums"]["aduan_status"]
          tps_id?: string | null
          updated_at?: string
        }
        Update: {
          created_at?: string
          deskripsi_lokasi?: string
          ditangani_oleh?: string | null
          foto_path?: string
          id?: string
          ip_hash?: string | null
          kode_tiket?: string
          lat?: number | null
          lng?: number | null
          nama_pelapor?: string
          no_telepon?: string
          status?: Database["public"]["Enums"]["aduan_status"]
          tps_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "aduan_ditangani_oleh_fkey"
            columns: ["ditangani_oleh"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "aduan_tps_id_fkey"
            columns: ["tps_id"]
            isOneToOne: false
            referencedRelation: "tps"
            referencedColumns: ["id"]
          },
        ]
      }
      armada: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          jenis: string
          kapasitas_m3: number | null
          plat_nomor: string
          status: Database["public"]["Enums"]["armada_status"]
          updated_at: string
          wilayah: string | null
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          is_active?: boolean
          jenis: string
          kapasitas_m3?: number | null
          plat_nomor: string
          status?: Database["public"]["Enums"]["armada_status"]
          updated_at?: string
          wilayah?: string | null
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          jenis?: string
          kapasitas_m3?: number | null
          plat_nomor?: string
          status?: Database["public"]["Enums"]["armada_status"]
          updated_at?: string
          wilayah?: string | null
        }
        Relationships: []
      }
      audit_log: {
        Row: {
          actor_id: string | null
          aksi: string
          created_at: string
          detail: Json | null
          entitas: string
          entitas_id: string | null
          id: number
        }
        ComputedFields: never
        Insert: {
          actor_id?: string | null
          aksi: string
          created_at?: string
          detail?: Json | null
          entitas: string
          entitas_id?: string | null
          id?: never
        }
        Update: {
          actor_id?: string | null
          aksi?: string
          created_at?: string
          detail?: Json | null
          entitas?: string
          entitas_id?: string | null
          id?: never
        }
        Relationships: [
          {
            foreignKeyName: "audit_log_actor_id_fkey"
            columns: ["actor_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      bukti_pengangkutan: {
        Row: {
          catatan_validasi: string | null
          created_at: string
          diverifikasi_at: string | null
          diverifikasi_oleh: string | null
          foto_path: string
          id: string
          keterangan: string | null
          lat: number | null
          lng: number | null
          lokasi_nama: string | null
          perjalanan_id: string
          sopir_id: string
          status_validasi: string
          tps_id: string | null
        }
        ComputedFields: never
        Insert: {
          catatan_validasi?: string | null
          created_at?: string
          diverifikasi_at?: string | null
          diverifikasi_oleh?: string | null
          foto_path: string
          id?: string
          keterangan?: string | null
          lat?: number | null
          lng?: number | null
          lokasi_nama?: string | null
          perjalanan_id: string
          sopir_id: string
          status_validasi?: string
          tps_id?: string | null
        }
        Update: {
          catatan_validasi?: string | null
          created_at?: string
          diverifikasi_at?: string | null
          diverifikasi_oleh?: string | null
          foto_path?: string
          id?: string
          keterangan?: string | null
          lat?: number | null
          lng?: number | null
          lokasi_nama?: string | null
          perjalanan_id?: string
          sopir_id?: string
          status_validasi?: string
          tps_id?: string | null
        }
        Relationships: [
          {
            foreignKeyName: "bukti_pengangkutan_diverifikasi_oleh_fkey"
            columns: ["diverifikasi_oleh"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bukti_pengangkutan_perjalanan_id_fkey"
            columns: ["perjalanan_id"]
            isOneToOne: false
            referencedRelation: "perjalanan"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bukti_pengangkutan_sopir_id_fkey"
            columns: ["sopir_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "bukti_pengangkutan_tps_id_fkey"
            columns: ["tps_id"]
            isOneToOne: false
            referencedRelation: "tps"
            referencedColumns: ["id"]
          },
        ]
      }
      jadwal_pengangkutan: {
        Row: {
          armada_id: string | null
          created_at: string
          id: string
          jenis_armada: string
          jml_per_minggu: number
          jumat: boolean
          kamis: boolean
          keterangan: string | null
          lokasi: string
          minggu: boolean
          nomor_urut: number
          pengangkut: string | null
          pengemudi: string
          plat_nomor: string
          rabu: boolean
          sabtu: boolean
          selasa: boolean
          senin: boolean
          sesi_2: string | null
          sopir_id: string | null
          tahun: number
          tps_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          armada_id?: string | null
          created_at?: string
          id?: string
          jenis_armada: string
          jml_per_minggu?: number
          jumat?: boolean
          kamis?: boolean
          keterangan?: string | null
          lokasi: string
          minggu?: boolean
          nomor_urut: number
          pengangkut?: string | null
          pengemudi: string
          plat_nomor: string
          rabu?: boolean
          sabtu?: boolean
          selasa?: boolean
          senin?: boolean
          sesi_2?: string | null
          sopir_id?: string | null
          tahun?: number
          tps_id?: string | null
          updated_at?: string
        }
        Update: {
          armada_id?: string | null
          created_at?: string
          id?: string
          jenis_armada?: string
          jml_per_minggu?: number
          jumat?: boolean
          kamis?: boolean
          keterangan?: string | null
          lokasi?: string
          minggu?: boolean
          nomor_urut?: number
          pengangkut?: string | null
          pengemudi?: string
          plat_nomor?: string
          rabu?: boolean
          sabtu?: boolean
          selasa?: boolean
          senin?: boolean
          sesi_2?: string | null
          sopir_id?: string | null
          tahun?: number
          tps_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "jadwal_pengangkutan_armada_id_fkey"
            columns: ["armada_id"]
            isOneToOne: false
            referencedRelation: "armada"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jadwal_pengangkutan_sopir_id_fkey"
            columns: ["sopir_id"]
            isOneToOne: false
            referencedRelation: "sopir"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "jadwal_pengangkutan_tps_id_fkey"
            columns: ["tps_id"]
            isOneToOne: false
            referencedRelation: "tps"
            referencedColumns: ["id"]
          },
        ]
      }
      laporan_operasional: {
        Row: {
          armada_id: string
          biaya_bbm: number
          bukti_id: string | null
          catatan: string | null
          created_at: string
          dibuat_oleh: string
          foto_path: string | null
          id: string
          lokasi: string
          pengangkut: string | null
          personil: string
          sopir_id: string | null
          tanggal_operasional: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          armada_id: string
          biaya_bbm?: number
          bukti_id?: string | null
          catatan?: string | null
          created_at?: string
          dibuat_oleh?: string
          foto_path?: string | null
          id?: string
          lokasi: string
          pengangkut?: string | null
          personil: string
          sopir_id?: string | null
          tanggal_operasional?: string
          updated_at?: string
        }
        Update: {
          armada_id?: string
          biaya_bbm?: number
          bukti_id?: string | null
          catatan?: string | null
          created_at?: string
          dibuat_oleh?: string
          foto_path?: string | null
          id?: string
          lokasi?: string
          pengangkut?: string | null
          personil?: string
          sopir_id?: string | null
          tanggal_operasional?: string
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "laporan_operasional_armada_id_fkey"
            columns: ["armada_id"]
            isOneToOne: false
            referencedRelation: "armada"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "laporan_operasional_bukti_id_fkey"
            columns: ["bukti_id"]
            isOneToOne: false
            referencedRelation: "bukti_pengangkutan"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "laporan_operasional_dibuat_oleh_fkey"
            columns: ["dibuat_oleh"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "laporan_operasional_sopir_id_fkey"
            columns: ["sopir_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      lokasi_armada: {
        Row: {
          accuracy_m: number | null
          altitude_m: number | null
          armada_id: string
          direkam_at: string
          id: number
          lat: number
          lng: number
          perjalanan_id: string
          speed_mps: number | null
        }
        ComputedFields: never
        Insert: {
          accuracy_m?: number | null
          altitude_m?: number | null
          armada_id: string
          direkam_at?: string
          id?: never
          lat: number
          lng: number
          perjalanan_id: string
          speed_mps?: number | null
        }
        Update: {
          accuracy_m?: number | null
          altitude_m?: number | null
          armada_id?: string
          direkam_at?: string
          id?: never
          lat?: number
          lng?: number
          perjalanan_id?: string
          speed_mps?: number | null
        }
        Relationships: [
          {
            foreignKeyName: "lokasi_armada_armada_id_fkey"
            columns: ["armada_id"]
            isOneToOne: false
            referencedRelation: "armada"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "lokasi_armada_perjalanan_id_fkey"
            columns: ["perjalanan_id"]
            isOneToOne: false
            referencedRelation: "perjalanan"
            referencedColumns: ["id"]
          },
        ]
      }
      perjalanan: {
        Row: {
          armada_id: string
          created_at: string
          id: string
          mulai_at: string
          ringkasan: string | null
          selesai_at: string | null
          sopir_id: string
          status: Database["public"]["Enums"]["perjalanan_status"]
        }
        ComputedFields: never
        Insert: {
          armada_id: string
          created_at?: string
          id?: string
          mulai_at?: string
          ringkasan?: string | null
          selesai_at?: string | null
          sopir_id: string
          status?: Database["public"]["Enums"]["perjalanan_status"]
        }
        Update: {
          armada_id?: string
          created_at?: string
          id?: string
          mulai_at?: string
          ringkasan?: string | null
          selesai_at?: string | null
          sopir_id?: string
          status?: Database["public"]["Enums"]["perjalanan_status"]
        }
        Relationships: [
          {
            foreignKeyName: "perjalanan_armada_id_fkey"
            columns: ["armada_id"]
            isOneToOne: false
            referencedRelation: "armada"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "perjalanan_sopir_id_fkey"
            columns: ["sopir_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      profiles: {
        Row: {
          created_at: string
          id: string
          is_active: boolean
          nama_lengkap: string
          password_plain: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at: string
          username: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id: string
          is_active?: boolean
          nama_lengkap: string
          password_plain?: string | null
          role: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          username: string
        }
        Update: {
          created_at?: string
          id?: string
          is_active?: boolean
          nama_lengkap?: string
          password_plain?: string | null
          role?: Database["public"]["Enums"]["user_role"]
          updated_at?: string
          username?: string
        }
        Relationships: []
      }
      respon_aduan: {
        Row: {
          aduan_id: string
          bukti_id: string | null
          catatan: string
          created_at: string
          foto_path: string | null
          id: string
          petugas_id: string
          status_baru: Database["public"]["Enums"]["aduan_status"]
          tampil_ke_publik: boolean
        }
        ComputedFields: never
        Insert: {
          aduan_id: string
          bukti_id?: string | null
          catatan: string
          created_at?: string
          foto_path?: string | null
          id?: string
          petugas_id: string
          status_baru: Database["public"]["Enums"]["aduan_status"]
          tampil_ke_publik?: boolean
        }
        Update: {
          aduan_id?: string
          bukti_id?: string | null
          catatan?: string
          created_at?: string
          foto_path?: string | null
          id?: string
          petugas_id?: string
          status_baru?: Database["public"]["Enums"]["aduan_status"]
          tampil_ke_publik?: boolean
        }
        Relationships: [
          {
            foreignKeyName: "respon_aduan_aduan_id_fkey"
            columns: ["aduan_id"]
            isOneToOne: false
            referencedRelation: "aduan"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "respon_aduan_petugas_id_fkey"
            columns: ["petugas_id"]
            isOneToOne: false
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      sopir: {
        Row: {
          armada_id: string | null
          created_at: string
          id: string
          is_active: boolean
          nama: string
          no_hp: string | null
          personil: string[]
          profile_id: string | null
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          armada_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          nama: string
          no_hp?: string | null
          personil?: string[]
          profile_id?: string | null
          updated_at?: string
        }
        Update: {
          armada_id?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          nama?: string
          no_hp?: string | null
          personil?: string[]
          profile_id?: string | null
          updated_at?: string
        }
        Relationships: [
          {
            foreignKeyName: "sopir_armada_id_fkey"
            columns: ["armada_id"]
            isOneToOne: false
            referencedRelation: "armada"
            referencedColumns: ["id"]
          },
          {
            foreignKeyName: "sopir_profile_id_fkey"
            columns: ["profile_id"]
            isOneToOne: true
            referencedRelation: "profiles"
            referencedColumns: ["id"]
          },
        ]
      }
      tps: {
        Row: {
          alamat: string | null
          created_at: string
          id: string
          is_active: boolean
          is_container: boolean
          kecamatan: string
          lat: number | null
          lng: number | null
          nama: string
          updated_at: string
        }
        ComputedFields: never
        Insert: {
          alamat?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_container?: boolean
          kecamatan?: string
          lat?: number | null
          lng?: number | null
          nama: string
          updated_at?: string
        }
        Update: {
          alamat?: string | null
          created_at?: string
          id?: string
          is_active?: boolean
          is_container?: boolean
          kecamatan?: string
          lat?: number | null
          lng?: number | null
          nama?: string
          updated_at?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      akhiri_perjalanan: {
        Args: { p_perjalanan_id: string; p_ringkasan?: string }
        Returns: undefined
      }
      anonimkan_aduan_kadaluwarsa: {
        Args: { p_tahun?: number }
        Returns: {
          jumlah_dianonimkan: number
        }[]
      }
      cek_status_aduan: {
        Args: { p_kode: string }
        Returns: {
          created_at: string
          kode_tiket: string
          respon: Json
          status: Database["public"]["Enums"]["aduan_status"]
          updated_at: string
        }[]
      }
      generate_kode_tiket: { Args: Record<PropertyKey, never>; Returns: string }
      has_role: {
        Args: { allowed: Database["public"]["Enums"]["user_role"][] }
        Returns: boolean
      }
      is_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      is_kabid_or_admin: { Args: Record<PropertyKey, never>; Returns: boolean }
      mulai_perjalanan: { Args: { p_armada_id: string }; Returns: string }
      simpan_laporan_operasional_batch: {
        Args: { p_laporan: Json }
        Returns: number
      }
      posisi_armada_terbaru: {
        Args: Record<PropertyKey, never>
        Returns: {
          armada_id: string
          direkam_at: string
          jenis: string
          lat: number
          lng: number
          plat_nomor: string
        }[]
      }
    }
    Enums: {
      aduan_status: "baru" | "diproses" | "selesai" | "ditolak"
      armada_status: "garasi" | "beroperasi" | "perawatan"
      perjalanan_status: "berjalan" | "selesai" | "dibatalkan"
      user_role: "sopir" | "kabid" | "admin"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      aduan_status: ["baru", "diproses", "selesai", "ditolak"],
      armada_status: ["garasi", "beroperasi", "perawatan"],
      perjalanan_status: ["berjalan", "selesai", "dibatalkan"],
      user_role: ["sopir", "kabid", "admin"],
    },
  },
} as const
