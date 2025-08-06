import axios, { AxiosInstance } from "axios";
import { config } from "../config/config";
import logger from "../utils/logger";
import {
  OpenProjectProject,
  OpenProjectWorkPackage,
  OpenProjectUser,
  OpenProjectTimeEntry,
  OpenProjectAttachment,
  OpenProjectResponse,
  WorkPackageFilters,
} from "../types";

export class OpenProjectAPI {
  private baseURL: string;
  private apiKey: string;
  private username: string;
  private client: AxiosInstance;

  constructor() {
    this.baseURL = config.openproject.url;
    this.apiKey = config.openproject.apiKey;
    this.username = config.openproject.username;

    this.client = axios.create({
      baseURL: this.baseURL,
      headers: {
        "Content-Type": "application/json",
        Authorization: `Basic ${Buffer.from(
          `${this.username}:${this.apiKey}`
        ).toString("base64")}`,
      },
    });
  }

  async getProjects(): Promise<OpenProjectProject[]> {
    try {
      logger.info("Fetching projects from OpenProject");
      const allProjects: OpenProjectProject[] = [];
      let page = 1;
      let hasMore = true;

      while (hasMore) {
        const params = new URLSearchParams();
        params.append("pageSize", "100");
        params.append("offset", page.toString()); // offset là page number

        const response = await this.client.get<
          OpenProjectResponse<OpenProjectProject>
        >(`/api/v3/projects?${params}`);

        const projects = response.data._embedded.elements;
        allProjects.push(...projects);

        logger.info(`Page ${page}: Found ${projects.length} projects`);

        // Kiểm tra xem còn page tiếp theo không
        if (projects.length < 100) {
          hasMore = false;
          logger.info(
            `Stopping pagination: got ${projects.length} projects (less than 100)`
          );
        } else {
          page++;
          logger.info(
            `Continuing to next page: got ${projects.length} projects (exactly 100)`
          );
        }
      }

      logger.info(
        `Total: Found ${allProjects.length} projects from OpenProject`
      );
      return allProjects;
    } catch (error) {
      logger.error("Error fetching projects from OpenProject", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async getWorkPackages(
    projectId: number,
    filters: WorkPackageFilters = {}
  ): Promise<OpenProjectWorkPackage[]> {
    try {
      logger.info(`Fetching work packages for project ${projectId}`);
      const allWorkPackages: OpenProjectWorkPackage[] = [];
      let page = 1;
      let hasMore = true;

      while (hasMore) {
        const params = new URLSearchParams();
        params.append("pageSize", "100"); // Lấy 100 items mỗi page
        params.append("offset", page.toString()); // offset là page number

        if (filters.status) {
          params.append(
            "filters",
            JSON.stringify([
              { status_id: { operator: "=", values: [filters.status] } },
            ])
          );
        }

        const response = await this.client.get<
          OpenProjectResponse<OpenProjectWorkPackage>
        >(`/api/v3/projects/${projectId}/work_packages?${params}`);

        const workPackages = response.data._embedded.elements;
        allWorkPackages.push(...workPackages);

        logger.info(`Page ${page}: Found ${workPackages.length} work packages`);

        // Kiểm tra xem còn page tiếp theo không
        // Dừng nếu ít hơn 100 items (có nghĩa là đã hết data)
        if (workPackages.length < 100) {
          hasMore = false;
          logger.info(
            `Stopping pagination: got ${workPackages.length} items (less than 100)`
          );
        } else {
          page++;
          logger.info(
            `Continuing to next page: got ${workPackages.length} items (exactly 100)`
          );
        }
      }

      logger.info(
        `Total: Found ${allWorkPackages.length} work packages for project ${projectId}`
      );
      return allWorkPackages;
    } catch (error) {
      logger.error(`Error fetching work packages for project ${projectId}`, {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async getWorkPackageDetails(
    workPackageId: number
  ): Promise<OpenProjectWorkPackage> {
    try {
      logger.info(`Fetching details for work package ${workPackageId}`);
      const response = await this.client.get<OpenProjectWorkPackage>(
        `/api/v3/work_packages/${workPackageId}`
      );
      return response.data;
    } catch (error) {
      logger.error(`Error fetching work package details ${workPackageId}`, {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async getUsers(): Promise<OpenProjectUser[]> {
    try {
      logger.info("Fetching users from OpenProject");
      const allUsers: OpenProjectUser[] = [];
      let page = 1;
      let hasMore = true;

      while (hasMore) {
        const params = new URLSearchParams();
        params.append("pageSize", "100");
        params.append("offset", page.toString()); // offset là page number

        const response = await this.client.get<
          OpenProjectResponse<OpenProjectUser>
        >(`/api/v3/users?${params}`);

        const users = response.data._embedded.elements;
        allUsers.push(...users);

        logger.info(`Page ${page}: Found ${users.length} users`);

        // Kiểm tra xem còn page tiếp theo không
        if (users.length < 100) {
          hasMore = false;
          logger.info(
            `Stopping pagination: got ${users.length} users (less than 100)`
          );
        } else {
          page++;
          logger.info(
            `Continuing to next page: got ${users.length} users (exactly 100)`
          );
        }
      }

      logger.info(`Total: Found ${allUsers.length} users from OpenProject`);
      return allUsers;
    } catch (error) {
      logger.error("Error fetching users from OpenProject", {
        error: error instanceof Error ? error.message : String(error),
      });
      throw error;
    }
  }

  async getTimeEntries(workPackageId: number): Promise<OpenProjectTimeEntry[]> {
    try {
      logger.info(`Fetching time entries for work package ${workPackageId}`);
      const response = await this.client.get<
        OpenProjectResponse<OpenProjectTimeEntry>
      >(`/api/v3/work_packages/${workPackageId}/time_entries`);
      return response.data._embedded.elements;
    } catch (error) {
      logger.error(
        `Error fetching time entries for work package ${workPackageId}`,
        { error: error instanceof Error ? error.message : String(error) }
      );
      throw error;
    }
  }

  async getAttachments(
    workPackageId: number
  ): Promise<OpenProjectAttachment[]> {
    try {
      logger.info(`Fetching attachments for work package ${workPackageId}`);
      const response = await this.client.get<
        OpenProjectResponse<OpenProjectAttachment>
      >(`/api/v3/work_packages/${workPackageId}/attachments`);
      return response.data._embedded.elements;
    } catch (error) {
      logger.error(
        `Error fetching attachments for work package ${workPackageId}`,
        { error: error instanceof Error ? error.message : String(error) }
      );
      throw error;
    }
  }
}
