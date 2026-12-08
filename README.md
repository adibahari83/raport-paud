# SiRaport PAUD — Studio Raport TK Kurikulum Merdeka

Aplikasi penyusun raport TK/PAUD Kurikulum Merdeka dengan bantuan AI untuk menyusun deskripsi perkembangan siswa dari foto kegiatan dan catatan singkat guru, dilengkapi pengaturan kertas **F4 (215 × 330 mm)** dan **A4 (210 × 297 mm)**, margin yang dapat disesuaikan, serta ekspor **PDF otomatis**.

## Fitur Utama
- **Template Raport 5 Halaman Lengkap (Ukuran F4 Tetap)**: Data Diri Anak, Kop Surat & Identitas Kesehatan, Nilai Agama & Budi Pekerti (6 aspek pembiasaan), Jati Diri, Dasar Literasi & STEAM, Kokurikuler, Refleksi Orang Tua/Wali, Ringkasan Perkembangan, Ketidakhadiran, dan Blok Tanda Tangan.
- **Asisten Deskripsi AI**: Unggah 1–3 foto kegiatan dan tuliskan catatan singkat guru, lalu AI menyusun narasi raport Bahasa Indonesia Kurikulum Merdeka yang hangat dan alami.
- **Ekspor PDF & DOCX Otomatis**: Dikunci pada ukuran kertas **F4 / Folio (215 × 330 mm)** dengan margin Atas/Bawah/Kiri/Kanan (mm) yang dapat diatur, mendukung ekspor langsung ke `.pdf` dan `.docx` dengan font **Oregano** & **GosmickSans** (opsional: letakkan `GosmickSans.ttf` & `Oregano-Regular.ttf` di `public/fonts/` untuk rendering TTF lokal).
- **Penyimpanan Aman**: Data otomatis tersimpan di browser (`localStorage`), disinkronkan ke server (`data/raport-store.json` saat berjalan di VPS), serta mendukung ekspor/impor cadangan `.json`.

---

## 1. Upload ke GitHub

```bash
git init
git add .
git commit -m "Initial commit: SiRaport PAUD"
git branch -M main
git remote add origin https://github.com/USERNAME/siraport-paud.git
git push -u origin main
```

> File `.env` dan folder `data/` sudah dikecualikan di `.gitignore` agar kunci API tidak ikut terunggah ke GitHub.

---

## 2. Deploy di VPS (Ubuntu/Debian + Node.js 22 + PM2 + Nginx SSL)

### A. Persiapan Server
```bash
# 1. Instal Node.js 22 LTS
curl -fsSL https://deb.nodesource.com/setup_22.x | sudo -E bash -
sudo apt-get install -y nodejs

# 2. Clone repository dari GitHub
git clone https://github.com/USERNAME/siraport-paud.git
cd siraport-paud

# 3. Instal dependensi & build frontend
npm ci
npm run build
```

### B. Konfigurasi Variabel Lingkungan (`.env`)
```bash
cp .env.example .env
nano .env
```
Isi `GEMINI_API_KEY` dengan kunci Gemini API Anda:
```env
GEMINI_API_KEY="AIza..."
APP_URL="https://raport.sekolahanda.sch.id"
```

### C. Jalankan dengan PM2
```bash
sudo npm install -g pm2
pm2 start ecosystem.config.cjs
pm2 save
pm2 startup
```

### D. Reverse Proxy Nginx + HTTPS (Certbot)
```nginx
server {
    listen 80;
    server_name raport.sekolahanda.sch.id;
    client_max_body_size 25M;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```
Aktifkan SSL gratis dengan Let's Encrypt:
```bash
sudo apt install -y certbot python3-certbot-nginx
sudo certbot --nginx -d raport.sekolahanda.sch.id
```

### Alternatif: Deploy dengan Docker di VPS
```bash
docker build -t siraport-paud .
docker run -d --name siraport-paud -p 3000:3000 --env-file .env -v $(pwd)/data:/app/data --restart unless-stopped siraport-paud
```

---

## 3. Deploy ke Vercel (Gratis & Otomatis via GitHub)
Aplikasi sudah dilengkapi Vercel Serverless Functions di folder `api/` dan `vercel.json`:
1. Push kode ke repository GitHub Anda.
2. Buka [Vercel](https://vercel.com), pilih **Add New Project**, lalu import repository GitHub tersebut.
3. Pada bagian **Environment Variables**, tambahkan:
   - Name: `GEMINI_API_KEY`
   - Value: kunci Gemini API Anda (`AIza...`)
4. Klik **Deploy** (jika `GEMINI_API_KEY` baru ditambahkan belakangan, lakukan **Redeploy** satu kali).

---

## 4. Publish Langsung di Google AI Studio
Anda juga dapat langsung menekan tombol **Deploy / Share** di Google AI Studio karena aplikasi ini sudah dikonfigurasi dengan server Express di port `3000` dan integrasi `GEMINI_API_KEY` sisi server.
