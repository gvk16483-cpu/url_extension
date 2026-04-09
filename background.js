const liveDownloads = new Map();
const completedDownloads = new Map();

function getFileName(downloadItem) {
  if (downloadItem.filename) {
    const parts = downloadItem.filename.split(/[\\/]/);
    return parts[parts.length - 1];
  }

  try {
    const url = new URL(downloadItem.url || "");
    const segments = url.pathname.split("/").filter(Boolean);
    return segments[segments.length - 1] || "Unknown file";
  } catch {
    return "Unknown file";
  }
}

function buildDownloadInfo(downloadItem, stateOverride) {
  const state = stateOverride || downloadItem.state || "in_progress";

  return {
    id: downloadItem.id,
    fileName: getFileName(downloadItem),
    downloadUrl: downloadItem.finalUrl || downloadItem.url || "",
    sourcePageUrl: downloadItem.referrer || downloadItem.tabUrl || "Unknown source",
    state
  };
}

function getMostRelevantDownload() {
  const inProgressDownloads = Array.from(liveDownloads.values()).filter(
    (download) => download.state === "in_progress"
  );

  if (inProgressDownloads.length > 0) {
    return inProgressDownloads.sort((a, b) => b.id - a.id)[0];
  }

  const completeDownloads = Array.from(completedDownloads.values());
  if (completeDownloads.length > 0) {
    return completeDownloads.sort((a, b) => b.id - a.id)[0];
  }

  return null;
}

function keepCompletedDownload(download) {
  completedDownloads.set(download.id, download);

  setTimeout(() => {
    completedDownloads.delete(download.id);
  }, 2000);
}

function syncFromSearchResults(items) {
  const currentIds = new Set(items.map((item) => item.id));

  for (const [id] of liveDownloads) {
    if (!currentIds.has(id)) {
      liveDownloads.delete(id);
    }
  }

  for (const item of items) {
    liveDownloads.set(item.id, buildDownloadInfo(item, item.state || "in_progress"));
  }
}

chrome.downloads.onCreated.addListener((downloadItem) => {
  liveDownloads.set(downloadItem.id, buildDownloadInfo(downloadItem, "in_progress"));
});

chrome.downloads.onChanged.addListener((delta) => {
  const currentDownload = liveDownloads.get(delta.id) || completedDownloads.get(delta.id);

  if (!currentDownload) {
    return;
  }

  if (delta.filename && delta.filename.current) {
    const parts = delta.filename.current.split(/[\\/]/);
    currentDownload.fileName = parts[parts.length - 1] || currentDownload.fileName;
  }

  if (delta.finalUrl && delta.finalUrl.current) {
    currentDownload.downloadUrl = delta.finalUrl.current;
  }

  if (delta.state && delta.state.current) {
    currentDownload.state = delta.state.current;

    if (delta.state.current === "in_progress") {
      liveDownloads.set(delta.id, currentDownload);
      completedDownloads.delete(delta.id);
    } else {
      liveDownloads.delete(delta.id);
      keepCompletedDownload(currentDownload);
    }
  }
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type === "GET_ACTIVE_DOWNLOAD") {
    chrome.downloads.search(
      {
        state: "in_progress",
        orderBy: ["-startTime"],
        limit: 10
      },
      (items) => {
        if (chrome.runtime.lastError) {
          sendResponse({
            activeDownload: getMostRelevantDownload()
          });
          return;
        }

        syncFromSearchResults(items);

        sendResponse({
          activeDownload: getMostRelevantDownload()
        });
      }
    );

    return true;
  }
});
