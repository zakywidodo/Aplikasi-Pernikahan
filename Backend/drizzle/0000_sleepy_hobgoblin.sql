CREATE TYPE "public"."auth_provider" AS ENUM('local', 'google');--> statement-breakpoint
CREATE TYPE "public"."fund_source_type" AS ENUM('joint', 'groom', 'bride', 'family', 'other');--> statement-breakpoint
CREATE TYPE "public"."installment_status" AS ENUM('pending', 'paid');--> statement-breakpoint
CREATE TYPE "public"."member_role" AS ENUM('creator', 'partner');--> statement-breakpoint
CREATE TYPE "public"."member_status" AS ENUM('active', 'left');--> statement-breakpoint
CREATE TYPE "public"."payment_status" AS ENUM('paid', 'pending');--> statement-breakpoint
CREATE TYPE "public"."transaction_type" AS ENUM('expense', 'income');--> statement-breakpoint
CREATE TYPE "public"."vendor_status" AS ENUM('negotiating', 'booked', 'paid_off', 'cancelled');--> statement-breakpoint
CREATE TYPE "public"."wedding_status" AS ENUM('planning', 'completed', 'archived');--> statement-breakpoint
CREATE TABLE "budget_categories" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wedding_id" uuid NOT NULL,
	"name" varchar(100) NOT NULL,
	"allocated_amount" bigint DEFAULT 0 NOT NULL,
	"sort_order" integer DEFAULT 0 NOT NULL,
	"icon" varchar(50) DEFAULT 'wallet' NOT NULL,
	"color" varchar(30),
	"is_default" boolean DEFAULT false NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "fund_sources" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wedding_id" uuid NOT NULL,
	"name" varchar(100) NOT NULL,
	"type" "fund_source_type" DEFAULT 'other' NOT NULL,
	"initial_balance" bigint DEFAULT 0 NOT NULL,
	"current_balance" bigint DEFAULT 0 NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "transactions" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wedding_id" uuid NOT NULL,
	"category_id" uuid,
	"vendor_id" uuid,
	"installment_id" uuid,
	"fund_source_id" uuid NOT NULL,
	"type" "transaction_type" NOT NULL,
	"amount" bigint NOT NULL,
	"title" varchar(180) NOT NULL,
	"notes" text,
	"payment_status" "payment_status" DEFAULT 'paid' NOT NULL,
	"transaction_date" timestamp with time zone DEFAULT now() NOT NULL,
	"receipt_url" text,
	"client_offline_id" varchar(100),
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "users" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"email" varchar(255) NOT NULL,
	"name" varchar(120) NOT NULL,
	"avatar_url" text,
	"auth_provider" "auth_provider" DEFAULT 'local' NOT NULL,
	"password_hash" text,
	"google_id" varchar(255),
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "users_email_unique" UNIQUE("email"),
	CONSTRAINT "users_google_id_unique" UNIQUE("google_id")
);
--> statement-breakpoint
CREATE TABLE "vendor_installments" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wedding_id" uuid NOT NULL,
	"vendor_id" uuid NOT NULL,
	"title" varchar(100) NOT NULL,
	"installment_order" integer DEFAULT 1 NOT NULL,
	"planned_amount" bigint NOT NULL,
	"actual_amount" bigint,
	"due_date" date,
	"paid_at" timestamp with time zone,
	"status" "installment_status" DEFAULT 'pending' NOT NULL,
	"fund_source_id" uuid,
	"receipt_url" text,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "vendors" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wedding_id" uuid NOT NULL,
	"category_id" uuid NOT NULL,
	"name" varchar(160) NOT NULL,
	"contact_name" varchar(120),
	"contact_phone" varchar(40),
	"contract_amount" bigint DEFAULT 0 NOT NULL,
	"status" "vendor_status" DEFAULT 'booked' NOT NULL,
	"notes" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "wedding_members" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"wedding_id" uuid NOT NULL,
	"user_id" uuid NOT NULL,
	"role" "member_role" NOT NULL,
	"label" varchar(60) NOT NULL,
	"status" "member_status" DEFAULT 'active' NOT NULL,
	"joined_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
CREATE TABLE "weddings" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"couple_name" varchar(160) NOT NULL,
	"partner_a_name" varchar(80),
	"partner_b_name" varchar(80),
	"wedding_date" date,
	"target_budget" bigint DEFAULT 0 NOT NULL,
	"invite_code" varchar(20) NOT NULL,
	"status" "wedding_status" DEFAULT 'planning' NOT NULL,
	"notification_preferences" jsonb DEFAULT '{"dueReminderDays":3,"partnerActivity":true,"weeklySummary":false}'::jsonb NOT NULL,
	"created_by" uuid NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "weddings_invite_code_unique" UNIQUE("invite_code")
);
--> statement-breakpoint
ALTER TABLE "budget_categories" ADD CONSTRAINT "budget_categories_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "fund_sources" ADD CONSTRAINT "fund_sources_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_category_id_budget_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."budget_categories"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_installment_id_vendor_installments_id_fk" FOREIGN KEY ("installment_id") REFERENCES "public"."vendor_installments"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_fund_source_id_fund_sources_id_fk" FOREIGN KEY ("fund_source_id") REFERENCES "public"."fund_sources"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "transactions" ADD CONSTRAINT "transactions_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_installments" ADD CONSTRAINT "vendor_installments_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_installments" ADD CONSTRAINT "vendor_installments_vendor_id_vendors_id_fk" FOREIGN KEY ("vendor_id") REFERENCES "public"."vendors"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendor_installments" ADD CONSTRAINT "vendor_installments_fund_source_id_fund_sources_id_fk" FOREIGN KEY ("fund_source_id") REFERENCES "public"."fund_sources"("id") ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "vendors" ADD CONSTRAINT "vendors_category_id_budget_categories_id_fk" FOREIGN KEY ("category_id") REFERENCES "public"."budget_categories"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_members" ADD CONSTRAINT "wedding_members_wedding_id_weddings_id_fk" FOREIGN KEY ("wedding_id") REFERENCES "public"."weddings"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "wedding_members" ADD CONSTRAINT "wedding_members_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "weddings" ADD CONSTRAINT "weddings_created_by_users_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "budget_categories_wedding_order_idx" ON "budget_categories" USING btree ("wedding_id","sort_order");--> statement-breakpoint
CREATE INDEX "fund_sources_wedding_idx" ON "fund_sources" USING btree ("wedding_id");--> statement-breakpoint
CREATE INDEX "transactions_wedding_date_idx" ON "transactions" USING btree ("wedding_id","transaction_date");--> statement-breakpoint
CREATE UNIQUE INDEX "transactions_wedding_offline_id_idx" ON "transactions" USING btree ("wedding_id","client_offline_id");--> statement-breakpoint
CREATE INDEX "vendor_installments_wedding_status_due_idx" ON "vendor_installments" USING btree ("wedding_id","status","due_date");--> statement-breakpoint
CREATE INDEX "vendor_installments_vendor_order_idx" ON "vendor_installments" USING btree ("vendor_id","installment_order");--> statement-breakpoint
CREATE INDEX "vendors_wedding_category_idx" ON "vendors" USING btree ("wedding_id","category_id");--> statement-breakpoint
CREATE UNIQUE INDEX "wedding_members_wedding_user_idx" ON "wedding_members" USING btree ("wedding_id","user_id");--> statement-breakpoint
CREATE INDEX "wedding_members_user_status_idx" ON "wedding_members" USING btree ("user_id","status");--> statement-breakpoint
CREATE INDEX "wedding_members_wedding_status_idx" ON "wedding_members" USING btree ("wedding_id","status");