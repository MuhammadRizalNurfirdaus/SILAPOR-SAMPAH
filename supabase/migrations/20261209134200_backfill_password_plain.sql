-- Isi password_plain untuk akun seed awal yang belum tercatat
update public.profiles
set password_plain = 'PasswordKuningan2026!'
where password_plain is null;
