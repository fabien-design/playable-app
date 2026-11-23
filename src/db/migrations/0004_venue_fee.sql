ALTER TABLE `venues` ADD `fee` text DEFAULT 'unknown' NOT NULL;--> statement-breakpoint
UPDATE `venues` SET `fee` = 'free' WHERE `access_type` = 'public';--> statement-breakpoint
UPDATE `venues` SET `fee` = 'paid' WHERE `access_type` = 'members';
