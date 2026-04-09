const currentTabLink = document.getElementById("currentTabLink");
const downloadContainer = document.getElementById("downloadContainer");

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function renderNoDownload() {
  downloadContainer.innerHTML = '<p class="empty">No active downloads</p>';
}

function renderDownload(download) {
  downloadContainer.innerHTML = `
    <div class="detail-row">
      <span class="label">File Name</span>
      <span class="value">${escapeHtml(download.fileName || "Unknown file")}</span>
    </div>
    <div class="detail-row">
      <span class="label">Download URL</span>
      <a class="value link" href="${escapeHtml(download.downloadUrl || "#")}" target="_blank" rel="noreferrer">
        ${escapeHtml(download.downloadUrl || "Unavailable")}
      </a>
    </div>
    <div class="detail-row">
      <span class="label">Source Page URL</span>
      <a class="value link" href="${escapeHtml(download.sourcePageUrl || "#")}" target="_blank" rel="noreferrer">
        ${escapeHtml(download.sourcePageUrl || "Unavailable")}
      </a>
    </div>
    <div class="detail-row">
      <span class="label">Status</span>
      <span class="value status">${escapeHtml(download.state || "unknown")}</span>
    </div>
  `;
}

function loadCurrentTab() {
  chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
    const tab = tabs[0];
    const url = tab?.url || "Unavailable";

    currentTabLink.textContent = url;
    currentTabLink.href = url.startsWith("http") ? url : "#";
  });
}

function loadActiveDownload() {
  chrome.runtime.sendMessage({ type: "GET_ACTIVE_DOWNLOAD" }, (response) => {
    if (chrome.runtime.lastError) {
      renderNoDownload();
      return;
    }

    const download = response?.activeDownload;

    if (!download) {
      renderNoDownload();
      return;
    }

    renderDownload(download);
  });
}

loadCurrentTab();
loadActiveDownload();
setInterval(loadActiveDownload, 1000);
