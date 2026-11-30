CREATE TABLE `habit` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`key` text NOT NULL,
	`unit` text NOT NULL,
	`direction` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `habit_key_unique` ON `habit` (`key`);--> statement-breakpoint
CREATE TABLE `habit_log` (
	`id` text PRIMARY KEY NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text NOT NULL,
	`habit_id` text NOT NULL,
	`occurred_at` text NOT NULL,
	`recorded_at` text NOT NULL,
	`tz` text NOT NULL,
	`quantity` integer DEFAULT 1 NOT NULL,
	`trigger` text,
	`memo` text,
	`deleted_at` text,
	FOREIGN KEY (`habit_id`) REFERENCES `habit`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE INDEX `habit_log_habit_occurred_idx` ON `habit_log` (`habit_id`,`occurred_at`);--> statement-breakpoint
CREATE TABLE `smoking_log_detail` (
	`log_id` text PRIMARY KEY NOT NULL,
	`type` text NOT NULL,
	FOREIGN KEY (`log_id`) REFERENCES `habit_log`(`id`) ON UPDATE no action ON DELETE no action
);

--> statement-breakpoint
INSERT INTO habit (id, created_at, updated_at, key, unit, direction) VALUES ('00000000-0000-7000-8000-000000000001', '2026-11-30T00:00:00.000Z', '2026-11-30T00:00:00.000Z', 'smoking', 'count', 'decrease');