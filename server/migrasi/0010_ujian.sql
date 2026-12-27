CREATE TABLE "ujian" (
	"id" text PRIMARY KEY NOT NULL,
	"matkul" text NOT NULL,
	"jenis" text NOT NULL,
	"tanggal" date NOT NULL,
	"mulai" smallint NOT NULL,
	"selesai" smallint NOT NULL,
	"ruang" text NOT NULL,
	CONSTRAINT "ujian_satu" UNIQUE("matkul","jenis")
);
--> statement-breakpoint
ALTER TABLE "pengaturan" ALTER COLUMN "semester" SET DEFAULT 1;--> statement-breakpoint
/* kelas ini masih semester 1; jadwal UAS ganjil 2026-2027 dari kartu ujian */
INSERT INTO "pengaturan" ("id", "semester") VALUES (1, 1) ON CONFLICT ("id") DO UPDATE SET "semester" = 1;--> statement-breakpoint
INSERT INTO "ujian" ("id", "matkul", "jenis", "tanggal", "mulai", "selesai", "ruang") VALUES
	('uas-logika', 'logika', 'uas', '2026-12-28', 480, 600, 'U3_04'),
	('uas-pancasila', 'pancasila', 'uas', '2026-12-28', 615, 735, 'U4_01'),
	('uas-kalkulus', 'kalkulus', 'uas', '2026-12-29', 480, 600, 'U3_06'),
	('uas-pemrograman', 'pemrograman', 'uas', '2027-01-05', 480, 600, 'Lab Multimedia'),
	('uas-algoritma', 'algoritma', 'uas', '2027-01-05', 780, 900, 'Lab Computer Vision'),
	('uas-indonesia', 'indonesia', 'uas', '2027-01-06', 795, 915, 'U3_04'),
	('uas-agama', 'agama', 'uas', '2027-01-07', 480, 600, 'U4_07');
