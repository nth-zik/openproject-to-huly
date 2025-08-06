import { OpenProjectAPI } from "./openproject-api";
import { HulyAPI } from "./huly-api";
import { DataTransformer } from "../transformers/data-transformer";
import logger from "../utils/logger";
import { config } from "../config/config";
import { MigrationStats } from "../types";
import * as readline from "readline";
import * as fs from "fs";
import * as path from "path";

export class MigrationService {
  private openprojectAPI: OpenProjectAPI;
  private hulyAPI: HulyAPI;
  private userMap: Record<string, string> = {};
  private projectMap: Record<string, string> = {};
  private taskMap: Record<string, string> = {};
  private migratedProjects: Set<number> = new Set();

  constructor() {
    this.openprojectAPI = new OpenProjectAPI();
    this.hulyAPI = new HulyAPI();
    this.loadMigrationState();
    this.loadUserMap();
  }

  async migrateAll(): Promise<void> {
    try {
      logger.info("Starting migration from OpenProject to Huly");

      // // Step 1: Map users by email/name (không tạo user mới)
      await this.mapUsers();

      // Step 2: Migrate projects
      await this.migrateProjects();

      // // Step 3: Migrate work packages/tasks
      // await this.migrateWorkPackages();

      // // Step 4: Migrate time entries
      // await this.migrateTimeEntries();

      logger.info("Migration completed successfully");
    } catch (error) {
      logger.error("Migration failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    } finally {
      // Always disconnect from Huly
      await this.hulyAPI.disconnect();
    }
  }

  async mapUsers(): Promise<void> {
    try {
      // Check if user map already exists and has data
      if (Object.keys(this.userMap).length > 0) {
        logger.info(
          `User map already exists with ${
            Object.keys(this.userMap).length
          } users, skipping user mapping`
        );
        return;
      }

      logger.info("Starting user mapping (not creating new users)");

      const openprojectUsers = await this.openprojectAPI.getUsers();
      const hulyUsers = await this.hulyAPI.getAllUsers();

      logger.info(
        `Found ${openprojectUsers.length} OpenProject users and ${hulyUsers.length} Huly users`
      );
      logger.info(JSON.stringify(hulyUsers));

      for (const openprojectUser of openprojectUsers) {
        try {
          // Tìm user trong Huly bằng email hoặc tên
          let hulyUser = null;

          if (openprojectUser.email) {
            // Tìm bằng email trước
            hulyUser = hulyUsers.find((hu) =>
              hu.channels?.some(
                (channel) =>
                  channel.provider === "Email" &&
                  channel.value === openprojectUser.email
              )
            );
          }

          // Nếu không tìm thấy bằng email, tìm bằng tên với logic thông minh
          if (!hulyUser) {
            hulyUser = this.findUserByName(openprojectUser.name, hulyUsers);
          }

          if (hulyUser) {
            // Map theo format href của OpenProject API
            this.userMap[`/api/v3/users/${openprojectUser.id}`] = hulyUser._id;
            logger.info(
              `Mapped user: ${openprojectUser.name} (/api/v3/users/${openprojectUser.id} -> ${hulyUser._id})`
            );
          } else {
            logger.warn(
              `No matching user found for: ${openprojectUser.name} (${
                openprojectUser.email || "no email"
              })`
            );
          }

          await this.delay();
        } catch (error) {
          logger.error(`Failed to map user ${openprojectUser.name}`, {
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      logger.info(
        `User mapping completed. Mapped ${
          Object.keys(this.userMap).length
        } users`
      );
      logger.info(`User map: ${JSON.stringify(this.userMap)}`);

      // Save user map to file
      this.saveUserMap();
    } catch (error) {
      logger.error("User mapping failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  // Helper method để tìm user bằng tên với logic thông minh
  private findUserByName(openprojectName: string, hulyUsers: any[]): any {
    const openprojectNameLower = openprojectName.toLowerCase().trim();

    // 1. Tìm exact match trước
    let hulyUser = hulyUsers.find(
      (hu) => hu.name.toLowerCase().trim() === openprojectNameLower
    );

    if (hulyUser) return hulyUser;

    // 2. Tìm bằng cách so sánh từng từ (không quan tâm thứ tự)
    const openprojectWords = openprojectNameLower
      .split(/\s+/)
      .filter((word: string) => word.length > 0);

    hulyUser = hulyUsers.find((hu) => {
      const hulyWords = hu.name
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .filter((word: string) => word.length > 0);

      // Kiểm tra xem tất cả từ trong OpenProject có xuất hiện trong Huly không
      const allOpenProjectWordsInHuly = openprojectWords.every(
        (opWord: string) =>
          hulyWords.some(
            (hw: string) =>
              hw === opWord || hw.includes(opWord) || opWord.includes(hw)
          )
      );

      // Kiểm tra xem tất cả từ trong Huly có xuất hiện trong OpenProject không
      const allHulyWordsInOpenProject = hulyWords.every((hw: string) =>
        openprojectWords.some(
          (opWord: string) =>
            opWord === hw || opWord.includes(hw) || hw.includes(opWord)
        )
      );

      return allOpenProjectWordsInHuly && allHulyWordsInOpenProject;
    });

    if (hulyUser) return hulyUser;

    // 3. Tìm bằng cách so sánh từ cuối (họ) và từ đầu (tên)
    hulyUser = hulyUsers.find((hu) => {
      const hulyWords = hu.name
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .filter((word: string) => word.length > 0);

      if (openprojectWords.length >= 2 && hulyWords.length >= 2) {
        // So sánh từ đầu (tên) và từ cuối (họ)
        const openprojectFirstName = openprojectWords[0];
        const openprojectLastName =
          openprojectWords[openprojectWords.length - 1];
        const hulyFirstName = hulyWords[0];
        const hulyLastName = hulyWords[hulyWords.length - 1];

        return (
          (openprojectFirstName === hulyFirstName &&
            openprojectLastName === hulyLastName) ||
          (openprojectFirstName === hulyLastName &&
            openprojectLastName === hulyFirstName)
        );
      }

      return false;
    });

    if (hulyUser) return hulyUser;

    // 4. Tìm bằng cách so sánh từng từ một cách linh hoạt hơn
    hulyUser = hulyUsers.find((hu) => {
      const hulyWords = hu.name
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .filter((word: string) => word.length > 0);

      // Đếm số từ trùng khớp
      const matchingWords = openprojectWords.filter((opWord: string) =>
        hulyWords.some(
          (hw: string) =>
            hw === opWord || hw.includes(opWord) || opWord.includes(hw)
        )
      );

      // Nếu có ít nhất 2 từ trùng khớp hoặc tất cả từ đều trùng khớp
      return (
        matchingWords.length >= Math.min(2, openprojectWords.length) ||
        matchingWords.length === openprojectWords.length
      );
    });

    return hulyUser;
  }

  async migrateProjects(): Promise<void> {
    try {
      logger.info("Starting project migration");

      const openprojectProjects = await this.openprojectAPI.getProjects();
      const transformedProjects =
        DataTransformer.transformProjects(openprojectProjects);

      for (const project of transformedProjects) {
        try {
          // Kiểm tra xem project này đã được migrate chưa
          if (this.migratedProjects.has(project.metadata.openproject_id)) {
            logger.info(
              `Project already migrated: ${project.name} (ID: ${project.metadata.openproject_id}) - skipping`
            );
            continue;
          }

          // Hỏi user nhập identifier cho project này
          const rl = readline.createInterface({
            input: process.stdin,
            output: process.stdout,
          });

          const identifier = await new Promise<string>((resolve) => {
            rl.question(
              `Nhập identifier cho project "${project.name}" (ID: ${project.metadata.openproject_id}): `,
              (answer) => {
                resolve(answer.trim());
              }
            );
          });

          rl.close();

          logger.info(
            `Using identifier: ${identifier} for project "${project.name}"`
          );

          // Tìm project trên Huly bằng identifier
          const hulyProject = await this.hulyAPI.findProjectByIdentifier(
            identifier
          );

          if (hulyProject) {
            this.projectMap[project.metadata.openproject_id.toString()] =
              hulyProject._id;

            // Lưu identifier để sử dụng cho tasks
            this.projectMap[`${project.metadata.openproject_id}_identifier`] =
              identifier;

            logger.info(
              `Found project: ${project.name} (${project.metadata.openproject_id} -> ${hulyProject._id})`
            );

            // Ngay lập tức migrate tasks cho project này
            await this.migrateTasksForProject(
              project.metadata.openproject_id,
              hulyProject._id,
              identifier
            );

            // Đánh dấu project đã được migrate
            this.migratedProjects.add(project.metadata.openproject_id);

            // Lưu trạng thái migration
            this.saveMigrationState();
          } else {
            logger.error(
              `Project not found with identifier: ${identifier} for "${project.name}"`
            );
          }

          await this.delay();
        } catch (error) {
          logger.error(`Failed to migrate project ${project.name}`, {
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      logger.info(
        `Project migration completed. Migrated ${
          Object.keys(this.projectMap).length
        } projects`
      );
    } catch (error) {
      logger.error("Project migration failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  // Migrate tasks for a specific project
  async migrateTasksForProject(
    openprojectProjectId: number,
    hulyProjectId: string,
    identifier: string
  ): Promise<void> {
    try {
      logger.info(
        `Starting task migration for project ${openprojectProjectId} with identifier ${identifier}`
      );

      const workPackages = await this.openprojectAPI.getWorkPackages(
        openprojectProjectId
      );

      // Log thông tin assignee từ OpenProject
      console.log("=== Assignee Mapping Info ===");
      for (const wp of workPackages) {
        console.log(`Task: ${wp.subject} (ID: ${wp.id})`);
        console.log(
          `Assignee link: ${wp._links?.assignee?.href || "No assignee"}`
        );
      }
      console.log("User map:", this.userMap);
      console.log("===========================");

      const transformedWorkPackages = DataTransformer.transformWorkPackages(
        workPackages,
        hulyProjectId,
        this.userMap
      );

      let migratedCount = 0;
      for (const workPackage of transformedWorkPackages) {
        try {
          // Check if task already exists in Huly
          const existingTask = await this.hulyAPI.getTaskByOpenProjectId(
            workPackage.metadata.openproject_id
          );

          if (!existingTask) {
            // Thêm identifier vào metadata của task
            const taskWithIdentifier = {
              ...workPackage,
              metadata: {
                ...workPackage.metadata,
                project_name: identifier,
              },
            };

            const hulyTask = await this.hulyAPI.createTask(taskWithIdentifier);
            this.taskMap[workPackage.metadata.openproject_id.toString()] =
              hulyTask._id;
            logger.info(
              `Migrated task: ${workPackage.title} (${workPackage.metadata.openproject_id} -> ${hulyTask._id})`
            );
            migratedCount++;
          } else {
            this.taskMap[workPackage.metadata.openproject_id.toString()] =
              existingTask._id;
            logger.info(
              `Task already exists: ${workPackage.title} (${workPackage.metadata.openproject_id} -> ${existingTask._id})`
            );
          }

          await this.delay();
        } catch (error) {
          logger.error(`Failed to migrate task ${workPackage.title}`, {
            error: error instanceof Error ? error.message : String(error),
          });
        }
      }

      logger.info(
        `Task migration completed for project ${openprojectProjectId}. Migrated ${migratedCount} tasks`
      );
    } catch (error) {
      logger.error(
        `Failed to migrate tasks for project ${openprojectProjectId}`,
        { error: error instanceof Error ? error.message : String(error) }
      );
    }
  }

  // Migrate work packages/tasks for all projects
  async migrateWorkPackages(): Promise<void> {
    logger.info("Starting work package migration...");

    for (const [openprojectProjectId, hulyProjectId] of Object.entries(
      this.projectMap
    )) {
      try {
        const workPackages = await this.openprojectAPI.getWorkPackages(
          parseInt(openprojectProjectId)
        );
        const transformedWorkPackages = DataTransformer.transformWorkPackages(
          workPackages,
          hulyProjectId,
          this.userMap
        );

        for (const workPackage of transformedWorkPackages) {
          try {
            // Check if task already exists in Huly
            const existingTask = await this.hulyAPI.getTaskByOpenProjectId(
              workPackage.metadata.openproject_id
            );

            if (!existingTask) {
              // Lấy identifier từ project map
              const projectIdentifier =
                this.projectMap[`${openprojectProjectId}_identifier`];

              // Thêm identifier vào metadata của task
              const taskWithIdentifier = {
                ...workPackage,
                metadata: {
                  ...workPackage.metadata,
                  project_name: projectIdentifier,
                },
              };

              const hulyTask = await this.hulyAPI.createTask(
                taskWithIdentifier
              );
              this.taskMap[workPackage.metadata.openproject_id.toString()] =
                hulyTask._id;
              logger.info(
                `Migrated task: ${workPackage.title} (${workPackage.metadata.openproject_id} -> ${hulyTask._id})`
              );
            } else {
              logger.info(
                `Task already exists: ${workPackage.title} (${workPackage.metadata.openproject_id})`
              );
            }
          } catch (error) {
            logger.error(`Error migrating task ${workPackage.title}: ${error}`);
          }
        }
      } catch (error) {
        logger.error(
          `Error migrating work packages for project ${openprojectProjectId}: ${error}`
        );
      }
    }
  }

  async migrateTimeEntries(): Promise<void> {
    try {
      logger.info("Starting time entry migration");
      let migratedCount = 0;

      for (const [openprojectTaskId, hulyTaskId] of Object.entries(
        this.taskMap
      )) {
        try {
          const timeEntries = await this.openprojectAPI.getTimeEntries(
            parseInt(openprojectTaskId)
          );
          const transformedTimeEntries = DataTransformer.transformTimeEntries(
            timeEntries,
            hulyTaskId,
            this.userMap
          );

          for (const timeEntry of transformedTimeEntries) {
            try {
              await this.hulyAPI.createTimeEntry(timeEntry);
              migratedCount++;
              logger.info(
                `Migrated time entry: ${timeEntry.metadata.openproject_id} for task ${hulyTaskId}`
              );

              await this.delay();
            } catch (error) {
              logger.error(
                `Failed to migrate time entry ${timeEntry.metadata.openproject_id}`,
                {
                  error: error instanceof Error ? error.message : String(error),
                }
              );
            }
          }
        } catch (error) {
          logger.error(
            `Failed to migrate time entries for task ${openprojectTaskId}`,
            { error: error instanceof Error ? error.message : String(error) }
          );
        }
      }

      logger.info(
        `Time entry migration completed. Migrated ${migratedCount} time entries`
      );
    } catch (error) {
      logger.error("Time entry migration failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async migrateSingleProject(projectId: number): Promise<void> {
    try {
      logger.info(`Starting migration for single project: ${projectId}`);

      // Get project details
      const projects = await this.openprojectAPI.getProjects();
      const project = projects.find((p) => p.id === projectId);

      if (!project) {
        throw new Error(`Project ${projectId} not found`);
      }

      // Map users for this project
      await this.mapUsers();

      // Hỏi user nhập identifier cho project này
      const rl = readline.createInterface({
        input: process.stdin,
        output: process.stdout,
      });

      const identifier = await new Promise<string>((resolve) => {
        rl.question(
          `Nhập identifier cho project "${project.name}" (ID: ${projectId}): `,
          (answer) => {
            resolve(answer.trim());
          }
        );
      });

      rl.close();

      logger.info(
        `Using identifier: ${identifier} for project "${project.name}"`
      );

      // Tìm project trên Huly bằng identifier
      const hulyProject = await this.hulyAPI.findProjectByIdentifier(
        identifier
      );

      if (!hulyProject) {
        throw new Error(
          `Project with identifier ${identifier} not found. Please create project first.`
        );
      }

      this.projectMap[projectId.toString()] = hulyProject._id;

      // Migrate work packages for this project
      const workPackages = await this.openprojectAPI.getWorkPackages(projectId);
      const transformedWorkPackages = DataTransformer.transformWorkPackages(
        workPackages,
        hulyProject._id,
        this.userMap
      );

      for (const workPackage of transformedWorkPackages) {
        // Thêm identifier vào metadata của task
        const taskWithIdentifier = {
          ...workPackage,
          metadata: {
            ...workPackage.metadata,
            project_name: identifier,
          },
        };

        const hulyTask = await this.hulyAPI.createTask(taskWithIdentifier);
        this.taskMap[workPackage.metadata.openproject_id.toString()] =
          hulyTask._id;
        logger.info(`Migrated task: ${workPackage.title}`);
      }

      logger.info(
        `Single project migration completed for project: ${project.name}`
      );
    } catch (error) {
      logger.error("Single project migration failed", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    } finally {
      // Always disconnect from Huly
      await this.hulyAPI.disconnect();
    }
  }

  // Utility method to add delay between API calls
  private async delay(): Promise<void> {
    return new Promise((resolve) =>
      setTimeout(resolve, config.app.delayBetweenRequests)
    );
  }

  // Get migration statistics
  // Load migration state from file
  private loadMigrationState(): void {
    try {
      const stateFile = path.join(process.cwd(), "migration-state.json");
      if (fs.existsSync(stateFile)) {
        const stateData = JSON.parse(fs.readFileSync(stateFile, "utf8"));
        this.migratedProjects = new Set(stateData.migratedProjects || []);
        logger.info(
          `Loaded migration state: ${this.migratedProjects.size} projects already migrated`
        );
      }
    } catch (error) {
      logger.warn("Could not load migration state, starting fresh");
    }
  }

  // Save migration state to file
  private saveMigrationState(): void {
    try {
      const stateFile = path.join(process.cwd(), "migration-state.json");
      const stateData = {
        migratedProjects: Array.from(this.migratedProjects),
        timestamp: new Date().toISOString(),
      };
      fs.writeFileSync(stateFile, JSON.stringify(stateData, null, 2));
      logger.info(
        `Saved migration state: ${this.migratedProjects.size} projects migrated`
      );
    } catch (error) {
      logger.error("Could not save migration state", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  // Load user map from file
  private loadUserMap(): void {
    try {
      const userMapFile = path.join(process.cwd(), "user-map.json");
      if (fs.existsSync(userMapFile)) {
        const userMapData = JSON.parse(fs.readFileSync(userMapFile, "utf8"));
        this.userMap = userMapData.userMap || {};
        logger.info(
          `Loaded user map: ${Object.keys(this.userMap).length} users mapped`
        );
      } else {
        logger.info("No existing user map found, will create new one");
      }
    } catch (error) {
      logger.warn("Could not load user map, starting fresh", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  // Save user map to file
  private saveUserMap(): void {
    try {
      const userMapFile = path.join(process.cwd(), "user-map.json");
      const userMapData = {
        userMap: this.userMap,
        timestamp: new Date().toISOString(),
      };
      fs.writeFileSync(userMapFile, JSON.stringify(userMapData, null, 2));
      logger.info(
        `Saved user map: ${Object.keys(this.userMap).length} users mapped`
      );
    } catch (error) {
      logger.error("Could not save user map", {
        error: error instanceof Error ? error.message : String(error),
      });
    }
  }

  getMigrationStats(): MigrationStats {
    return {
      users: Object.keys(this.userMap).length,
      projects: Object.keys(this.projectMap).length,
      tasks: Object.keys(this.taskMap).length,
      userMap: this.userMap,
      projectMap: this.projectMap,
      taskMap: this.taskMap,
    };
  }
}
