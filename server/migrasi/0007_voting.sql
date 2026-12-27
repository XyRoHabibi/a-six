CREATE TABLE "suara" (
	"voting_id" text NOT NULL,
	"anggota_id" text NOT NULL,
	"pilihan" jsonb NOT NULL,
	CONSTRAINT "suara_voting_id_anggota_id_pk" PRIMARY KEY("voting_id","anggota_id")
);
--> statement-breakpoint
CREATE TABLE "voting" (
	"id" text PRIMARY KEY NOT NULL,
	"pertanyaan" text NOT NULL,
	"pilihan" jsonb NOT NULL,
	"banyak" boolean NOT NULL,
	"rahasia" boolean NOT NULL,
	"tutup" timestamp with time zone NOT NULL,
	"ditutup" boolean DEFAULT false NOT NULL,
	"penulis_id" text,
	"dibuat" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "suara" ADD CONSTRAINT "suara_voting_id_voting_id_fk" FOREIGN KEY ("voting_id") REFERENCES "public"."voting"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "suara" ADD CONSTRAINT "suara_anggota_id_anggota_id_fk" FOREIGN KEY ("anggota_id") REFERENCES "public"."anggota"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "voting" ADD CONSTRAINT "voting_penulis_id_anggota_id_fk" FOREIGN KEY ("penulis_id") REFERENCES "public"."anggota"("id") ON DELETE set null ON UPDATE no action;