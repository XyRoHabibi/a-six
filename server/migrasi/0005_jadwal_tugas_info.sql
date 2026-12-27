CREATE TABLE "berkas" (
	"id" text PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"ukuran" integer NOT NULL,
	"pengunggah_id" text NOT NULL,
	"tugas_id" text,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "catatan" (
	"id" text PRIMARY KEY NOT NULL,
	"matkul" text NOT NULL,
	"isi" text NOT NULL,
	"penulis_id" text,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "dosen" (
	"matkul" text PRIMARY KEY NOT NULL,
	"nama" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "info" (
	"id" text PRIMARY KEY NOT NULL,
	"isi" text NOT NULL,
	"penting" boolean DEFAULT false NOT NULL,
	"matkul" text,
	"tanggal" date,
	"penulis_id" text,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "kuliah" (
	"id" text PRIMARY KEY NOT NULL,
	"matkul" text NOT NULL,
	"hari" smallint NOT NULL,
	"mulai" smallint NOT NULL,
	"selesai" smallint NOT NULL,
	"ruang" text DEFAULT '' NOT NULL,
	"online" boolean DEFAULT false NOT NULL,
	"praktikum" boolean DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tugas" (
	"id" text PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"matkul" text,
	"batas" timestamp with time zone NOT NULL,
	"deskripsi" text DEFAULT '' NOT NULL,
	"pemilik_id" text,
	"penulis_id" text,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "tugas_selesai" (
	"tugas_id" text NOT NULL,
	"anggota_id" text NOT NULL,
	CONSTRAINT "tugas_selesai_tugas_id_anggota_id_pk" PRIMARY KEY("tugas_id","anggota_id")
);
--> statement-breakpoint
ALTER TABLE "anggota" ADD COLUMN "info_dibaca" timestamp with time zone DEFAULT now() NOT NULL;--> statement-breakpoint
ALTER TABLE "berkas" ADD CONSTRAINT "berkas_pengunggah_id_anggota_id_fk" FOREIGN KEY ("pengunggah_id") REFERENCES "public"."anggota"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "berkas" ADD CONSTRAINT "berkas_tugas_id_tugas_id_fk" FOREIGN KEY ("tugas_id") REFERENCES "public"."tugas"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "catatan" ADD CONSTRAINT "catatan_penulis_id_anggota_id_fk" FOREIGN KEY ("penulis_id") REFERENCES "public"."anggota"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "info" ADD CONSTRAINT "info_penulis_id_anggota_id_fk" FOREIGN KEY ("penulis_id") REFERENCES "public"."anggota"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tugas" ADD CONSTRAINT "tugas_pemilik_id_anggota_id_fk" FOREIGN KEY ("pemilik_id") REFERENCES "public"."anggota"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tugas" ADD CONSTRAINT "tugas_penulis_id_anggota_id_fk" FOREIGN KEY ("penulis_id") REFERENCES "public"."anggota"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tugas_selesai" ADD CONSTRAINT "tugas_selesai_tugas_id_tugas_id_fk" FOREIGN KEY ("tugas_id") REFERENCES "public"."tugas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "tugas_selesai" ADD CONSTRAINT "tugas_selesai_anggota_id_anggota_id_fk" FOREIGN KEY ("anggota_id") REFERENCES "public"."anggota"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "berkas_tugas" ON "berkas" USING btree ("tugas_id");--> statement-breakpoint
CREATE INDEX "info_dibuat" ON "info" USING btree ("dibuat");--> statement-breakpoint
CREATE INDEX "tugas_batas" ON "tugas" USING btree ("batas");