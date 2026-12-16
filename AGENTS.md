# Instruksi Codex untuk SnaPas

1. Baca `NOTES.md` di root sebelum mulai mengerjakan tugas pada SnaPas.
2. Gunakan catatan sebagai konteks awal dan verifikasi bagian yang relevan terhadap source aktual. Jika berbeda, gunakan source sebagai acuan dan koreksi catatan.
3. Pahami implementasi yang ada sebelum mengubahnya. Batasi perubahan pada cakupan permintaan pengguna.
4. Setelah setiap pekerjaan yang mengubah proyek, perbarui bagian `NOTES.md` yang terdampak dan tambahkan entri changelog. Catat perubahan fitur, bug, refactoring, konfigurasi, dependensi, arsitektur, AI/algoritma dan keputusan teknis yang berlaku.
5. Sertakan file yang ditambahkan, dimodifikasi, atau dihapus, alasan keputusan, dampak, hasil pengujian nyata, kegagalan, pengujian yang belum dilakukan, kendala, dan pekerjaan tersisa.
6. Sesuaikan status fitur dengan implementasi dan bukti validasi. Gunakan status pekerjaan parsial, berjalan, atau terblokir jika implementasi atau validasi yang diperlukan masih tertunda. Catat progres terakhir dan langkah lanjutan jika pekerjaan terhenti.
7. Gunakan `NOTES.md` yang sama untuk semua sesi. Pertahankan informasi yang masih relevan dan seluruh riwayat changelog.
8. Jaga kerahasiaan password, API key, token dan informasi sensitif dalam catatan, log maupun jawaban.
9. Commit atau push hanya dengan instruksi pengguna.

## Format changelog

Gunakan waktu Asia/Jakarta. Isi bagian yang tidak relevan dengan “Tidak ada”.

```markdown
#### YYYY-MM-DD HH:mm — Judul Perubahan

- **Jenis:** Feature / Bug Fix / Refactor / Configuration / Documentation / Testing
- **Status:** Completed / Partial / In Progress / Blocked
- **Tujuan:**
- **Perubahan yang dilakukan:**
- **File yang ditambahkan:**
- **File yang dimodifikasi:**
- **File yang dihapus:**
- **Keputusan teknis dan alasannya:**
- **Dampak terhadap sistem:**
- **Pengujian dan hasilnya:**
- **Kendala atau masalah tersisa:**
- **Tindak lanjut:**
```
