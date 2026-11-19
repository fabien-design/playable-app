CREATE TABLE `affiliate_offers` (
	`id` text PRIMARY KEY NOT NULL,
	`sport` text NOT NULL,
	`shop` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `featured_listings` (
	`id` text PRIMARY KEY NOT NULL,
	`venue_id` text NOT NULL,
	`sponsor_id` text NOT NULL,
	`label` text NOT NULL,
	FOREIGN KEY (`venue_id`) REFERENCES `venues`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`sponsor_id`) REFERENCES `sponsors`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `sponsored_cards` (
	`id` text PRIMARY KEY NOT NULL,
	`sponsor_id` text NOT NULL,
	`sport` text,
	`title` text NOT NULL,
	`body` text NOT NULL,
	FOREIGN KEY (`sponsor_id`) REFERENCES `sponsors`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `sponsors` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`kind` text NOT NULL,
	`donation_budget_usd` integer NOT NULL,
	`donated_usd` integer DEFAULT 0 NOT NULL
);
--> statement-breakpoint
ALTER TABLE `donations` ADD `sponsor_id` text REFERENCES sponsors(id);--> statement-breakpoint
ALTER TABLE `players` ADD `premium_since` text;