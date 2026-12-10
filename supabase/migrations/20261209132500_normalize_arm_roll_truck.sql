-- Seragamkan penamaan jenis kendaraan Arm Roll Truck di tabel armada
update public.armada
set jenis = 'Arm Roll Truck'
where lower(btrim(jenis)) in ('armroll', 'arm roll', 'arm roll truck');
