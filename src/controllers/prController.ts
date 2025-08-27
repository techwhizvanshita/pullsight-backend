// prController.ts
import type { Response } from "express";
import {
  fetchAllPullRequestsForUser,
  fetchDeveloperPRStats,
} from "../services/githubService.js";
import { AuthenticatedRequest, DeveloperPRStats, GitHubPR } from "../common/types.js";
import { STATUS_CODES, GITHUB_STATES, MESSAGES } from "../common/constants.js";
import logger from "../utils/logger.js";

/**
 * GET /prs/metrics/:developer - Returns PR metrics for dashboard cards
 */
export const getPRTimingMetricsController = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  const { developer } = req.params;
  const user = req.user;

  if (!user || !user.token) {
    return res.status(STATUS_CODES.UNAUTHORIZED).json({ error: MESSAGES.UNAUTHORIZED_USER });
  }

  try {
    const allPRs: GitHubPR[] = await fetchAllPullRequestsForUser(developer, user.token);

    const totalPRs = allPRs.length;
    const openPRs = allPRs.filter((pr) => pr.state === GITHUB_STATES.OPEN).length;
    const mergedPRs = allPRs.filter((pr) => pr.state === GITHUB_STATES.MERGED).length;
    const closedPRs = allPRs.filter((pr) => pr.state === GITHUB_STATES.CLOSED).length;

    const mergeTimes = allPRs
      .filter((pr) => pr.state === GITHUB_STATES.MERGED && pr.pull_request?.merged_at)
      .map(
        (pr) =>
          new Date(pr.pull_request!.merged_at!).getTime() - new Date(pr.created_at).getTime()
      );

    const avgMergeTime =
      mergeTimes.length > 0
        ? formatDuration(mergeTimes.reduce((a, b) => a + b, 0) / mergeTimes.length)
        : "0 days";

    const successRate =
      mergedPRs + closedPRs > 0 ? ((mergedPRs / (mergedPRs + closedPRs)) * 100).toFixed(2) + "%" : "0%";

    res.status(STATUS_CODES.OK).json({
      totalPRs,
      openPRs,
      mergedPRs,
      closedPRs,
      avgMergeTime,
      successRate,
    });
  } catch (err: any) {
    logger.error("Failed to fetch PR metrics:", err.message);
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ error: err.message });
  }
};

/**
 * GET /prs/:developer/analytics - Returns data for chart (PRs per day)
 */
export const getPRAnalyticsController = async (
  req: AuthenticatedRequest,
  res: Response
) => {
  const { developer } = req.params;
  const user = req.user;

  if (!user || !user.token) {
    return res.status(STATUS_CODES.UNAUTHORIZED).json({ error: MESSAGES.UNAUTHORIZED_USER });
  }

  try {
    const allPRs: GitHubPR[] = await fetchAllPullRequestsForUser(developer, user.token);

    // Group PRs by day of week
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const data = days.map((day) => ({ name: day, PRs: 0 }));

    allPRs.forEach((pr) => {
      const day = new Date(pr.created_at).getDay();
      data[day].PRs += 1;
    });

    res.status(STATUS_CODES.OK).json(data);
  } catch (err: any) {
    logger.error("Failed to fetch PR analytics:", err.message);
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ error: err.message });
  }
};

/**
 * Helper: Convert milliseconds to human-readable format
 */
const formatDuration = (ms: number): string => {
  const totalSeconds = Math.floor(ms / 1000);
  const days = Math.floor(totalSeconds / (3600 * 24));
  const hours = Math.floor((totalSeconds % (3600 * 24)) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  return `${days} days, ${hours} hrs, ${minutes} mins`;
};
