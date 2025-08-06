import logger from "../utils/logger";
import tracker from "@hcengineering/tracker";
import {
  OpenProjectProject,
  OpenProjectWorkPackage,
  OpenProjectUser,
  OpenProjectTimeEntry,
  OpenProjectAttachment,
  HulyProject,
  HulyTask,
  HulyUser,
  HulyTimeEntry,
  HulyChannel,
} from "../types";

export class DataTransformer {
  // Transform OpenProject project to Huly project format
  static transformProject(openprojectProject: OpenProjectProject): HulyProject {
    return {
      name: openprojectProject.name,
      description:
        openprojectProject.description?.raw || openprojectProject.name,
      identifier: "", // Sẽ được nhập từ user
      defaultIssueStatus: "Backlog",
      sequence: 1,
      metadata: {
        openproject_id: openprojectProject.id,
        imported_from: "openproject",
      },
    };
  }

  // Transform OpenProject work package to Huly task format
  static transformWorkPackage(
    openprojectWorkPackage: OpenProjectWorkPackage,
    projectId: string,
    userMap: Record<string, string> = {}
  ): HulyTask {
    const assigneeHref = openprojectWorkPackage._links?.assignee?.href;
    const mappedAssignee = assigneeHref ? userMap[assigneeHref] : undefined;

    // Map work package type to Huly labels
    const workPackageType =
      openprojectWorkPackage._links?.type?.title || "Task";
    const labels = this.mapWorkPackageTypeToLabels(workPackageType);

    console.log(`=== Transform WorkPackage ===`);
    console.log(
      `Task: ${openprojectWorkPackage.subject} (ID: ${openprojectWorkPackage.id})`
    );
    console.log(`Original assignee href: ${assigneeHref || "No assignee"}`);
    console.log(
      `Mapped assignee ID: ${mappedAssignee || "No assignee mapped"}`
    );
    console.log(`Work package type: ${workPackageType}`);
    console.log(`Labels: ${labels.join(", ")}`);
    console.log(`User map keys: ${Object.keys(userMap)}`);
    console.log(`============================`);

    // Map OpenProject status to Huly status
    const openprojectStatus =
      openprojectWorkPackage._links?.status?.title || "New";
    const hulyStatus = this.mapOpenProjectStatus(openprojectStatus);

    return {
      title: openprojectWorkPackage.subject,
      description:
        openprojectWorkPackage.description?.raw ||
        openprojectWorkPackage.subject,
      status: hulyStatus,
      number: 0, // Will be set by Huly API
      kind: "Issue",
      identifier: "",
      priority: openprojectWorkPackage._links?.priority?.title || "Medium",
      assignee: mappedAssignee,
      estimation: openprojectWorkPackage.estimatedTime || 0,
      remainingTime: 0,
      reportedTime: openprojectWorkPackage.spentTime || 0,
      reports: 0,
      subIssues: 0,
      parents: [],
      childInfo: [],
      dueDate: openprojectWorkPackage.date,
      rank: "",
      labels: labels,
      metadata: {
        openproject_id: openprojectWorkPackage.id,
        openproject_type: workPackageType,
        imported_from: "openproject",
      },
    };
  }

  // Map work package type to Huly labels
  private static mapWorkPackageTypeToLabels(type: string): string[] {
    const typeLower = type.toLowerCase();
    const labels: string[] = [];

    // Map các loại work package phổ biến
    if (typeLower.includes("bug") || typeLower.includes("defect")) {
      labels.push("bug");
    } else if (
      typeLower.includes("story") ||
      typeLower.includes("user story")
    ) {
      labels.push("story");
    } else if (typeLower.includes("epic")) {
      labels.push("epic");
    } else if (typeLower.includes("feature")) {
      labels.push("feature");
    } else if (typeLower.includes("task")) {
      labels.push("task");
    } else if (typeLower.includes("improvement")) {
      labels.push("improvement");
    } else if (typeLower.includes("support")) {
      labels.push("support");
    } else {
      // Default label
      labels.push("task");
    }

    return labels;
  }

  // Map OpenProject status to Huly status
  private static mapOpenProjectStatus(status: string): string {
    console.log(`Mapping OpenProject status: ${status}`);
    const statusMap: Record<string, string> = {
      New: tracker.status.Backlog,
      "In Progress": tracker.status.InProgress,
      "In testing": tracker.status.InProgress,
      Resolved: tracker.status.Done,
      Closed: tracker.status.Done,
      Deployed: tracker.status.Done,
      Developed: tracker.status.Done,
      Rejected: tracker.status.Backlog,
      "On Hold": tracker.status.Backlog,
      Cancelled: tracker.status.Backlog,
      Duplicate: tracker.status.Backlog,
      "Won't Fix": tracker.status.Backlog,
      Invalid: tracker.status.Backlog,
    };
    return statusMap[status] || tracker.status.Backlog; // Default to Backlog
  }

  // Transform OpenProject user to Huly user format
  static transformUser(openprojectUser: OpenProjectUser): HulyUser {
    return {
      name: openprojectUser.name,
      city: "",
      avatarType: "COLOR",
      metadata: {
        openproject_id: openprojectUser.id,
        imported_from: "openproject",
      },
    };
  }

  // Transform OpenProject time entry to Huly time entry format
  static transformTimeEntry(
    openprojectTimeEntry: OpenProjectTimeEntry,
    taskId: string,
    userMap: Record<string, string> = {}
  ): HulyTimeEntry {
    return {
      task: taskId,
      user: openprojectTimeEntry._links?.user?.href
        ? userMap[openprojectTimeEntry._links.user.href]
        : "",
      hours: openprojectTimeEntry.hours,
      date: openprojectTimeEntry.date,
      description: openprojectTimeEntry.comment?.raw || "",
      metadata: {
        openproject_id: openprojectTimeEntry.id,
        imported_from: "openproject",
      },
    };
  }

  // Create a mapping of OpenProject user IDs to Huly user IDs
  static createUserMapping(
    openprojectUsers: OpenProjectUser[],
    hulyUsers: HulyUser[]
  ): Record<string, string> {
    const userMap: Record<string, string> = {};

    openprojectUsers.forEach((opUser) => {
      const hulyUser = hulyUsers.find(
        (hu) => hu.metadata?.openproject_id === opUser.id
      );
      if (hulyUser && hulyUser._id) {
        userMap[opUser.id.toString()] = hulyUser._id;
      }
    });

    return userMap;
  }

  // Transform attachment data
  static transformAttachment(openprojectAttachment: OpenProjectAttachment) {
    return {
      id: openprojectAttachment.id,
      filename: openprojectAttachment.fileName,
      description: openprojectAttachment.description,
      content_type: openprojectAttachment.contentType,
      file_size: openprojectAttachment.fileSize,
      download_url: openprojectAttachment._links?.downloadLocation?.href,
      created_at: openprojectAttachment.createdAt,
    };
  }

  // Batch transform work packages
  static transformWorkPackages(
    workPackages: OpenProjectWorkPackage[],
    projectId: string,
    userMap: Record<string, string> = {}
  ): HulyTask[] {
    return workPackages.map((wp) =>
      this.transformWorkPackage(wp, projectId, userMap)
    );
  }

  // Batch transform time entries
  static transformTimeEntries(
    timeEntries: OpenProjectTimeEntry[],
    taskId: string,
    userMap: Record<string, string> = {}
  ): HulyTimeEntry[] {
    return timeEntries.map((te) =>
      this.transformTimeEntry(te, taskId, userMap)
    );
  }

  // Batch transform users
  static transformUsers(users: OpenProjectUser[]): HulyUser[] {
    return users.map((user) => this.transformUser(user));
  }

  // Batch transform projects
  static transformProjects(projects: OpenProjectProject[]): HulyProject[] {
    return projects.map((project) => this.transformProject(project));
  }
}
