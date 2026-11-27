CREATE TABLE `notices` (
	`id` text PRIMARY KEY NOT NULL,
	`player_id` text NOT NULL,
	`group_id` text,
	`venue_id` text,
	`kind` text NOT NULL,
	`title` text NOT NULL,
	`body` text NOT NULL,
	`read` integer DEFAULT false NOT NULL,
	`created_at` text NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`group_id`) REFERENCES `groups`(`id`) ON UPDATE no action ON DELETE set null
);
--> statement-breakpoint
CREATE INDEX `notices_player_created_idx` ON `notices` (`player_id`,`created_at`);--> statement-breakpoint
CREATE TABLE `venue_suggestions` (
	`id` text PRIMARY KEY NOT NULL,
	`venue_id` text NOT NULL,
	`player_id` text NOT NULL,
	`kind` text NOT NULL,
	`url` text,
	`label` text,
	`lat` real,
	`lng` real,
	`created_at` text NOT NULL,
	FOREIGN KEY (`player_id`) REFERENCES `players`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `venue_suggestions_venue_idx` ON `venue_suggestions` (`venue_id`);