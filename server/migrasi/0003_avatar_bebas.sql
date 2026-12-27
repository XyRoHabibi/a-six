-- Avatar tidak lagi dibagikan otomatis. Yang belum pernah masuk dengan kata sandi sendiri memilihnya nanti.
UPDATE "anggota" SET "avatar" = NULL
WHERE "sandi_awal_sampai" IS NOT NULL
   OR NOT EXISTS (SELECT 1 FROM "akun" WHERE "akun"."pengguna_id" = "anggota"."id");
