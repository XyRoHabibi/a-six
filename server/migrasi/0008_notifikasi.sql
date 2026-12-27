CREATE TABLE "pengingat_terkirim" (
	"kunci" text PRIMARY KEY NOT NULL,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "perangkat" (
	"endpoint" text PRIMARY KEY NOT NULL,
	"sesi_id" text NOT NULL,
	"p256dh" text NOT NULL,
	"auth" text NOT NULL,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "anggota" ADD COLUMN "notif_mati" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "pengaturan" ADD COLUMN "kuliah_mulai" date;--> statement-breakpoint
ALTER TABLE "pengaturan" ADD COLUMN "kuliah_selesai" date;--> statement-breakpoint
ALTER TABLE "perangkat" ADD CONSTRAINT "perangkat_sesi_id_sesi_id_fk" FOREIGN KEY ("sesi_id") REFERENCES "public"."sesi"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "perangkat_sesi" ON "perangkat" USING btree ("sesi_id");