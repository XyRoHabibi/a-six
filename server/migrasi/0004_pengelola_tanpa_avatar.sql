-- Akun pengelola (tanpa NIM) tidak memakai avatar.
UPDATE "anggota" SET "avatar" = NULL
FROM "pengguna"
WHERE "pengguna"."id" = "anggota"."id" AND "pengguna"."username" !~ '^[0-9]{8,15}$';
