#!/usr/bin/env node

import { Command } from "commander";
import { MigrationService } from "./services/migration-service";
import { validateConfig } from "./config/config";
import logger from "./utils/logger";

const program = new Command();

program
  .name("openproject-to-huly")
  .description("Migrate data from OpenProject to Huly using REST APIs")
  .version("1.0.0");

program
  .command("migrate-all")
  .description("Migrate all data from OpenProject to Huly")
  .action(async () => {
    try {
      validateConfig();
      const migrationService = new MigrationService();
      await migrationService.migrateAll();

      const stats = migrationService.getMigrationStats();
      console.log("\nMigration completed successfully!");
      console.log("Statistics:");
      console.log(`- Users migrated: ${stats.users}`);
      console.log(`- Projects migrated: ${stats.projects}`);
      console.log(`- Tasks migrated: ${stats.tasks}`);
    } catch (error) {
      logger.error("Migration failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      process.exit(1);
    }
  });

program
  .command("migrate-project")
  .description("Migrate a specific project from OpenProject to Huly")
  .argument("<project-id>", "OpenProject project ID")
  .action(async (projectId: string) => {
    try {
      validateConfig();
      const migrationService = new MigrationService();
      await migrationService.migrateSingleProject(parseInt(projectId));

      const stats = migrationService.getMigrationStats();
      console.log("\nProject migration completed successfully!");
      console.log("Statistics:");
      console.log(`- Users migrated: ${stats.users}`);
      console.log(`- Projects migrated: ${stats.projects}`);
      console.log(`- Tasks migrated: ${stats.tasks}`);
    } catch (error) {
      logger.error("Project migration failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      process.exit(1);
    }
  });

program
  .command("test-connection")
  .description("Test connection to both OpenProject and Huly APIs")
  .action(async () => {
    try {
      validateConfig();

      const { OpenProjectAPI } = await import("./services/openproject-api");
      const { HulyAPI } = await import("./services/huly-api");

      const openprojectAPI = new OpenProjectAPI();
      const hulyAPI = new HulyAPI();

      console.log("Testing OpenProject connection...");
      const projects = await openprojectAPI.getProjects();
      console.log(
        `✅ OpenProject connection successful. Found ${projects.length} projects.`
      );

      console.log("Testing Huly connection...");
      try {
        // Test Huly connection by getting all projects
        const hulyProjects = await hulyAPI.getAllProjects();
        console.log(
          `✅ Huly connection successful. Found ${hulyProjects.length} projects.`
        );

        // Test getting users
        const hulyUsers = await hulyAPI.getAllUsers();
        console.log(`✅ Huly users found: ${hulyUsers.length}`);

        // Test getting tasks
        const hulyTasks = await hulyAPI.getAllTasks();
        console.log(`✅ Huly tasks found: ${hulyTasks.length}`);
      } catch (error) {
        console.log(
          "⚠️  Huly connection test failed. This might be normal if no data exists yet."
        );
        console.log(
          "Error details:",
          error instanceof Error ? error.message : String(error)
        );
      } finally {
        // Always disconnect from Huly
        await hulyAPI.disconnect();
      }

      console.log("\nConnection test completed!");
    } catch (error) {
      logger.error("Connection test failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      process.exit(1);
    }
  });

program
  .command("list-projects")
  .description("List all projects from OpenProject")
  .action(async () => {
    try {
      validateConfig();

      const { OpenProjectAPI } = await import("./services/openproject-api");
      const openprojectAPI = new OpenProjectAPI();

      const projects = await openprojectAPI.getProjects();

      console.log("\nOpenProject Projects:");
      console.log("ID\tName\t\tStatus");
      console.log("--\t----\t\t------");

      projects.forEach((project) => {
        console.log(
          `${project.id}\t${project.name}\t${project.status || "active"}`
        );
      });
    } catch (error) {
      logger.error("Failed to list projects", {
        error: error instanceof Error ? error.message : String(error),
      });
      process.exit(1);
    }
  });

program.parse();
