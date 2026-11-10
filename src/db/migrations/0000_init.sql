CREATE TABLE `charities` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`cause` text NOT NULL,
	`description` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `checkins` (
	`id` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`venue_id` text NOT NULL,
	`asked_fields` text NOT NULL,
	`answered_fields` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`venue_id`) REFERENCES `venues`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `checkins_player_venue_idx` ON `checkins` (`player_id`,`venue_id`);--> statement-breakpoint
CREATE TABLE `corrections` (
	`id` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`venue_id` text NOT NULL,
	`kind` text NOT NULL,
	`field` text,
	`proposed_value` text,
	`note` text,
	`created_at` text NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`venue_id`) REFERENCES `venues`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `donations` (
	`id` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`charity_id` text NOT NULL,
	`points` integer NOT NULL,
	`amount_usd` integer NOT NULL,
	`sponsor_name` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`charity_id`) REFERENCES `charities`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `events` (
	`id` text PRIMARY KEY NOT NULL,
	`venue_id` text NOT NULL,
	`title` text NOT NULL,
	`sport` text NOT NULL,
	`starts_at` text NOT NULL,
	`organizer_name` text NOT NULL,
	`source_name` text NOT NULL,
	`source_url` text NOT NULL,
	`found_at` text NOT NULL,
	`adaptive` integer DEFAULT false NOT NULL,
	`beginner_friendly` integer DEFAULT false NOT NULL,
	FOREIGN KEY (`venue_id`) REFERENCES `venues`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `group_members` (
	`id` text PRIMARY KEY NOT NULL,
	`group_id` text NOT NULL,
	`player_id` text NOT NULL,
	`status` text NOT NULL,
	`joined_at` text NOT NULL,
	FOREIGN KEY (`group_id`) REFERENCES `groups`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `group_members_group_player_uq` ON `group_members` (`group_id`,`player_id`);--> statement-breakpoint
CREATE TABLE `groups` (
	`id` text PRIMARY KEY NOT NULL,
	`venue_id` text NOT NULL,
	`organizer_id` text NOT NULL,
	`sport` text NOT NULL,
	`title` text NOT NULL,
	`starts_at` text NOT NULL,
	`duration_min` integer NOT NULL,
	`capacity` integer NOT NULL,
	`level` text DEFAULT 'all' NOT NULL,
	`beginner_friendly` integer DEFAULT false NOT NULL,
	`adaptive` integer DEFAULT false NOT NULL,
	`cancelled` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`venue_id`) REFERENCES `venues`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`organizer_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `groups_venue_starts_idx` ON `groups` (`venue_id`,`starts_at`);--> statement-breakpoint
CREATE TABLE `observations` (
	`id` text PRIMARY KEY NOT NULL,
	`venue_id` text NOT NULL,
	`field` text NOT NULL,
	`value` text NOT NULL,
	`source` text NOT NULL,
	`player_id` text,
	`checkin_id` text,
	`observed_at` text NOT NULL,
	FOREIGN KEY (`venue_id`) REFERENCES `venues`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE set null,
	FOREIGN KEY (`checkin_id`) REFERENCES `checkins`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `observations_venue_field_idx` ON `observations` (`venue_id`,`field`);--> statement-breakpoint
CREATE TABLE `players` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`initials` text NOT NULL,
	`needs` text DEFAULT '[]' NOT NULL,
	`favorite_sports` text DEFAULT '[]' NOT NULL,
	`home_lat` real,
	`home_lng` real,
	`work_lat` real,
	`work_lng` real,
	`points` integer DEFAULT 0 NOT NULL,
	`is_active` integer DEFAULT false NOT NULL
);
--> statement-breakpoint
CREATE TABLE `points_ledger` (
	`id` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`delta` integer NOT NULL,
	`reason` text NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `venues` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`sports` text NOT NULL,
	`lat` real NOT NULL,
	`lng` real NOT NULL,
	`city` text NOT NULL,
	`neighborhood` text NOT NULL,
	`access_type` text NOT NULL,
	`indoor` integer DEFAULT false NOT NULL,
	`surface_label` text,
	`sport_fact` text,
	`opening_hours` text,
	`illustration` text NOT NULL,
	`is_demo` integer DEFAULT true NOT NULL
);
