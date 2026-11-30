CREATE TABLE `habit_log_revision` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`log_id` text NOT NULL,
	`snapshot` text NOT NULL,
	FOREIGN KEY (`log_id`) REFERENCES `habit_log`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `habit_log_revision_log_created_idx` ON `habit_log_revision` (`log_id`,`created_at`);