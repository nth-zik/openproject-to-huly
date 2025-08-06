import {
  ConnectOptions,
  NodeWebSocketFactory,
  connect,
} from "@hcengineering/api-client";
import { SortingOrder, generateId } from "@hcengineering/core";
import core from "@hcengineering/core";
import tracker from "@hcengineering/tracker";
import contact from "@hcengineering/contact";
import document from "@hcengineering/document";
import { makeRank } from "@hcengineering/rank";
import tags from "@hcengineering/tags";
import { config } from "../config/config";
import logger from "../utils/logger";
import {
  HulyProject,
  HulyTask,
  HulyUser,
  HulyTimeEntry,
  HulyChannel,
} from "../types";

// Define missing types
type Client = any;
type DocumentsSpace = any;
type AvatarType = any;
type IssuePriority = any;
type TimeEntryClass = any;

export class HulyAPI {
  private url: string;
  private email: string;
  private password: string;
  private workspace: string;
  private client: Client | null = null;

  constructor() {
    this.url = config.huly.url;
    this.email = config.huly.email;
    this.password = config.huly.password;
    this.workspace = config.huly.workspace;
  }

  async connect(): Promise<Client> {
    if (this.client) {
      return this.client;
    }

    try {
      logger.info("Connecting to Huly API...");

      const options: ConnectOptions = {
        email: this.email,
        password: this.password,
        workspace: this.workspace,
        socketFactory: NodeWebSocketFactory,
        connectionTimeout: 30000,
      };

      this.client = await connect(this.url, options);
      logger.info("Successfully connected to Huly API");
      return this.client;
    } catch (error) {
      logger.error("Failed to connect to Huly API", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async disconnect(): Promise<void> {
    if (this.client) {
      await this.client.close();
      this.client = null;
      logger.info("Disconnected from Huly API");
    }
  }

  // Create a new issue/task in Huly
  async createTask(taskData: HulyTask): Promise<HulyTask & { _id: string }> {
    try {
      const client = await this.connect();
      logger.info(`Creating task: ${taskData.title}`);
      logger.info(`Task data: ${JSON.stringify(taskData.metadata)}`);

      // Tìm project bằng identifier từ metadata
      const projectIdentifier = taskData.metadata.project_name;
      logger.info(`Looking for project with identifier: ${projectIdentifier}`);

      // Find the project by identifier
      let project = await client.findOne(tracker.class.Project, {
        identifier: projectIdentifier,
      });

      logger.info(`Found project: ${project ? "YES" : "NO"}`);

      if (!project) {
        throw new Error(
          `Project with identifier ${projectIdentifier} not found. Please create project first.`
        );
      }
      logger.info(`taskData: ${JSON.stringify(taskData)}`);

      // Generate unique issue Id
      const issueId = generateId();

      // Generate next issue number
      const incResult = await client.updateDoc(
        tracker.class.Project,
        core.space.Space,
        project._id,
        {
          $inc: { sequence: 1 },
        },
        true
      );

      const sequence = (incResult as any).object.sequence;

      // Fetch rank of the last issue to insert the issue after
      const lastOne = await client.findOne(
        tracker.class.Issue,
        {
          space: project._id,
        },
        {
          sort: {
            rank: SortingOrder.Descending,
          },
        }
      );

      const description = await client.uploadMarkup(
        tracker.class.Issue,
        issueId,
        "description",
        taskData.description || taskData.title,
        "markdown"
      );

      // Create issue using addCollection
      await client.addCollection(
        tracker.class.Issue,
        project._id,
        project._id,
        project._class,
        "issues",
        {
          title: taskData.title,
          description: description,
          status: taskData.status, // Đã là tracker.status rồi
          number: sequence,
          kind: tracker.taskTypes.Issue,
          identifier: `${project.identifier}-${sequence}`,
          priority: taskData.priority,
          assignee: taskData.assignee,
          component: null,
          estimation: taskData.estimation,
          remainingTime: taskData.remainingTime,
          reportedTime: taskData.reportedTime,
          reports: taskData.reports,
          subIssues: taskData.subIssues,
          parents: taskData.parents,
          childInfo: taskData.childInfo,
          dueDate: taskData.dueDate,
          rank: lastOne
            ? makeRank(lastOne.rank, undefined)
            : makeRank(lastOne?.rank, undefined),
          metadata: {
            openproject_id: taskData.metadata.openproject_id,
            openproject_type: taskData.metadata.openproject_type,
            imported_from: taskData.metadata.imported_from,
          },
        },
        issueId
      );

      // Create and assign labels
      if (taskData.labels && taskData.labels.length > 0) {
        for (const labelName of taskData.labels) {
          try {
            // Tìm label đã tồn tại
            let label = await client.findOne(tags.class.TagElement, {
              title: labelName,
              targetClass: tracker.class.Issue,
            });

            // Nếu chưa có, tạo label mới
            if (!label) {
              const labelId = generateId();
              await client.createDoc(
                tags.class.TagElement,
                core.space.Workspace,
                {
                  title: labelName,
                  description: `Label for ${labelName}`,
                  targetClass: tracker.class.Issue,
                  color: this.getLabelColor(labelName),
                  category: tracker.category.Other,
                },
                labelId
              );
              label = await client.findOne(tags.class.TagElement, {
                _id: labelId,
              });
            }

            // Assign label to the issue
            if (label) {
              await client.addCollection(
                tags.class.TagReference,
                project._id,
                issueId,
                tracker.class.Issue,
                "labels",
                {
                  title: labelName,
                  color: label.color,
                  tag: label._id,
                }
              );
              logger.info(
                `Assigned label "${labelName}" to task ${taskData.title}`
              );
            }
          } catch (error) {
            logger.error(
              `Failed to assign label "${labelName}" to task ${taskData.title}`,
              {
                error: error instanceof Error ? error.message : String(error),
              }
            );
          }
        }
      }

      logger.info(`Created task with ID: ${issueId}`);

      return {
        ...taskData,
        _id: issueId,
      };
    } catch (error) {
      logger.error(`Error creating task: ${error}`);
      throw error;
    }
  }

  // Create a new user/contact in Huly
  async createUser(userData: HulyUser): Promise<HulyUser & { _id: string }> {
    try {
      const client = await this.connect();
      logger.info(`Creating user: ${userData.name}`);

      const personId = generateId();

      const contactData = {
        name: userData.name,
        city: userData.city,
        avatarType: "COLOR" as AvatarType,
        metadata: {
          openproject_id: userData.metadata.openproject_id,
          imported_from: userData.metadata.imported_from,
        },
      };

      await client.createDoc(
        contact.class.Person,
        contact.space.Contacts,
        contactData,
        personId
      );

      // Add email if available
      if (userData.metadata.openproject_id) {
        await client.addCollection(
          contact.class.Channel,
          contact.space.Contacts,
          personId,
          contact.class.Person,
          "channels",
          {
            provider: contact.channelProvider.Email,
            value: `${userData.name
              .toLowerCase()
              .replace(/\s+/g, ".")}@example.com`,
          }
        );
      }

      const newContact = await client.findOne(contact.class.Person, {
        _id: personId,
      });
      logger.info(`Created user with ID: ${personId}`);
      return newContact as HulyUser & { _id: string };
    } catch (error) {
      logger.error("Error creating user in Huly", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  // Create time entry in Huly
  async createTimeEntry(
    timeEntryData: HulyTimeEntry
  ): Promise<HulyTimeEntry & { _id: string }> {
    try {
      const client = await this.connect();
      logger.info(`Creating time entry for task: ${timeEntryData.task}`);

      // Find the task
      const taskObj = await client.findOne(tracker.class.Issue, {
        metadata: { openproject_id: timeEntryData.metadata.openproject_id },
      });

      if (!taskObj) {
        throw new Error(
          `Task with OpenProject ID ${timeEntryData.metadata.openproject_id} not found`
        );
      }

      // Create time entry using tracker
      const timeEntryId = generateId();

      const timeEntryCreateData = {
        task: taskObj._id,
        user: timeEntryData.user,
        hours: timeEntryData.hours,
        date: timeEntryData.date,
        description: timeEntryData.description,
        metadata: {
          openproject_id: timeEntryData.metadata.openproject_id,
          imported_from: timeEntryData.metadata.imported_from,
        },
      };

      // Use a generic time entry class since TimeEntry might not exist
      const timeEntryClass = tracker.class.Issue as TimeEntryClass;
      await client.createDoc(
        timeEntryClass,
        taskObj.space,
        timeEntryCreateData,
        timeEntryId
      );

      const newTimeEntry = await client.findOne(timeEntryClass, {
        _id: timeEntryId,
      });
      logger.info(`Created time entry with ID: ${timeEntryId}`);
      return newTimeEntry as HulyTimeEntry & { _id: string };
    } catch (error) {
      logger.error("Error creating time entry in Huly", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  // Get existing project by OpenProject ID
  async getProjectByOpenProjectId(
    openprojectId: number
  ): Promise<(HulyProject & { _id: string }) | null> {
    try {
      const client = await this.connect();
      const project = await client.findOne(tracker.class.Project, {
        metadata: { openproject_id: openprojectId },
      });
      return project as (HulyProject & { _id: string }) | null;
    } catch (error) {
      logger.error("Error getting project by OpenProject ID", {
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  // Find project by identifier
  async findProjectByIdentifier(
    identifier: string
  ): Promise<(HulyProject & { _id: string }) | null> {
    try {
      const client = await this.connect();
      const project = await client.findOne(tracker.class.Project, {
        identifier: identifier,
      });
      return project as (HulyProject & { _id: string }) | null;
    } catch (error) {
      logger.error("Error finding project by identifier", {
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  // Get existing task by OpenProject ID
  async getTaskByOpenProjectId(
    openprojectId: number
  ): Promise<(HulyTask & { _id: string }) | null> {
    try {
      const client = await this.connect();
      const taskObj = await client.findOne(tracker.class.Issue, {
        metadata: { openproject_id: openprojectId },
      });
      return taskObj as (HulyTask & { _id: string }) | null;
    } catch (error) {
      logger.error("Error getting task by OpenProject ID", {
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  // Get existing user by OpenProject ID
  async getUserByOpenProjectId(
    openprojectId: number
  ): Promise<(HulyUser & { _id: string }) | null> {
    try {
      const client = await this.connect();
      const user = await client.findOne(contact.class.Person, {
        metadata: { openproject_id: openprojectId },
      });
      return user as (HulyUser & { _id: string }) | null;
    } catch (error) {
      logger.error("Error getting user by OpenProject ID", {
        error: error instanceof Error ? error.message : String(error),
      });
      return null;
    }
  }

  // Get all projects
  async getAllProjects(): Promise<(HulyProject & { _id: string })[]> {
    try {
      const client = await this.connect();
      const projects = await client.findAll(
        tracker.class.Project,
        {},
        {
          limit: 100,
          sort: { name: SortingOrder.Ascending },
        }
      );
      return projects as (HulyProject & { _id: string })[];
    } catch (error) {
      logger.error("Error getting all projects", {
        error: error instanceof Error ? error.message : String(error),
      });
      return [];
    }
  }

  // Get all tasks/issues
  async getAllTasks(): Promise<(HulyTask & { _id: string })[]> {
    try {
      const client = await this.connect();
      const tasks = await client.findAll(
        tracker.class.Issue,
        {},
        {
          limit: 100,
          sort: { title: SortingOrder.Ascending },
        }
      );
      return tasks as (HulyTask & { _id: string })[];
    } catch (error) {
      logger.error("Error getting all tasks", {
        error: error instanceof Error ? error.message : String(error),
      });
      return [];
    }
  }

  // Get all users/contacts
  async getAllUsers(): Promise<(HulyUser & { _id: string })[]> {
    try {
      const client = await this.connect();
      const users = await client.findAll(
        contact.class.Person,
        {},
        {
          limit: 100,
          sort: { name: SortingOrder.Ascending },
        }
      );
      return users as (HulyUser & { _id: string })[];
    } catch (error) {
      logger.error("Error getting all users", {
        error: error instanceof Error ? error.message : String(error),
      });
      return [];
    }
  }

  // Map OpenProject priority to Huly priority
  private mapOpenProjectPriority(priority: string): string {
    const priorityMap: Record<string, string> = {
      Low: "Low" as IssuePriority,
      Normal: "Medium" as IssuePriority,
      High: "High" as IssuePriority,
      Critical: "Urgent" as IssuePriority,
    };
    return priorityMap[priority] || "Medium";
  }

  // Get color for label based on label name
  private getLabelColor(labelName: string): number {
    const colorMap: Record<string, number> = {
      bug: 1, // Red
      story: 2, // Blue
      epic: 3, // Purple
      feature: 4, // Green
      task: 5, // Gray
      improvement: 6, // Orange
      support: 7, // Yellow
    };
    return colorMap[labelName.toLowerCase()] || 5; // Default gray
  }
}
