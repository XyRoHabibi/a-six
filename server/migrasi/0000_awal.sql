CREATE TYPE "public"."peran" AS ENUM('super_admin', 'keti', 'admin', 'anggota');--> statement-breakpoint
CREATE TABLE "akun" (
	"id" text PRIMARY KEY NOT NULL,
	"akun_id" text NOT NULL,
	"penyedia" text NOT NULL,
	"pengguna_id" text NOT NULL,
	"access_token" text,
	"refresh_token" text,
	"id_token" text,
	"access_token_habis" timestamp with time zone,
	"refresh_token_habis" timestamp with time zone,
	"scope" text,
	"sandi" text,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL,
	"diubah" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "anggota" (
	"id" text PRIMARY KEY NOT NULL,
	"panggilan" text NOT NULL,
	"peran" "peran" DEFAULT 'anggota' NOT NULL,
	"avatar" smallint,
	"tanggal_lahir" date,
	"tentang" text DEFAULT '' NOT NULL,
	"fokus" text[] DEFAULT '{}'::text[] NOT NULL,
	"tautan" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"aktif" boolean DEFAULT true NOT NULL,
	CONSTRAINT "anggota_avatar_unique" UNIQUE("avatar")
);
--> statement-breakpoint
CREATE TABLE "kode_masuk" (
	"anggota_id" text PRIMARY KEY NOT NULL,
	"hash" text NOT NULL,
	"kedaluwarsa" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "pengguna" (
	"id" text PRIMARY KEY NOT NULL,
	"nama" text NOT NULL,
	"email" text NOT NULL,
	"email_terverifikasi" boolean DEFAULT false NOT NULL,
	"gambar" text,
	"username" text,
	"username_tampil" text,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL,
	"diubah" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "pengguna_email_unique" UNIQUE("email"),
	CONSTRAINT "pengguna_username_unique" UNIQUE("username")
);
--> statement-breakpoint
CREATE TABLE "percobaan" (
	"kunci" text PRIMARY KEY NOT NULL,
	"jumlah" integer NOT NULL,
	"mulai" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "sesi" (
	"id" text PRIMARY KEY NOT NULL,
	"token" text NOT NULL,
	"kedaluwarsa" timestamp with time zone NOT NULL,
	"ip" text,
	"perangkat" text,
	"pengguna_id" text NOT NULL,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL,
	"diubah" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "sesi_token_unique" UNIQUE("token")
);
--> statement-breakpoint
CREATE TABLE "verifikasi" (
	"id" text PRIMARY KEY NOT NULL,
	"penanda" text NOT NULL,
	"nilai" text NOT NULL,
	"kedaluwarsa" timestamp with time zone NOT NULL,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL,
	"diubah" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "akun" ADD CONSTRAINT "akun_pengguna_id_pengguna_id_fk" FOREIGN KEY ("pengguna_id") REFERENCES "public"."pengguna"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "anggota" ADD CONSTRAINT "anggota_id_pengguna_id_fk" FOREIGN KEY ("id") REFERENCES "public"."pengguna"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "kode_masuk" ADD CONSTRAINT "kode_masuk_anggota_id_anggota_id_fk" FOREIGN KEY ("anggota_id") REFERENCES "public"."anggota"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "sesi" ADD CONSTRAINT "sesi_pengguna_id_pengguna_id_fk" FOREIGN KEY ("pengguna_id") REFERENCES "public"."pengguna"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "akun_pengguna" ON "akun" USING btree ("pengguna_id");--> statement-breakpoint
CREATE INDEX "sesi_pengguna" ON "sesi" USING btree ("pengguna_id");