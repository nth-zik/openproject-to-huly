/// <reference types="jest" />

import { MigrationService } from "../src/services/migration-service";
import { OpenProjectAPI } from "../src/services/openproject-api";
import { HulyAPI } from "../src/services/huly-api";
import { DataTransformer } from "../src/transformers/data-transformer";

// Mock the APIs for testing
jest.mock("../src/services/openproject-api");
jest.mock("../src/services/huly-api");

describe("MigrationService", () => {
  let migrationService: MigrationService;
  let mockOpenProjectAPI: any;
  let mockHulyAPI: any;

  beforeEach(() => {
    // Clear all mocks
    jest.clearAllMocks();

    // Create mock instances
    mockOpenProjectAPI = {
      getProjects: jest.fn(),
      getWorkPackages: jest.fn(),
      getUsers: jest.fn(),
      getTimeEntries: jest.fn(),
    };

    mockHulyAPI = {
      createProject: jest.fn(),
      createTask: jest.fn(),
      createUser: jest.fn(),
      createTimeEntry: jest.fn(),
      getProjectByOpenProjectId: jest.fn(),
      getTaskByOpenProjectId: jest.fn(),
      getUserByOpenProjectId: jest.fn(),
      getAllUsers: jest.fn(),
    };

    // Mock the constructors
    (
      OpenProjectAPI as jest.MockedClass<typeof OpenProjectAPI>
    ).mockImplementation(() => mockOpenProjectAPI);
    (HulyAPI as jest.MockedClass<typeof HulyAPI>).mockImplementation(
      () => mockHulyAPI
    );

    migrationService = new MigrationService();
  });

  describe("mapUsers", () => {
    it("should map users by email successfully", async () => {
      const mockOpenProjectUsers = [
        { id: 1, name: "User 1", email: "user1@example.com" },
        { id: 2, name: "User 2", email: "user2@example.com" },
      ];

      const mockHulyUsers = [
        {
          _id: "h1",
          name: "User 1",
          channels: [{ provider: "Email", value: "user1@example.com" }],
          metadata: { openproject_id: 1 },
        },
        {
          _id: "h2",
          name: "User 2",
          channels: [{ provider: "Email", value: "user2@example.com" }],
          metadata: { openproject_id: 2 },
        },
      ];

      mockOpenProjectAPI.getUsers.mockResolvedValue(mockOpenProjectUsers);
      mockHulyAPI.getAllUsers.mockResolvedValue(mockHulyUsers);

      await migrationService.mapUsers();

      expect(mockOpenProjectAPI.getUsers).toHaveBeenCalled();
      expect(mockHulyAPI.getAllUsers).toHaveBeenCalled();
      expect(migrationService.getMigrationStats().userMap).toEqual({
        "1": "h1",
        "2": "h2",
      });
    });

    it("should map users by name when email not found", async () => {
      const mockOpenProjectUsers = [
        { id: 1, name: "User 1", email: "user1@example.com" },
        { id: 2, name: "User 2", email: "user2@example.com" },
      ];

      const mockHulyUsers = [
        {
          _id: "h1",
          name: "User 1",
          channels: [],
          metadata: { openproject_id: 1 },
        },
        {
          _id: "h2",
          name: "User 2",
          channels: [],
          metadata: { openproject_id: 2 },
        },
      ];

      mockOpenProjectAPI.getUsers.mockResolvedValue(mockOpenProjectUsers);
      mockHulyAPI.getAllUsers.mockResolvedValue(mockHulyUsers);

      await migrationService.mapUsers();

      expect(migrationService.getMigrationStats().userMap).toEqual({
        "1": "h1",
        "2": "h2",
      });
    });

    it("should map users with different name order", async () => {
      const mockOpenProjectUsers = [
        { id: 1, name: "Sơn Bùi Trường", email: "son@example.com" },
        { id: 2, name: "Nguyễn Văn A", email: "nguyen@example.com" },
      ];

      const mockHulyUsers = [
        {
          _id: "h1",
          name: "Bùi Trường Sơn",
          channels: [],
          metadata: { openproject_id: 1 },
        },
        {
          _id: "h2",
          name: "Văn A Nguyễn",
          channels: [],
          metadata: { openproject_id: 2 },
        },
      ];

      mockOpenProjectAPI.getUsers.mockResolvedValue(mockOpenProjectUsers);
      mockHulyAPI.getAllUsers.mockResolvedValue(mockHulyUsers);

      await migrationService.mapUsers();

      expect(migrationService.getMigrationStats().userMap).toEqual({
        "1": "h1",
        "2": "h2",
      });
    });

    it("should map users with partial name match", async () => {
      const mockOpenProjectUsers = [
        { id: 1, name: "Trần Văn B", email: "tran@example.com" },
      ];

      const mockHulyUsers = [
        {
          _id: "h1",
          name: "Văn B Trần",
          channels: [],
          metadata: { openproject_id: 1 },
        },
      ];

      mockOpenProjectAPI.getUsers.mockResolvedValue(mockOpenProjectUsers);
      mockHulyAPI.getAllUsers.mockResolvedValue(mockHulyUsers);

      await migrationService.mapUsers();

      expect(migrationService.getMigrationStats().userMap).toEqual({
        "1": "h1",
      });
    });

    it("should warn when no matching user found", async () => {
      const mockOpenProjectUsers = [
        { id: 1, name: "User 1", email: "user1@example.com" },
      ];

      const mockHulyUsers: any[] = [];

      mockOpenProjectAPI.getUsers.mockResolvedValue(mockOpenProjectUsers);
      mockHulyAPI.getAllUsers.mockResolvedValue(mockHulyUsers);

      const consoleSpy = jest.spyOn(console, "warn").mockImplementation();

      await migrationService.mapUsers();

      expect(consoleSpy).toHaveBeenCalledWith(
        expect.stringContaining("No matching user found for: User 1")
      );

      consoleSpy.mockRestore();
    });
  });

  describe("migrateProjects", () => {
    it("should migrate projects successfully", async () => {
      const mockProjects = [
        { id: 1, name: "Project 1", description: "Description 1" },
        { id: 2, name: "Project 2", description: "Description 2" },
      ];

      mockOpenProjectAPI.getProjects.mockResolvedValue(mockProjects);
      mockHulyAPI.getProjectByOpenProjectId.mockResolvedValue(null);
      mockHulyAPI.createProject.mockResolvedValue({ id: "p1" });

      await migrationService.migrateProjects();

      expect(mockOpenProjectAPI.getProjects).toHaveBeenCalled();
      expect(mockHulyAPI.createProject).toHaveBeenCalledTimes(2);
      expect(migrationService.getMigrationStats().projectMap).toEqual({
        "1": "p1",
        "2": "p1", // Second project would get a different ID in real scenario
      });
    });
  });

  describe("migrateWorkPackages", () => {
    it("should migrate work packages successfully", async () => {
      const mockWorkPackages = [
        { id: 1, subject: "Task 1", description: "Description 1" },
        { id: 2, subject: "Task 2", description: "Description 2" },
      ];

      (migrationService as any).projectMap = { 1: "p1" };
      (migrationService as any).userMap = { 1: "u1" };

      mockOpenProjectAPI.getWorkPackages.mockResolvedValue(mockWorkPackages);
      mockHulyAPI.getTaskByOpenProjectId.mockResolvedValue(null);
      mockHulyAPI.createTask.mockResolvedValue({ id: "t1" });

      await migrationService.migrateWorkPackages();

      expect(mockOpenProjectAPI.getWorkPackages).toHaveBeenCalledWith(1);
      expect(mockHulyAPI.createTask).toHaveBeenCalledTimes(2);
      expect(migrationService.getMigrationStats().taskMap).toEqual({
        "1": "t1",
        "2": "t1", // Second task would get a different ID in real scenario
      });
    });
  });

  describe("DataTransformer", () => {
    describe("transformProject", () => {
      it("should transform OpenProject project to Huly format", () => {
        const openprojectProject = {
          id: 1,
          name: "Test Project",
          description: { raw: "Test Description" },
          status: "active",
        };

        const result = DataTransformer.transformProject(openprojectProject);

        expect(result).toEqual({
          name: "Test Project",
          description: "Test Description",
          identifier: "TESTPROJECT",
          defaultIssueStatus: "Backlog",
          sequence: 1,
          metadata: {
            openproject_id: 1,
            imported_from: "openproject",
          },
        });
      });
    });

    describe("transformWorkPackage", () => {
      it("should transform OpenProject work package to Huly format", () => {
        const openprojectWorkPackage = {
          id: 1,
          subject: "Test Task",
          description: { raw: "Test Description" },
          _links: {
            status: { title: "New" },
            priority: { title: "High" },
            type: { title: "Task" },
          },
        };

        const result = DataTransformer.transformWorkPackage(
          openprojectWorkPackage,
          "p1"
        );

        expect(result).toEqual({
          title: "Test Task",
          description: "Test Description",
          status: "New",
          number: 0,
          kind: "Issue",
          identifier: "",
          priority: "High",
          assignee: undefined,
          estimation: undefined,
          remainingTime: 0,
          reportedTime: undefined,
          reports: 0,
          subIssues: 0,
          parents: [],
          childInfo: [],
          dueDate: undefined,
          rank: "",
          metadata: {
            openproject_id: 1,
            openproject_type: "Task",
            imported_from: "openproject",
          },
        });
      });
    });
  });

  describe("getMigrationStats", () => {
    it("should return correct migration statistics", () => {
      (migrationService as any).userMap = { 1: "u1", 2: "u2" };
      (migrationService as any).projectMap = { 1: "p1" };
      (migrationService as any).taskMap = { 1: "t1", 2: "t2" };

      const stats = migrationService.getMigrationStats();

      expect(stats).toEqual({
        users: 2,
        projects: 1,
        tasks: 2,
        userMap: { 1: "u1", 2: "u2" },
        projectMap: { 1: "p1" },
        taskMap: { 1: "t1", 2: "t2" },
      });
    });
  });
});
