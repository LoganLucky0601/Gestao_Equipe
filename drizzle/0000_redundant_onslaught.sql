CREATE TABLE `initialized` (
	`owner` text PRIMARY KEY NOT NULL
);
--> statement-breakpoint
CREATE TABLE `professionals` (
	`owner` text NOT NULL,
	`id` text NOT NULL,
	`name_key` text NOT NULL,
	`payload` text NOT NULL,
	`revision` integer DEFAULT 1 NOT NULL,
	`updated_at` text NOT NULL,
	PRIMARY KEY(`owner`, `id`)
);
--> statement-breakpoint
CREATE UNIQUE INDEX `professionals_owner_name` ON `professionals` (`owner`,`name_key`);