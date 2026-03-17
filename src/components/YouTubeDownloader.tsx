import { useState, useEffect } from "react";
import "./YouTubeDownloader.css";

interface DownloadRecord {
  id: string;
  url: string;
  title: string;
  album?: string;
  artist?: string;
  timestamp: string;
  status: "success" | "failed";
  filePath?: string;
  error?: string;
}

interface DownloadHistory {
  albums: DownloadRecord[];
}

const API_URL = "http://localhost:3001/api";

function YouTubeDownloader() {
  const [url, setUrl] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState<DownloadHistory>({ albums: [] });

  useEffect(() => {
    fetchHistory();
  }, []);

  const fetchHistory = async () => {
    try {
      const response = await fetch(`${API_URL}/history`);
      const data = await response.json();
      setHistory(data);
    } catch (error) {
      console.error("Failed to fetch history:", error);
    }
  };

  const handleDownload = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!url.trim()) {
      setMessage("Please enter a URL");
      return;
    }

    setLoading(true);
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/download`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ url }),
      });

      const data = await response.json();

      if (data.success) {
        setMessage(`✓ Successfully downloaded: ${data.download.title}`);
        setUrl("");
        fetchHistory();
      } else {
        setMessage(`✗ Download failed: ${data.error}`);
      }
    } catch (error: any) {
      setMessage(`✗ Error: ${error.message}`);
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await fetch(`${API_URL}/history/${id}`, {
        method: "DELETE",
      });
      fetchHistory();
    } catch (error) {
      console.error("Failed to delete record:", error);
    }
  };

  const formatDate = (timestamp: string) => {
    return new Date(timestamp).toLocaleString();
  };

  return (
    <div className="youtube-downloader">
      <div className="downloader-header">
        <h1>🎵 DJ Music Downloader</h1>
        <p>Download music from YouTube using yt-dlp</p>
      </div>

      <div className="download-form-container">
        <form onSubmit={handleDownload} className="download-form">
          <div className="input-group">
            <input
              type="text"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
              placeholder="Enter YouTube URL..."
              className="url-input"
              disabled={loading}
            />
            <button
              type="submit"
              className="download-button"
              disabled={loading}
            >
              {loading ? "Downloading..." : "Download"}
            </button>
          </div>
        </form>

        {message && (
          <div
            className={`message ${message.startsWith("✓") ? "success" : "error"}`}
          >
            {message}
          </div>
        )}
      </div>

      <div className="history-section">
        <h2>Download History</h2>
        {history.albums.length === 0 ? (
          <p className="empty-state">
            No downloads yet. Start by entering a YouTube URL above.
          </p>
        ) : (
          <div className="history-list">
            {history.albums.map((record) => (
              <div key={record.id} className={`history-item ${record.status}`}>
                <div className="history-item-header">
                  <div className="history-item-title">
                    {record.status === "success" ? "✓" : "✗"} {record.title}
                  </div>
                  <button
                    onClick={() => handleDelete(record.id)}
                    className="delete-button"
                    title="Delete from history"
                  >
                    ×
                  </button>
                </div>

                {record.artist && (
                  <div className="history-item-meta">
                    Artist: {record.artist}
                  </div>
                )}
                {record.album && (
                  <div className="history-item-meta">Album: {record.album}</div>
                )}

                <div className="history-item-footer">
                  <div className="history-item-date">
                    {formatDate(record.timestamp)}
                  </div>
                  {record.error && (
                    <div className="history-item-error">
                      Error: {record.error}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

export default YouTubeDownloader;
