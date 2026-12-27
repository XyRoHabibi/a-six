CREATE TABLE "absen" (
	"id" text PRIMARY KEY NOT NULL,
	"anggota_id" text NOT NULL,
	"matkul" text NOT NULL,
	"tanggal" date NOT NULL,
	"alasan" text NOT NULL,
	"keterangan" text DEFAULT '' NOT NULL,
	CONSTRAINT "absen_sekali" UNIQUE("anggota_id","matkul","tanggal")
);
--> statement-breakpoint
CREATE TABLE "aturan_absen" (
	"id" text PRIMARY KEY NOT NULL,
	"matkul" text NOT NULL,
	"anggota_id" text,
	"jatah" smallint NOT NULL,
	"dihitung" jsonb NOT NULL,
	"catatan" text DEFAULT '' NOT NULL,
	CONSTRAINT "aturan_absen_satu" UNIQUE NULLS NOT DISTINCT("matkul","anggota_id")
);
--> statement-breakpoint
CREATE TABLE "kelompok" (
	"id" text PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"matkul" text,
	"isi" jsonb NOT NULL,
	"penulis_id" text,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "materi" (
	"id" text PRIMARY KEY NOT NULL,
	"judul" text NOT NULL,
	"matkul" text,
	"tautan" text DEFAULT '' NOT NULL,
	"catatan" text DEFAULT '' NOT NULL,
	"penulis_id" text,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "modul" (
	"id" text PRIMARY KEY NOT NULL,
	"matkul" text NOT NULL,
	"nomor" smallint NOT NULL,
	"judul" text NOT NULL,
	"jumlah" smallint NOT NULL,
	"batas_video" timestamp with time zone,
	CONSTRAINT "modul_nomor" UNIQUE("matkul","nomor")
);
--> statement-breakpoint
CREATE TABLE "modul_tanda" (
	"modul_id" text NOT NULL,
	"anggota_id" text NOT NULL,
	"kasus" smallint NOT NULL,
	"status" smallint NOT NULL,
	CONSTRAINT "modul_tanda_modul_id_anggota_id_kasus_pk" PRIMARY KEY("modul_id","anggota_id","kasus")
);
--> statement-breakpoint
ALTER TABLE "anggota" ADD COLUMN "materi_dibaca" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "berkas" ADD COLUMN "materi_id" text;--> statement-breakpoint
ALTER TABLE "absen" ADD CONSTRAINT "absen_anggota_id_anggota_id_fk" FOREIGN KEY ("anggota_id") REFERENCES "public"."anggota"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "aturan_absen" ADD CONSTRAINT "aturan_absen_anggota_id_anggota_id_fk" FOREIGN KEY ("anggota_id") REFERENCES "public"."anggota"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kelompok" ADD CONSTRAINT "kelompok_penulis_id_anggota_id_fk" FOREIGN KEY ("penulis_id") REFERENCES "public"."anggota"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "materi" ADD CONSTRAINT "materi_penulis_id_anggota_id_fk" FOREIGN KEY ("penulis_id") REFERENCES "public"."anggota"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modul_tanda" ADD CONSTRAINT "modul_tanda_modul_id_modul_id_fk" FOREIGN KEY ("modul_id") REFERENCES "public"."modul"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "modul_tanda" ADD CONSTRAINT "modul_tanda_anggota_id_anggota_id_fk" FOREIGN KEY ("anggota_id") REFERENCES "public"."anggota"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "berkas" ADD CONSTRAINT "berkas_materi_id_materi_id_fk" FOREIGN KEY ("materi_id") REFERENCES "public"."materi"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "berkas_materi" ON "berkas" USING btree ("materi_id");