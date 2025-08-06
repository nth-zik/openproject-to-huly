import { MigrationService } from "../src/services/migration-service";
import logger from "../src/utils/logger";

/**
 * Example script showing how to use the migration service programmatically
 */
async function runMigrationExample(): Promise<void> {
  try {
    logger.info("Starting migration example");

    const migrationService = new MigrationService();

    // Example 1: Migrate all data
    console.log("=== Example 1: Migrate all data ===");
    await migrationService.migrateAll();

    const stats = migrationService.getMigrationStats();
    console.log("Migration completed with stats:", stats);

    // Example 2: Migrate specific project
    console.log("\n=== Example 2: Migrate specific project ===");
    const projectId = 1; // Replace with actual project ID
    await migrationService.migrateSingleProject(projectId);

    console.log("Single project migration completed");
  } catch (error) {
    logger.error("Migration example failed", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/**
 * Example script showing how to handle errors and retries
 */
async function runMigrationWithRetry(): Promise<void> {
  try {
    logger.info("Starting migration with retry logic");

    const migrationService = new MigrationService();
    const maxRetries = 3;
    let retryCount = 0;

    while (retryCount < maxRetries) {
      try {
        await migrationService.migrateAll();
        console.log("Migration completed successfully");
        break;
      } catch (error) {
        retryCount++;
        logger.warn(`Migration attempt ${retryCount} failed`, {
          error: error instanceof Error ? error.message : String(error),
        });

        if (retryCount >= maxRetries) {
          throw new Error(`Migration failed after ${maxRetries} attempts`);
        }

        // Wait before retrying
        await new Promise((resolve) => setTimeout(resolve, 5000));
      }
    }
  } catch (error) {
    logger.error("Migration with retry failed", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

/**
 * Example script showing how to migrate with custom filters
 */
async function runMigrationWithFilters(): Promise<void> {
  try {
    logger.info("Starting migration with custom filters");

    const { OpenProjectAPI } = await import("../src/services/openproject-api");
    const { HulyAPI } = await import("../src/services/huly-api");
    const { DataTransformer } = await import(
      "../src/transformers/data-transformer"
    );

    const openprojectAPI = new OpenProjectAPI();
    const hulyAPI = new HulyAPI();

    // Get only active projects
    const projects = await openprojectAPI.getProjects();
    const activeProjects = projects.filter((p) => p.status === "active");

    console.log(`Found ${activeProjects.length} active projects`);

    // Migrate only active projects
    for (const project of activeProjects) {
      const transformedProject = DataTransformer.transformProject(project);
      const hulyProject = await hulyAPI.createProject(transformedProject);
      console.log(`Migrated active project: ${project.name}`);
    }
  } catch (error) {
    logger.error("Migration with filters failed", {
      error: error instanceof Error ? error.message : String(error),
    });
  }
}

// Export functions for use in other scripts
export { runMigrationExample, runMigrationWithRetry, runMigrationWithFilters };

// Run example if this file is executed directly
if (require.main === module) {
  runMigrationExample()
    .then(() => {
      console.log("Example completed");
      process.exit(0);
    })
    .catch((error) => {
      console.error("Example failed:", error);
      process.exit(1);
    });
}
