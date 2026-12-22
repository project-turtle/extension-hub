DROP INDEX "extension_github_repo_id_unique";--> statement-breakpoint
DROP INDEX "extension_status_idx";--> statement-breakpoint
DROP INDEX "extension_owner_idx";--> statement-breakpoint
DROP INDEX "extension_synced_idx";--> statement-breakpoint
DROP INDEX "account_userId_idx";--> statement-breakpoint
DROP INDEX "session_token_unique";--> statement-breakpoint
DROP INDEX "session_userId_idx";--> statement-breakpoint
DROP INDEX "user_email_unique";--> statement-breakpoint
DROP INDEX "verification_identifier_idx";--> statement-breakpoint
ALTER TABLE `extension` ALTER COLUMN "api_version" TO "api_version" text NOT NULL;--> statement-breakpoint
CREATE UNIQUE INDEX `extension_github_repo_id_unique` ON `extension` (`github_repo_id`);--> statement-breakpoint
CREATE INDEX `extension_status_idx` ON `extension` (`status`);--> statement-breakpoint
CREATE INDEX `extension_owner_idx` ON `extension` (`owner_id`);--> statement-breakpoint
CREATE INDEX `extension_synced_idx` ON `extension` (`last_synced_at`);--> statement-breakpoint
CREATE INDEX `account_userId_idx` ON `account` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `session_token_unique` ON `session` (`token`);--> statement-breakpoint
CREATE INDEX `session_userId_idx` ON `session` (`user_id`);--> statement-breakpoint
CREATE UNIQUE INDEX `user_email_unique` ON `user` (`email`);--> statement-breakpoint
CREATE INDEX `verification_identifier_idx` ON `verification` (`identifier`);--> statement-breakpoint
ALTER TABLE `release` ADD `api_version` text;--> statement-breakpoint
-- Integer API versions (1) of earlier listings are "1.0".
UPDATE `extension` SET `api_version` = CAST(`api_version` AS TEXT) || '.0' WHERE CAST(`api_version` AS TEXT) NOT LIKE '%.%';
