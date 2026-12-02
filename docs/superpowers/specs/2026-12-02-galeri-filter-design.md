# Rancangan: Filter Galeri Bukti

- **Tujuan:** Membuka galeri dengan bukti pengangkutan hari ini dan memudahkan pemfilteran.
- **Perubahan:** Tanggal awal otomatis terisi hari ini (WIB) dan hasil langsung difilter. Tanggal yang sengaja dikosongkan tetap kosong; parameter tanggal URL yang tidak valid juga diabaikan agar tidak merusak pemuatan halaman. Armada dan Sopir tetap memakai dropdown yang sudah mendukung pencarian. Reset/Terapkan tidak perlu ditambahkan karena saat ini memang tidak ada; filter sudah langsung diterapkan.
- **Pendekatan:** (1) Default hari ini, kemungkinan hasil kosong jika belum ada bukti; (2) tanggal kosong, tampilkan foto terbaru. Dipilih pendekatan 1 karena sesuai permintaan tanggal otomatis.
- **Batasan:** Tidak mengubah query data, filter status, tampilan kartu, atau validasi bukti.
