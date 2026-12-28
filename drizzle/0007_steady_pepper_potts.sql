CREATE TABLE `teams` (
	`id` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`name` text NOT NULL,
	`status` text DEFAULT 'active' NOT NULL,
	`created_at` text DEFAULT (current_timestamp) NOT NULL
);
--> statement-breakpoint
ALTER TABLE `theater_visits` ADD `team_id` integer REFERENCES teams(id);--> statement-breakpoint
ALTER TABLE `theater_visits` ADD `show_type` text DEFAULT 'regular' NOT NULL;--> statement-breakpoint
ALTER TABLE `theater_visits` ADD `show_time` text;