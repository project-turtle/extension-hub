CREATE TABLE `extension` (
	`id` text PRIMARY KEY NOT NULL,
	`github_repo_id` integer NOT NULL,
	`repo` text NOT NULL,
	`owner_id` text NOT NULL,
	`status` text DEFAULT 'pending' NOT NULL,
	`moderation_note` text,
	`reviewed_by` text,
	`reviewed_at` integer,
	`hold_updates` integer DEFAULT false NOT NULL,
	`name` text NOT NULL,
	`description` text DEFAULT '' NOT NULL,
	`author` text DEFAULT '' NOT NULL,
	`license` text DEFAULT '' NOT NULL,
	`homepage` text DEFAULT '' NOT NULL,
	`version` text NOT NULL,
	`api_version` integer NOT NULL,
	`compatible` integer NOT NULL,
	`categories` text DEFAULT '[]' NOT NULL,
	`icon_url` text,
	`icon_symbolic` integer DEFAULT false NOT NULL,
	`screenshots` text DEFAULT '[]' NOT NULL,
	`readme_html` text DEFAULT '' NOT NULL,
	`release_tag` text NOT NULL,
	`release_url` text NOT NULL,
	`commit_sha` text,
	`asset_url` text NOT NULL,
	`asset_size` integer NOT NULL,
	`sha256` text NOT NULL,
	`published_at` integer,
	`stars` integer DEFAULT 0 NOT NULL,
	`downloads` integer DEFAULT 0 NOT NULL,
	`warnings` text DEFAULT '[]' NOT NULL,
	`search_text` text DEFAULT '' NOT NULL,
	`submitted_at` integer NOT NULL,
	`approved_at` integer,
	`last_synced_at` integer,
	`sync_error` text,
	`releases_etag` text,
	FOREIGN KEY (`owner_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE UNIQUE INDEX `extension_github_repo_id_unique` ON `extension` (`github_repo_id`);--> statement-breakpoint
CREATE INDEX `extension_status_idx` ON `extension` (`status`);--> statement-breakpoint
CREATE INDEX `extension_owner_idx` ON `extension` (`owner_id`);--> statement-breakpoint
CREATE INDEX `extension_synced_idx` ON `extension` (`last_synced_at`);--> statement-breakpoint
CREATE TABLE `release` (
	`extension_id` text NOT NULL,
	`tag` text NOT NULL,
	`name` text,
	`notes_html` text DEFAULT '' NOT NULL,
	`url` text NOT NULL,
	`prerelease` integer DEFAULT false NOT NULL,
	`published_at` integer,
	`asset_url` text,
	`asset_size` integer,
	`sha256` text,
	`downloads` integer DEFAULT 0 NOT NULL,
	PRIMARY KEY(`extension_id`, `tag`),
	FOREIGN KEY (`extension_id`) REFERENCES `extension`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE TABLE `report` (
	`id` text PRIMARY KEY NOT NULL,
	`extension_id` text NOT NULL,
	`user_id` text NOT NULL,
	`reason` text NOT NULL,
	`details` text DEFAULT '' NOT NULL,
	`created_at` integer NOT NULL,
	`resolved_at` integer,
	`resolved_by` text,
	FOREIGN KEY (`extension_id`) REFERENCES `extension`(`id`) ON UPDATE no action ON DELETE cascade,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE no action
);
--> statement-breakpoint
CREATE TABLE `account` (
	`id` text PRIMARY KEY NOT NULL,
	`account_id` text NOT NULL,
	`provider_id` text NOT NULL,
	`user_id` text NOT NULL,
	`access_token` text,
	`refresh_token` text,
	`id_token` text,
	`access_token_expires_at` integer,
	`refresh_token_expires_at` integer,
	`scope` text,
	`password` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `account_userId_idx` ON `account` (`user_id`);--> statement-breakpoint
CREATE TABLE `session` (
	`id` text PRIMARY KEY NOT NULL,
	`expires_at` integer NOT NULL,
	`token` text NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer NOT NULL,
	`ip_address` text,
	`user_agent` text,
	`user_id` text NOT NULL,
	FOREIGN KEY (`user_id`) REFERENCES `user`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);--> statement-breakpoint
CREATE INDEX `session_userId_idx` ON `session` (`user_id`);--> statement-breakpoint
CREATE TABLE `user` (
	`id` text PRIMARY KEY NOT NULL,
	`name` text NOT NULL,
	`email` text NOT NULL,
	`email_verified` integer DEFAULT false NOT NULL,
	`image` text,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`github_login` text
);
--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE TABLE `verification` (
	`id` text PRIMARY KEY NOT NULL,
	`identifier` text NOT NULL,
	`value` text NOT NULL,
	`expires_at` integer NOT NULL,
	`created_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL,
	`updated_at` integer DEFAULT (cast(unixepoch('subsecond') * 1000 as integer)) NOT NULL
);
--> statement-breakpoint
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);